<script>
  import Card from '../components/Card.svelte';
  import Button from '../components/Button.svelte';
  import BadgesList from '../components/BadgesList.svelte';
  import { appStore, updateProfile, navigateTo } from '../stores/app.js';
  import { showToast } from '../stores/toast.js';
  import { calculateBreakGoalPercentage, calculateWaterPercentage } from '../utils/wellness.js';

  $: user = $appStore.user || {};
  $: progress = $appStore.progress || {};
  $: breakGoal = user.dailyBreakGoal || 6;
  $: waterGoal = user.dailyWaterGoal || 8;
  $: breakPercent = calculateBreakGoalPercentage(progress.completedBreaksToday || 0, breakGoal);
  $: waterPercent = calculateWaterPercentage(progress.water || 0, waterGoal);

  function adjustBreakGoal(delta) {
    const next = Math.max(1, Math.min(20, breakGoal + delta));
    updateProfile({ dailyBreakGoal: next });
    showToast({ message: `Daily break goal updated to ${next}`, icon: 'flag', type: 'success', duration: 2200 });
  }

  function adjustWaterGoal(delta) {
    const next = Math.max(1, Math.min(20, waterGoal + delta));
    updateProfile({ dailyWaterGoal: next });
    showToast({ message: `Daily water goal updated to ${next} cups`, icon: 'water_drop', type: 'info', duration: 2200 });
  }
</script>

<div class="goals-screen animate-fade-in">
  <div class="header">
    <h1 class="title">Daily Goals &amp; Milestones</h1>
    <p class="subtitle">Adjust your daily posture and hydration targets and track unlocked badges.</p>
  </div>

  <div class="goals-grid">
    <!-- Daily Stretch Breaks Goal -->
    <Card padding="lg">
      <div class="goal-card">
        <div class="goal-top">
          <div class="goal-icon-wrap primary">
            <span class="material-symbols-outlined">self_improvement</span>
          </div>
          <div class="goal-meta">
            <h3>Daily Stretch Breaks</h3>
            <p>{progress.completedBreaksToday || 0} of {breakGoal} completed today ({breakPercent}%)</p>
          </div>
        </div>

        <div class="progress-track">
          <div class="progress-fill primary" style="width: {breakPercent}%"></div>
        </div>

        <div class="stepper-row">
          <span class="stepper-label">Target Breaks / Day</span>
          <div class="stepper-controls">
            <button type="button" class="step-btn" on:click={() => adjustBreakGoal(-1)} aria-label="Decrease break goal">−</button>
            <span class="step-val">{breakGoal}</span>
            <button type="button" class="step-btn" on:click={() => adjustBreakGoal(1)} aria-label="Increase break goal">+</button>
          </div>
        </div>
      </div>
    </Card>

    <!-- Daily Water Goal -->
    <Card padding="lg">
      <div class="goal-card">
        <div class="goal-top">
          <div class="goal-icon-wrap calm">
            <span class="material-symbols-outlined">water_drop</span>
          </div>
          <div class="goal-meta">
            <h3>Daily Hydration</h3>
            <p>{progress.water || 0} of {waterGoal} cups logged today ({waterPercent}%)</p>
          </div>
        </div>

        <div class="progress-track">
          <div class="progress-fill calm" style="width: {waterPercent}%"></div>
        </div>

        <div class="stepper-row">
          <span class="stepper-label">Target Cups / Day</span>
          <div class="stepper-controls">
            <button type="button" class="step-btn" on:click={() => adjustWaterGoal(-1)} aria-label="Decrease water goal">−</button>
            <span class="step-val">{waterGoal}</span>
            <button type="button" class="step-btn" on:click={() => adjustWaterGoal(1)} aria-label="Increase water goal">+</button>
          </div>
        </div>
      </div>
    </Card>
  </div>

  <div class="goals-actions">
    <Button variant="primary" size="md" icon="play_arrow" onclick={() => navigateTo('break')}>
      Start a Stretch Break
    </Button>
    <Button variant="outline" size="md" icon="insights" onclick={() => navigateTo('statistics')}>
      View Full Analytics
    </Button>
  </div>

  <Card padding="lg">
    <BadgesList />
  </Card>
</div>

<style>
  .goals-screen {
    display: flex;
    flex-direction: column;
    gap: 20px;
    padding: 20px 16px 100px;
    max-width: 1120px;
    margin: 0 auto;
    width: 100%;
    box-sizing: border-box;
  }

  @media (min-width: 1024px) {
    .goals-screen {
      padding: 28px 32px;
    }
  }

  .header {
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .title {
    margin: 0;
    font-size: 1.6rem;
    font-weight: 800;
    color: var(--text-heading);
  }

  .subtitle {
    margin: 0;
    font-size: 0.92rem;
    color: var(--text-muted);
  }

  .goals-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 16px;
  }

  @media (min-width: 768px) {
    .goals-grid {
      grid-template-columns: 1fr 1fr;
    }
  }

  .goal-card {
    display: flex;
    flex-direction: column;
    gap: 16px;
  }

  .goal-top {
    display: flex;
    align-items: center;
    gap: 14px;
  }

  .goal-icon-wrap {
    width: 46px;
    height: 46px;
    border-radius: 14px;
    display: flex;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
  }

  .goal-icon-wrap.primary {
    background: var(--primary-light);
    color: var(--primary);
  }

  .goal-icon-wrap.calm {
    background: var(--color-calm-light);
    color: var(--color-calm);
  }

  .goal-meta h3 {
    margin: 0 0 2px;
    font-size: 1.05rem;
    color: var(--text-heading);
  }

  .goal-meta p {
    margin: 0;
    font-size: 0.85rem;
    color: var(--text-muted);
  }

  .progress-track {
    height: 10px;
    border-radius: 999px;
    background: var(--surface-2);
    overflow: hidden;
  }

  .progress-fill {
    height: 100%;
    border-radius: 999px;
    transition: width 0.35s ease;
  }

  .progress-fill.primary {
    background: var(--primary);
  }

  .progress-fill.calm {
    background: var(--color-calm);
  }

  .stepper-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12px;
    padding-top: 6px;
    border-top: 1px solid var(--border-card);
  }

  .stepper-label {
    font-size: 0.88rem;
    font-weight: 700;
    color: var(--text-heading);
  }

  .stepper-controls {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .step-btn {
    width: 34px !important;
    height: 34px !important;
    border-radius: 10px !important;
    border: 1px solid var(--border-card) !important;
    background: var(--surface-2) !important;
    color: var(--text-heading) !important;
    font-size: 1.1rem !important;
    font-weight: 800 !important;
    display: inline-flex !important;
    align-items: center !important;
    justify-content: center !important;
    cursor: pointer !important;
    padding: 0 !important;
    margin: 0 !important;
  }

  .step-btn:hover {
    border-color: var(--primary) !important;
    color: var(--primary) !important;
  }

  .step-val {
    min-width: 28px;
    text-align: center;
    font-weight: 800;
    font-size: 1rem;
    color: var(--text-heading);
  }

  .goals-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 12px;
  }
</style>
