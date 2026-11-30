import { getMondayFirstDayIndex } from '../utils/date.js';
import { calculateSittingHoursForDay } from '../utils/sitting.js';
import { generateAIResponse } from './aiProvider.js';

/**
 * Generate AI-powered personalized posture and stretch recommendations.
 * Uses the multi-provider AI pool (with automatic failover) and falls back to local heuristics.
 */
export async function getAICoachAdvice(progress, user, statistics) {
  const breaksCompleted = progress.completedBreaksToday || 0;
  const dailyBreakGoal = user.dailyBreakGoal || 6;
  const streak = progress.streak || 1;
  const waterCount = progress.water || 0;
  const dailyWaterGoal = user.dailyWaterGoal || 8;
  const occupation = user.occupation || 'Desk Worker';

  // Get current day's sitting hours
  const todayIndex = getMondayFirstDayIndex();
  const todaySittingHours = (statistics?.sittingHours && statistics.sittingHours[todayIndex] !== undefined && statistics.sittingHours[todayIndex] > 0)
    ? statistics.sittingHours[todayIndex]
    : calculateSittingHoursForDay(user, todayIndex, breaksCompleted, todayIndex);

  try {
    const prompt = `Give a 1-sentence posture recommendation for a ${occupation} who completed ${breaksCompleted}/${dailyBreakGoal} breaks, drank ${waterCount}/${dailyWaterGoal} cups of water, sat for ${todaySittingHours} hours, and has a ${streak}-day streak. Keep it under 20 words.`;
    const answer = await generateAIResponse(
      prompt,
      'You are a concise physical therapist AI coach. Reply with one practical sentence under 20 words.'
    );
    if (answer && !answer.startsWith('💡 **Desk Wellness Tip**')) {
      return answer;
    }
  } catch (error) {
    console.warn("AI Coach API error, using smart local heuristics:", error);
  }

  // Smart Heuristic Engine (Highly specific and custom)
  if (todaySittingHours > 8) {
    return `You've been desk-bound for ${todaySittingHours} hours. Start a Seated Figure-4 stretch to release hip pressure and avoid sciatica.`;
  }
  if (breaksCompleted === 0) {
    return `No breaks taken yet today, ${user.name || 'Friend'}. Take a 2-minute posture break to release upper trapezius stiffness!`;
  }
  if (waterCount < dailyWaterGoal / 2) {
    return `Hydration helps keep joint tissues lubricated. Have a cup of water and do a quick wrist extension right now.`;
  }
  if (breaksCompleted < dailyBreakGoal) {
    return `You're at ${breaksCompleted}/${dailyBreakGoal} daily breaks. A 30-second shoulder roll will relieve tension in your rhomboids.`;
  }
  if (streak >= 5) {
    return `Excellent ${streak}-day streak! Keep up the posture habits by doing a Seated Spinal Twist before logging off.`;
  }

  return `Great job maintaining focus today! Keep sitting tall and remember to relax your shoulders away from your ears.`;
}
