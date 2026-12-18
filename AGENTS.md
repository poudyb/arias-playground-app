# Aria's Playroom

This is a static child-facing web app, served over HTTP (GitHub Pages). Don't
open it from `file://`: Chrome blocks the animal sound fetches there. Locally,
run `python3 -m http.server 8080`. There is no build step.

Before extending a game, read the closest existing mode from start to finish and
match its round, difficulty, feedback, and cleanup patterns. Difficulty changes
at a round or board boundary. Never show a numeric level to the child; progress
belongs in a parent-facing summary.

Keep feedback warm. A correct answer uses sound and confetti. A wrong answer to
a question (picking a picture, a word, a clock) gets the big red X and the
buzzer: that is the normal feedback, and Quiz, Read It, Match and Clock all use
it. Leave the X off only where it would be too harsh, which is a step she is
still working toward rather than an answer she gave: a wrong letter while
spelling a word (Spell It), or a Memory flip that was just looking. Those get a
small shake and a sound instead. An answer in Calculator Quiz that isn't the
number yet is that kind of step too, because she carries on from it: it gets
no X, only the circles showing the gap and a glow on the key that carries on. Reuse the ARASAAC image pool in
`assets/spelling/` when it fits, and verify the image rather than trusting its
filename.

Type comes from `styles/fonts.css`, which every page links before its own
stylesheet: `var(--font-letters)` for anything the child reads as letters, and
`var(--font-ui)` for small parent-facing chrome. Don't hard-code a family. The
letter face has to keep I, l and 1 as three different shapes, since capitals and
lowercase are shown side by side.

Speech never sets `utterance.voice`. Pages are `<html lang="en">`, so the device
answers with the voice it is set up to use; naming one instead means naming one
out of `getVoices()`, which on iOS lists only the cheap compact voices. Three
separate attempts to choose a voice each made the app sound worse, so
`test/speech-voice.test.js` fails if a page or script sets one; the commit that
added it says what each attempt broke.

Run `node --test "test/*.test.js"` for the shared logic.

Before pushing a change she can see or touch, prove it end to end:
`npm run e2e` (after `npm install` on a fresh checkout), or `heavy npm run e2e`
on Tyler's Macs, the only place `heavy` exists. It serves the app over HTTP as
GitHub Pages does, opens it in headless Chrome at desktop, iPad portrait and
iPad landscape sizes, plays it, and ends with each check's screenshots listed
under `e2e-proof/` and `E2E PASSED` or `E2E FAILED`. A failed check is retried once with
`video.webm` and `trace.zip` (`npx playwright show-trace <trace.zip>`), and a
check that passes only on the retry still fails the run. Recording costs a lot
of CPU on a shared Mac, so a passing run records nothing; add
`-- --trace on` for a step-by-step trace of one. Each run replaces the last
one's files. Add to `e2e/` a check that plays the behavior you changed, using
`press` (a click or a tap, to suit the size) and `proof` from `e2e/play.js`,
and look at its screenshots. The iPad sizes are Chrome emulating touch, not
Safari, so something that depends on WebKit still needs a real iPad.

Finished work goes straight to `master`: no feature branch, no pull request, and
no need to ask first. One person works on this, so a PR has nobody to review it.
Push once the tests pass and the change has been tried in a browser. If a
session starts you on a branch anyway, land it on `master` before you finish
rather than leaving it open.

GitHub runs the unit tests and the end-to-end checks on every push to master
(`.github/workflows/checks.yml`), with the screenshots in the run's
`e2e-proof` artifacts. Pages waits for them only when the repo's Pages source is
GitHub Actions; while it is the master branch, a push reaches her in under a
minute whether they pass or not. So run them before you push, watch the run
after, and if it fails, fix master right away.

Several sessions push to master at once, so never force-push: if a push is
rejected, rebase onto the latest master, rerun the tests and push again.
