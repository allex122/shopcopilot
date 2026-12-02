# Structure steering — ShopCopilot

```
shopcopilot/
├── index.html                 — page structure, three tool sections
├── styles.css                 — all styling
├── app.js                     — all logic
├── data/
│   └── models.json            — LLM price snapshot (+ _meta source/date)
├── .kiro/
│   ├── specs/shopcopilot/     — requirements.md, design.md, tasks.md
│   ├── steering/              — product.md, tech.md, structure.md
│   ├── hooks/hooks.json       — on-save check configuration
│   └── notes/kiro-usage-log.md — honest log of Kiro tooling actually used
├── README.md
└── LICENSE                    — MIT
```

## Rules
- `.kiro/` lives at the repo root and is NEVER in `.gitignore` (Kiroween eligibility).
- No `.github/workflows/` (the publishing token lacks workflow scope).
- No `node_modules`, no secrets, no API keys anywhere in the repo.
- Screenshots for the demo video live outside the repo, under `~/workspace/kiroween/`.
