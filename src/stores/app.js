import { writable } from 'svelte/store';
import { loadState, saveState, resetState as clearStorageState, DEFAULT_STATE } from '../utils/storage.js';
import {
  scheduleStretchReminders,
  stopScheduler,
  startAlarmRinging,
  stopAlarmRinging,
  sendStretchNotification,
  registerSettingsProvider
} from '../utils/notifications.js';
import {
  getCurrentUser,
  getUserAvatarUrl,
  logoutUser,
  databases,
  DATABASE_ID,
  Query,
  subscribeToDatabaseChanges,
  syncUserProgress,
  syncProfile,
  syncSettings,
  syncStatistics,
  syncDailyLog,
  syncAchievement,
  COLLECTION_PROGRESS_ID,
  COLLECTION_PROFILES_ID,
  COLLECTION_SETTINGS_ID,
  COLLECTION_DAILY_LOGS_ID,
  COLLECTION_ACHIEVEMENTS_ID,
  COLLECTION_STATISTICS_ID
} from '../lib/appwrite.js';
import { getAdaptiveInterval } from '../services/scheduler.js';
import { formatTimelineTime } from '../utils/summaryGenerator.js';
import { enqueue, clearQueue } from '../sync/queue.js';
import { processQueue } from '../sync/manager.js';
import { getLocalDateString, getMondayFirstDayIndex, isSameCalendarWeek } from '../utils/date.js';
import { mergeProfile, mergeSettings, mergeDailyLogs, mergeAchievements, mergeStatistics } from '../sync/merge.js';
import { isAdminAuthenticated, setAdminAuthenticated } from '../services/aiUsage.js';

const initialState = loadState();
export const appStore = writable(initialState);
let latestAppState = initialState;

registerSettingsProvider(() => latestAppState?.settings || {});

// Subscribe to automatically persist changes to LocalStorage
appStore.subscribe(($app) => {
  latestAppState = $app;
  if (typeof window !== 'undefined' && $app) {
    saveState($app);
  }
});

function parseHHMM(str) {
  if (!str || !str.includes(':')) return null;
  const [h, m] = str.split(':').map(Number);
  return Number.isFinite(h) && Number.isFinite(m) ? h * 60 + m : null;
}

function isWithinActiveSchedule(state) {
  const settings = state?.settings || {};
  const smart = settings.smartSchedule || {};
  if (smart.activeMeetingMode || settings.meetingMode) return false;

  const now = new Date();
  const day = now.getDay();
  if (smart.weekendMode && (day === 0 || day === 6)) return false;

  const nowMin = now.getHours() * 60 + now.getMinutes();
  const startMin = parseHHMM(state?.user?.workStart);
  const endMin = parseHHMM(state?.user?.workEnd);
  if (startMin !== null && endMin !== null && (nowMin < startMin || nowMin >= endMin)) {
    return false;
  }

  const lunchStartMin = parseHHMM(smart.lunchStart);
  const lunchEndMin = parseHHMM(smart.lunchEnd);
  if (lunchStartMin !== null && lunchEndMin !== null && nowMin >= lunchStartMin && nowMin < lunchEndMin) {
    return false;
  }

  return true;
}

function handleScheduledReminderTick() {
  if (!isWithinActiveSchedule(latestAppState)) return;
  sendStretchNotification();
  triggerAlarmRing();
}

function syncReminderScheduler(state) {
  if (typeof window === 'undefined') return;
  if (!state?.user?.appwriteId || !state?.settings?.notificationsEnabled) {
    stopScheduler();
    return;
  }
  const interval = getAdaptiveInterval(
    state.settings.reminderIntervalMinutes || 45,
    state.progress?.consecutiveSkips || 0
  );
  if (interval > 0) {
    scheduleStretchReminders(interval, handleScheduledReminderTick);
  } else {
    stopScheduler();
  }
}

const syncedAchievements = new Set();

