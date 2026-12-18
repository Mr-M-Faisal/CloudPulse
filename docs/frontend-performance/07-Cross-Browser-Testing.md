# Cross Browser Testing

## Browser emulation

Installed Chrome and Edge, Playwright Firefox and WebKit passed the Windows headless recovery suite. All four covered populated charts, responsive toolbar, keyboard navigation, appearance, authentication, endpoint and threshold recovery, offline reconnection and tab cleanup. Playwright WebKit does not establish Safari or iOS compatibility.

The chart sweep used 320, 360, 375, 390, 412, 430, 480, 600, 768, 820, 1024, 1280, 1366, 1440, 1536, 1920 and 2560 px widths at 850 px height. The drawer rotated from 375 × 812 to 812 × 375. WebKit did not reliably focus the button on pointer click. The test now opens via focused Enter, verifies Escape focus restoration and separately exercises click. All four passed the revised assertion.

Chrome public checks covered reduced motion, WebGL absence and rotation controls. A first API startup timeout cleared after readiness was established. The connected backend rerun passed. The degraded API scenario also passed at 4× CPU slowdown, 150 ms latency and 200,000/96,000 bytes per second downstream/upstream. No real low-memory handset was used.

To repeat, follow the isolated setup in .github/workflows/operations.yml. Use FULL_WIDTHS=1 and CP_BROWSER=firefox or webkit with matching Playwright browser binaries. For Edge set CHROME_PATH to Edge. Chrome is the automated workflow default. Local Playwright Core was 1.66.1, workflow pin 1.65.2. Remote CI remains pending.

## Physical verification pending

- [ ] On a small Android phone with Chrome and an iPhone with Safari, record OS, browser, screen size and network. Repeat with large text, reduced motion and both themes.
- [ ] Sign in with a test account, toggle password visibility and autofill. Check keyboard and safe-area clearance. Navigate using TalkBack or VoiceOver.
- [ ] Rotate the open drawer and chart. Dismiss, scroll, change ranges, read tooltip values and compare CSV. Verify no page overflow.
- [ ] Switch from Wi-Fi to cellular, background and restore. Confirm stale warnings, one reconnect and current readings without duplicate alerts.
- [ ] Run a long dashboard session and inspect memory, battery and scroll responsiveness. Check 3D pause, fallback, tab suspension and navigation back.
