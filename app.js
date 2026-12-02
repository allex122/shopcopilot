/* ShopCopilot — all logic for the three tools.
 *
 * Plain vanilla JS, no dependencies. Three independent modules:
 *   1. Visibility Score  — transparent 0-100 scoring (see design.md)
 *   2. Content Generator — rule-based posts + review replies (no LLM calls)
 *   3. Model Price Picker — prices by task from the bundled snapshot
 *
 * Everything runs client-side. The price data is inlined in index.html
 * (<script type="application/json" id="models-data">), so the page works
 * from file:// and offline; data/models.json stays in the repo as the
 * source of truth and is only a fetch fallback.
 */
'use strict';

/* ================================================================
   Shared helpers
   ================================================================ */

/* Escape user-entered text before injecting into the DOM. Inputs are
 * the shop's own words, but they still go through innerHTML, so
 * escaping keeps a stray "<" from breaking the page. */
function escapeHtml(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/* Copy text to the clipboard.
 * navigator.clipboard needs a secure context (http://localhost counts,
 * plain http:// on another host may not); the textarea fallback covers
 * older browsers and non-secure contexts. Returns a Promise<boolean>. */
async function copyText(text, button) {
  let ok = false;
  try {
    await navigator.clipboard.writeText(text);
    ok = true;
  } catch (e) {
    /* Fallback: hidden textarea + document.execCommand('copy'). */
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      ok = document.execCommand('copy');
      document.body.removeChild(ta);
    } catch (e2) {
      ok = false;
    }
  }
  if (button) {
    const original = button.textContent;
    button.textContent = ok ? 'Copied ✓' : 'Copy failed';
    button.classList.toggle('copied', ok);
    setTimeout(() => {
      button.textContent = original;
      button.classList.remove('copied');
    }, 1800);
  }
  return ok;
}

/* Build one output card (post or reply template) with a Copy button. */
function makeOutputCard(headLabel, hookLabel, text) {
  const card = document.createElement('div');
  card.className = 'post-card';
  const head = document.createElement('div');
  head.className = 'post-head';
  const label = document.createElement('span');
  label.className = 'post-day';
  label.textContent = headLabel;
  head.appendChild(label);
  if (hookLabel) {
    const hook = document.createElement('span');
    hook.className = 'post-hook';
    hook.textContent = hookLabel;
    head.appendChild(hook);
  }
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'btn btn-copy';
  btn.textContent = 'Copy';
  btn.addEventListener('click', () => copyText(text, btn));
  head.appendChild(btn);
  const body = document.createElement('p');
  body.textContent = text; /* textContent, not innerHTML — no escaping needed */
  card.appendChild(head);
  card.appendChild(body);
  return card;
}

/* ================================================================
   Tabs — ARIA tab pattern: role=tablist/tab (in the HTML), arrow-key
   switching, aria-selected + tabindex kept in sync here.
   ================================================================ */
const TABS = Array.from(document.querySelectorAll('.tab'));

function activateTab(tab, moveFocus) {
  TABS.forEach((t) => {
    const active = t === tab;
    t.classList.toggle('active', active);
    t.setAttribute('aria-selected', active ? 'true' : 'false');
    t.tabIndex = active ? 0 : -1;
  });
  document.querySelectorAll('.tool').forEach((s) => { s.hidden = true; });
  document.getElementById('tab-' + tab.dataset.tab).hidden = false;
  if (moveFocus) tab.focus();
}

TABS.forEach((tab) => {
  tab.addEventListener('click', () => activateTab(tab, false));
  tab.addEventListener('keydown', (e) => {
    const i = TABS.indexOf(tab);
    let next = null;
    if (e.key === 'ArrowRight') next = TABS[(i + 1) % TABS.length];
    else if (e.key === 'ArrowLeft') next = TABS[(i - 1 + TABS.length) % TABS.length];
    else if (e.key === 'Home') next = TABS[0];
    else if (e.key === 'End') next = TABS[TABS.length - 1];
    if (next) { e.preventDefault(); activateTab(next, true); }
  });
});

/* ================================================================
   TOOL 1 — Visibility Score
   Scoring model (from design.md, 100 points across 6 factors):
     rating  20 pts  rating/5 * 20, rounded
     reviews 20 pts  bands: 0 / 1-9 / 10-29 / 30-99 / 100+
     photos  15 pts  bands: 0 / 1-4 / 5-9 / 10+
     posts   15 pts  0 -> 0, 1 -> 10, 2+ -> 15
     website 15 pts  yes/no
     NAP     15 pts  yes/no
   Bands: 80-100 Strong, 60-79 Good, 40-59 Needs work, 0-39 At risk.
   ================================================================ */