// Helper: sync progress to Appwrite database if user is logged in
async function triggerCloudSync(state) {
  const userId = state?.user?.appwriteId;
  if (!userId) return;

  const todayStr = getLocalDateString();
  const todayReflection = state.progress?.reflections?.[todayStr] || {};
  const historyEntries = Object.values(state.statistics?.dailyHistory || {});
  const totalWaterFromHistory = historyEntries.reduce((sum, entry) => sum + (entry?.water || 0), 0);
  const totalWater = Math.max(totalWaterFromHistory, state.progress.water || 0);

  // Enqueue user_progress write (matches Appwrite user_progress table)
  enqueue(COLLECTION_PROGRESS_ID, userId, 'update', {
    water: state.progress.water || 0,
    completedBreaksToday: state.progress.completedBreaksToday || 0,
    score: state.progress.score || 100,
    streak: state.progress.streak || 1
  });

  // Enqueue profile write
  enqueue(COLLECTION_PROFILES_ID, userId, 'update', {
    userId,
    displayName: state.user.name || 'Guest',
    email: state.user.email || '',
    language: state.user.language || 'en',
    theme: state.settings.theme || 'system',
    occupation: state.user.occupation || ''
  });

  // Enqueue settings write
  enqueue(COLLECTION_SETTINGS_ID, userId, 'update', {
    reminderInterval: state.settings.reminderIntervalMinutes || 45,
    workStart: state.user.workStart || '09:00',
    workEnd: state.user.workEnd || '17:00',
    weekendMode: !!state.settings.smartSchedule?.weekendMode,
    lunchStart: state.settings.smartSchedule?.lunchStart || '12:00',
    lunchEnd: state.settings.smartSchedule?.lunchEnd || '13:00',
    notificationEnabled: !!state.settings.notificationsEnabled,
    waterGoal: state.user.dailyWaterGoal || 8,
    breakGoal: state.user.dailyBreakGoal || 6,
    largeText: !!state.settings.largeTextEnabled,
    highContrast: !!state.settings.highContrastEnabled,
    updatedAt: new Date().toISOString()
  });

  // Enqueue daily logs write
  enqueue(COLLECTION_DAILY_LOGS_ID, `${userId}_${todayStr}`, 'update', {
    userId,
    date: todayStr,
    breaksCompleted: state.progress.completedBreaksToday || 0,
    breaksSkipped: state.progress.consecutiveSkips || 0,
    stretchMinutes: (state.progress.completedBreaksToday || 0) * 2,
    waterCups: state.progress.water || 0,
    sittingMinutes: 480,
    wellnessScore: state.progress.score || 100,
    xpEarned: state.progress.xp || 0,
    mood: todayReflection.mood || '🙂',
    notes: todayReflection.notes || '',
    updatedAt: new Date().toISOString()
  });

  // Enqueue statistics write
  enqueue(COLLECTION_STATISTICS_ID, userId, 'update', {
    totalBreaks: state.progress.totalCompletedBreaks || 0,
    totalWater,
    totalXP: state.progress.xp || 0,
    level: state.progress.level || 1,
    currentStreak: state.progress.streak || 1,
    longestStreak: state.progress.streak || 1,
    updatedAt: new Date().toISOString()
  });

  // Sync any newly unlocked achievement badges
  for (const badgeId of state.progress?.badges || []) {
    if (!syncedAchievements.has(badgeId)) {
      syncedAchievements.add(badgeId);
      syncAchievement(userId, badgeId).catch(() => {});
    }
  }

  // Trigger background process execution
  processQueue();
}

const PUBLIC_ROUTES = ['splash', 'welcome', 'login'];

// Helper actions
export function navigateTo(route) {
  appStore.update((state) => {
    const canAccessAdmin = route === 'admin' && isAdminAuthenticated();
    const targetRoute = (!PUBLIC_ROUTES.includes(route) && !state.user?.appwriteId && !canAccessAdmin) ? 'login' : route;
    const nextProgress = {
      ...state.progress,
      visitedAnalytics: state.progress.visitedAnalytics || targetRoute === 'statistics'
    };
    return {
      ...state,
      route: targetRoute,
      progress: nextProgress
    };
  });
}

export function updateProfile(userData) {
  appStore.update((state) => {
    const nextState = {
      ...state,
      user: {
        ...state.user,
        ...userData
      }
    };
    triggerCloudSync(nextState);
    return nextState;
  });
}

let realtimeUnsubscribe = null;

