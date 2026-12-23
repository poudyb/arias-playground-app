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
lowercase are shown side by side. Wherever they are paired, the capital leads and the
lowercase is faded (`.small-twin`), so the two don't compete for her eye.

Speech never sets `utterance.voice`. Pages are `<html lang="en">`, so the device
answers with the voice it is set up to use; naming one instead means naming one
out of `getVoices()`, which on iOS lists only the cheap compact voices. Three
separate attempts to choose a voice each made the app sound worse, so
`test/speech-voice.test.js` fails if a page or script sets one; the commit that
added it says what each attempt broke.

Run `npm run check` before every push (`heavy npm run check` on Tyler's Macs, the
only place `heavy` exists). It plays the app in headless Chrome at desktop, iPad
portrait and iPad landscape sizes, runs the unit tests beside that, and installs
what it needs the first time. It takes about a minute and ends with `CHECK PASSED`,
or with `CHECK FAILED` under a list of what broke and where its screenshots are.
The one exception is when Tyler is playing with her and wants a change right
away: push first, then run it straight after and fix whatever it finds.

Each run replaces the screenshots in `e2e-proof/`. A failed check is retried once
with `video.webm` and `trace.zip` (`npx playwright show-trace <trace.zip>`), and a
check that passes only on the retry still fails the run. When you change
something she can see or touch, add to `e2e/` a check that plays it, using
`open`, `press` and `proof` from `e2e/play.js`, and look at its screenshots. Skip
the app's own pauses with `page.clock.runFor(ms)` instead of sitting through
them. The iPad sizes are Chrome emulating touch, not Safari, so something that
depends on WebKit still needs a real iPad.

Finished work goes straight to `master`: no feature branch, no pull request, and
no need to ask first. One person works on this, so a PR has nobody to review it.
Push once the check passes and the change has been tried in a browser. If a
session starts you on a branch anyway, land it on `master` before you finish
rather than leaving it open.

GitHub runs the same command on every push to master, with the screenshots in the
run's `e2e-proof` artifact. It holds nothing back: a push reaches her in under a
minute either way. If that run fails, fix master right away.

Several sessions push to master at once, so never force-push: if a push is
rejected, rebase onto the latest master, rerun the check and push again.
