# Core Web Vitals

## Follow-up on PR 12

Local production builds on the same Windows host, Chrome headless, Lighthouse 13.9.0 simulated mobile, normal motion, API health connected. The baseline is 6acc49a. The revision uses an animated CSS preview at widths up to 900 px and loads the interactive WebGL model on request. Wider displays retain automatic loading. The homepage no longer prefetches sign-in and registration. See the original phase results below for the earlier reduced-motion measurements.

| Metric | Before, two runs | Revised, three runs |
| --- | --- | --- |
| Script transfer bytes | 329130 each | 154925 each |
| Script requests | 13 | 9 |
| Performance | 67, 61 | 61, 67, 71 |
| Total blocking time in ms | 5254, 3567 | 2221, 5981, 2493 |
| Largest contentful paint in ms | 836, 2563 | 2777, 785, 784 |
| Layout shift | 0 | 0 |
| Accessibility and best practices | 100 each | 100 each |

Script transfer fell 52.9%. The large WebGL chunk previously accounted for a 938–1314 ms simulated task. It disappeared from initial navigation. Revised median blocking time was 2493 ms and median performance was 67. Both miss release targets. One run was slower than either baseline run. The browser benchmark index varied from 545 to 1428, so do not treat timing deltas as stable speedups.

The revised trace recorded a 549 ms initial document layout and a 234 ms task around first paint with very little main-thread CPU time. A separate minimal HTML control scored 99 with 44 ms TBT. Simplifying the mobile background and removing filter effects produced scores of 60, 65 and 60, so those experimental styles were reverted. The final production build and functional suite used the original styles.

To reproduce, use the isolated stack from report 01, run Lighthouse with performance, accessibility and best-practices categories on the root route, and keep the default mobile simulation. Compare identical hardware and browser settings. On Windows first run scripts/Use-TestCache.ps1 and write reports under .local-cache. Raw local runs are perftools/preopt1–2.json and perftools/light1–3.json within that directory. Profile document layout and frame presentation on an independent hardware-accelerated runner before promotion. Physical phone interaction and field INP remain unverified.

## Mobile lab results

Lighthouse 13.9.0, headless Chrome, simulated mobile, loopback production homepage, three runs per build, database connected. Values are rounded medians. The final runs used the isolated Express app. No real-user p75, field INP, or production Core Web Vitals data is available.

| Metric | Baseline | Optimized | Difference | Verification |
| --- | ---: | ---: | ---: | --- |
| Performance | 69 | 63 | −6 | Failed target 90 |
| Accessibility | 100 | 100 | 0 | Met 95 in automated checks |
| Best practices | 100 | 100 | 0 | Met 90 |
| FCP and LCP in ms | 810 | 2333 | +1523 | LCP below 2500 in median |
| CLS | 0 | 0 | 0 | Met 0.1 |
| TBT in ms | 2876 | 3648 | +772 | Failed target below 200 |
| INP | — | — | — | Awaiting field data |

Performance runs were 70, 69, 68 then 63, 62, 64. Final TBT was 3648, 8236 and 2889 ms. The browser benchmark index differed between sessions (1568 in baseline run one versus 1036 in final run one). Script evaluation and style/layout remained major costs. Host variability prevents attributing the difference solely to the patch. Three additional disconnected database runs scored 68, 44 and 65 with best practices 96. Those are a separate failure scenario.

Before promotion, compare alternating builds on the same idle runner and trace main-thread tasks during hydration and model startup with hardware acceleration. Check long tasks with and without the model visible. Keep reduced motion as a user choice. Avoid inferring interaction latency from load metrics.

## Desktop browser observations

Report 01 describes the local 1440 px audit. Measurements below use medians for overview (dashboard) and detail, one sample elsewhere. JS and total are transfer bytes, heap is sampled JS heap bytes, API is browser request count, timing fields are ms. The cls column sums observed shifts and blocking is a long-task estimate. Neither replaces the formal Lighthouse measurements. These measurements are browser observations only. A short four-search check went from 14.56 to 14.69 MB, insufficient to exclude leaks.

The static build grew from 36 JS chunks totaling 1,963,617 bytes to 40 totaling 2,018,049 (+54,432). Public-layout CI flags 330,000 bytes or more per reduced-motion public navigation, about 13% above the prior 291,466 maximum to allow chunk variation. The layout checks reject overflow. Review populated chart transfers above 350 kB and overview requests above 53 against the original 331 kB and 51–53 request range. Keep noisy timing, heap and chart-cost comparisons advisory pending stable repeat measurements.

