<script>
  import Button from '../components/Button.svelte';
  import { navigateTo } from '../stores/app.js';

  const features = [
    {
      icon: 'timer',
      tone: 'primary',
      title: '2-Min Guided Breaks',
      desc: 'Three equipment-free desk poses with procedural animations, gentle chimes, and ambient soundscapes.'
    },
    {
      icon: 'schedule',
      tone: 'amber',
      title: 'Smart Work Schedule',
      desc: 'Respects your work hours, lunch pause, weekends, and Meeting Mode (DND) with adaptive intervals.'
    },
    {
      icon: 'water_drop',
      tone: 'calm',
      title: 'Hydration & Streaks',
      desc: 'Log daily water intake, earn +50 XP per break, level up, and unlock posture achievement badges.'
    },
    {
      icon: 'smart_toy',
      tone: 'ai',
      title: 'AI Ergonomics Coach',
      desc: 'Get personalized posture tips and break recommendations tailored to your daily sedentary trends.'
    },
    {
      icon: 'insights',
      tone: 'success',
      title: 'Wellness Analytics',
      desc: 'Track weekly break consistency, daily wellness scores, and export print-ready PDF reports.'
    },
    {
      icon: 'cloud_sync',
      tone: 'primary',
      title: 'Account Cloud Sync',
      desc: 'Your streaks, preferences, and progress stay isolated to your account and synced across devices.'
    }
  ];

  const steps = [
    {
      num: '01',
      title: 'Sign Up in Seconds',
      desc: 'Continue with Gmail or create an account with email to keep your wellness data private and synced.'
    },
    {
      num: '02',
      title: 'Set Your Workday',
      desc: 'Pick your active hours, reminder interval, and daily stretch & hydration goals.'
    },
    {
      num: '03',
      title: 'Stretch & Build Streaks',
      desc: 'Follow 2-minute guided desk routines whenever reminded and watch your posture score climb.'
    }
  ];

  /** @param {string} id */
  function scrollToSection(id) {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }
</script>

