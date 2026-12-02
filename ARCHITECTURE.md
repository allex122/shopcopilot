# ShopCopilot — Architecture

Short design record for the Kiroween 2026 hackathon (Frankenstein track), written so a
second-model reviewer can check the decisions quickly. Source of truth for behaviour:
`.kiro/specs/shopcopilot/requirements.md` and `.kiro/specs/shopcopilot/design.md`.

## What it is

A single-page static web app for small local shops (cafes, restaurants, plumbers,
dentists, auto repair). Three tools on one page, tabbed:

1. **Visibility Score** — transparent 0–100 Google Business Profile self-audit, gap list,
   30-day fix plan.
2. **Content Generator** — 7 Google Posts (one per day) + 3 review-reply templates,
   generated from the shop's own inputs.
3. **Model Price Picker** — cheapest / best-value LLM for the shop's content work,
   priced from a bundled static snapshot (`data/models.json`).

## Decisions

- **Plain HTML/CSS/JS, no build step, no framework, no CDN, no web fonts.**
  `index.html` (structure) + `styles.css` (all styling) + `app.js` (all logic). A judge
  can open the folder and read everything in minutes; nothing to install or compile.
- **No backend, no API keys, no analytics, no tracking.** The app works offline once
  loaded. This is a deliberate constraint, not a missing feature — a small shop should
  not need an account or a key to check its own visibility.
- **Price data is a static snapshot, inlined in the page** (`<script
  type="application/json" id="models-data">` in `index.html`; `app.js` reads it
  from the DOM). Source: Boss's public `llm-pricing-dataset`
  (github.com/allex122/llm-pricing-dataset), commit `d051469`, 2026-12-01;
  cited in the app footer and next to the top-3 table. `data/models.json` is
  kept in the repo as the source of truth and is only a fetch fallback, so
  the page works from `file://` and truly offline. 12 models bundled
  (Claude 3.5 Haiku added in the 2026-12-02 fix round).
- **Rule-based content, not LLM calls.** The Content Generator uses fixed hook
  rotation (Mon offer → Sun CTA) with template slots filled from the shop's name,
  type, offer, city, plus small tone word-swaps (friendly / professional / playful).
  Deterministic, instant, free, and reviewable — a judge can see exactly why a post
  says what it says.
- **Scoring is hand-checkable by design.** Every factor's rule is printed under the
  form and the result shows earned/possible per factor plus points lost. Demo 1
  (Riverside Cafe) hand-checks to 54: rating 4.2/5×20 = 16.8 → 17; 18 reviews → 12;
  6 photos → 10; 0 posts → 0; website → 15; NAP inconsistent → 0.
- **Copy buttons** use `navigator.clipboard.writeText` with a hidden-textarea +
  `document.execCommand('copy')` fallback, because clipboard API needs a secure
  context and can be unavailable on plain HTTP.
- **No ranking guarantees anywhere in the copy.** Scores and plans are labelled
  estimates; the footer and the result panel both say so.

## Fix round (2026-12-02, after a Claude/FableAI cross-check — parent triaged the review)

- **Inline price data (was item 10).** RESOLVED: the snapshot is now inlined in
  `index.html`; the app works from `file://` and offline. The "works offline
  once loaded" claim is now true without qualification. `data/models.json`
  stays as source of truth; fetch is fallback only.
