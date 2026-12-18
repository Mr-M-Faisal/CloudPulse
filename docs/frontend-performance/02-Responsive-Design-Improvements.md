# Responsive Design Improvements

The small-screen navigation drawer now keeps its header visible while the links scroll. During the 812 × 375 rotation test the old negative sticky offset clipped the close button. The new check scrolls to Settings, checks the close button's bounds and verifies Escape returns focus. The drawer exposes Appearance when the desktop control is hidden.

The dashboard keeps connectivity warnings on narrow screens, accounts for safe areas and allows wrapping. Primary touch controls have 44 px targets and form inputs use 16 px text on small screens. Existing mobile card and table layouts remain in place. Chrome passed the widths in report 07. No physical keyboard, screen reader or device safe-area claim follows from those tests.
