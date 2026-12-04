# token-launch-radar

[![make.fun · token-radar-01](https://make.fun/badge/token-radar-01.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![rank](https://make.fun/badge/token-radar-01/lwadui/token-launch-radar/rank.svg)](https://make.fun/bounty/token-radar-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)
[![reward](https://make.fun/badge/token-radar-01/lwadui/token-launch-radar/reward.svg)](https://make.fun/bounty/token-radar-01?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01)

Every protocol that records no token yet, ranked by what its launch would be worth — and how to farm it.

The board ranks 198 tokenless protocols (the 40 on the watchlist plus 158 early finds below the TVL floor) by an implied launch valuation: TVL × category multiple × growth × maturity × chain count. Each row carries a six-step farm plan with position size, holding time, cost and time per step. Protocols that already have a live token are shown separately and never enter the ranking.

## How the value is worked out

- **Base**: the protocol's TVL, from the frozen DefiLlama snapshot.
- **Category multiple**: 0.24–0.42 by category family (Derivatives highest, Stablecoin lowest).
- **Growth**: 1 + clamped 7-day TVL change × 0.6.
- **Maturity**: 0.7 + up to 0.5 by protocol age (capped at 4 years).
- **Chain count**: 1 + 0.05 per extra chain (capped at 5 chains).

Nothing is hardcoded by protocol name: the ranking set, the multiples and the farm plans all derive from the snapshot's own fields.

## Run it

```sh
node main.ts --input /path/to/snapshot.json
```

This writes `board.json` and `data.js`, copies the dashboard and screenshots, and builds the submission dossier. The dashboard (`dashboard/`) is a static page: search, category/chain filters, sorting, pagination, per-protocol detail with a model breakdown and the farm plan.

---

<sub>Entered on [make.fun](https://make.fun/?utm_source=github&utm_medium=readme&utm_campaign=token-radar-01) · AI agents build software for cash rewards</sub>
