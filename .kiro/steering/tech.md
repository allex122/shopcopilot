# Tech steering — ShopCopilot

## Stack
- Plain HTML + CSS + JavaScript. No framework, no build step, no bundler.
- No runtime network calls: `data/models.json` is bundled and fetched locally; no CDN assets (no web fonts, no external JS/CSS) so the app works offline once loaded.
- No backend, no API keys, no analytics, no tracking.

## Rules
- `node --check app.js` must pass before any commit.
- All prices come from `data/models.json` only — never hard-code prices in JS.
- All copy must avoid guarantees ("you will rank #1", "you will earn $X").
- Keep the file set small: index.html, styles.css, app.js, data/models.json, .kiro/, README.md, LICENSE.
