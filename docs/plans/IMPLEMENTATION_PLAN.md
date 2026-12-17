# Unmask 2.0 · Option B

A teacher or learner can investigate how a maths task is presented while every existing Garden entry, activity, report and writing tool remains available unchanged. Use a separate portable entry and a URL fragment with the same offline assets. No account, cloud service, automatic storage or new runtime dependency.

| ID | Work | Depends on | Original estimate | Verification gate |
| --- | --- | --- | --- | --- |
| U1 | Capture 1d0054a and reproduce shortcuts | — | 4–6 h | Existing suite, geometry, desktop and mobile baselines |
| U2 | Seeded generation, audit, regeneration and fallback | U1 | 12–18 h | At least 10,000 synthetic blocks plus separate seeds and rendered geometry |
| U3 | Typed events and reversible steps | U1 | 6–10 h | Replay mixed input, hints, view changes, undo, skip and finish |
| U4 | Matched blocks, adaptive probes and transfer | U2, U3 | 12–18 h | Decline, changed draft, unfamiliar quantities and sequence recognition |
| U5 | Eligibility and uncertainty | U4 | 10–16 h | Missing, assisted, conflicting, guessing and shortcut simulations |
| U6 | Learner controls, teacher review, print and investigation | U3–U5 | 12–18 h | Portable preferences, accessible reports and explicit same-tab history |
| U7 | Benchmark and release checks | U1–U6 | 10–16 h | Four comparators, offline browser, privacy, keyboard, touch, zoom, regression |

## Local verification

Use Node 24 and PowerShell in the repository root. No credentials or required environment variables. CHROMIUM_PATH can point to a compatible installed Chrome executable instead of downloading Chromium.

~~~powershell
Set-Location 'C:\Users\Administrator\Documents\Unmask-Garden-1.3\Unmask\Unmask'
npm.cmd ci
npx.cmd playwright install chromium
npm.cmd run check
npm.cmd run benchmark
~~~

Keep changes local. To roll back the optional mode for a release, build the previous revision in a separate clean checkout and deploy its entire generated site as one unit. Never mix asset hashes or service workers across builds. There is no database migration. Portable preference files are versioned separately.

See [research protocol](RESEARCH_PROTOCOL.md), [evidence rules](EVIDENCE_RULES.md) and [measured progress](../progress/PROGRESS.md).