export async function checkAndSyncAuth() {
  const currentUser = await getCurrentUser();
  if (!currentUser || !currentUser.email) {
    if (currentUser && !currentUser.email) {
      await logoutUser();
    }
    return null;
  }

  const userLocalState = loadState(currentUser.$id);
  const avatarUrl = userLocalState.user?.avatarUrl || await getUserAvatarUrl(currentUser);
  appStore.update((state) => ({
    ...userLocalState,
    route: state.route,
    user: {
      ...userLocalState.user,
      appwriteId: currentUser.$id,
      email: currentUser.email,
      name: currentUser.name || userLocalState.user.name,
      avatarUrl: avatarUrl || userLocalState.user?.avatarUrl || null,
      isAnonymous: false
    }
  }));

    // Setup Realtime WebSocket Listener if not active
    if (!realtimeUnsubscribe) {
      try {
        realtimeUnsubscribe = subscribeToDatabaseChanges(currentUser.$id, (response) => {
          const payload = response.payload;
          if (!payload) return;
          appStore.update((state) => {
            const nextState = { ...state };
            if (payload.water !== undefined || payload.completedBreaksToday !== undefined) {
              nextState.progress = {
                ...nextState.progress,
                water: payload.water ?? nextState.progress.water,
                completedBreaksToday: payload.completedBreaksToday ?? nextState.progress.completedBreaksToday,
                score: payload.score ?? nextState.progress.score,
                streak: payload.streak ?? nextState.progress.streak
              };
            }
            return nextState;
          });
        });
      } catch (subErr) {
        console.warn("[Appwrite Realtime] Subscription error:", subErr);
      }
    }

    try {
      const todayStr = getLocalDateString();

      const [remoteProgress, remoteStats, remoteSettings, remoteProfile, remoteDailyLogsList, remoteAchievements] = await Promise.all([
        databases.getDocument(DATABASE_ID, COLLECTION_PROGRESS_ID, currentUser.$id).catch(() => null),
        databases.getDocument(DATABASE_ID, COLLECTION_STATISTICS_ID, currentUser.$id).catch(() => null),
        databases.getDocument(DATABASE_ID, COLLECTION_SETTINGS_ID, currentUser.$id).catch(() => null),
        databases.getDocument(DATABASE_ID, COLLECTION_PROFILES_ID, currentUser.$id).catch(() => null),
        databases.listDocuments(DATABASE_ID, COLLECTION_DAILY_LOGS_ID, [Query.equal('userId', currentUser.$id), Query.limit(30)]).catch(() => null),
        databases.listDocuments(DATABASE_ID, COLLECTION_ACHIEVEMENTS_ID, [Query.equal('userId', currentUser.$id)]).catch(() => null)
      ]);
      const remoteDailyLog = remoteDailyLogsList?.documents?.find((doc) => doc.date === todayStr) || null;

      appStore.update((state) => {
        let nextState = { ...state };

        // 0. Merge User Progress (from user_progress collection)
        if (remoteProgress) {
          nextState.progress = {
            ...nextState.progress,
            water: remoteProgress.water ?? nextState.progress.water,
            completedBreaksToday: remoteProgress.completedBreaksToday ?? nextState.progress.completedBreaksToday,
            score: remoteProgress.score ?? nextState.progress.score,
            streak: remoteProgress.streak ?? nextState.progress.streak
          };
        }

        // 1. Merge Profile
        if (remoteProfile) {
          const mergedProfile = mergeProfile(
            { ...state.user, updatedAt: state.user.updatedAt || 0 },
            remoteProfile
          );
          nextState.user = {
            ...nextState.user,
            name: mergedProfile.displayName || mergedProfile.name || nextState.user.name,
            occupation: mergedProfile.occupation || nextState.user.occupation,
            language: mergedProfile.language || nextState.user.language
          };
        }

        // 2. Merge Settings
        if (remoteSettings) {
          const mergedSettings = mergeSettings(
            { ...state.settings, updatedAt: state.settings.updatedAt || 0 },
            {
              reminderIntervalMinutes: remoteSettings.reminderInterval,
              notificationsEnabled: remoteSettings.notificationEnabled,
              largeTextEnabled: remoteSettings.largeText,
              highContrastEnabled: remoteSettings.highContrast,
              smartSchedule: {
                weekendMode: remoteSettings.weekendMode ?? state.settings.smartSchedule?.weekendMode ?? false,
                lunchStart: remoteSettings.lunchStart || state.settings.smartSchedule?.lunchStart || '12:00',
                lunchEnd: remoteSettings.lunchEnd || state.settings.smartSchedule?.lunchEnd || '13:00',
                snoozeDuration: state.settings.smartSchedule?.snoozeDuration ?? 15,
                activeMeetingMode: state.settings.smartSchedule?.activeMeetingMode ?? false
              },
              updatedAt: remoteSettings.updatedAt
            }
          );
          nextState.settings = {
            ...nextState.settings,
            ...mergedSettings,
            smartSchedule: {
              ...(nextState.settings.smartSchedule || {}),
              ...(mergedSettings.smartSchedule || {})
            }
          };
        }

        // 3. Merge Statistics
        if (remoteStats) {
          const mergedStats = mergeStatistics(
            {
              totalBreaks: state.progress.totalCompletedBreaks || 0,
              totalWater: state.progress.water || 0,
              totalXP: state.progress.xp || 0,
              level: state.progress.level || 1,
              currentStreak: state.progress.streak || 1,
              longestStreak: state.progress.streak || 1
            },
            remoteStats
          );
          nextState.progress = {
            ...nextState.progress,
            totalCompletedBreaks: mergedStats.totalBreaks,
            xp: mergedStats.totalXP,
            level: mergedStats.level,
            streak: mergedStats.currentStreak
          };
        }

        // 4. Merge Daily Logs
        if (remoteDailyLog) {
          const mergedDaily = mergeDailyLogs(
            {
              breaksCompleted: state.progress.completedBreaksToday || 0,
              breaksSkipped: state.progress.consecutiveSkips || 0,
              stretchMinutes: (state.progress.completedBreaksToday || 0) * 2,
              waterCups: state.progress.water || 0,
              sittingMinutes: 480,
              wellnessScore: state.progress.score || 100,
              xpEarned: state.progress.xp || 0,
              updatedAt: state.progress.updatedAt || 0
            },
            remoteDailyLog
          );
          nextState.progress = {
            ...nextState.progress,
            completedBreaksToday: mergedDaily.breaksCompleted,
            consecutiveSkips: mergedDaily.breaksSkipped,
            water: mergedDaily.waterCups,
            score: mergedDaily.wellnessScore
          };
        }

        // 4b. Rebuild dailyHistory, weekly chart arrays, and reflections from remote daily_logs
        if (remoteDailyLogsList && Array.isArray(remoteDailyLogsList.documents)) {
          const dailyHistory = { ...(nextState.statistics?.dailyHistory || {}) };
          const dailyBreaks = [...(nextState.statistics?.dailyBreaks || [0, 0, 0, 0, 0, 0, 0])];
          const waterIntake = [...(nextState.statistics?.waterIntake || [0, 0, 0, 0, 0, 0, 0])];
          const sittingHours = [...(nextState.statistics?.sittingHours || [0, 0, 0, 0, 0, 0, 0])];
          const reflections = { ...(nextState.progress?.reflections || {}) };

          for (const doc of remoteDailyLogsList.documents) {
            if (!doc?.date) continue;
            const docBreaks = doc.breaksCompleted ?? 0;
            const docWater = doc.waterCups ?? 0;
            const docScore = doc.wellnessScore ?? 100;
            const existing = dailyHistory[doc.date] || {};

            dailyHistory[doc.date] = {
              ...existing,
              date: doc.date,
              breaks: Math.max(existing.breaks || 0, docBreaks),
              water: Math.max(existing.water || 0, docWater),
              score: existing.score ?? docScore
            };

            if ((doc.mood || doc.notes) && !reflections[doc.date]) {
              reflections[doc.date] = {
                mood: doc.mood || '🙂',
                notes: doc.notes || '',
                score: docScore,
                breaks: docBreaks,
                water: docWater
              };
            }

            if (isSameCalendarWeek(doc.date, todayStr)) {
              const dayIdx = getMondayFirstDayIndex(new Date(`${doc.date}T12:00:00`));
              dailyBreaks[dayIdx] = Math.max(dailyBreaks[dayIdx] || 0, docBreaks);
              waterIntake[dayIdx] = Math.max(waterIntake[dayIdx] || 0, docWater);
              if (doc.sittingMinutes) {
                sittingHours[dayIdx] = Math.max(sittingHours[dayIdx] || 0, Math.round((doc.sittingMinutes / 60) * 10) / 10);
              }
            }
          }

          nextState.statistics = {
            ...nextState.statistics,
            dailyHistory,
            dailyBreaks,
            waterIntake,
            sittingHours
          };
          nextState.progress = {
            ...nextState.progress,
            reflections
          };
        }

        // 5. Merge Achievements & sync any local-only badges to Appwrite
        if (remoteAchievements && remoteAchievements.documents) {
          const remoteBadgeIds = remoteAchievements.documents.map((doc) => doc.badgeId);
          remoteBadgeIds.forEach((id) => syncedAchievements.add(id));
          const mergedBadges = mergeAchievements(state.progress.badges || [], remoteBadgeIds);
          for (const badgeId of mergedBadges) {
            if (!syncedAchievements.has(badgeId)) {
              syncedAchievements.add(badgeId);
              syncAchievement(currentUser.$id, badgeId).catch(() => {});
            }
          }
          nextState.progress = {
            ...nextState.progress,
            badges: mergedBadges
          };
        }

        // If first-time user on Appwrite Cloud (remote documents missing), perform initial sync write
        if (!remoteProgress) syncUserProgress(currentUser.$id, nextState.progress).catch(() => {});
        if (!remoteProfile) syncProfile(currentUser.$id, nextState.user).catch(() => {});
        if (!remoteSettings) syncSettings(currentUser.$id, nextState.settings).catch(() => {});
        if (!remoteStats) syncStatistics(currentUser.$id, nextState.statistics).catch(() => {});
        if (!remoteDailyLog) {
          const todayRef = nextState.progress?.reflections?.[todayStr] || {};
          syncDailyLog(currentUser.$id, todayStr, {
            ...nextState.progress,
            mood: todayRef.mood || '🙂',
            notes: todayRef.notes || ''
          }).catch(() => {});
        }

        return nextState;
      });
    } catch (err) {
      console.warn("Could not load cloud documents on startup:", err);
    }

  syncReminderScheduler(latestAppState);
  return currentUser;
}

