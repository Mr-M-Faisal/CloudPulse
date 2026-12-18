# CloudPulse verification plan · 18 December 2026

**Decision** [16 · Release assessment](16-Production-Readiness-Assessment.md). Start with the [case ledger](02-Requirements-Traceability-Matrix.md) and [defect register](14-Defect-Register.md).

## Scope and provenance

Compared main a27499e15032f31063feb3cff458c505777064f8 (remote SHA checked) with hardening through cd99535 and descendant operations baseline 1e1f4cb71475bcec3283f34b22892514da0c365a. Both phases are present in one lineage. Local testing/production-readiness adds 894e388 and 3daa12e97419c280c19ff1c43a68bdd3ac887004. The latter is the clean application build. Documentation follows separately. Hosted revision unknown. Two local AGENTS.md instruction files excluded.

## Method

Windows, four reported CPUs, Node 24.21, npm 11.19, Python 3.14.3, Next 16.5.1, Chrome with Playwright, disposable standalone MongoDB on loopback with 256 MiB WiredTiger cache. No customer database or agent access. Random accounts and test secrets. Use a fresh archive of each SHA under .local-cache. Use separate empty mongod paths on D: and bind only to loopback. Never reuse preview or Atlas. Run from the checkout root in one PowerShell process.

```powershell
./scripts/Use-TestCache.ps1
npm.cmd ci --prefix backend --prefer-offline --no-audit --no-fund
npm.cmd ci --prefix frontend --prefer-offline --no-audit --no-fund
python -m venv agent/.venv
agent/.venv/Scripts/python.exe -m pip install -r agent/requirements.txt
agent/.venv/Scripts/python.exe -m pip check
$env:TEST_MONGODB_URI='mongodb://127.0.0.1:28458'
npm.cmd test --prefix backend
node --test frontend/tests/workspace.test.mjs scripts/verify-release.test.mjs
Push-Location agent
.venv/Scripts/python.exe -m unittest discover -s tests
.venv/Scripts/python.exe package_release.py --check
Pop-Location
npm.cmd run lint --prefix frontend
npm.cmd run build --prefix frontend
node backend/scripts/local-restore.mjs
node backend/scripts/qa-endurance.mjs 300
```

Run the benchmark separately on port 28457 as specified in report 05. Before build supply local-only public and proxy API URLs as in operations.yml, or synthetic HTTPS values for a compile-only check. Reject skipped DB suites. Browser setup in report 13. Compare first and repeated operations using identical fixtures. Interrupt only disposable services. Retest red cases before final build. Archive aggregate evidence only.

140 planned rows, 121 executed, 121 passed after retest, 0 final failures, 16 blocked, 2 not run and 1 not applicable. Skipped total 3 when including the inapplicable row. Executed pass rate 121/121 (100%). Applicable coverage 121/139 (87.1%). These are scoped requirement checks. A pass on a simulation covers only its specified observation. Separate runner counts overlap and cannot be added to this denominator.