<div class="landing-page animate-fade-in">
  <!-- Sticky Top Navbar -->
  <header class="landing-nav">
    <div class="nav-inner">
      <button type="button" class="brand" on:click={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
        <img src="/icon-192.png" alt="StretchNow Logo" class="brand-logo" />
        <span class="brand-name">StretchNow</span>
      </button>

      <nav class="nav-links" aria-label="Landing sections">
        <button type="button" class="nav-link" on:click={() => scrollToSection('features')}>Features</button>
        <button type="button" class="nav-link" on:click={() => scrollToSection('how-it-works')}>How It Works</button>
      </nav>

      <div class="nav-actions">
        <button type="button" class="login-ghost-btn" on:click={() => navigateTo('login')}>
          Log In
        </button>
        <button type="button" class="signup-top-btn" on:click={() => navigateTo('login')}>
          <span>Sign Up</span>
          <span class="material-symbols-outlined btn-arrow">arrow_forward</span>
        </button>
      </div>
    </div>
  </header>

  <!-- Hero Section -->
  <section class="hero-section">
    <div class="hero-copy">
      <div class="eyebrow-pill">
        <span class="material-symbols-outlined pill-icon">verified</span>
        <span>Built for Desk Workers &amp; Developers</span>
      </div>

      <h1 class="hero-title">
        Transform your <span class="gradient-text">workday posture</span> in 2 minutes.
      </h1>

      <p class="hero-subtitle">
        Combat neck stiffness, screen fatigue, and long sitting hours with smart break reminders,
        guided desk stretches, hydration tracking, and cloud-synced wellness analytics.
      </p>

      <div class="hero-ctas">
        <Button variant="primary" size="lg" icon="rocket_launch" onclick={() => navigateTo('login')}>
          Get Started Free
        </Button>
        <button type="button" class="secondary-cta" on:click={() => scrollToSection('features')}>
          <span>Explore Features</span>
          <span class="material-symbols-outlined">expand_more</span>
        </button>
      </div>

      <div class="hero-metrics">
        <div class="metric-item">
          <strong>2 Min</strong>
          <span>Guided breaks</span>
        </div>
        <div class="metric-divider"></div>
        <div class="metric-item">
          <strong>+50 XP</strong>
          <span>Per stretch session</span>
        </div>
        <div class="metric-divider"></div>
        <div class="metric-item">
          <strong>100%</strong>
          <span>Equipment-free</span>
        </div>
      </div>
    </div>

    <!-- Hero Visual Preview Card -->
    <div class="hero-visual">
      <div class="glow-orb orb-1"></div>
      <div class="glow-orb orb-2"></div>

      <div class="preview-card">
        <div class="preview-header">
          <div class="preview-badge">
            <span class="dot-live"></span>
            <span>Daily Wellness</span>
          </div>
          <span class="preview-xp">+50 XP Ready</span>
        </div>

        <div class="preview-score-row">
          <div class="score-ring">
            <span class="score-value">92</span>
            <span class="score-label">Score</span>
          </div>
          <div class="score-details">
            <h3>Neck &amp; Shoulder Reset</h3>
            <p>3 poses • 40s each • Ambient chimes</p>
            <div class="progress-track">
              <div class="progress-fill"></div>
            </div>
            <span class="progress-caption">4 of 6 daily breaks completed</span>
          </div>
        </div>

        <div class="preview-stats-grid">
          <div class="mini-stat">
            <span class="material-symbols-outlined mini-icon streak">local_fire_department</span>
            <div>
              <strong>7 Days</strong>
              <span>Active Streak</span>
            </div>
          </div>
          <div class="mini-stat">
            <span class="material-symbols-outlined mini-icon water">water_drop</span>
            <div>
              <strong>6 / 8</strong>
              <span>Cups Today</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  </section>

  <!-- Features Grid -->
  <section id="features" class="section-block">
    <div class="section-header">
      <span class="section-tag">Features</span>
      <h2>Everything you need for a healthier desk routine</h2>
      <p>Designed to keep you moving without interrupting your deep work.</p>
    </div>

    <div class="features-grid">
      {#each features as feat}
        <article class="feature-card">
          <div class="feat-icon-box tone-{feat.tone}">
            <span class="material-symbols-outlined">{feat.icon}</span>
          </div>
          <h3>{feat.title}</h3>
          <p>{feat.desc}</p>
        </article>
      {/each}
    </div>
  </section>

  <!-- How It Works -->
  <section id="how-it-works" class="section-block">
    <div class="section-header">
      <span class="section-tag">How It Works</span>
      <h2>Start feeling better in three simple steps</h2>
    </div>

    <div class="steps-grid">
      {#each steps as step}
        <div class="step-card">
          <span class="step-num">{step.num}</span>
          <h3>{step.title}</h3>
          <p>{step.desc}</p>
        </div>
      {/each}
    </div>
  </section>

  <!-- Bottom CTA -->
  <section class="cta-banner">
    <div class="cta-banner-inner">
      <h2>Ready to fix your desk posture?</h2>
      <p>Create your free account to unlock guided breaks, streaks, and cross-device sync.</p>
      <Button variant="primary" size="lg" icon="person_add" onclick={() => navigateTo('login')}>
        Sign Up Now
      </Button>
    </div>
  </section>

  <footer class="landing-footer">
    <span>© {new Date().getFullYear()} StretchNow • Desk Wellness Companion</span>
  </footer>
</div>

<style>
  .landing-page {
    min-height: 100vh;
    width: 100%;
    background: var(--bg-gradient, transparent);
    color: var(--text-main);
    display: flex;
    flex-direction: column;
  }

  /* Sticky Navbar */
  .landing-nav {
    position: sticky;
    top: 0;
    z-index: 50;
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    background: var(--surface-elevated);
    border-bottom: 1px solid var(--border-card);
  }

  .nav-inner {
    max-width: 1160px;
    margin: 0 auto;
    padding: 14px 20px;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 16px;
  }

  .brand {
    display: flex;
    align-items: center;
    gap: 10px;
    background: none;
    border: none;
    padding: 0;
    cursor: pointer;
    color: var(--text-heading);
  }

  .brand-logo {
    width: 34px;
    height: 34px;
    border-radius: 10px;
    object-fit: cover;
    box-shadow: var(--shadow-sm);
  }

  .brand-name {
    font-family: var(--font-heading);
    font-size: 1.2rem;
    font-weight: 800;
    letter-spacing: -0.02em;
  }

  .nav-links {
    display: none;
    align-items: center;
    gap: 24px;
  }

  @media (min-width: 768px) {
    .nav-links {
      display: flex;
    }
  }

  .nav-link {
    background: none;
    border: none;
    padding: 6px 4px;
    font-size: 0.92rem;
    font-weight: 600;
    color: var(--text-muted);
    cursor: pointer;
    transition: color 0.2s;
  }

  .nav-link:hover {
    color: var(--primary);
  }

  .nav-actions {
    display: flex;
    align-items: center;
    gap: 10px;
  }

  .login-ghost-btn {
    background: transparent;
    border: 1px solid transparent;
    color: var(--text-heading);
    font-size: 0.9rem;
    font-weight: 600;
    padding: 8px 14px;
    border-radius: 999px;
    cursor: pointer;
    transition: background 0.2s, color 0.2s;
  }

  .login-ghost-btn:hover {
    background: var(--primary-light);
    color: var(--primary);
  }

  .signup-top-btn {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    background: linear-gradient(135deg, var(--primary) 0%, #8b5cf6 100%);
    color: #ffffff;
    border: none;
    padding: 9px 18px;
    border-radius: 999px;
    font-size: 0.9rem;
    font-weight: 700;
    cursor: pointer;
    box-shadow: 0 6px 18px rgba(99, 102, 241, 0.28);
    transition: transform 0.2s, box-shadow 0.2s;
  }

  .signup-top-btn:hover {
    transform: translateY(-1px);
    box-shadow: 0 10px 24px rgba(99, 102, 241, 0.36);
  }

  .btn-arrow {
    font-size: 18px;
  }

  /* Hero */
  .hero-section {
    max-width: 1160px;
    width: 100%;
    margin: 0 auto;
    padding: 48px 20px 40px;
    display: grid;
    grid-template-columns: 1fr;
    gap: 40px;
    align-items: center;
    box-sizing: border-box;
  }

  @media (min-width: 960px) {
    .hero-section {
      grid-template-columns: 1.15fr 0.85fr;
      padding: 72px 24px 56px;
      gap: 48px;
    }
  }

  .eyebrow-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 6px 14px;
    border-radius: 999px;
    background: var(--primary-light);
    color: var(--primary);
    font-size: 0.82rem;
    font-weight: 700;
    margin-bottom: 18px;
  }

  .pill-icon {
    font-size: 16px;
  }

  .hero-title {
    font-family: var(--font-heading);
    font-size: clamp(2.1rem, 4.5vw, 3.4rem);
    line-height: 1.12;
    font-weight: 800;
    letter-spacing: -0.03em;
    color: var(--text-heading);
    margin: 0 0 18px;
  }

  .gradient-text {
    background: linear-gradient(135deg, var(--primary) 0%, #0284c7 55%, #10b981 100%);
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    background-clip: text;
  }

  .hero-subtitle {
    font-size: 1.05rem;
    line-height: 1.65;
    color: var(--text-muted);
    margin: 0 0 28px;
    max-width: 560px;
  }

  .hero-ctas {
    display: flex;
    flex-wrap: wrap;
    align-items: center;
    gap: 14px;
    margin-bottom: 32px;
  }

  .secondary-cta {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    padding: 13px 20px;
    border-radius: var(--radius-md);
    border: 1px solid var(--border-card);
    background: var(--bg-card);
    color: var(--text-heading);
    font-size: 0.95rem;
    font-weight: 600;
    cursor: pointer;
    transition: border-color 0.2s, transform 0.2s;
  }

  .secondary-cta:hover {
    border-color: var(--primary);
    transform: translateY(-1px);
  }

  .hero-metrics {
    display: flex;
    align-items: center;
    gap: 20px;
    flex-wrap: wrap;
  }

  .metric-item {
    display: flex;
    flex-direction: column;
    gap: 2px;
  }

  .metric-item strong {
    font-family: var(--font-heading);
    font-size: 1.2rem;
    color: var(--text-heading);
  }

  .metric-item span {
    font-size: 0.8rem;
    color: var(--text-muted);
  }

  .metric-divider {
    width: 1px;
    height: 28px;
    background: var(--border-card);
  }

  /* Preview Card */
  .hero-visual {
    position: relative;
    display: flex;
    justify-content: center;
  }

  .glow-orb {
    position: absolute;
    border-radius: 50%;
    filter: blur(45px);
    pointer-events: none;
    z-index: 0;
  }

  .orb-1 {
    width: 200px;
    height: 200px;
    background: rgba(99, 102, 241, 0.22);
    top: -20px;
    right: 10px;
  }

  .orb-2 {
    width: 180px;
    height: 180px;
    background: rgba(16, 185, 129, 0.18);
    bottom: -20px;
    left: 10px;
  }

  .preview-card {
    position: relative;
    z-index: 1;
    width: 100%;
    max-width: 420px;
    background: var(--bg-card);
    border: 1px solid var(--border-card);
    border-radius: var(--radius-xl);
    padding: 24px;
    box-shadow: var(--shadow-lg);
    backdrop-filter: blur(18px);
    display: flex;
    flex-direction: column;
    gap: 20px;
  }

  .preview-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }

  .preview-badge {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    font-size: 0.82rem;
    font-weight: 700;
    color: var(--text-heading);
  }

  .dot-live {
    width: 8px;
    height: 8px;
    border-radius: 50%;
    background: var(--color-success);
    box-shadow: 0 0 0 4px var(--color-success-light);
  }

  .preview-xp {
    font-size: 0.78rem;
    font-weight: 700;
    padding: 4px 10px;
    border-radius: 999px;
    background: var(--primary-light);
    color: var(--primary);
  }

  .preview-score-row {
    display: flex;
    align-items: center;
    gap: 18px;
  }

  .score-ring {
    width: 78px;
    height: 78px;
    border-radius: 50%;
    background: linear-gradient(135deg, var(--primary) 0%, #10b981 100%);
    color: #fff;
    display: flex;
    flex-direction: column;
    align-items: center;
    justify-content: center;
    flex-shrink: 0;
    box-shadow: 0 10px 22px rgba(99, 102, 241, 0.25);
  }

  .score-value {
    font-family: var(--font-heading);
    font-size: 1.55rem;
    font-weight: 800;
    line-height: 1;
  }

  .score-label {
    font-size: 0.7rem;
    opacity: 0.9;
  }

  .score-details {
    flex: 1;
    min-width: 0;
  }

  .score-details h3 {
    margin: 0 0 4px;
    font-size: 1rem;
    color: var(--text-heading);
  }

  .score-details p {
    margin: 0 0 10px;
    font-size: 0.8rem;
    color: var(--text-muted);
  }

  .progress-track {
    height: 8px;
    border-radius: 999px;
    background: var(--surface-2);
    overflow: hidden;
    margin-bottom: 6px;
  }

  .progress-fill {
    width: 68%;
    height: 100%;
    border-radius: 999px;
    background: linear-gradient(90deg, var(--primary), var(--color-success));
  }

  .progress-caption {
    font-size: 0.75rem;
    color: var(--text-muted);
    font-weight: 600;
  }

  .preview-stats-grid {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 12px;
  }

  .mini-stat {
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 12px;
    border-radius: var(--radius-md);
    background: var(--surface-1);
    border: 1px solid var(--border-card);
  }

  .mini-icon {
    font-size: 22px;
  }

  .mini-icon.streak {
    color: var(--color-reminder);
  }

  .mini-icon.water {
    color: var(--color-calm);
  }

  .mini-stat strong {
    display: block;
    font-size: 0.92rem;
    color: var(--text-heading);
  }

  .mini-stat span {
    font-size: 0.74rem;
    color: var(--text-muted);
  }

  /* Sections */
  .section-block {
    max-width: 1160px;
    width: 100%;
    margin: 0 auto;
    padding: 48px 20px;
    box-sizing: border-box;
  }

  .section-header {
    text-align: center;
    max-width: 620px;
    margin: 0 auto 36px;
  }

  .section-tag {
    display: inline-block;
    font-size: 0.78rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: var(--primary);
    background: var(--primary-light);
    padding: 5px 12px;
    border-radius: 999px;
    margin-bottom: 12px;
  }

  .section-header h2 {
    font-family: var(--font-heading);
    font-size: clamp(1.6rem, 3vw, 2.2rem);
    color: var(--text-heading);
    margin: 0 0 10px;
    letter-spacing: -0.02em;
  }

  .section-header p {
    margin: 0;
    color: var(--text-muted);
    font-size: 0.98rem;
  }

  .features-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 18px;
  }

  @media (min-width: 640px) {
    .features-grid {
      grid-template-columns: repeat(2, 1fr);
    }
  }

  @media (min-width: 960px) {
    .features-grid {
      grid-template-columns: repeat(3, 1fr);
    }
  }

  .feature-card {
    background: var(--bg-card);
    border: 1px solid var(--border-card);
    border-radius: var(--radius-lg);
    padding: 24px;
    box-shadow: var(--shadow-sm);
    transition: transform var(--anim-card), border-color var(--anim-card), box-shadow var(--anim-card);
  }

  .feature-card:hover {
    transform: translateY(-3px);
    border-color: var(--border-card-hover);
    box-shadow: var(--shadow-md);
  }

  .feat-icon-box {
    width: 46px;
    height: 46px;
    border-radius: 14px;
    display: flex;
    align-items: center;
    justify-content: center;
    margin-bottom: 16px;
  }

  .tone-primary { background: var(--primary-light); color: var(--primary); }
  .tone-amber { background: var(--color-reminder-light); color: var(--color-reminder); }
  .tone-calm { background: var(--color-calm-light); color: var(--color-calm); }
  .tone-ai { background: var(--color-ai-light); color: var(--color-ai); }
  .tone-success { background: var(--color-success-light); color: var(--color-success); }

  .feature-card h3 {
    margin: 0 0 8px;
    font-size: 1.08rem;
    color: var(--text-heading);
  }

  .feature-card p {
    margin: 0;
    font-size: 0.9rem;
    line-height: 1.55;
    color: var(--text-muted);
  }

  /* Steps */
  .steps-grid {
    display: grid;
    grid-template-columns: 1fr;
    gap: 18px;
  }

  @media (min-width: 768px) {
    .steps-grid {
      grid-template-columns: repeat(3, 1fr);
    }
  }

  .step-card {
    background: var(--bg-card);
    border: 1px solid var(--border-card);
    border-radius: var(--radius-lg);
    padding: 24px;
  }

  .step-num {
    display: inline-block;
    font-family: var(--font-heading);
    font-size: 0.85rem;
    font-weight: 800;
    color: var(--primary);
    background: var(--primary-light);
    padding: 4px 10px;
    border-radius: 8px;
    margin-bottom: 14px;
  }

  .step-card h3 {
    margin: 0 0 8px;
    font-size: 1.06rem;
    color: var(--text-heading);
  }

  .step-card p {
    margin: 0;
    font-size: 0.9rem;
    line-height: 1.55;
    color: var(--text-muted);
  }

  /* Bottom CTA */
  .cta-banner {
    max-width: 1160px;
    width: 100%;
    margin: 12px auto 32px;
    padding: 0 20px;
    box-sizing: border-box;
  }

  .cta-banner-inner {
    background: linear-gradient(135deg, rgba(99, 102, 241, 0.12) 0%, rgba(16, 185, 129, 0.12) 100%);
    border: 1px solid var(--border-card-hover);
    border-radius: var(--radius-xl);
    padding: 40px 24px;
    text-align: center;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 12px;
  }

  .cta-banner-inner h2 {
    margin: 0;
    font-family: var(--font-heading);
    font-size: clamp(1.5rem, 3vw, 2rem);
    color: var(--text-heading);
  }

  .cta-banner-inner p {
    margin: 0 0 8px;
    color: var(--text-muted);
    max-width: 500px;
  }

  .landing-footer {
    margin-top: auto;
    padding: 20px;
    text-align: center;
    font-size: 0.82rem;
    color: var(--text-muted);
    border-top: 1px solid var(--border-card);
  }
</style>