export async function logoutAppwriteSession() {
  stopScheduler();
  if (realtimeUnsubscribe) {
    try {
      realtimeUnsubscribe();
    } catch (err) {
      console.warn("Error unsubscribing realtime listener during logout:", err);
    }
    realtimeUnsubscribe = null;
  }
  await logoutUser();
  clearQueue();
  syncedAchievements.clear();
  setAdminAuthenticated(false);
  appStore.update((state) => ({
    ...state,
    user: {
      ...DEFAULT_STATE.user,
      name: 'Guest',
      appwriteId: null,
      email: null,
      isAnonymous: false
    },
    progress: {
      ...DEFAULT_STATE.progress,
      lastActiveDate: getLocalDateString()
    },
    statistics: {
      ...DEFAULT_STATE.statistics
    },
    notifications: [...DEFAULT_STATE.notifications],
    route: 'welcome'
  }));
}

export function updateSettings(settingsData) {
  appStore.update((state) => {
    const updatedSettings = {
      ...state.settings,
      ...settingsData,
      smartSchedule: {
        ...(state.settings?.smartSchedule || {}),
        ...(settingsData.smartSchedule || {})
      },
      updatedAt: new Date().toISOString()
    };
    
    const nextState = {
      ...state,
      settings: updatedSettings
    };

    syncReminderScheduler(nextState);
    triggerCloudSync(nextState);
    return nextState;
  });
}

export function updateTheme(theme) {
  appStore.update((state) => ({
    ...state,
    settings: {
      ...state.settings,
      theme
    },
    progress: {
      ...state.progress,
      customizedTheme: true
    }
  }));
}

export function updateSmartSchedule(smartScheduleData) {
  appStore.update((state) => {
    const nextSmartSchedule = {
      ...state.settings.smartSchedule,
      ...smartScheduleData
    };
    
    const nextSettings = {
      ...state.settings,
      smartSchedule: nextSmartSchedule
    };

    const nextState = {
      ...state,
      settings: nextSettings
    };

    syncReminderScheduler(nextState);
    return nextState;
  });
}

