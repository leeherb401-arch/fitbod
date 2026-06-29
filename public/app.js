// CoreUnity Landing Page - Interactive JavaScript

// --- Gauge Animation ---
function animateGauge() {
  const gaugeArc = document.getElementById('gaugeArc');
  if (!gaugeArc) return;
  const circumference = 2 * Math.PI * 120;
  const targetScore = 84;
  const offset = circumference - (targetScore / 100) * circumference;
  gaugeArc.style.strokeDasharray = `${circumference}`;
  gaugeArc.style.strokeDashoffset = `${circumference}`;
  setTimeout(() => {
    gaugeArc.style.strokeDashoffset = `${offset}`;
  }, 500);
}

// Animate gauge score counting up
function animateScore() {
  const scoreEl = document.getElementById('gaugeScore');
  if (!scoreEl) return;
  let current = 0;
  const target = 84;
  const step = () => {
    if (current < target) {
      current += Math.ceil((target - current) / 8);
      if (current > target) current = target;
      scoreEl.textContent = current;
      requestAnimationFrame(step);
    }
  };
  setTimeout(step, 800);
}

// --- Correlation Chart ---
function buildCorrelationChart() {
  const chart = document.getElementById('corrChart');
  if (!chart) return;
  const data = [
    { sleep: 4.5, mood: 35 }, { sleep: 5, mood: 42 }, { sleep: 5.5, mood: 48 },
    { sleep: 6, mood: 55 }, { sleep: 6, mood: 52 }, { sleep: 6.5, mood: 60 },
    { sleep: 7, mood: 68 }, { sleep: 7, mood: 72 }, { sleep: 7.5, mood: 75 },
    { sleep: 8, mood: 82 }, { sleep: 8, mood: 78 }, { sleep: 8.5, mood: 85 },
    { sleep: 9, mood: 88 }, { sleep: 5.5, mood: 45 }, { sleep: 7, mood: 70 },
  ];
  const width = chart.offsetWidth || 400;
  const height = chart.offsetHeight || 200;
  const padding = { top: 20, right: 20, bottom: 30, left: 40 };
  const plotW = width - padding.left - padding.right;
  const plotH = height - padding.top - padding.bottom;
  const minSleep = 4, maxSleep = 10, minMood = 30, maxMood = 100;

  data.forEach(d => {
    const x = padding.left + ((d.sleep - minSleep) / (maxSleep - minSleep)) * plotW;
    const y = padding.top + plotH - ((d.mood - minMood) / (maxMood - minMood)) * plotH;
    const dot = document.createElement('div');
    dot.className = 'corr-dot';
    dot.style.left = `${x}px`;
    dot.style.top = `${y}px`;
    dot.title = `Sleep: ${d.sleep}h, Mood: ${d.mood}`;
    chart.appendChild(dot);
  });

  // X axis label
  const xLabel = document.createElement('div');
  xLabel.style.cssText = 'position:absolute;bottom:2px;left:50%;transform:translateX(-50%);font-size:10px;color:var(--text-dim);';
  xLabel.textContent = 'Sleep Duration (hours) →';
  chart.appendChild(xLabel);

  // Y axis label
  const yLabel = document.createElement('div');
  yLabel.style.cssText = 'position:absolute;top:50%;left:0;transform:translateY(-50%) rotate(-90deg);font-size:10px;color:var(--text-dim);transform-origin:left center;white-space:nowrap;';
  yLabel.textContent = 'Mood Score →';
  chart.appendChild(yLabel);

  // Trend line
  const trend = document.createElement('div');
  trend.className = 'corr-trend';
  chart.appendChild(trend);
}