const SCORE_FACTORS = [
  {
    id: 'rating', label: 'Google rating', max: 20,
    score: (v) => Math.round((v.rating / 5) * 20),
    gap: (v) => ({
      title: 'Google rating is ' + v.rating.toFixed(1) + ' / 5',
      why: 'A higher rating makes people pick you over nearby competitors.',
      fix: 'Ask every happy customer to leave a review — a short "please review us on Google" at checkout, and a follow-up message the same day.',
    }),
  },
  {
    id: 'reviews', label: 'Review count', max: 20,
    score: (v) => (v.reviews === 0 ? 0 : v.reviews < 10 ? 6 : v.reviews < 30 ? 12 : v.reviews < 100 ? 16 : 20),
    gap: (v) => ({
      title: 'Only ' + v.reviews + ' review' + (v.reviews === 1 ? '' : 's') + ' on Google',
      why: 'Shops with more reviews look more trusted and show up more often in Maps results.',
      fix: 'Ask for a review after every job or visit. Print a QR code linking to your Google review page and put it on the counter and receipts.',
    }),
  },
  {
    id: 'photos', label: 'Photos', max: 15,
    score: (v) => (v.photos === 0 ? 0 : v.photos < 5 ? 5 : v.photos < 10 ? 10 : 15),
    gap: (v) => ({
      title: 'Only ' + v.photos + ' photo' + (v.photos === 1 ? '' : 's') + ' on your Google profile',
      why: 'Profiles with fresh photos get more calls, visits and direction requests.',
      fix: 'Add at least 10 real photos: your shopfront, your team at work, your best products, and the inside of the shop. Add new ones every week.',
    }),
  },
  {
    id: 'posts', label: 'Google Posts / week', max: 15,
    score: (v) => (v.posts === 0 ? 0 : v.posts === 1 ? 10 : 15),
    gap: (v) => ({
      title: v.posts === 0 ? 'No Google Posts this week' : 'Only 1 Google Post per week',
      why: 'Posts keep your profile fresh and give customers a reason to choose you this week.',
      fix: 'Post at least once a week — an offer, a new product, or a photo from the shop. Use the Content Generator tab below to write a whole week in minutes.',
    }),
  },
  {
    id: 'website', label: 'Website', max: 15,
    score: (v) => (v.hasWebsite ? 15 : 0),
    gap: () => ({
      title: 'No website linked to your Google profile',
      why: 'A website gives Google more to trust and gives customers somewhere to check prices, hours and services.',
      fix: 'Set up a simple one-page site with your name, address, phone, hours and services — even a free one — and link it from your Google profile.',
    }),
  },
  {
    id: 'nap', label: 'Name / address / phone consistent', max: 15,
    score: (v) => (v.napConsistent ? 15 : 0),
    gap: () => ({
      title: 'Your name, address or phone differs across the web',
      why: 'Mismatched details confuse Google and customers — and can split your reviews across duplicate listings.',
      fix: 'Pick one exact spelling of your name, address and phone number. Fix it everywhere: Google, Facebook, directories, your website footer.',
    }),
  },
];

function scoreBand(score) {
  /* Bands are inclusive on both ends; a score of exactly 80 is Strong,
   * exactly 60 is Good, exactly 40 is Needs work. */
  if (score >= 80) return { label: 'Strong', cls: 'strong' };
  if (score >= 60) return { label: 'Good', cls: 'good' };
  if (score >= 40) return { label: 'Needs work', cls: 'needs' };
  return { label: 'At risk', cls: 'risk' };
}

/* The 30-day plan always shows all four weeks; the shop's own gaps are
 * folded into the relevant week so the plan feels personal, not generic. */