export function triggerAlarmRing(title = 'Time to stretch! 🧘', body = 'Your body needs a quick posture refresh. Stand up & reset your energy!') {
  appStore.update((state) => {
    startAlarmRinging(state.settings?.reminderSound || 'zen');
    const newNotif = {
      id: `alarm_${Date.now()}`,
      type: 'break',
      title,
      message: body,
      timestamp: Date.now(),
      icon: 'self_improvement',
      actionRoute: 'break',
      actionLabel: 'Start Stretch',
      unread: true
    };
    return {
      ...state,
      isAlarmRinging: true,
      activeAlarmInfo: { title, body, timestamp: Date.now() },
      notifications: [newNotif, ...(state.notifications || [])].slice(0, 25)
    };
  });
}

export function stopAlarmRing() {
  stopAlarmRinging();
  appStore.update((state) => ({
    ...state,
    isAlarmRinging: false,
    activeAlarmInfo: null
  }));
}

let snoozeTimerIntervalId = null;

export function snoozeAlarm(customMinutes) {
  stopAlarmRing();
  cancelSnooze();

  appStore.update((state) => {
    const minutes = customMinutes || state.settings?.smartSchedule?.snoozeDuration || 15;
    let totalSeconds = minutes * 60;

    snoozeTimerIntervalId = setInterval(() => {
      totalSeconds -= 1;
      appStore.update((s) => ({
        ...s,
        snoozeRemainingSeconds: Math.max(0, totalSeconds)
      }));

      if (totalSeconds <= 0) {
        cancelSnooze();
        triggerAlarmRing("Snooze Alarm Ended 🧘", "Time for your post-snooze stretch break!");
      }
    }, 1000);

    return {
      ...state,
      isAlarmRinging: false,
      activeAlarmInfo: null,
      snoozeRemainingSeconds: totalSeconds
    };
  });
}

export function cancelSnooze() {
  if (snoozeTimerIntervalId) {
    clearInterval(snoozeTimerIntervalId);
    snoozeTimerIntervalId = null;
  }
  appStore.update((state) => ({
    ...state,
    snoozeRemainingSeconds: 0
  }));
}

export function closeAdaptiveModal() {
  appStore.update((state) => ({
    ...state,
    showAdaptiveModal: false
  }));
}

export function snoozeReminder() {
  snoozeAlarm();
}

export function toggleMeetingMode() {
  appStore.update((state) => {
    const nextMeetingMode = !state.settings.smartSchedule.activeMeetingMode;
    const nextState = {
      ...state,
      settings: {
        ...state.settings,
        smartSchedule: {
          ...state.settings.smartSchedule,
          activeMeetingMode: nextMeetingMode
        }
      }
    };
    
    if (nextState.settings.notificationsEnabled) {
      if (nextMeetingMode) {
        stopScheduler();
      } else {
        const interval = getAdaptiveInterval(nextState.settings.reminderIntervalMinutes, nextState.progress.consecutiveSkips);
        if (interval > 0) scheduleStretchReminders(interval, handleScheduledReminderTick);
      }
    }
    
    return nextState;
  });
}

export function skipBreakAction() {
  appStore.update((state) => {
    const nextSkips = (state.progress.consecutiveSkips || 0) + 1;
    const baseInterval = state.settings.reminderIntervalMinutes || 45;
    const nextInterval = getAdaptiveInterval(baseInterval, nextSkips);
    
    if (state.settings.notificationsEnabled) {
      if (nextInterval > 0) {
        scheduleStretchReminders(nextInterval, handleScheduledReminderTick);
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          new Notification("StretchNow Delay", {
            body: `We noticed you're busy! Reminders extended to every ${nextInterval} mins.`,
            icon: "/icon-192.png"
          });
        }
      } else {
        stopScheduler();
        if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted') {
          new Notification("Reminders Paused", {
            body: "Stretch reminders are paused until you log your next stretch session.",
            icon: "/icon-192.png"
          });
        }
      }
    }
    
    const timeline = [...(state.progress.timeline || [])];
    timeline.push({
      time: formatTimelineTime(),
      type: 'skip',
      label: `Reminder Skipped (Skip #${nextSkips})`
    });
    
    const nextState = {
      ...state,
      showAdaptiveModal: nextSkips >= 3,
      progress: {
        ...state.progress,
        consecutiveSkips: nextSkips,
        timeline,
        lastAction: {
          type: 'skip',
          timestamp: Date.now()
        }
      }
    };
    return nextState;
  });
}

