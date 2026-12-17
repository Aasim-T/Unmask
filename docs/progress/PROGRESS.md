# Unmask 2.0 · Local verification

Windows, Node 24.13.1, npm 11.8.0, installed Chrome via Playwright. The unchanged baseline at 1d0054a passed 41 Node tests and its complete browser suite. Run the [PowerShell checks](../plans/IMPLEMENTATION_PLAN.md) to reproduce the verification. No deployment or study with learners is included.

Status vocabulary — NOT_STARTED, IN_PROGRESS, VERIFIED and BLOCKED. VERIFIED applies to the specified software checks only.

| ID | State | Evidence |
| --- | --- | --- |
| U1 | VERIFIED | Reproduced the three 8/8 shortcuts on both inversions of all 16 schedules. Captured nine existing screens at desktop and phone sizes. |
| U2 | VERIFIED | [Generator tests](../../test/generator.test.mjs) cover 10,000 blocks plus 1,024 extra seeds. Zero geometry failures. Tested forced fallbacks in every stage and schedule, including mirrored versions. |
| U3 | VERIFIED | [Event tests](../../test/investigation.test.mjs) cover replay, invalid actions, undo, assistance, changed views, skip and finalisation. |
| U4 | VERIFIED | Tested all four optional matched changes, distinct quantity combinations, alternate move order, sharing six then eight and counting four then seven. |
| U5 | VERIFIED | Checked synthetic direction changes, ties, side choices, visual strategies, support, missing answers and a preference for the lower-scoring view. |
| U6 | VERIFIED | [Browser journeys](../../tests/investigation.mjs) cover both offline entries, settings round trip and rejection, step replay, same-device handoff, print rendering, explicit history and clearing. The mobile decoration probe changes the illustration while holding dot containers fixed. |
| U7 | VERIFIED | Full local check and [benchmark](../../scripts/benchmark.mjs). 51 Node tests passed. Chrome rendered 24 matched stimuli at multiple widths and zoom levels. Original reflow tests covered 31 views in each of five conditions. |

The final local site including its service worker is 1,801,940 bytes, with a local gzip estimate of 806,106 bytes. The 900 KiB compressed limit passes. Vite still warns about the large single bundle used to make a self-contained offline copy. The original Garden, comparison, writing tools and maths card have no new navigation controls. Investigations use a separate launcher or a fresh load of the investigation fragment.

## Visual regression

Compared the existing home, teacher, sentence, handwriting, sharing, counting, Bee garden, comparison setup and maths card screens against the baseline offline build at 1366 × 900 and 390 × 844 with reduced motion. All 18 checks matched element bounds, selected styling, text and control labels. In the final screen capture pass, 17 images matched exactly. The desktop typing image differed at 34 background pixels on one row by one colour value. Earlier captures showed similar variability on other desktop backgrounds.

## Comparative benchmark

1,024 exploration blocks per method, same counts, order and layouts. Entries in the first three numeric columns are mean shortcut scores out of eight, with half credit for a tie. The last two columns count blocks. An exposed block has at least one named rule outside 3–5. Perfect position includes the inverse of each of 45 one- or two-cell occupancy rules.

| Method | Area | Perimeter | Top middle + bottom right | Exposed | Perfect position |
| --- | ---: | ---: | ---: | ---: | ---: |
| A · Original | 8.000 | 8.000 | 8.000 | 1,024 | 1,024 |
| B · Random locations | 8.000 | 8.000 | 5.727 | 1,024 | 913 |
| C · Controlled extents and sizes | 4.000 | 4.000 | 5.609 | 1,018 | 911 |
| D · Controlled with rejection | 4.000 | 4.000 | 4.728 | 0 | 0 |

D took 711 additional search batches and used no fallbacks in these 1,024 blocks. Mean generation time was 0.314 ms per block in the final local Node run. Runtime varies by machine. C ties D on area and perimeter. D can still admit a 7/8 positional rule. On the held-out half-turn symmetry check, 55 D blocks fell outside 3–5, versus 50 C blocks, 37 B blocks and zero A blocks. The generator improves the targeted shortcuts without eliminating all possible cues. See [protocol amendments](../plans/RESEARCH_PROTOCOL.md) for the failed development challenges and seed reuse.

For independent fair guesses on eligible blocks, 74 of 256 answer strings met the preliminary threshold. For three blocks the exact enumeration gives 101,306 repeated, 303,918 conflicting and 16,371,992 insufficient outcomes out of 16,777,216 combinations. Even a repeated observation can arise by chance. [Interpretation rules](../plans/EVIDENCE_RULES.md) apply.

## Follow-up outside this release

Independent evaluation with new strategies and real assistive devices remains NOT_STARTED. A future participant study would need separate review and consent. These automated checks cannot establish educational or clinical validity.
