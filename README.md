# ShopCopilot — AI business copilot for small local shops

**Kiroween 2026 — Frankenstein track.** One static page that stitches three tools into a single app for small local businesses (cafes, restaurants, plumbers, dentists, auto repair):

1. **Visibility Score** — a Google Business Profile / Google Maps audit. Enter rating, reviews, photos, posts, website and NAP consistency and get a transparent 0–100 score with a per-factor breakdown, a prioritised gap list, and a 30-day fix plan.
2. **Content Generator** — a week of Google Posts (7 posts, one per day, varied hooks) plus 3 review-reply templates, generated rule-based from the shop's own words. Every output has a copy button.
3. **Model Price Picker** — pick the cheapest / best-value LLM for the shop's content work, with the monthly cost math shown for the top 3 models.

No backend, no API keys, no signup, no tracking. Works offline once loaded.

## Run it

```bash
# any static server works; the page also opens directly from file:// —
# the price data is inlined in index.html (data/models.json is kept in
# the repo as the source of truth)
python3 -m http.server 8000
# open http://localhost:8000
```

Or open the live demo: https://raw.githack.com/allex122/shopcopilot/0f2ac1c/index.html
(GitHub Pages is blocked on this account by a billing flag, so the demo runs from the same public repo files through a CDN. If Pages is fixed later, the demo moves back to https://allex122.github.io/shopcopilot/.)

## How the numbers work

- **Visibility Score** — 100 points across 6 factors (rating 20, reviews 20, photos 15, posts 15, website 15, NAP consistency 15). Every factor shows earned / possible, so the score is hand-checkable. No ranking guarantees anywhere.
- **Content Generator** — rule-based templates with a fixed hook rotation (offer, behind-the-scenes, local-area, review spotlight, tip, event, call to action). No LLM calls.
- **Price Picker** — assumes 1 word ≈ 1.33 tokens, with a stated input/output split per task. All prices come from the bundled snapshot (inlined in `index.html`; source of truth `data/models.json`).

## Data sources

- LLM prices: [github.com/allex122/llm-pricing-dataset](https://github.com/allex122/llm-pricing-dataset) — `data/models.json`, commit `d051469`, 2026-12-01. The snapshot is bundled in this repo (`data/models.json`) and cited in the app footer. Prices change — treat figures as estimates, not live quotes.
- Visibility scoring and the 30-day plan follow standard Google Business Profile checklist practice (profile foundation, photos/posts, reviews, citations/links).

## Kiro usage

This project was built spec-first: the spec lives in `.kiro/specs/shopcopilot/` (requirements → design → tasks), with steering in `.kiro/steering/` and on-save checks in `.kiro/hooks/hooks.json`. Kiro CLI 3.8.1 is installed on the build machine, but no authenticated Kiro agent session ran during this build (sign-in needs the owner's browser OAuth). The honest, full log is in `.kiro/notes/kiro-usage-log.md` — please read it before repeating any Kiro claim about this project.

## Architecture

See [ARCHITECTURE.md](ARCHITECTURE.md) for decisions, trade-offs, and open questions for reviewers.

## License

MIT — see [LICENSE](LICENSE).
