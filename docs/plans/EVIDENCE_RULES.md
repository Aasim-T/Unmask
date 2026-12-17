# What the review can say

These rules describe one session. They are engineering choices for a prototype. They have no classroom calibration, diagnostic meaning or developmental norms.

## Observation unit

Each started question has a task, initial settings and an ordered list of actions. The [reducer](../../engine/events.ts) rebuilds any prefix. Submit and Skip close the question. Finishing early closes the current question as skipped. Questions never opened stay out of the started count. A missing question still invalidates a scheduled comparison block.

- **Independent** means submitted without a recorded hint or help. This depends on honest reporting.
- **With help** includes either a hint or declared assistance. It stays visible even when a later step changes the answer.
- **Unfinished** means started without a submitted answer. A skipped question cannot become an error score.
- **Changed view** preserves the current draft, including moves. A change followed by a reversal still invalidates that question for matching.
- **Preference** is the learner's explicit choice, or undecided. It never decides eligibility or the observed direction. The preference chart compares independent questions with the exact settings against other combinations, excluding choice cards and mid-question changes.
- **Transfer** separates unfamiliar quantities from earlier tasks and excludes optional probe pairs. Reproducing an action order and solving a new quantity answer different questions. There is no composite ability score.

## Matched questions

A block contains four quantity pairs shown twice, once at each spacing. The higher side swaps. Within a pair the two dot masks and radii stay attached to their quantities. Centre spacing changes from 32 to 52 in a 160-unit square. The base deck balances side, layout, order and pair separation. Confirmation and transfer each use four new combinations. Familiarity with individual numbers, different difficulty, order and practice effects are still possible.

A block needs eight submissions, four complete independent pairs, the expected sequence, no help and no setting changes except scheduled spacing. Non-spacing settings must agree across blocks. Repeating one block cannot count as confirmation. A fixed-spacing run, a fallback deck, all choices on one side, or exact agreement with a fully decisive tested rule or its reverse prevents a directional observation. An inconsistent or incomplete block suppresses the overall direction. A valid descriptive row may still show a subset of pairs.

The [generator](../../engine/stimuli/generator.ts) runs up to 32 search batches of at most 512 combinations. Rejection examines full rendered coordinates after a fast stencil prefilter. A deterministic fallback is checked again and is excluded from interpretation. Zero valid fallback arrangements is an error. Every named shortcut and its reverse must score between 3 and 5 on eight trials, ties worth half a point. All 45 single-cell or two-cell occupancy rules and their inverses must score below eight. A held-out half-turn symmetry rule is displayed separately. A perfect held-out score or its inverse suppresses interpretation. Other untested rules can still succeed. Foreground contrast is held constant, so integrated contrast and ink area are mathematically equivalent.

## Descriptive decisions

For each eligible block compute the number correct with more space minus the number correct with usual spacing. Require an absolute difference of at least two in every started block. This is a descriptive threshold, not a significance cutoff.

| Result | Required evidence |
| --- | --- |
| Insufficient evidence | No matched block, a failed check, a tie or a difference smaller than two |
| Conflicting observations | Eligible blocks contain qualifying differences in both directions |
| Preliminary observation | One or two eligible blocks point the same way |
| Repeated observation | Exploration, confirmation and unfamiliar quantities all point the same way |

On the complete pairs displayed, let d count pairs correct in only one layout and m be the smaller directional count. The two-sided sign probability is the smaller of 1 and twice the sum of binomial coefficients from 0 through m divided by 2^d. No probability is displayed for zero differences. Even a 4–0 split gives 0.125. The model assumes independent, equally likely directions, which repeated questions may violate. The result cannot establish a cause.

Under independent uniform guessing, 186 of 256 answer strings give different layout scores, and 74 give a gap of at least two. The [benchmark](../../scripts/benchmark.mjs) combines exact direction counts over independent blocks. The denominators describe simulated answers, never a person's probability of needing support.

## Boundaries

Optional matched probes change decoration, spacing, sequential display or Space scanning and swap the answer side. Their repeated quantities stay outside the scheduled evidence. Users can skip, stop or decline. Advice suggests practice only. The app has no neurological ratings, inferred disabilities, automatic preference changes, age comparisons or correlations from small samples.

The report is an in-memory, same-device view with a handoff prompt. A retained history entry is only an activity label and two counts. Only an explicit action keeps it in memory for the next session. The app does not verify that the same person is playing. Clearing or refreshing removes local session state. Settings JSON contains version 1, representation, spacing, motion, input, audio, theme and scan interval. Only those fields and permitted values are accepted, with a 1 KB limit. Printed copies and downloaded settings remain under the user's control. The original writing tools never feed this review.
