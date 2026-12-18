# Frontend baseline, 18 December 2026

The local maintenance/responsiveness-performance branch starts from origin/main 706f92653e4a9960bfcacecdf2976da479c725b5. The previous testing branch had the same tree. Two pre-existing untracked AGENTS.md files were kept out of commits. No hosted tests or production accounts were needed.

## Method

Windows, Chrome headless, Next 16.5.1 production server on 18303, separate Express API on 18503 and isolated MongoDB on 28457. Fresh ui database and synthetic dashboard fixtures from frontend/tests/redesign.cjs. Use scripts/Use-TestCache.ps1 from the root before Windows tests. All scratch files reside under .local-cache. Neither server timing nor browser results represent Render, Vercel or Atlas latency.

Baseline build produced 36 static JS files totaling 1,963,617 bytes. Desktop navigation measurements at 1440 px used disabled browser caching, reduced motion and resource timing. Three overview and detail loads, single samples elsewhere. The overview initiated 51–53 requests including eight client API requests. The alert bell and overview requested incidents separately. The empty dashboard transferred about 331 kB of JS, including chart code. The deployments screen recorded a layout shift sum of 0.20 as four independent placeholders disappeared.

## Code review

- App Router pages fetch private resources with no-store and cookies. Workspace preferences and socket ownership are user scoped. No framework change, external fonts or new image pipeline needed.
- The rail prefetched links in the background. A 5 s server fetch timeout could expire while the dashboard layout itself was awaiting authentication. Its nested boundary could not catch this.
- Recharts prepared CSV values during render and updated on every resize. The 15 s freshness clock rebuilt props. Existing APIs already aggregate by time window. Do not thin the exported series.
- WebGL imported immediately and used one pixel-ratio cap for every device. A reduced-motion visit still initialized Three.js. Existing visibility handling and geometry disposal were worth keeping.
- Mobile CSS hid connection warnings and appearance controls. A 40 px touch target, input sizing and scrolling dialog headers warranted changes even though all baseline workspace width and axe assertions passed.

See reports 06 and 08 for comparable evidence. No field telemetry was collected.
