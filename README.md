# Unmask · Pip’s Garden

[Open Pip’s Garden](https://unmask-accesshack.aasim10201.chatgpt.site)

A learner chooses how to work on a number question. They can change the view partway through, keep their draft and decide what to share with an educator. Use fictional responses for demonstrations.

## Typing practice

Choose **Typing practice** on the home screen. Copy one of nine sentences by typing or selecting word buttons. The buttons are the default when single-switch scanning is enabled. Check your words for one correction at a time. You can change the spacing, pause, retry or skip a sentence without a timer.

The percentage is the number of whole words matched in order divided by the longer of the two word counts, rounded to the nearest percent. For “Pip picks carrots.”, copying “Pip carrots” earns 2 of 3 (67%). The app ignores capitalisation, punctuation and extra whitespace. The two input modes keep separate drafts. Leaving the activity or changing sentences discards the drafts and score. These are never sent to the educator view or saved by the app.

This is a copying exercise. It has no clinical interpretation and cannot screen for or diagnose autism or other conditions.

## Handwriting reader

Choose **Handwriting reader** below Start playing. Try the sample or photograph one short line. A writer can also use a finger, mouse or pen. Use dark writing on plain light paper. Crop the photo to one horizontal line, rotate if needed and choose the matching character set. The reader handles up to 32 separated English letters or digits per pass. Use separate passes for text and numbers. Mixed letters normally returns lowercase. It does not preserve punctuation.

1. Choose **Read my writing**. Compare the suggestion with the original ink. The built-in example uses the same pixel recognition path as uploaded photos.
2. Choose a word alternative, select **Change one character** to replace a single letter or digit, or edit the draft directly. The reader can make mistakes even on unmarked words.
3. **Remember this example until I leave** is optional. Once confirmed, a small pattern of the ink and its text can suggest a possible reading of a similar shape in the same mode. Repeated personal marks can be useful even when letters join together. They must be confirmed again. Forget examples at any time. Up to 12 examples are kept in memory.
4. **Confirm my words** shows the writer’s chosen message in large type. Add another line, copy the text, or read it aloud with an installed local English voice. **Clear & exit** clears the reader. Text you explicitly copy can remain in the device clipboard.

The app does not upload the writing, keep a learner profile, or send messages to a teacher. Exiting the reader or reloading discards its state. A file selected from your device stays on that device. Use made-up text for a demonstration and respect the writer’s choice about showing it.

**Limits.** This feature is experimental. It can miss strokes, merge or split letters and misread words. Joined script, full pages, mixed scripts, lines at an angle, shadows and ruled paper are particularly challenging. Confirm the meaning with the writer. No accuracy claim is made for any disability or group of writers. Tests use synthetic examples. Evaluate with willing participants before using this as a classroom support.

## Try the 3D activities

- Choose **Explore in 3D** under the island. Swipe sideways or use the turn buttons. Find three chicks. **Find one** points the camera at a remaining chick. **List view** keeps the same progress. In Quiet mode, choose **Find the chicks** to start in the list.
- Choose **Bee garden** or tap the flying bee. Try flowers 6, 2 and 4, then select **Play my tune**. Each flower can appear once. The bee follows your sequence while the numbers highlight in time. Switch to **Numbers only** for fewer visuals. Use **Undo** to change the last note.
- Finish a counting or sharing round and turn the flowerpot. A sprout becomes a bud and then a daisy across three completed rounds. One ladybird appears for each completed round. Quiet mode skips the animation and the pot.
- The moon button switches to the night garden. **Stop motion** keeps the same controls and makes rotations immediate.

## Try the change of view

1. Select **Share fairly**. Give four carrots to Red and two to Blue. Choose **Check**.
2. Select **Undo**. Turn on **Quiet mode**. Each dot represents one carrot. Give the remaining one to Blue and check again.
3. Choose **Finish**, then **Review so far**. Select a preferred view and open the review together. Look for both attempts, each labelled with the display used.
4. Clear the session before handing the device to another learner.

**Count carrots** supports direct selection or adding and removing a single item at a time. **Hint** offers a guide. **Hear the goal** plays one tone per item with a synchronized visual count. **For teachers** sets the starting quantity. Both activities have three rounds. The maths card can be printed or the activity repeated with the learner’s choice.

**Compare groups** opens the original eight-question activity, including individual dot exploration and an optional spacing comparison. The comparison summary requires four complete eligible pairs. Shapes, area and repetition can affect responses. This activity cannot establish that one layout causes better performance.

## Access and privacy

Use touch or Tab and Enter. For a switch mapped to Space, choose a scan interval in Settings, then press Space to start scanning and again to activate a control. Release between presses. Escape pauses a round. Stop motion also works independently of Quiet mode. Users who prefer less motion at OS level receive still pictures.

The app uses no account, analytics, remote learner store or recordings. Answers stay in memory. Refreshing or leaving discards the session. The same-device review has no password. Printing creates a separate copy under the user's control. Hosting can expose ordinary HTTP access information. Public program files are cached on supporting browsers. Wait for Offline ready before disconnecting. For a fully local demo, open the release’s Unmask.html in a modern browser.

## Build and test

Use Node 24 in this folder.

~~~sh
npm ci
npm test
npm run build
npx playwright install chromium
npm run check
~~~

The browser suite needs port 4173 free. npm run build regenerates site/ and Unmask.html. Deploy the contents of site/ to the root of an HTTPS origin. dist/ contains test output. The file allowlist, cache hash and local gzip size are checked by scripts/verify-site.mjs. The portable version embeds the code and images in one file, so Vite may report a large chunk.

## Implementation

- React and TypeScript control the activity flows. engine/harvest.ts contains the count and share rules. engine/session.ts contains comparison logic.
- src/garden/World.tsx creates individual Three.js meshes, moves them between accessible DOM targets and renders the animated bees. WebGL2 is preferred. On devices without it, software.ts rasterizes the same geometry using the Three.js transforms and an orthographic camera. Quiet mode removes this rendering.
- src/garden/Island.tsx builds a live Three.js scene from the geometry descriptions in map.json. A raycaster checks whether the chicks are visible. Each visible chick has a corresponding HTML button that follows its projected position.
- src/garden/Bloom.tsx animates the bee, petals and wings, and plays the sequence on request. Sprout.tsx renders the turnable flowerpot using the same software renderer.
- The home artwork and activity illustrations are original Blender renders. Their model source is art/garden.py. To regenerate an image, use blender -b -P art/garden.py -- island 1480 and convert /tmp/island.png to WebP. Other render names are pick, basket, compare, bloom and pip. The map export uses blender -b -P art/garden.py -- map 1. Prebuilt artwork ships with this project.
- src/ink/recognize.js finds ink with local contrast, groups connected marks, and ranks character guesses with a small English word list. Character models, the frequency list and pure JavaScript inference routines come from [millirec 0.2.0](https://github.com/triplelog/millirec) under the MIT license. The package describes its character training data as EMNIST. scripts/pen.mjs assembles the inference functions and weights into src/ink/net.js when running dev, test or build. There is no remote inference service. Personal suggestions use a bounded alignment between columns of normalized 48 × 16 ink patterns. This does not retrain the models.
- test/ink.test.mjs checks recognition, blank input, line separation, character alternatives and opt-in example matching. Screen width and browser checks are separate from recognition accuracy.
- Web Audio synthesizes tones locally. Fonts and icons are bundled. License notices accompany the built HTML.

The software renderer was exercised in the preview. WebGL2 hardware, physical assistive devices, screen-reader speech, print output and classroom outcomes need hands-on checks. This is a practice tool. It makes no diagnostic or clinical claims.
