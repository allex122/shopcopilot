# ShopCopilot — Tasks

- [x] 1. Specs: write requirements.md, design.md, tasks.md (this file) in `.kiro/specs/shopcopilot/`
- [x] 2. Pricing data: fetch `data/models.json` from github.com/allex122/llm-pricing-dataset (11 models, commit d051469, 2026-12-01)
- [x] 3. Steering: write `.kiro/steering/product.md`, `tech.md`, `structure.md`
- [x] 4. Hooks: write `.kiro/hooks/hooks.json` (on-save format/lint/test checks as config)
- [x] 5. Kiro CLI attempt: try installing Kiro CLI; if sign-in is required, stop and log honestly in `.kiro/notes/kiro-usage-log.md`
- [x] 6. App shell: `index.html` + `styles.css` — header, three tool sections, footer with data sources
- [x] 7. Visibility Score: form + demo prefill + scoring + breakdown + gap list + 30-day plan (`app.js`)
- [x] 8. Content Generator: inputs + 7 posts + 3 review replies + copy buttons (`app.js`)
- [x] 9. Model Price Picker: load `data/models.json`, task + volume inputs, cheapest/best-value/top-3 with math shown (`app.js`)
- [x] 10. Verify: `node --check app.js`; serve locally; click through all three tools with demo data; hand-check one visibility score and one price estimate; fix errors
- [x] 11. Screenshots: save 3–5 screenshots of the working app under `~/workspace/kiroween/`
- [x] 12. Repo: new public repo github.com/allex122/shopcopilot, MIT LICENSE, README.md; no `.github/workflows/*`; push via gh CLI
- [ ] 13. Deploy: enable GitHub Pages from main branch; verify live URL returns 200 and the app renders — Pages ENABLED (source main, path /, legacy build) but live URL still 404 after ~20 min and 3 build triggers (2x POST /pages/builds -> "queued", 1x PUT config re-save); builds list stays empty, no build record ever created; repo itself is public and 200. Needs a later re-check; do NOT switch hosts without reporting.
- [x] 14. Report: repo URL, live URL, honest Kiro-usage summary, verification notes, screenshot paths

## Fix round (2026-12-02, after Claude/FableAI cross-check — parent triaged; items 1–4, 6–7, 10 resolved, 8–9 stay acceptable)

- [x] 15. Inline the price data: `data/models.json` content inlined in `index.html` as `<script type="application/json" id="models-data">`; `app.js` reads the DOM first, fetch is fallback only; `data/models.json` kept as source of truth
- [x] 16. Visible rating validation: empty / non-numeric / out-of-range rating shows inline error "Please enter a rating from 0 to 5" and the score does not run; same inline-error treatment for review/photo/post counts
- [x] 17. Posts gap-title copy bug: posts = 1 now reads "Only 1 Google Post per week"; posts = 0 keeps "No Google Posts this week"
- [x] 18. Add Claude 3.5 Haiku (input 0.8 / output 4.0 per 1M, verbatim from source dataset commit d051469) to `data/models.json` + inline block (12 models now); visible snapshot note next to the top-3 table; "Best value" floor line under the pick
- [x] 19. ARIA tab pattern: `role="tablist"` / `role="tab"` / `aria-selected` / `aria-controls` / `tabpanel`, arrow-key + Home/End switching, tabindex management; click behaviour unchanged
- [x] 20. Price-summary edge: when cheapest total equals priciest total, show neutral copy "All listed models cost about the same for this volume."
- [x] 21. Docs: ARCHITECTURE.md + kiro-usage-log.md updated for this fix round; re-verified (node --check, local serve, headless load, demo hand-checks, file:// check, rating-error test)