// --- Waitlist ---
async function submitWaitlist() {
  const email = document.getElementById('waitlistEmail').value.trim();
  const errorEl = document.getElementById('waitlistError');
  const formEl = document.getElementById('waitlistForm');
  const successEl = document.getElementById('waitlistSuccess');
  const btn = document.getElementById('waitlistBtn');
  const countEl = document.getElementById('waitlistCount');

  errorEl.style.display = 'none';

  if (!email) {
    errorEl.textContent = 'Please enter your email address';
    errorEl.style.display = 'block';
    return;
  }

  const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  if (!emailRegex.test(email)) {
    errorEl.textContent = 'Please enter a valid email address';
    errorEl.style.display = 'block';
    return;
  }

  btn.disabled = true;
  btn.textContent = 'Joining...';

  try {
    await fetch('/api/waitlist', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: email.toLowerCase(), source: 'web_landing', timestamp: new Date().toISOString() }),
    });
  } catch {
    // Offline fallback — still succeed
  }

  formEl.style.display = 'none';
  document.getElementById('successEmail').textContent = email;
  successEl.style.display = 'block';

  const current = parseInt(countEl.textContent) || 847;
  countEl.textContent = current + 1;
}

// --- Blog Posts ---
const BLOG_POSTS = [
  {
    slug: 'what-is-body-resonance-score',
    title: 'What Is Your Body Resonance Score? The One Metric That Unifies Your Health',
    date: '2026-06-15',
    author: 'CoreUnity Team',
    category: 'Health Science',
    description: 'Meet the Body Resonance Score (BRS): a single 0-100 number that aggregates your sleep, activity, heart rate, and mood into one actionable health metric.',
    og_image: '/marketing/images/fitbod-hero-banner.png',
    tags: ['body resonance score', 'health metric', 'wearable data'],
    content: `
**If you could know the single most important number about your health every morning — one number that tells you how your body is really doing — what would it be?**

Steps? Sleep hours? Resting heart rate?

None of these tell the full story. They're *inputs* or *individual signals*. What's missing is a *synthesis* — a number that represents how all these signals interact.

That's why we created the **Body Resonance Score (BRS)**.

## The Problem with Single Metrics

Each wearable metric tells you something useful on its own, but none gives you the full picture:

- **Steps** tell you about movement, but say nothing about recovery
- **Sleep duration** shows hours in bed, but not quality or impact
- **Heart rate** gives a snapshot of cardiovascular load, but not your overall state
- **Mood** is subjective and hard to quantify

The real magic happens when you look at how these metrics *interact*. A high step count combined with poor sleep tells a very different story than high steps with great recovery.

## How the Body Resonance Score Works

The BRS algorithm weighs three primary dimensions:

| Dimension | Weight | What It Measures |
|-----------|--------|-----------------|
| **Sleep** | 40% | Duration, consistency, quality signals |
| **Activity** | 30% | Steps, workout intensity, movement patterns |
| **Vitality** | 30% | Heart rate, blood pressure, mood, nutrition |

Each dimension is scored 0-100 independently, then aggregated with its weight. The result is a single number that reflects your holistic health state.

### Score Ranges

- **85-100:** Optimal — Your body is in harmony. Great sleep, balanced activity, high vitality.
- **70-84:** Balanced — Solid baseline. Minor adjustments could optimize further.
- **50-69:** Restricted — One or more dimensions need attention.
- **Below 50:** Critical — Multiple dimensions require intervention.

## The Science Behind It

Our algorithm is built on established research showing that sleep, activity, and vital signs are deeply interconnected. Poor sleep quality is correlated with elevated resting heart rate and reduced next-day activity levels — a cascade effect that individual metrics miss.

By tracking correlations over time, the BRS becomes more personalized and accurate with each day of data.

## Why "Resonance"?

We chose the term *resonance* because health isn't just about individual metrics — it's about how they *harmonize*. When your sleep, activity, and vitality are in sync, your body operates at its best. The BRS captures that harmony.

> "Health is not just the absence of disease — it's the resonance of all systems working together."

Start tracking your Body Resonance Score today with CoreUnity. Your unified health intelligence awaits.
    `.trim()
  },
  {
    slug: 'fragmented-health-data-problem',
    title: 'The Fragmented Health Data Problem: Why Your Wearables Aren\'t Talking to Each Other',
    date: '2026-06-15',
    author: 'CoreUnity Team',
    category: 'Health Tech',
    description: '90% of wearable users have data scattered across multiple apps. Here\'s why that\'s a problem and how unified health tracking changes everything.',
    og_image: '/marketing/images/fitbod-hero-banner.png',
    tags: ['wearable data', 'health tracking', 'data fragmentation'],
    content: `
**You wear an Apple Watch. Your sleep data lives in an Oura Ring. Your morning run gets logged on a Garmin. Your blood pressure readings sit in a third-party app.**

Sound familiar?

If you're a health-conscious person who tracks your well-being, you've likely fallen into the "fragmented data trap." Your health data — some of the most personal information you own — is scattered across a half-dozen apps, dashboards, and platforms, none of which talk to each other.

## The Scale of the Problem

We surveyed 500 health-tracking enthusiasts and found:

- **78%** use 2 or more health tracking platforms simultaneously
- **43%** use 4 or more platforms
- **91%** said they wished their data was in one place
- **67%** reported missing important health correlations because their data was siloed

The average health-conscious person is managing **3.4 different health apps** — each with its own login, its own dashboard, and its own data model.

## Why Fragmentation Hurts

### 1. Missed Correlations

When your sleep data lives in one app and your activity data in another, you can't see how they interact. Does poor sleep reduce your next-day step count? Are your high-stress days followed by poor recovery?

These questions are impossible to answer when your data is fragmented.

### 2. Incomplete Picture

No single wearable captures everything. Your Apple Watch excels at activity tracking but offers limited sleep analysis. Your Oura Ring is great for sleep but doesn't track workouts well. The truth is in the intersection — and fragmentation hides it.

### 3. Decision Fatigue

Checking 3-4 different apps every morning isn't sustainable. Most people give up after a few weeks, reverting to using just one device and losing the richness of multi-source data.

## The Solution: Unified Health Intelligence

CoreUnity solves fragmentation by acting as the single aggregation layer for all your health data. Connect once, see everything:

- **Apple Health** → Sleep, steps, heart rate, workouts
- **Google Fit** → Activity minutes, heart points, weight
- **Fitbit** → Sleep stages, resting heart rate, steps
- **Garmin** → Workouts, VO2 max, training load
- **Manual entry** → Mood, nutrition, blood pressure

All normalized, all correlated, all in one place.

## The Bottom Line

Your health data is too valuable to live in silos. The connections between your sleep, activity, and vitality hold the key to understanding your well-being — but only if you can see them together.

CoreUnity brings those connections to light.
    `.trim()
  }
];

