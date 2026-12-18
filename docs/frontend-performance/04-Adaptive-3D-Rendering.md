# Adaptive 3D Rendering

Previously the scene imported Three.js immediately. The new scene waits for sufficient visibility (35%) and idle time. Reduced motion, data saving and very slow connections start with the CSS model and an explicit Load 3D action. Unsupported contexts retain a static model. In the reduced-motion desktop sample the homepage saved 105,666 JS bytes. That saving does not apply to every animated visit.

The renderer considers available CPU, memory and touch hints. It caps pixel ratio at 1, 1.35 or 1.75 and reduces automatic animation work after sustained slow frames. Manual rotation remains available. Visibility handling and GPU cleanup are retained. Chrome exercised manual controls and simulated WebGL failure. Actual thermal load, battery cost and long-running context recovery need device testing.