const PLAN_WEEKS = [
  {
    title: 'Week 1 — Foundation',
    items: [
      'Claim and verify your Google Business Profile if you have not already.',
      'Check your name, address, phone and opening hours are correct.',
      'Add your business category, services and a short description.',
    ],
    gapIds: ['nap', 'website'],
  },
  {
    title: 'Week 2 — Photos & posts',
    items: [
      'Upload your best photos — shopfront, team, products, inside the shop.',
      'Publish your first Google Post (use the Content Generator tab).',
      'Set a weekly routine: one post and a couple of new photos every week.',
    ],
    gapIds: ['photos', 'posts'],
  },
  {
    title: 'Week 3 — Reviews',
    items: [
      'Ask every happy customer for a Google review — in person and by message.',
      'Reply to every review you receive, good or bad, within 24 hours.',
      'Put a review QR code on the counter and on receipts.',
    ],
    gapIds: ['reviews', 'rating'],
  },
  {
    title: 'Week 4 — Citations & links',
    items: [
      'List your business on local directories with the exact same details.',
      'Link your website and social pages from your Google profile.',
      'Re-check your score — aim for 10+ points higher than today.',
    ],
    gapIds: ['website', 'nap'],
  },
];

function runVisibilityScore(values) {
  const rows = SCORE_FACTORS.map((f) => {
    const earned = f.score(values);
    return { factor: f, earned, lost: f.max - earned, gap: f.gap(values) };
  });
  const total = rows.reduce((sum, r) => sum + r.earned, 0);
  const band = scoreBand(total);

  /* --- Score display --- */
  document.getElementById('score-value').textContent = total;
  const bar = document.getElementById('score-bar-fill');
  bar.style.width = total + '%';
  const bandEl = document.getElementById('score-band');
  bandEl.textContent = band.label;
  bandEl.className = 'score-band ' + band.cls;
  document.getElementById('score-name').textContent =
    (values.name ? values.name : 'Your business') +
    (values.city ? ' · ' + values.city : '') +
    ' — score is an estimate, not a ranking guarantee.';

  /* --- Breakdown table --- */
  const tbody = document.getElementById('breakdown-body');
  tbody.innerHTML = '';
  rows.forEach((r) => {
    const tr = document.createElement('tr');
    tr.innerHTML =
      '<td>' + escapeHtml(r.factor.label) + '</td>' +
      '<td class="num">' + r.earned + '</td>' +
      '<td class="num">' + r.factor.max + '</td>' +
      '<td class="num">' + (r.lost === 0
        ? '<span class="full">0 — full marks</span>'
        : '<span class="lost">−' + r.lost + '</span>') + '</td>';
    tbody.appendChild(tr);
  });

  /* --- Gap list: every factor below its max, largest points-lost first --- */
  const gaps = rows.filter((r) => r.lost > 0).sort((a, b) => b.lost - a.lost);
  const gapList = document.getElementById('gap-list');
  gapList.innerHTML = '';
  if (gaps.length === 0) {
    const li = document.createElement('li');
    li.innerHTML = '<span class="gap-title">No gaps — full marks on every factor.</span><p>Keep it up: post weekly, add fresh photos and keep replying to reviews.</p>';
    gapList.appendChild(li);
  } else {
    gaps.forEach((g) => {
      const li = document.createElement('li');
      li.innerHTML =
        '<span class="gap-title">' + escapeHtml(g.gap.title) + '</span> ' +
        '<span class="gap-lost">(−' + g.lost + ' points)</span>' +
        '<p>' + escapeHtml(g.gap.why) + '</p>' +
        '<p><strong>Fix:</strong> ' + escapeHtml(g.gap.fix) + '</p>';
      gapList.appendChild(li);
    });
  }

  /* --- 30-day plan, with this shop's gaps folded into each week --- */
  const gapIds = new Set(gaps.map((g) => g.factor.id));
  const planEl = document.getElementById('plan-weeks');
  planEl.innerHTML = '';
  PLAN_WEEKS.forEach((week) => {
    const div = document.createElement('div');
    div.className = 'plan-week';
    const h = document.createElement('h4');
    h.textContent = week.title;
    div.appendChild(h);
    const ul = document.createElement('ul');
    week.items.forEach((item) => {
      const li = document.createElement('li');
      li.textContent = item;
      ul.appendChild(li);
    });
    /* Add the fix for each of this shop's gaps that belongs to this week. */
    gaps.filter((g) => week.gapIds.includes(g.factor.id)).forEach((g) => {
      const li = document.createElement('li');
      li.innerHTML = '<strong>Your gap:</strong> ' + escapeHtml(g.gap.fix);
      ul.appendChild(li);
    });
    div.appendChild(ul);
    if (!week.gapIds.some((id) => gapIds.has(id))) {
      const note = document.createElement('p');
      note.className = 'done-note';
      note.textContent = '✓ You are already covered here — keep it up.';
      div.appendChild(note);
    }
    planEl.appendChild(div);
  });

  document.getElementById('score-result').hidden = false;
}