- **Rating validation (was item 7).** RESOLVED: an empty, non-numeric or
  out-of-range rating now shows a visible inline error ("Please enter a rating
  from 0 to 5") and the score does not run. Same inline-error treatment for
  review/photo/post counts. No silent clamping of user input any more.
- **Posts gap-title copy bug** (found by the parent, Claude missed it).
  RESOLVED: posts = 1 now reads "Only 1 Google Post per week"; posts = 0
  keeps "No Google Posts this week".
- **Claude 3.5 Haiku added.** 12 models bundled now (was 11), input 0.8 /
  output 4.0 per 1M, verbatim from source dataset commit `d051469`. A visible
  note next to the top-3 table says "Prices: snapshot of the
  llm-pricing-dataset, 2026-12-01 — check the provider before buying." The
  "Best value" pick now states its floor underneath (output ≤ $10/1M and
  input ≤ $2.50/1M).
- **ARIA tab pattern (was item 6).** RESOLVED: `role="tablist"` / `role="tab"` /
  `aria-selected` / `aria-controls` / `role="tabpanel"`, arrow-key + Home/End
  switching, tabindex management. Click behaviour unchanged. Screen-reader
  behaviour still not tested on a real screen reader.
- **Price-summary edge.** RESOLVED: when cheapest total equals priciest total,
  the summary reads "All listed models cost about the same for this volume."
  instead of "saves you $0.00/month".
- **Items 1–4 (rounding, token assumption, task splits, value floor)** are
  unchanged and stay as documented — they were checked, not changed.
- **Items 8–9 (copy fallback, content variety)** stay acceptable as documented.

## Trade-offs

| Choice | What we gain | What we give up |
|---|---|---|
| Static price snapshot vs live API | Free, offline, deterministic; no keys, no rate limits | Prices go stale — snapshot date is cited, and the UI says to check the provider before buying |
| Rule-based content vs LLM calls | Instant, $0, private, reproducible | Less creative variety; posts follow visible templates. A shop that wants original copy still needs a human or an LLM |
| Hand-built scoring vs real GBP data | Transparent, works without a Google account | It is a self-assessment, not a measurement — it trusts the numbers the owner types in |
| Tabs vs one long scroll | Judges see all three tools at a glance | A phone user has to tap to reach tools 2–3 (tabs collapse to a vertical stack under 720px) |
| No build step vs bundler | Zero tooling, trivial to host on GitHub Pages | No minification, no TypeScript safety net; correctness relies on hand-checks and `node --check` |

## What I am unsure about — reviewer, please double-check

1. **Rating rounding.** 4.2/5×20 = 16.8 is rounded to 17 with `Math.round`. The design
   doc's hand-check does the same, but a reviewer should confirm rounding (not
   flooring) is the intended rule — it matters at band edges (e.g. 79.5 vs 80).
2. **Token assumption.** 1 word ≈ 1.33 tokens is a rough English average. It is
   wrong for Bangla, for heavy punctuation, and for short social posts; costs are
   therefore order-of-magnitude estimates, not quotes. The UI states this, but the
   number itself is the weakest assumption in the app.
3. **Task input/output splits** (70/30, 60/40, 50/50) are judgement calls from the
   design doc, not measured from real usage. If a shop pastes long reviews as input,
   reply-to-reviews will be far more input-heavy than 60/40.
4. **"Best value" quality floor** (output ≤ $10/1M, input ≤ $2.50/1M) is an arbitrary
   threshold chosen to keep the pick off the cheapest tiny models while staying cheap.
   It is stated in the UI, but a reviewer should sanity-check whether the floor
   actually separates "good enough" models from toy ones for this dataset.
5. **Price snapshot freshness.** 12 models from commit `d051469` (2026-12-01)
   (was 11; Claude 3.5 Haiku added 2026-12-02 from the same commit). The
   dataset itself has 32 models; only 12 well-known ones were bundled. Check that
   the 12 are still the right set and that no price in `models.json` drifted from
   the source commit.
6. **Accessibility.** Tabs now follow the ARIA tab pattern (`role=tablist` /
   `aria-selected`, arrow-key switching, tabindex management — fixed
   2026-12-02) and the score bar has an `aria-label`. Screen-reader behaviour
   of the tab switch has not been tested on a real screen reader.
7. **Edge cases in scoring.** A rating like 4.25 rounds via `Math.round` and is
   accepted; a decimal review count (e.g. 18.5) now shows a visible inline
   error instead of being silently truncated (fixed 2026-12-02). Empty or
   non-numeric rating/count inputs show inline errors and the score does not
   run.
8. **Copy fallback.** The `execCommand` fallback is deprecated in browsers but
   still works; if both paths fail the button says "Copy failed" and the user can
   select the text manually. Untested on iOS Safari.
9. **Content variety.** With one template per hook, two shops with the same inputs
   get identical weeks. Tone swaps change a few words only. Fine for a demo, thin
   for a real weekly routine — more template variants per hook would be the next step.
10. **Offline claim.** RESOLVED 2026-12-02: the price data is now inlined in
    `index.html`, so the page works fully offline and from `file://`. The
    fetch of `data/models.json` is only a fallback if the inline block is
    missing or unreadable.