export function undoAction() {
  appStore.update((state) => {
    const lastAction = state.progress.lastAction;
    if (!lastAction) return state;
    
    const nextProgress = { ...state.progress };
    const nextStats = { ...state.statistics };
    
    if (lastAction.type === 'water') {
      nextProgress.water = Math.max(0, nextProgress.water - 1);
      const todayIndex = getMondayFirstDayIndex();
      const updatedWater = [...(state.statistics?.waterIntake || [0, 0, 0, 0, 0, 0, 0])];
      updatedWater[todayIndex] = Math.max(0, nextProgress.water);
      nextStats.waterIntake = updatedWater;
    } else if (lastAction.type === 'stretch') {
      nextProgress.completedBreaksToday = Math.max(0, nextProgress.completedBreaksToday - 1);
      nextProgress.totalCompletedBreaks = Math.max(0, (nextProgress.totalCompletedBreaks || 0) - 1);
      nextProgress.score = Math.max(0, nextProgress.score - (lastAction.scoreEarned || 50));
      nextProgress.xp = Math.max(0, nextProgress.xp - (lastAction.scoreEarned || 50));
      
      const todayIndex = getMondayFirstDayIndex();
      const updatedDailyBreaks = [...(state.statistics?.dailyBreaks || [0, 0, 0, 0, 0, 0, 0])];
      updatedDailyBreaks[todayIndex] = Math.max(0, nextProgress.completedBreaksToday);
      nextStats.dailyBreaks = updatedDailyBreaks;

      const updatedProgress = [...(state.statistics?.weeklyProgress || [0, 0, 0, 0, 0, 0, 0])];
      const breakGoal = state.user?.dailyBreakGoal || 6;
      updatedProgress[todayIndex] = Math.min(100, Math.round((nextProgress.completedBreaksToday / breakGoal) * 100));
      nextStats.weeklyProgress = updatedProgress;
    } else if (lastAction.type === 'skip') {
      nextProgress.consecutiveSkips = Math.max(0, nextProgress.consecutiveSkips - 1);
      
      if (state.settings.notificationsEnabled) {
        const baseInterval = state.settings.reminderIntervalMinutes || 45;
        const prevInterval = getAdaptiveInterval(baseInterval, nextProgress.consecutiveSkips);
        if (prevInterval > 0) {
          scheduleStretchReminders(prevInterval, handleScheduledReminderTick);
        } else {
          stopScheduler();
        }
      }
    }
    
    // Remove last matching timeline log
    if (nextProgress.timeline && nextProgress.timeline.length > 0) {
      let lastIdx = -1;
      for (let i = nextProgress.timeline.length - 1; i >= 0; i--) {
        if (nextProgress.timeline[i].type === lastAction.type) {
          lastIdx = i;
          break;
        }
      }
      if (lastIdx !== -1) {
        nextProgress.timeline = nextProgress.timeline.filter((_, idx) => idx !== lastIdx);
      }
    }
    
    nextProgress.lastAction = null;
    
    const nextState = {
      ...state,
      progress: nextProgress,
      statistics: nextStats
    };
    
    triggerCloudSync(nextState);
    return nextState;
  });
}

export function addTimelineEvent(type, label) {
  appStore.update((state) => {
    const timeline = [...(state.progress.timeline || [])];
    timeline.push({
      time: formatTimelineTime(),
      type,
      label
    });
    return {
      ...state,
      progress: {
        ...state.progress,
        timeline
      }
    };
  });
}

export function addReflection(dateStr, reflectionData) {
  appStore.update((state) => {
    const reflections = { ...(state.progress.reflections || {}) };
    reflections[dateStr] = {
      ...reflections[dateStr],
      ...reflectionData
    };
    const nextState = {
      ...state,
      progress: {
        ...state.progress,
        reflections
      }
    };
    triggerCloudSync(nextState);
    const userId = nextState.user?.appwriteId;
    if (userId && dateStr !== getLocalDateString()) {
      syncDailyLog(userId, dateStr, {
        ...nextState.progress,
        ...reflections[dateStr]
      }).catch(() => {});
    }
    return nextState;
  });
}

export function completeTutorialAction() {
  appStore.update((state) => {
    if (state.progress.tutorialCompleted) return state;
    
    const bonusXp = 100;
    let newXp = (state.progress.xp || 0) + bonusXp;
    let newLevel = state.progress.level || 1;
    const xpNeeded = newLevel * 200;
    
    if (newXp >= xpNeeded) {
      newXp -= xpNeeded;
      newLevel += 1;
    }
    
    const timeline = [...(state.progress.timeline || [])];
    timeline.push({
      time: formatTimelineTime(),
      type: 'tutorial',
      label: 'Onboarding Checklist Completed! 🎉 (+100 XP)'
    });
    
    return {
      ...state,
      progress: {
        ...state.progress,
        tutorialCompleted: true,
        xp: newXp,
        level: newLevel,
        timeline
      }
    };
  });
}

export function importBackupAction(backupData) {
  appStore.update((state) => {
    const nextState = {
      ...state,
      user: { ...state.user, ...(backupData.user || {}) },
      settings: { ...state.settings, ...(backupData.settings || {}) },
      progress: { ...state.progress, ...(backupData.progress || {}) },
      statistics: { ...state.statistics, ...(backupData.statistics || {}) }
    };
    
    if (nextState.settings.notificationsEnabled) {
      const interval = getAdaptiveInterval(nextState.settings.reminderIntervalMinutes, nextState.progress.consecutiveSkips);
      if (interval > 0) {
        scheduleStretchReminders(interval, handleScheduledReminderTick);
      } else {
        stopScheduler();
      }
    } else {
      stopScheduler();
    }
    
    return nextState;
  });
}