/* Show or hide a field's inline error. Returns true when the field
 * is valid (no error shown). Bad input is never silently corrected —
 * the user sees the error and the score does not run. */
function setFieldError(inputId, errorId, hasError) {
  const input = document.getElementById(inputId);
  const err = document.getElementById(errorId);
  err.hidden = !hasError;
  if (hasError) input.setAttribute('aria-invalid', 'true');
  else input.removeAttribute('aria-invalid');
  return !hasError;
}

function validateScoreForm() {
  let ok = true;
  let firstBad = null;

  const ratingRaw = document.getElementById('sc-rating').value.trim();
  /* Strict parse: Number() rejects "4.2abc" (parseFloat would accept 4.2).
     Google ratings are 1-5 stars, so 0 is invalid, not "no rating". */
  const rating = Number(ratingRaw);
  const ratingBad = ratingRaw === '' || Number.isNaN(rating) || rating <= 0 || rating > 5;
  if (!setFieldError('sc-rating', 'sc-rating-error', ratingBad)) { ok = false; firstBad = 'sc-rating'; }

  /* Review / photo / post counts: whole numbers, 0 or more. */
  [['sc-reviews', 'sc-reviews-error'], ['sc-photos', 'sc-photos-error'], ['sc-posts', 'sc-posts-error']]
    .forEach(([inputId, errorId]) => {
      const raw = document.getElementById(inputId).value.trim();
      const n = Number(raw);
      const bad = raw === '' || !Number.isInteger(n) || n < 0;
      if (!setFieldError(inputId, errorId, bad)) {
        ok = false;
        if (!firstBad) firstBad = inputId;
      }
    });

  if (!ok && firstBad) document.getElementById(firstBad).focus();
  return ok;
}

/* Clear a field's error as soon as the user starts fixing it. */
[['sc-rating', 'sc-rating-error'], ['sc-reviews', 'sc-reviews-error'], ['sc-photos', 'sc-photos-error'], ['sc-posts', 'sc-posts-error']]
  .forEach(([inputId, errorId]) => {
    document.getElementById(inputId).addEventListener('input', () => setFieldError(inputId, errorId, false));
  });

function readScoreForm() {
  return {
    name: document.getElementById('sc-name').value.trim(),
    category: document.getElementById('sc-category').value,
    city: document.getElementById('sc-city').value.trim(),
    /* Validation already ran, so these are in range; the clamps below
     * are belt-and-braces only and should never change a valid value. */
    rating: Math.min(5, Math.max(0, parseFloat(document.getElementById('sc-rating').value) || 0)),
    reviews: Math.max(0, parseInt(document.getElementById('sc-reviews').value, 10) || 0),
    photos: Math.max(0, parseInt(document.getElementById('sc-photos').value, 10) || 0),
    posts: Math.max(0, parseInt(document.getElementById('sc-posts').value, 10) || 0),
    hasWebsite: document.getElementById('sc-website').value === 'yes',
    napConsistent: document.getElementById('sc-nap').value === 'yes',
  };
}

document.getElementById('score-form').addEventListener('submit', (e) => {
  e.preventDefault();
  if (!validateScoreForm()) return;
  runVisibilityScore(readScoreForm());
});

/* Demo businesses from design.md — prefill the form and run the score
 * in one click. Clearly labelled DEMO in the UI. */
