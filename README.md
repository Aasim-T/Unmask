# [![Unmask · Pip’s Garden, with Pip the rabbit and a basket of carrots](docs/assets/pips-garden.webp)](https://unmask-accesshack.aasim10201.chatgpt.site/)

<p align="center">
  <strong><a href="https://unmask-accesshack.aasim10201.chatgpt.site/">Play Pip’s Garden</a></strong> ·
  <a href="#share-six-carrots">Two-minute demo</a> ·
  <a href="#run-locally">Run locally</a> ·
  <a href="#architecture">Architecture</a> ·
  <a href="#verification">Tests</a>
</p>

**Unmask** lets children practise maths and writing offline. A learner can swap carrots for dots halfway through a problem, keep every move and decide whether to show a teacher the result on the same device.

## Unmask 2.0 investigations

Open the optional teacher workspace from a **fresh tab** at `/#investigate` on your local server. With the default Vite port, use [local investigations](http://127.0.0.1:5173/#investigate). For offline use, build once and open `Unmask-Investigation.html`. The original `Unmask.html` still starts in Pip’s Garden.

- Choose **Investigate visual shortcuts** and generate a counterexample. Watch the same two positions predict the wrong group after the dots move.
- Choose **Compare groups** to try matched spacing, optional changes to the view or controls, confirmation and new quantities. A learner can decline any extra round.
- Choose **Share fairly** or **Count objects** to replay moves and try the same idea with different objects. At the end, choose settings or decide later, then open the printable review on this device.

Settings files contain a version and seven display or control choices. Answers and writing stay out. Previous scores appear only if you explicitly keep a summary in the same tab. Clear the session before another learner starts. The [evidence rules](docs/plans/EVIDENCE_RULES.md) describe what the report can support. See [verification results](docs/progress/PROGRESS.md) for the synthetic benchmark and its limits.

## Share six carrots

[Open the garden](https://unmask-accesshack.aasim10201.chatgpt.site/) and choose **Share fairly**. Use the default starting amount of six.

1. Alternate **Red** and **Blue** for four carrots, starting with **Red**. Give the last two to **Red** and select **Check**. The baskets hold four and two.
2. Choose **Undo**, then **Quiet mode**. The five carrots already placed become dots. Give **Blue** the last dot and select **Check** again.

<p align="center">
  <a href="docs/assets/share-carrots.webp"><img src="docs/assets/share-carrots.webp" width="392" alt="First check in Garden. Red has four carrots and Blue has two. The feedback suggests using Undo."></a>
  <a href="docs/assets/equal-shares.webp"><img src="docs/assets/equal-shares.webp" width="392" alt="Second check in Quiet mode. Each basket has three dots and the feedback confirms equal shares."></a>
</p>

3. Choose **Finish** → **Review so far**. Pick **Quiet mode** for next time and select **Open review**. **My maths card** shows both checks, the change of view and the two rounds left unstarted.

<details>
<summary><strong>See the maths card from this round</strong></summary>

![My maths card records the 4–2 and 3–3 splits, the order of the moves and the learner’s preference for Quiet mode.](docs/assets/maths-card.webp)

Ask the learner which view they would like to use again. Choose **Play again with this choice** to try it. Use **Print card** only with their agreement.

</details>

Before another learner starts, select **Clear session** → **Clear and go home**.

## Run locally

[![Node.js 24](https://img.shields.io/badge/Node.js-24-236D49?logo=nodedotjs&logoColor=white)](.github/workflows/verify.yml)
[![React 19](https://img.shields.io/badge/React-19-126581?logo=react&logoColor=white)](package.json)
[![TypeScript 5.9](https://img.shields.io/badge/TypeScript-5.9-225C9A?logo=typescript&logoColor=white)](tsconfig.json)

Use Node.js 24 with npm. From the directory containing [package.json](package.json), run these commands in PowerShell or Bash.

```sh
npm ci
npm run dev
```

Open [http://127.0.0.1:5173/](http://127.0.0.1:5173/) or the address Vite prints. No account, API key, database or separate model download is required.

**For a disconnected classroom**, run `npm run build` and open the generated `Unmask.html` directly in a browser. The file includes the app, illustrations, fonts and handwriting model. You can copy it to another device.

**For a hosted copy**, serve the contents of `site/` at the root of a dedicated HTTPS origin. Wait for **Offline ready** before disconnecting. The development server shows **Online only**. Both build outputs are [ignored by Git](.gitignore).

## Inside the garden

<p align="center">
  <a href="docs/assets/bee-garden.webp"><img src="docs/assets/bee-garden.webp" width="392" alt="A bee above six flowers. Flowers 6, 2 and 4 are selected for playback."></a>
  <a href="docs/assets/compare-groups.webp"><img src="docs/assets/compare-groups.webp" width="392" alt="A four-dot group and a six-dot group. A is still selected after a spacing change but has not been sent."></a>
</p>

- **Count carrots** lets learners pick objects directly or use **One at a time**. **Hear the goal** pairs a tone with each number. In **For teachers**, choose the starting amount for three counting or sharing rounds.
- **Bee garden** turns a sequence of flowers into music. Pick **6**, **2**, **4**, then **Play my tune**. **Numbers only** keeps the sequence.
- **Explore in 3D** lets learners turn the island to find three chicks. **Find one** points towards a remaining chick. **List view** keeps the same progress.
- **Compare groups** offers a fixed **Sample** or a varied **Classroom** order. Choose **Try both layouts** for unscored practice followed by eight questions in four pairs. Changing spacing keeps a draft selection. **Send answer** records it.

The [comparison review](src/Review.tsx) shows totals for **Usual** and **More space** only when all four pairs qualify and access settings stay consistent. Skips, missing answers, help with the answer, changes of format and viewing one group at a time can exclude a pair. One session cannot tell you why a result changed.

### Writing tools

**Typing practice** offers nine sentences with a keyboard or word buttons. Copy `Pip picks carrots.` as `Pip carrots` and select **Check my words**. Two of three words match in order, so the result is **67%**. The [scorer](engine/typing.ts) divides the match count by the longer word count and ignores case, punctuation and extra spaces. The two input modes keep separate drafts until the sentence changes or the learner leaves.

**Handwriting reader** accepts a drawing or a photograph. Select **Try an example** → **Read my writing** to see the suggested word `HELP`. The writer can correct a character, choose another word or edit the draft before selecting **Confirm my words**.

<details>
<summary><strong>See both writing tools and their limits</strong></summary>

<p align="center">
  <a href="docs/assets/typing.webp"><img src="docs/assets/typing.webp" width="392" alt="The typing exercise suggests adding “picks” before “carrots” for a 67% match."></a>
  <a href="docs/assets/handwriting.webp"><img src="docs/assets/handwriting.webp" width="392" alt="The sample ink reads HELP. The writer can select a suggestion or edit the recognised text."></a>
</p>

- Crop a photo to one straight line of up to 32 separated English letters or digits. Use dark strokes on plain light paper. Read letters and numbers in separate passes. **Mixed letters** usually returns lowercase.
- Joined letters, shadows and ruled paper can lead to errors. Punctuation is lost. The writer should check every suggestion, including unmarked words.
- **Remember this example until I leave** keeps up to 12 confirmed examples in memory. **Forget examples** removes them. **Clear & exit** clears the reader.
- The reader can speak a confirmed message if a local English voice is available. Recognition tests use synthetic examples. Classroom accuracy has not been established.

</details>

## Access and privacy

Use touch or **Tab** and **Enter**. For a switch mapped to **Space**, choose a scan interval in **Settings**. Press **Space** to start scanning, release it and press again to select. **Escape** pauses a round. **Stop motion** and **More space** work independently of Quiet mode.

The app holds responses in the current tab. Reloading clears the session. The app processes photos locally and keeps writing out of teacher reviews. The review has no password, so let the learner decide whether to open it. Printed cards and clipboard copies can outlast the session. Hosting providers may log ordinary web requests.

Unmask supports practice and conversation. It cannot diagnose a condition or measure a child’s development.

## Architecture

The [React entry point](src/main.tsx) switches between the garden and the comparison activity. Both run in the browser. Counting and sharing produce a maths card, while dot comparisons have a separate review. Writing feedback goes directly to the writer.

```mermaid
flowchart TD
    App("React · main.tsx") --> Garden("Garden.tsx")
    App --> Store("Comparison · store.ts")
    Garden --> Maths("Count and share<br/>harvest.ts")
    Garden --> Writing("Typing and handwriting<br/>typing.ts · recognize.js")
    Store --> Session("Question pairs<br/>session.ts")
    Maths --> Card(["My maths card"])
    Writing --> Feedback(["Writer feedback"])
    Session --> Review(["Comparison review"])
    classDef entry fill:#145745,stroke:#145745,color:#ffffff
    classDef ui fill:#dcf5f9,stroke:#348699,color:#123c45
    classDef logic fill:#fff1ce,stroke:#bc8123,color:#543809
    classDef outcome fill:#ddf6e6,stroke:#39916e,color:#103e31
    class App entry
    class Garden,Store ui
    class Maths,Writing,Session logic
    class Card,Feedback,Review outcome
```

- **Moves and views.** [Garden](src/garden/Garden.tsx) keeps the learner’s moves separate from display preferences. [Harvest](engine/harvest.ts) checks the quantities. Switching the view redraws the same turn.
- **Rendering.** [World](src/garden/World.tsx) places Three.js objects over HTML controls. A [software renderer](src/garden/software.ts) draws the scene when WebGL2 is unavailable. [Island](src/garden/Island.tsx) maps visible chicks to buttons.
- **Comparison.** The [store](src/store.ts) connects the UI to the [session engine](engine/session.ts), which tracks drafts, submissions and changes of format against the [question deck](data/deck.json).
- **Recognition.** [pen.mjs](scripts/pen.mjs) assembles the bundled model before development, tests and builds. The [reader](src/ink/recognize.js) separates ink into characters, ranks predictions and suggests words locally. Remembering examples matches shapes without retraining the model.
- **Offline delivery.** [offline.mjs](scripts/offline.mjs) builds the portable file and generates a [service worker](scripts/worker.js). The worker caches only the listed public app files.

## Verification

After `npm ci`, install Chromium once and run the complete suite. Keep ports `4173` and `4176` free for the test servers.

```sh
npx playwright install chromium
npm run check
```

On a fresh Ubuntu 24.04 runner, use `npx playwright install --with-deps chromium` as in [Verify Unmask](.github/workflows/verify.yml).

| Command | What it checks |
| --- | --- |
| `npm test` | [Unit tests](test/) for sessions, scoring, switch input, typed words and handwriting |
| `npm run build` | TypeScript, Vite, [offline file list, cache version and size budget](scripts/verify-site.mjs) |
| `npm run browser` | [Chromium journeys](tests/browser.mjs), offline reload, learner storage and axe-core checks |
| `npm run benchmark` | [Four approaches](scripts/benchmark.mjs) on identical schedules, visual shortcuts, generation time and uniform guessing |
| `npm run audit` | [Garden activities](tests/garden.mjs), [visual cues](tests/visual-cues.mjs), [keyboard and touch](tests/access.mjs), [narrow screens](tests/reflow.mjs) and [2.0 investigations](tests/investigation.mjs) |

Build first if running the browser or audit commands separately. Physical switches, screen-reader speech, print output and classroom use still need hands-on testing.

## Artwork and credits

[Blender source](art/garden.py) accompanies the garden illustrations. Prebuilt artwork ships with the app. The handwriting models, inference code and word list come from [millirec 0.2.0](https://github.com/triplelog/millirec) by Robert Wilcox (MIT). The build embeds third-party notices, including the [DM Sans licence](src/assets/OFL.txt). This repository has no project-wide licence file.

<details>
<summary>Regenerate the garden artwork</summary>

The script targets Blender 4.3 with Cycles and writes renders to `/tmp/`. From the repository root on Linux, render the island and export the scene geometry with these commands.

```sh
blender -b -P art/garden.py \
  -- island 1480
blender -b -P art/garden.py \
  -- map 1
```

Convert `/tmp/island.png` to WebP before replacing [island.webp](src/garden/island.webp). Other render names include `pick`, `basket`, `compare`, `bloom` and `pip`. The map command overwrites [map.json](src/garden/map.json).

</details>