export function incrementWater() {
  appStore.update((state) => {
    const newWater = state.progress.water + 1;
    const currentBadges = [...(state.progress.badges || [])];
    const addedNotifs = [];
    
    if (newWater >= (state.user.dailyWaterGoal || 8) && !currentBadges.includes('water-goal')) {
      currentBadges.push('water-goal');
      addedNotifs.push({
        id: `water_${Date.now()}`,
        type: 'hydration',
        title: 'Hydration Goal Reached! 💧',
        message: `Great habit! You reached your daily goal of ${state.user.dailyWaterGoal || 8} cups of water.`,
        timestamp: Date.now(),
        icon: 'water_drop',
        actionRoute: 'home',
        actionLabel: 'View Dashboard',
        unread: true
      });
    }
    
    const timeline = [...(state.progress.timeline || [])];
    timeline.push({
      time: formatTimelineTime(),
      type: 'water',
      label: 'Logged +1 water cup'
    });
    
    const todayIndex = getMondayFirstDayIndex();
    const updatedWaterIntake = [...(state.statistics?.waterIntake || [0, 0, 0, 0, 0, 0, 0])];
    updatedWaterIntake[todayIndex] = newWater;

    const nextProgress = {
      ...state.progress,
      water: newWater,
      todayStarted: true,
      workdayStartedAt: state.progress.workdayStartedAt || new Date().toISOString(),
      badges: currentBadges,
      timeline,
      lastAction: {
        type: 'water',
        timestamp: Date.now()
      }
    };

    const nextStats = {
      ...state.statistics,
      waterIntake: updatedWaterIntake,
      dailyHistory: updateDailyHistory(state.statistics, nextProgress, state.user)
    };

    const nextState = {
      ...state,
      progress: nextProgress,
      statistics: nextStats,
      notifications: addedNotifs.length > 0 ? [...addedNotifs, ...(state.notifications || [])].slice(0, 25) : state.notifications
    };
    triggerCloudSync(nextState);
    return nextState;
  });
}

export function completeBreak(scoreEarned = 50) {
  appStore.update((state) => {
    const todayIndex = getMondayFirstDayIndex();
    const nextBreaksCompleted = (state.progress.completedBreaksToday || 0) + 1;
    const updatedDailyBreaks = [...(state.statistics?.dailyBreaks || [0, 0, 0, 0, 0, 0, 0])];
    updatedDailyBreaks[todayIndex] = nextBreaksCompleted;

    const breakGoal = state.user?.dailyBreakGoal || 6;
    const updatedWeeklyProgress = [...(state.statistics?.weeklyProgress || [0, 0, 0, 0, 0, 0, 0])];
    updatedWeeklyProgress[todayIndex] = Math.min(100, Math.round((nextBreaksCompleted / breakGoal) * 100));
    
    const totalBreaks = (state.progress.totalCompletedBreaks || 0) + 1;
    
    const xpGained = scoreEarned;
    let newXp = (state.progress.xp || 0) + xpGained;
    let newLevel = state.progress.level || 1;
    const xpNeededForNextLevel = newLevel * 200;
    
    let leveledUp = false;
    if (newXp >= xpNeededForNextLevel) {
      newXp -= xpNeededForNextLevel;
      newLevel += 1;
      leveledUp = true;
    }
    
    // Restore scheduling to normal base interval since break is completed
    if (state.settings.notificationsEnabled) {
      scheduleStretchReminders(state.settings.reminderIntervalMinutes || 45, handleScheduledReminderTick);
    }
    
    const timeline = [...(state.progress.timeline || [])];
    timeline.push({
      time: formatTimelineTime(),
      type: 'stretch',
      label: 'Completed Posture stretch break'
    });
    
    const currentBadges = [...(state.progress.badges || [])];
    const currentHour = new Date().getHours();
    
    if (currentHour < 10 && !currentBadges.includes('early-stretch')) {
      currentBadges.push('early-stretch');
    }
    if (currentHour >= 18 && !currentBadges.includes('night-stretch')) {
      currentBadges.push('night-stretch');
    }
    
    if (totalBreaks >= 10 && !currentBadges.includes('stretches-10')) {
      currentBadges.push('stretches-10');
    }
    if (totalBreaks >= 100 && !currentBadges.includes('stretches-100')) {
      currentBadges.push('stretches-100');
    }
    
    const currentStreak = state.progress.streak || 1;
    if (currentStreak >= 7 && !currentBadges.includes('streak-7')) {
      currentBadges.push('streak-7');
    }
    if (currentStreak >= 30 && !currentBadges.includes('streak-30')) {
      currentBadges.push('streak-30');
    }
    
    const addedNotifs = [];

    if (leveledUp) {
      console.log('Leveled up to Level', newLevel);
      addedNotifs.push({
        id: `lvl_${Date.now()}`,
        type: 'badge',
        title: `Level Up! Level ${newLevel} 🎉`,
        message: `Congratulations! You leveled up to Level ${newLevel} by completing your stretch break!`,
        timestamp: Date.now(),
        icon: 'military_tech',
        actionRoute: 'statistics',
        actionLabel: 'View Badges',
        unread: true
      });
    }

    if (nextBreaksCompleted >= (state.user.dailyBreakGoal || 6) && state.progress.completedBreaksToday < (state.user.dailyBreakGoal || 6)) {
      addedNotifs.push({
        id: `break_goal_${Date.now()}`,
        type: 'badge',
        title: 'Daily Break Goal Achieved! 🎯',
        message: `You completed ${nextBreaksCompleted} breaks today, hitting your daily goal! Keep your body mobile.`,
        timestamp: Date.now(),
        icon: 'verified',
        actionRoute: 'statistics',
        actionLabel: 'View Stats',
        unread: true
      });
    }
    
    const nextProgress = {
      ...state.progress,
      completedBreaksToday: nextBreaksCompleted,
      totalCompletedBreaks: totalBreaks,
      score: state.progress.score + scoreEarned,
      xp: newXp,
      level: newLevel,
      todayStarted: true,
      workdayStartedAt: state.progress.workdayStartedAt || new Date().toISOString(),
      badges: currentBadges,
      consecutiveSkips: 0, // Reset skips
      lastBreakTime: Date.now(), // Update break time
      timeline,
      lastAction: {
        type: 'stretch',
        timestamp: Date.now(),
        scoreEarned
      }
    };

    const nextStats = {
      ...state.statistics,
      dailyBreaks: updatedDailyBreaks,
      weeklyProgress: updatedWeeklyProgress,
      dailyHistory: updateDailyHistory(state.statistics, nextProgress, state.user)
    };

    const nextState = {
      ...state,
      progress: nextProgress,
      statistics: nextStats,
      notifications: addedNotifs.length > 0 ? [...addedNotifs, ...(state.notifications || [])].slice(0, 25) : state.notifications
    };

    triggerCloudSync(nextState);
    return nextState;
  });
}