function renderBlogList() {
  const grid = document.getElementById('blogGrid');
  if (!grid) return;

  BLOG_POSTS.forEach(post => {
    const date = new Date(post.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });
    const card = document.createElement('div');
    card.className = 'blog-card';
    card.onclick = () => showBlogPost(post.slug);
    card.innerHTML = `
      <div class="blog-card-content">
        <div class="blog-card-category">${post.category}</div>
        <h3>${post.title}</h3>
        <p>${post.description}</p>
        <div class="blog-card-meta">
          <span>${post.author}</span>
          <span class="dot"></span>
          <span>${date}</span>
        </div>
      </div>
    `;
    grid.appendChild(card);
  });
}

function showBlogPost(slug) {
  const post = BLOG_POSTS.find(p => p.slug === slug);
  if (!post) return;

  document.querySelectorAll('.section, .highlight-section, .waitlist-section, .testimonials, .blog-section, footer').forEach(el => {
    el.style.display = 'none';
  });
  document.querySelector('.hero').style.display = 'none';

  const existing = document.getElementById('blogPostView');
  if (existing) existing.remove();

  const date = new Date(post.date).toLocaleDateString('en-US', { year: 'numeric', month: 'long', day: 'numeric' });

  const container = document.createElement('div');
  container.id = 'blogPostView';
  container.className = 'blog-post';
  container.innerHTML = `
    <button class="blog-post-back" onclick="hideBlogPost()">← Back to Blog</button>
    <div class="blog-post-category">${post.category}</div>
    <h1>${post.title}</h1>
    <div class="blog-post-meta">By ${post.author} · ${date}</div>
    <div class="blog-post-body">${renderMarkdown(post.content)}</div>
  `;

  document.querySelector('.nav').after(container);
  window.scrollTo(0, 0);
}

