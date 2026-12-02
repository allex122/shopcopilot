# ShopCopilot — Requirements

## Overview
ShopCopilot is a single-page static web app for small local shops (cafes, restaurants, plumbers, dentists, auto repair). It stitches three tools into one page:

1. **Visibility Score** — a local-visibility (Google Business Profile / Google Maps) audit with a transparent 0–100 score, a prioritised gap list, and a 30-day fix plan.
2. **Content Generator** — 7 Google Posts for the week plus 3 review-reply templates, generated rule-based from the shop's own inputs.
3. **Model Price Picker** — pick the cheapest / best-value LLM for the shop's content work, using a bundled static snapshot of public LLM prices.

## Users
- Small local business owners with little or no marketing budget.
- Hackathon judges (Kiroween 2026, Frankenstein track) who need to see all three tools work in one click.

## Functional requirements

### R1 — Visibility Score
- R1.1 Inputs: business name, category (cafe / restaurant / plumbing / dental / auto / other), city, Google rating (0–5), review count, photo count, Google Posts per week, has website (yes/no), NAP (name/address/phone) consistent everywhere (yes/no).
- R1.2 Output: a score 0–100 with a per-factor breakdown (each factor shows points earned / points possible).
- R1.3 Output: a gap list in priority order — each gap names the problem, why it matters, and the fix.
- R1.4 Output: a 30-day fix plan in 4 weeks (Week 1 foundation, Week 2 photos/posts, Week 3 reviews, Week 4 citations/links), mirroring the real GBP checklist logic.
- R1.5 Two demo businesses are prefilled (clearly labelled DEMO) so the tool works in one click: a cafe and a plumbing company.
- R1.6 Score math must be transparent and hand-checkable. No invented data, no ranking guarantees anywhere in the copy.

### R2 — Content Generator
- R2.1 Inputs: business type, business name, this week's offer/event, tone (friendly / professional / playful).
- R2.2 Output: 7 Google Posts, one per day, with varied hooks — offer, behind-the-scenes, local-area angle, review spotlight, tip, event, call to action.
- R2.3 Output: 3 review-reply templates (positive, neutral, negative).
- R2.4 Generation is rule-based with real variety: hooks and angles rotate, the business's own words (name, offer, area) are used.
- R2.5 Every generated output has a copy button.

### R3 — Model Price Picker
- R3.1 Data: a bundled static JSON snapshot (`data/models.json`) of ~10 well-known LLM models with input/output price per 1M tokens, taken from the public dataset github.com/allex122/llm-pricing-dataset, with source + date cited in the app footer and README.
- R3.2 Inputs: task (write social posts / reply to reviews / translate / write captions), monthly volume (words per month).
- R3.3 Output: cheapest model, best-value model, and estimated monthly cost for the top 3, with the math shown (tokens assumed, price applied).
- R3.4 Token assumption must be stated in the UI (e.g. 1 word ≈ 1.33 tokens; task split input/output). Estimates are labelled estimates.

### R4 — Page & deployment
- R4.1 Single page, tabbed or stacked sections for the three tools. Works offline once loaded (no API keys, no backend, no network calls at runtime except loading local files).
- R4.2 Responsive layout; readable on a phone.
- R4.3 Brand: clean, navy #0B1220 + gold; small tasteful Halloween accent is allowed.
- R4.4 Public GitHub repo with MIT LICENSE; deployed on GitHub Pages; README explains what it is, how to run it, the three tools, data sources, and Kiro usage.

## Non-functional requirements
- N1 No build step: plain HTML/CSS/JS.
- N2 No secrets, no API keys, no analytics, no tracking.
- N3 All files load locally; no external CDN assets (offline-safe).
- N4 `/.kiro` directory at repo root, never gitignored.