function prefillScore(demo) {
  document.getElementById('sc-name').value = demo.name;
  document.getElementById('sc-category').value = demo.category;
  document.getElementById('sc-city').value = demo.city;
  document.getElementById('sc-rating').value = demo.rating;
  document.getElementById('sc-reviews').value = demo.reviews;
  document.getElementById('sc-photos').value = demo.photos;
  document.getElementById('sc-posts').value = demo.posts;
  document.getElementById('sc-website').value = demo.hasWebsite ? 'yes' : 'no';
  document.getElementById('sc-nap').value = demo.napConsistent ? 'yes' : 'no';
  runVisibilityScore(readScoreForm());
  document.getElementById('score-result').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

const DEMO_1 = { name: 'Riverside Cafe', category: 'cafe', city: 'Khulna', rating: 4.2, reviews: 18, photos: 6, posts: 0, hasWebsite: true, napConsistent: false };
const DEMO_2 = { name: 'QuickFix Plumbing', category: 'plumbing', city: 'Dhaka', rating: 3.8, reviews: 4, photos: 2, posts: 0, hasWebsite: false, napConsistent: false };

document.getElementById('demo1-btn').addEventListener('click', () => prefillScore(DEMO_1));
document.getElementById('demo2-btn').addEventListener('click', () => prefillScore(DEMO_2));

/* ================================================================
   TOOL 2 — Content Generator
   Rule-based templates only — no LLM calls, no API keys, works
   offline. Each day has a fixed hook (Mon offer … Sun CTA); the
   wording varies by tone via small word-choice swaps, and the
   shop's own name / type / offer / city are woven into every post.
   ================================================================ */

const TONE_WORDS = {
  friendly: {
    hello: 'Hey neighbours',
    close: 'Come say hi — we would love to see you!',
    thanks: 'Thank you so much for the kind words',
    sorry: 'We are really sorry to hear that',
  },
  professional: {
    hello: 'Dear customers',
    close: 'We look forward to welcoming you.',
    thanks: 'Thank you for your kind feedback',
    sorry: 'We sincerely apologise for your experience',
  },
  playful: {
    hello: 'Psst… guess what?',
    close: 'Come grab the good stuff before it is gone!',
    thanks: 'You just made our whole week!',
    sorry: 'Oh no — that is not the experience we want for you at all',
  },
};

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

/* One template per hook. {name} {type} {offer} {city} {hello} {close}
 * are replaced from the shop's inputs; tone swaps come from TONE_WORDS. */
const POST_TEMPLATES = [
  { hook: 'Offer', text: '{hello}! This week at {name}: {offer}. Pop in and mention this post — we will take care of the rest. {close}' },
  { hook: 'Behind the scenes', text: 'A little look behind the counter at {name} 👀 — this is how your favourite {type} gets ready for the day. Real people, real work, right here in {city}. {close}' },
  { hook: 'Local area', text: 'If you are out and about in {city} today, {name} is just around the corner. Drop by before or after your errands — good {type}, friendly faces, no fuss. {close}' },
  { hook: 'Review spotlight', text: '"One of the best {type} spots in {city}!" — that is what one of our lovely customers said about {name} this week. Thank you for every kind word; it keeps us going. {close}' },
  { hook: 'Tip', text: 'Quick tip from the team at {name}: {offer}. A small thing that makes a big difference — and yes, we can help you with it in person too. {close}' },
  { hook: 'Event / weekend', text: 'Weekend plans? {name} has you covered — {offer}. Bring the family, bring a friend, or just treat yourself. See you in {city}! {close}' },
  { hook: 'Call to action', text: 'Your week starts here, {city}. Visit {name} today and enjoy {offer}. {close}' },
];

function fillTemplate(template, ctx) {
  return template
    .replaceAll('{name}', ctx.name)
    .replaceAll('{type}', ctx.type)
    .replaceAll('{offer}', ctx.offer)
    .replaceAll('{city}', ctx.city)
    .replaceAll('{hello}', ctx.tone.hello)
    .replaceAll('{close}', ctx.tone.close);
}

function generateContent() {
  const ctx = {
    type: document.getElementById('cg-type').value.trim() || 'local shop',
    name: document.getElementById('cg-name').value.trim() || 'Our shop',
    city: document.getElementById('cg-city').value.trim() || 'your area',
    offer: document.getElementById('cg-offer').value.trim() || 'our best service this week',
    tone: TONE_WORDS[document.getElementById('cg-tone').value] || TONE_WORDS.friendly,
  };

  /* --- 7 posts, one per day, fixed hook rotation --- */
  const postsEl = document.getElementById('posts-list');
  postsEl.innerHTML = '';
  POST_TEMPLATES.forEach((tpl, i) => {
    postsEl.appendChild(makeOutputCard(DAYS[i], tpl.hook, fillTemplate(tpl.text, ctx)));
  });

  /* --- 3 review-reply templates --- */
  const replies = [
    {
      label: 'Positive review (4–5 stars)',
      text: ctx.tone.thanks + '! We are so glad you enjoyed your visit to ' + ctx.name +
        '. Come back soon — we will keep a warm welcome ready for you in ' + ctx.city + '.',
    },
    {
      label: 'Neutral review (3 stars)',
      text: ctx.tone.thanks + ' — we appreciate you taking the time to share your experience at ' + ctx.name +
        '. We have noted your feedback and will use it to do better next time. Hope to see you again in ' + ctx.city + '.',
    },
    {
      label: 'Negative review (1–2 stars)',
      text: ctx.tone.sorry + ' at ' + ctx.name +
        '. We would love the chance to make this right. Please message us directly (or call the shop) with your details so we can look into it and fix it for you. Thank you for letting us know.',
    },
  ];
  const repliesEl = document.getElementById('replies-list');
  repliesEl.innerHTML = '';
  replies.forEach((r) => repliesEl.appendChild(makeOutputCard(r.label, 'Template', r.text)));

  document.getElementById('content-result').hidden = false;
}

document.getElementById('content-form').addEventListener('submit', (e) => {
  e.preventDefault();
  generateContent();
});

document.getElementById('content-demo-btn').addEventListener('click', () => {
  document.getElementById('cg-type').value = 'cafe';
  document.getElementById('cg-name').value = 'Riverside Cafe';
  document.getElementById('cg-city').value = 'Khulna';
  document.getElementById('cg-offer').value = '20% off all breakfast combos';
  document.getElementById('cg-tone').value = 'friendly';
  generateContent();
  document.getElementById('content-result').scrollIntoView({ behavior: 'smooth', block: 'start' });
});

/* ================================================================
   TOOL 3 — Model Price Picker
   Cost model (from design.md):
     - 1 word ≈ 1.33 tokens (rough English average; stated in the UI)
     - each task has a fixed input/output split of the token total
     - monthly cost = inTokens/1M * inPrice + outTokens/1M * outPrice
   "Cheapest" = lowest monthly cost. "Best value" = cheapest model
   whose output price is ≤ $10/1M AND input price ≤ $2.50/1M (a
   quality floor — it keeps the pick off the rock-bottom tiny models
   while still being cheap); if nothing meets the floor, best value
   falls back to cheapest. All figures are estimates.
   ================================================================ */

const TOKENS_PER_WORD = 1.33;

/* Task profiles: share of tokens that are input (the rest is output). */
const TASK_PROFILES = {
  social: { label: 'Write social posts', inputShare: 0.70, outputShare: 0.30 },
  reviews: { label: 'Reply to reviews', inputShare: 0.60, outputShare: 0.40 },
  translate: { label: 'Translate', inputShare: 0.50, outputShare: 0.50 },
  captions: { label: 'Write captions', inputShare: 0.70, outputShare: 0.30 },
};

/* Quality floor for "best value" — see comment above. */
const VALUE_FLOOR = { maxOutputPer1m: 10, maxInputPer1m: 2.5 };

let MODELS = null; /* loaded once from the inline block (or the fetch fallback) */

function monthlyCost(model, words, task) {
  const totalTokens = words * TOKENS_PER_WORD;
  const inTokens = totalTokens * task.inputShare;
  const outTokens = totalTokens * task.outputShare;
  const inCost = (inTokens / 1000000) * model.input_per_1m;
  const outCost = (outTokens / 1000000) * model.output_per_1m;
  return { total: inCost + outCost, inTokens, outTokens, inCost, outCost };
}

/* Format a monthly cost: cents for tiny amounts, 2 decimals otherwise,
 * so "$0.0038/month" stays readable instead of rounding to $0.00. */
function formatCost(cost) {
  if (cost < 0.01) return '$' + cost.toFixed(4);
  return '$' + cost.toFixed(2);
}

function runPricePicker() {
  if (!MODELS) return; /* data still loading or failed — error shown already */
  const task = TASK_PROFILES[document.getElementById('pp-task').value];
  const words = Math.max(1, parseInt(document.getElementById('pp-words').value, 10) || 0);

  const priced = MODELS.map((m) => ({ model: m, ...monthlyCost(m, words, task) }))
    .sort((a, b) => a.total - b.total);

  const cheapest = priced[0];
  const valueCandidates = priced.filter(
    (p) => p.model.output_per_1m <= VALUE_FLOOR.maxOutputPer1m &&
           p.model.input_per_1m <= VALUE_FLOOR.maxInputPer1m,
  );
  const bestValue = valueCandidates.length > 0 ? valueCandidates[0] : cheapest;

  document.getElementById('pick-cheapest-model').textContent =
    cheapest.model.name + ' (' + cheapest.model.provider + ')';
  document.getElementById('pick-cheapest-cost').textContent = formatCost(cheapest.total) + ' / month';
  document.getElementById('pick-value-model').textContent =
    bestValue.model.name + ' (' + bestValue.model.provider + ')' +
    (bestValue === cheapest ? ' — same as cheapest' : '');
  document.getElementById('pick-value-cost').textContent = formatCost(bestValue.total) + ' / month';

  const priciest = priced[priced.length - 1];
  const savings = priciest.total - cheapest.total;
  const volumeText = 'For ' + words.toLocaleString() + ' words/month writing ' + task.label.toLowerCase() +
    ' (' + Math.round(words * TOKENS_PER_WORD).toLocaleString() + ' tokens ≈ ' +
    Math.round(task.inputShare * 100) + '% input / ' + Math.round(task.outputShare * 100) + '% output), ';
  document.getElementById('price-summary').textContent =
    savings === 0
      ? volumeText + 'all listed models cost about the same for this volume. Estimates only.'
      : volumeText + 'the cheapest model saves you ' +
        formatCost(savings) +
        '/month versus the priciest (' + priciest.model.name + '). Estimates only.';

  /* Top 3 table */
  const tbody = document.getElementById('top3-body');
  tbody.innerHTML = '';
  priced.slice(0, 3).forEach((p, i) => {
    const tr = document.createElement('tr');
    tr.innerHTML =
      '<td>' + (i + 1) + '</td>' +
      '<td>' + escapeHtml(p.model.name) + ' <span class="hint">(' + escapeHtml(p.model.provider) + ')</span></td>' +
      '<td class="num">$' + p.model.input_per_1m + '</td>' +
      '<td class="num">$' + p.model.output_per_1m + '</td>' +
      '<td class="num"><strong>' + formatCost(p.total) + '</strong></td>';
    tbody.appendChild(tr);
  });

  /* Worked example for the cheapest model, so the math is checkable. */
  const c = cheapest;
  document.getElementById('math-detail').innerHTML =
    '<p><strong>Worked example — ' + escapeHtml(c.model.name) + ':</strong></p>' +
    '<p>Total tokens = ' + words.toLocaleString() + ' words × 1.33 = ' +
    Math.round(c.inTokens + c.outTokens).toLocaleString() + ' tokens</p>' +
    '<p>Input: ' + Math.round(c.inTokens).toLocaleString() + ' tokens × $' + c.model.input_per_1m +
    ' / 1M = $' + c.inCost.toFixed(4) + '</p>' +
    '<p>Output: ' + Math.round(c.outTokens).toLocaleString() + ' tokens × $' + c.model.output_per_1m +
    ' / 1M = $' + c.outCost.toFixed(4) + '</p>' +
    '<p><strong>Total ≈ ' + formatCost(c.total) + ' / month</strong></p>';

  document.getElementById('price-result').hidden = false;
}

document.getElementById('price-form').addEventListener('submit', (e) => {
  e.preventDefault();
  runPricePicker();
});

/* Load the price snapshot. Primary path: the JSON inlined in index.html
 * as <script type="application/json" id="models-data"> — that works from
 * file:// and offline. Fallback: fetch data/models.json (the source of
 * truth kept in the repo); that path needs HTTP. If both fail, the
 * error box is shown and the picker stays hidden. */
function loadModels() {
  const inline = document.getElementById('models-data');
  if (inline) {
    try {
      const data = JSON.parse(inline.textContent);
      if (Array.isArray(data.models) && data.models.length > 0) {
        return Promise.resolve(data.models);
      }
    } catch (e) {
      console.warn('ShopCopilot: inline price data unreadable, trying fetch', e);
    }
  }
  return fetch('data/models.json')
    .then((res) => {
      if (!res.ok) throw new Error('HTTP ' + res.status);
      return res.json();
    })
    .then((data) => data.models);
}

loadModels()
  .then((models) => {
    MODELS = models;
    document.getElementById('price-loading').hidden = true;
    runPricePicker(); /* show a result immediately with the defaults */
  })
  .catch((err) => {
    document.getElementById('price-loading').hidden = true;
    document.getElementById('price-error').hidden = false;
    console.error('ShopCopilot: could not load model prices', err);
  });
