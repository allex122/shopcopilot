# ShopCopilot — Design

## Architecture
Single-page static app. No build step, no backend, no runtime network calls.

```
index.html      — page structure, three tool sections
styles.css      — all styling (navy #0B1220 + gold, responsive)
app.js          — all logic: scoring, content generation, price math
data/models.json — LLM price snapshot (source: llm-pricing-dataset)
```

## Visibility Score — scoring model (transparent, hand-checkable)
Total 100 points across 6 factors. Each factor shows earned / possible.

| Factor | Max | Rule |
|---|---|---|
| Google rating | 20 | rating / 5 × 20 (e.g. 4.5 → 18) |
| Review count | 20 | 0 reviews → 0; 1–9 → 6; 10–29 → 12; 30–99 → 16; 100+ → 20 |
| Photos | 15 | 0 → 0; 1–4 → 5; 5–9 → 10; 10+ → 15 |
| Google Posts / week | 15 | 0 → 0; 1 → 10; 2+ → 15 |
| Website | 15 | yes → 15; no → 0 |
| NAP consistency | 15 | yes → 15; no → 0 |

Score bands: 80–100 Strong, 60–79 Good, 40–59 Needs work, 0–39 At risk.
Gap list = every factor below its max, sorted by points lost (largest first), each with the fix. The 30-day plan always shows all four weeks (foundation, photos/posts, reviews, citations/links) with the shop's own gaps folded into the relevant week.

Demo businesses (labelled DEMO):
- DEMO 1 — "Riverside Cafe", cafe, Khulna, rating 4.2, 18 reviews, 6 photos, 0 posts/week, website yes, NAP no.
- DEMO 2 — "QuickFix Plumbing", plumbing, Dhaka, rating 3.8, 4 reviews, 2 photos, 0 posts/week, website no, NAP no.

Hand-check DEMO 1: 4.2/5×20 = 16.8 → 17 (rounded); reviews 18 → 12; photos 6 → 10; posts 0 → 0; website → 15; NAP → 0. Total = 17+12+10+0+15+0 = 54 → "Needs work".

## Content Generator — generation model
Rule-based templates. 7 posts, one per day, fixed hook rotation:
Mon offer, Tue behind-the-scenes, Wed local-area angle, Thu review spotlight, Fri tip, Sat event/weekend, Sun call to action.
Each post is built from the shop's name, type, offer/event, city if given, and tone (word-choice swaps: friendly / professional / playful). Review replies: positive (thank + invite back), neutral (thank + note the detail), negative (apologise, take offline, offer to fix). Every output block has a Copy button (navigator.clipboard, with fallback).

## Model Price Picker — cost model
- 1 word ≈ 1.33 tokens (stated in the UI).
- Task profiles (stated in the UI):
  - Write social posts: 70% input / 30% output
  - Reply to reviews: 60% input / 40% output
  - Translate: 50% input / 50% output
  - Write captions: 70% input / 30% output
- Monthly cost for a model = (monthly words × 1.33 × input share / 1,000,000 × input price) + (monthly words × 1.33 × output share / 1,000,000 × output price).
- "Cheapest" = lowest monthly cost. "Best value" = cheapest among models with output price ≤ $10/1M and input price ≤ $2.50/1M (a quality floor stated in the UI); if no model meets the floor, best value = cheapest. Top 3 by cost are listed with the math shown.

Hand-check: 10,000 words/month, "write social posts", GPT-4o mini ($0.15 in / $0.60 out): tokens = 13,300; input 9,310 × $0.15/1M = $0.0014; output 3,990 × $0.60/1M = $0.0024; total ≈ $0.0038/month.

## Visual design
- Navy #0B1220 page background, white cards, gold (#D4A017 / #C9A227) accents, dark navy header.
- Tabs or stacked sections with clear headings; big readable score display with a simple bar.
- Responsive: single column under ~720px.
- Small Halloween accent only (e.g. a pumpkin emoji in the header subtitle) — tasteful, not dominant.
