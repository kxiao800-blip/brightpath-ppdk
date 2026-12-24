# BrightPath learning library demo

## Scope and evidence

The library has 38 activities and 232 question groups. The expansion adds 25 activities with 161 groups. Each new pack has 6-8 short questions. These counts describe the implementation and are not grading thresholds.

| Area | Packs | Questions | Try this |
| --- | ---: | ---: | --- |
| Literacy | 9 | 56 | Match uppercase to lowercase across four sets, then fill a missing vowel. |
| Numeracy | 7 | 50 | Count to five, then ten. Use dots to add and crossed-out dots to subtract. |
| Cognitive | 6 | 33 | Predict the next shape, classify a picture or pair related objects. |
| Communication | 8 | 49 | Listen to a request. Ask for help, a break or less noise. |
| Living and social skills | 8 | 44 | Choose a response while taking turns, preparing for school or washing hands. |

## Suggested demonstration

1. Sign in as staff. In Content, filter by Numeracy and open Put Together. Show the diagram and the editable text options. In Assign, give one demonstration student the Easy version of that pack.
2. On a bound test tablet, sign in and open the activity while online. Compare two large choices on Easy with three on Normal. Play the prompt and answer labels. Give two incorrect answers to demonstrate the hint, then try the correct one.
3. Start another run online, wait for resources to load and disconnect. Finish the activity, point out Pending Sync, reconnect and check the saved stars in Reports.
4. Show how database/learning-packs.ts uses the same registered activity engines and how database/pack-rows.ts serializes questions for both databases. This expansion adds content without a new engine. Use Color Match to demonstrate how the engine registry itself can be extended.

## Assignment 1 alignment

- Sections 1.3.2-1.3.4 cover the student activity, staff content management and offline support. Teachers decide which tasks appear on a student's tablet.
- Section 2 calls for evidence of accessibility, modifiability, offline resilience, performance and role separation. The new tests in tests/unit/learning-packs.test.ts exercise both difficulties, incorrect and correct answers, three-star completion, editor validation and the offline asset list. These tests do not measure learning outcomes or prove accessibility for individual children.
- The development database is Oracle. The Vercel deployment uses Neon PostgreSQL. Mention this difference when presenting the physical view. The classroom interface remains English.

## Updating an existing installation

For an existing Oracle catalog, run `node --env-file=.env --require tsx/cjs scripts/expand-library.ts`. For a cloud migration, follow [the deployment guide](../DEPLOYMENT.md). Do not seed an existing classroom.

## Verification on 24 December 2026

- 310 tests passed across 32 files. Type checking, lint and production builds passed.
- On the production site, an administrator saw 38 activities and 232 question groups. Filtering to Numeracy returned seven activities. The Put Together editor exposed eight questions with text answers. The service worker cache included 26 letters, 16 arithmetic diagrams and six pattern diagrams.
- In local Chrome touch emulation, the first questions of Shape Patterns, My Turn, Your Turn, Small Letters and Put Together fitted 375 x 667 CSS pixels. In the 1024 x 768 session, a temporary Oracle test student completed all eight Put Together questions offline. After reconnection the student's best reward was three stars. Temporary test records were removed.
- Click to the animation frame following the correct-state DOM update took 15, 12, 12, 13, 12, 13, 13 and 12 ms on that run. This is a visual timing proxy. It does not measure physical display or speaker latency. Test on the target tablet before claiming the full under-100-ms requirement.