export function resetAppState() {
  appStore.update((state) => {
    const userId = state.user?.appwriteId || null;
    const reset = clearStorageState(userId);
    if (!userId) return reset;
    return {
      ...reset,
      user: {
        ...reset.user,
        appwriteId: state.user.appwriteId,
        email: state.user.email,
        name: state.user.name,
        isAnonymous: false
      }
    };
  });
}

export function addNotification({ type = 'break', title, message, actionRoute = null, actionLabel = null, icon = 'notifications' }) {
  appStore.update((state) => {
    const newNotif = {
      id: `notif_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      type,
      title,
      message,
      timestamp: Date.now(),
      icon,
      actionRoute,
      actionLabel,
      unread: true
    };
    return {
      ...state,
      notifications: [newNotif, ...(state.notifications || [])].slice(0, 25)
    };
  });
}

export function markNotificationAsRead(id) {
  appStore.update((state) => ({
    ...state,
    notifications: (state.notifications || []).map((n) => (n.id === id ? { ...n, unread: false } : n))
  }));
}

export function markAllNotificationsAsRead() {
  appStore.update((state) => ({
    ...state,
    notifications: (state.notifications || []).map((n) => ({ ...n, unread: false }))
  }));
}

export function removeNotification(id) {
  appStore.update((state) => ({
    ...state,
    notifications: (state.notifications || []).filter((n) => n.id !== id)
  }));
}

export function clearAllNotifications() {
  appStore.update((state) => ({
    ...state,
    notifications: []
  }));
}

// ── Workday Targets & Session Tracking ──

function updateDailyHistory(statistics, progress, user) {
  const todayStr = getLocalDateString();
  const history = { ...(statistics?.dailyHistory || {}) };
  history[todayStr] = {
    date: todayStr,
    breaks: progress.completedBreaksToday || 0,
    breakGoal: user.dailyBreakGoal || 6,
    water: progress.water || 0,
    waterGoal: user.dailyWaterGoal || 8,
    score: progress.score || 100,
    streak: progress.streak || 1,
    todayStarted: !!progress.todayStarted,
    workdayStartedAt: progress.workdayStartedAt || null,
    todayEnded: !!progress.todayEnded,
    workdayEndedAt: progress.workdayEndedAt || null,
    timeline: [...(progress.timeline || [])]
  };
  return history;
}

export function startTodayAction() {
  appStore.update((state) => {
    const now = new Date();
    const timeStr = formatTimelineTime(now);
    const timeline = [...(state.progress.timeline || [])];
    timeline.push({
      time: timeStr,
      type: 'start',
      label: 'Workday started! Daily targets activated 🎯'
    });

    const nextProgress = {
      ...state.progress,
      todayStarted: true,
      todayEnded: false,
      workdayStartedAt: now.toISOString(),
      timeline
    };

    const nextStats = {
      ...state.statistics,
      dailyHistory: updateDailyHistory(state.statistics, nextProgress, state.user)
    };

    if (state.settings?.notificationsEnabled) {
      scheduleStretchReminders(state.settings.reminderIntervalMinutes || 45, handleScheduledReminderTick);
    }

    const nextState = {
      ...state,
      progress: nextProgress,
      statistics: nextStats
    };

    triggerCloudSync(nextState);
    return nextState;
  });
}

export function endTodayAction() {
  appStore.update((state) => {
    const now = new Date();
    const timeStr = formatTimelineTime(now);
    const timeline = [...(state.progress.timeline || [])];
    timeline.push({
      time: timeStr,
      type: 'end',
      label: 'Workday ended. Great effort today! 👏'
    });

    const nextProgress = {
      ...state.progress,
      todayEnded: true,
      workdayEndedAt: now.toISOString(),
      timeline
    };

    const nextStats = {
      ...state.statistics,
      dailyHistory: updateDailyHistory(state.statistics, nextProgress, state.user)
    };

    stopScheduler();

    const nextState = {
      ...state,
      progress: nextProgress,
      statistics: nextStats
    };

    triggerCloudSync(nextState);
    return nextState;
  });
}



