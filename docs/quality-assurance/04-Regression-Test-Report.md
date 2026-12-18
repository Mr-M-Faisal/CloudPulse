# Regression record

Fresh git archives used locked npm dependencies for both components and isolated Python environments. Main and the combined revision passed installation, pip consistency, compilation, frontend lint and production build. Backend has no separate lint script. Build wall times 47.4 and 68.4 seconds respectively, different machine contention. Raw static JS totals 1,961,832 and 1,963,619 bytes (+1,787, across all chunks). Server canary absent from candidate client JS. These are not page download sizes.

|Candidate runner|Pass / reported|Observations|
|---|---:|---|
|npm test in backend with disposable MongoDB|45 / 45|40.786 s, zero skips. Includes readiness parent and six subtests|
|Python unittest|14 / 14|5.095 s. Includes host collection, bootstrap selection, shell rejection and damaged archive checks|
|Workspace Node tests|7 / 7|Includes missing counter and reboot cases|
|Release verifier fixture|1 / 1|Mock transport|
|Release package, shell syntax, lint and build|Successful|Separate commands, excluded from runner sums|

Reproduction on combined pre-fix code failed session disconnect and both late-metadata cases. HTTP 408 failed a targeted test. All passed after corrections. Initial overlap-test assumption about which worker would win was invalid. The revised test counts claims across workers and checks the persisted winner. Multi-tab setup now uses a shared context. Chrome rerun and remaining limits in report 13.

## What the tests cannot establish

A skipped integration suite without TEST_MONGODB_URI can give a misleading green run. Bootstrap shell parsing cannot demonstrate systemd recovery. A verifier fixture cannot establish hosted identity. A screenshot or download alone cannot prove correct calculations, hence direct CSV value checks. Optional candidate agent changes are separate from the published archive. No evidence supports claims of automatic host replacement, a durable offline replay queue or learned seasonality. See report 11 for actual analytics.

Warnings include an ESLint deprecation and Node module-type detection for JS utility imports. No dependency upgrade was folded into testing.