| Route | Metric | Baseline | Optimized | Difference |
| --- | --- | ---: | ---: | ---: |
| home | requests | 16 | 24 | 8 |
| home | api | 1 | 1 | 0 |
| home | js | 291466 | 185800 | -105666 |
| home | total | 313322 | 214310 | -99012 |
| home | heap | 8375494 | 4398190 | -3977304 |
| home | fcp | 1140 | 1048 | -92 |
| home | lcp | 1140 | 1048 | -92 |
| home | ttfb | 270.4 | 300.7 | 30.3 |
| home | cls | 0 | 0 | 0 |
| home | blocking | 726 | 38 | -688 |
| login | requests | 20 | 21 | 1 |
| login | api | 0 | 0 | 0 |
| login | js | 184356 | 185800 | 1444 |
| login | total | 210424 | 212196 | 1772 |
| login | heap | 13588298 | 7902005 | -5686293 |
| login | fcp | 372 | 264 | -108 |
| login | lcp | 372 | 264 | -108 |
| login | ttfb | 15.6 | 15.8 | 0.2 |
| login | cls | 0 | 0 | 0 |
| login | blocking | 0 | 0 | 0 |
| register | requests | 20 | 21 | 1 |
| register | api | 0 | 0 | 0 |
| register | js | 184356 | 185800 | 1444 |
| register | total | 210533 | 212307 | 1774 |
| register | heap | 15106527 | 10906800 | -4199727 |
| register | fcp | 100 | 160 | 60 |
| register | lcp | 100 | 160 | 60 |
| register | ttfb | 6.7 | 7.3 | 0.6 |
| register | cls | 0 | 0 | 0 |
| register | blocking | 0 | 0 | 0 |
| empty | requests | 48 | 36 | -12 |
| empty | api | 7 | 6 | -1 |
| empty | js | 330948 | 209497 | -121451 |
| empty | total | 373918 | 244517 | -129401 |
| empty | heap | 24360062 | 17930324 | -6429738 |
| empty | fcp | 688 | 796 | 108 |
| empty | lcp | 1204 | 996 | -208 |
| empty | ttfb | 440.1 | 69.9 | -370.2 |
| empty | cls | 0.032 | 0.032 | 0 |
| empty | blocking | 15 | 16 | 1 |
| dashboard | requests | 52 | 39 | -13 |
| dashboard | api | 8 | 7 | -1 |
| dashboard | js | 330948 | 342275 | 11327 |
| dashboard | total | 381887 | 383457 | 1570 |
| dashboard | heap | 56776770 | 59415972 | 2639202 |
| dashboard | fcp | 156 | 264 | 108 |
| dashboard | lcp | 224 | 264 | 40 |
| dashboard | ttfb | 56.7 | 24.7 | -32 |
| dashboard | cls | 0.098 | 0.018 | -0.079 |
| dashboard | blocking | 193 | 180 | -13 |
| servers | requests | 50 | 35 | -15 |
| servers | api | 5 | 5 | 0 |
| servers | js | 197311 | 199737 | 2426 |
| servers | total | 246917 | 237328 | -9589 |
| servers | heap | 63459788 | 56250939 | -7208849 |
| servers | fcp | 216 | 488 | 272 |
| servers | lcp | 216 | 488 | 272 |
| servers | ttfb | 73.2 | 47.4 | -25.8 |
| servers | cls | 0 | 0 | 0 |
| servers | blocking | 0 | 0 | 0 |
| detail | requests | 50 | 36 | -14 |
| detail | api | 5 | 4 | -1 |
| detail | js | 330789 | 342135 | 11346 |
| detail | total | 381185 | 381762 | 577 |
| detail | heap | 75758439 | 67725430 | -8033009 |
| detail | fcp | 156 | 212 | 56 |
| detail | lcp | 188 | 228 | 40 |
| detail | ttfb | 31.6 | 20.3 | -11.3 |
| detail | cls | 0.003 | 0.021 | 0.018 |
| detail | blocking | 192 | 179 | -13 |
| setup | requests | 51 | 41 | -10 |
| setup | api | 6 | 7 | 1 |
| setup | js | 330789 | 342135 | 11346 |
| setup | total | 381538 | 383470 | 1932 |
| setup | heap | 66767504 | 50061513 | -16705991 |
| setup | fcp | 264 | 296 | 32 |
| setup | lcp | 816 | 296 | -520 |
| setup | ttfb | 97.5 | 64.9 | -32.6 |
| setup | cls | 0 | 0 | 0 |
| setup | blocking | 0 | 0 | 0 |
| monitors | requests | 38 | 22 | -16 |
| monitors | api | 2 | 2 | 0 |
| monitors | js | 197509 | 199935 | 2426 |
| monitors | total | 237385 | 227841 | -9544 |
| monitors | heap | 32662956 | 30889555 | -1773401 |
| monitors | fcp | 148 | 192 | 44 |
| monitors | lcp | 148 | 192 | 44 |
| monitors | ttfb | 43.1 | 34.5 | -8.6 |
| monitors | cls | 0 | 0 | 0 |
| monitors | blocking | 0 | 0 | 0 |
| alerts | requests | 38 | 22 | -16 |
| alerts | api | 2 | 2 | 0 |
| alerts | js | 196856 | 199282 | 2426 |
| alerts | total | 236777 | 226950 | -9827 |
| alerts | heap | 57712698 | 55979745 | -1732953 |
| alerts | fcp | 160 | 492 | 332 |
| alerts | lcp | 160 | 492 | 332 |
| alerts | ttfb | 54.4 | 35.2 | -19.2 |
| alerts | cls | 0 | 0 | 0 |
| alerts | blocking | 0 | 0 | 0 |
| incidents | requests | 40 | 24 | -16 |
| incidents | api | 2 | 2 | 0 |
| incidents | js | 195484 | 197910 | 2426 |
| incidents | total | 237184 | 227681 | -9503 |
| incidents | heap | 37248991 | 35368282 | -1880709 |
| incidents | fcp | 152 | 592 | 440 |
| incidents | lcp | 152 | 592 | 440 |
| incidents | ttfb | 50.2 | 26.3 | -23.9 |
| incidents | cls | 0 | 0 | 0 |
| incidents | blocking | 0 | 0 | 0 |
| docker | requests | 42 | 24 | -18 |
| docker | api | 4 | 4 | 0 |
| docker | js | 325222 | 203101 | -122121 |
| docker | total | 364455 | 230171 | -134284 |
| docker | heap | 61421334 | 58274267 | -3147067 |
| docker | fcp | 164 | 448 | 284 |
| docker | lcp | 164 | 448 | 284 |
| docker | ttfb | 39.3 | 29.2 | -10.1 |
| docker | cls | 0.014 | 0.014 | 0 |
| docker | blocking | 0 | 2 | 2 |
| costs | requests | 42 | 25 | -17 |
| costs | api | 3 | 3 | 0 |
| costs | js | 335911 | 332643 | -3268 |
| costs | total | 374213 | 358811 | -15402 |
| costs | heap | 43842953 | 41953387 | -1889566 |
| costs | fcp | 140 | 544 | 404 |
| costs | lcp | 488 | 676 | 188 |
| costs | ttfb | 36.7 | 39.6 | 2.9 |
| costs | cls | 0 | 0 | 0 |
| costs | blocking | 0 | 26 | 26 |
| deployments | requests | 44 | 26 | -18 |
| deployments | api | 6 | 6 | 0 |
| deployments | js | 325608 | 203508 | -122100 |
| deployments | total | 366629 | 231892 | -134737 |
| deployments | heap | 41095213 | 39215902 | -1879311 |
| deployments | fcp | 180 | 168 | -12 |
| deployments | lcp | 412 | 168 | -244 |
| deployments | ttfb | 39.5 | 33.7 | -5.8 |
| deployments | cls | 0.201 | 0.048 | -0.154 |
| deployments | blocking | 0 | 0 | 0 |
| health | requests | 43 | 33 | -10 |
| health | api | 3 | 3 | 0 |
| health | js | 324281 | 335767 | 11486 |
| health | total | 364878 | 367881 | 3003 |
| health | heap | 52704966 | 48604275 | -4100691 |
| health | fcp | 128 | 148 | 20 |
| health | lcp | 128 | 148 | 20 |
| health | ttfb | 38.8 | 34.1 | -4.7 |
| health | cls | 0 | 0 | 0 |
| health | blocking | 123 | 72 | -51 |
| settings | requests | 38 | 24 | -14 |
| settings | api | 2 | 2 | 0 |
| settings | js | 196313 | 198739 | 2426 |
| settings | total | 235983 | 227377 | -8606 |
| settings | heap | 59897907 | 55156397 | -4741510 |
| settings | fcp | 292 | 252 | -40 |
| settings | lcp | 292 | 252 | -40 |
| settings | ttfb | 52.8 | 32.1 | -20.7 |
| settings | cls | 0 | 0 | 0 |
| settings | blocking | 37 | 33 | -4 |
| integrations | requests | 40 | 32 | -8 |
| integrations | api | 4 | 4 | 0 |
| integrations | js | 195564 | 197990 | 2426 |
| integrations | total | 235116 | 231162 | -3954 |
| integrations | heap | 76484864 | 71569123 | -4915741 |
| integrations | fcp | 196 | 512 | 316 |
| integrations | lcp | 196 | 512 | 316 |
| integrations | ttfb | 40.9 | 25 | -15.9 |
| integrations | cls | 0.001 | 0.001 | 0 |
| integrations | blocking | 0 | 0 | 0 |
