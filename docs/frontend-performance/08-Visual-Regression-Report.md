# Visual Regression Report

Both local production builds produced 94 PNGs each in the ignored .local-cache/responsive/baseline and .local-cache/responsive/optimized directories. These use synthetic fixture data. Filenames match across runs. The 390 px sign-in pair retains the same logo, labels, password toggle and full-width button.

| Compare in both directories | Review |
| --- | --- |
| login390.png | Input and action spacing |
| dashboard-mobile.png and dashboard-tablet.png | Navigation, chart cards and labels |
| detail.png and detail-light390.png | Metric history and light theme |
| deployments-mobile.png | Loading and populated layout |
| alerts-light768.png | Intermediate width |

The Chrome sweep reported zero layout and axe findings in the checked states on both builds. Automated overflow checks alone missed a partially clipped close button after rotating and scrolling the drawer. The added interaction test caught it and passed after the sticky offset correction. The deployment layout-shift sum decreased from 0.201 to 0.048. The server detail sum increased from 0.003 to 0.021. These are observations during navigation, not field CLS.

The screenshots are local evidence. Recreate the core dashboard views with frontend/tests/redesign.cjs on an isolated database using the ports from report 01. It writes to .local-cache/screens/after. The extended capture sweep was local instrumentation. There was no exhaustive manual review or pixel-diff approval of all pairs. Times and chart values can change between runs.
