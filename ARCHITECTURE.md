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
- **Price data is a static snapshot, fetched locally** (`fetch('data/models.json')`).
  Source: Boss's public `llm-pricing-dataset` (github.com/allex122/llm-pricing-dataset),
  commit `d051469`, 2026-12-01; cited in the app footer. The fetch means the page
  must be served over HTTP (e.g. `python3 -m http.server`) — `fetch` is blocked on
  `file://`. The app shows a plain-language error box explaining this if the load
  fails, and logs the error to the console.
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
5. **Price snapshot freshness.** 11 models from commit `d051469` (2026-12-01). The
   dataset itself has 32 models; only 11 well-known ones were bundled. Check that
   the 11 are still the right set and that no price in `models.json` drifted from
   the source commit.
6. **Accessibility.** Tabs are plain buttons (keyboard-focusable) and the score bar
   has an `aria-label`, but there is no ARIA tab pattern (`role=tablist` /
   `aria-selected`) and no focus management when switching tabs. Screen-reader
   behaviour of the tab switch has not been tested.
7. **Edge cases in scoring.** Negative or huge inputs are clamped in
   `readScoreForm` (rating 0–5, counts ≥ 0), but a rating like 4.25 rounds via
   `Math.round` and a decimal review count (e.g. 18.5) is truncated by `parseInt`.
   Neither is validated with a visible error — the form silently corrects.
8. **Copy fallback.** The `execCommand` fallback is deprecated in browsers but
   still works; if both paths fail the button says "Copy failed" and the user can
   select the text manually. Untested on iOS Safari.
9. **Content variety.** With one template per hook, two shops with the same inputs
   get identical weeks. Tone swaps change a few words only. Fine for a demo, thin
   for a real weekly routine — more template variants per hook would be the next step.
10. **Offline claim.** "Works offline once loaded" is true for the page itself, but
    `models.json` is fetched at load time; if the browser cache is cleared offline,
    the Price Picker shows its error box while the other two tools still work.