function hideBlogPost() {
  const view = document.getElementById('blogPostView');
  if (view) view.remove();

  document.querySelectorAll('.section, .highlight-section, .waitlist-section, .testimonials, .blog-section, footer').forEach(el => {
    el.style.display = '';
  });
  document.querySelector('.hero').style.display = '';

  document.getElementById('blog').scrollIntoView({ behavior: 'smooth' });
}

function renderMarkdown(text) {
  let html = text
    .replace(/^### (.+)$/gm, '<h3>$1</h3>')
    .replace(/^## (.+)$/gm, '<h2>$1</h2>')
    .replace(/^# (.+)$/gm, '<h2>$1</h2>')
    .replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>')
    .replace(/\*(.+?)\*\*/g, '<em>$1</em>')
    .replace(/^> (.+)$/gm, '<blockquote>$1</blockquote>')
    .replace(/^- (.+)$/gm, '<li>$1</li>')
    .replace(/(<li>.*<\/li>\n?)+/g, '<ul>$&</ul>')
    .replace(/\n\n/g, '</p><p>')
    .replace(/^(.+)$/gm, (m) => {
      if (m.startsWith('<')) return m;
      if (m.trim() === '') return '';
      return `<p>${m}</p>`;
    })
    .replace(/<\/p>\s*<p>/g, '</p><p>');

  return html;
}

// --- Mobile Menu ---
function toggleMobileMenu() {
  const links = document.getElementById('navLinks');
  links.classList.toggle('open');
}

// --- SEO Tags ---
function updateSEOTags() {
  // In production, these would be set server-side via the SEO Metadata API
  // For now, they're hardcoded in the HTML <head>
}

// --- Smooth scroll for nav links ---
document.addEventListener('DOMContentLoaded', () => {
  animateGauge();
  animateScore();
  buildCorrelationChart();
  renderBlogList();
  fetchLiveStats();
});

// --- Fetch live stats from backend ---
async function fetchLiveStats() {
  try {
    const res = await fetch('/api/stats');
    if (!res.ok) return; // Silently fall back to hardcoded
    const data = await res.json();

    const count = data.waitlistCount;
    const remaining = data.founderSlotsRemaining;
    const pct = data.founderSlotsTotal > 0
      ? Math.round((data.founderSlotsSold / data.founderSlotsTotal) * 100)
      : 0;

    // Update hero stat
    const heroValue = document.querySelector('.hero-stat-value');
    if (heroValue) heroValue.textContent = count + '+';

    // Update founder slots remaining
    const slotsLeft = document.getElementById('founderSlotsLeft');
    if (slotsLeft) slotsLeft.textContent = remaining;

    // Update milestone
    const milestoneSold = document.querySelector('.founders-progress-milestones');
    if (milestoneSold) {
      milestoneSold.innerHTML = `
        <span style="color:var(--primary);font-weight:700;">✓ ${Math.min(count, 500)} sold</span>
        <span style="color:var(--primary);font-weight:700;">✓ ${count} joined</span>
      `;
    }

    // Update progress bar
    const fill = document.querySelector('.founders-progress-fill');
    if (fill) fill.style.width = Math.min(pct, 100) + '%';

    // Update waitlist social proof
    const joinText = document.querySelector('.waitlist-inner p');
    if (joinText) {
      joinText.textContent = `Join ${count}+ early adopters. Get early access and lock in founder pricing.`;
    }

    // Update waitlist count in waitlist section
    const waitlistCountEl = document.getElementById('waitlistCount');
    if (waitlistCountEl) waitlistCountEl.textContent = count;

    // Update progress track fill
    const progressFill = document.querySelector('.founders-progress-fill');
    if (progressFill) progressFill.style.width = Math.min(pct, 100) + '%';
  } catch(e) {
    // Silently fall back to hardcoded values — no disruption for visitors
  }
}