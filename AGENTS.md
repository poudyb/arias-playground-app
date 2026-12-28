# Aria's Playroom

This is a static child-facing web app, served over HTTP (GitHub Pages). Don't
open it from `file://`: Chrome blocks the animal sound fetches there. Locally,
run `python3 -m http.server 8080`. There is no build step.

The home page's cards are written in `index.html`, so she sees every game before
any script loads. Above the divider they stand in the order they were made, and a
new game's card goes last there.

Before extending a game, read the closest existing mode from start to finish and
match its round, difficulty, feedback, and cleanup patterns. Difficulty changes
at a round or board boundary. Never show a numeric level to the child; progress
belongs in a parent-facing summary.

She is two and can't read. Before building a game or changing one, picture what
she will touch first and what she will expect it to do, then play it that way:

- Whatever looks touchable answers a touch, and nothing that isn't touchable
  looks as if it is. A label is part of the thing it names, so a number sits
  inside its dot rather than beside it. Touch areas are big, the nearest thing
  wins, and a thumb resting on the screen never blocks another finger.
- Everything on a page fits the screen, on an iPad or a phone, either way up. No page
  scrolls or zooms: a game below the edge is one she never finds, and she can't undo a
  zoom she made by accident. `e2e/fits.spec.js` opens every page and every mode at each
  size and fails when something is cut off, scrolls or could be pinched.
- A game opens on its goal, with Free Play as the last tab. Calculator and Spelling
  open on Free Play instead, because only the keys that lead to a finished sum or
  word light up, so playing freely still gets her somewhere. A supply runs out, so
  tapping it can't fill the screen.
- A puzzle leaves her something to work out. Its pieces don't lie in their
  answer's order or turned the right way, and no picture comes back until she
  has seen the others.
- Find out what she enjoys, which may be getting it wrong. In Food her favorite part
  is an animal given too much: "All done!", a burp, and everything extra comes back
  out. So that can happen from the first animal on and never counts as a mistake.
  When a wrong move makes her laugh, don't correct it or move her back a level for it.
- A joke is quick. The burp comes the moment she presses "All done!", and she can feed
  the animal again in under a second. Built up into a long show that she had to sit
  through, the same joke loses her.
- Give her time to think. A hint after a few seconds suits a question with one
  answer, not a puzzle.
- The voice says what to do ("Walk to the cow!", "Can you catch a little pink
  fish with spots?") or names the thing she touched. It never tells her what
  just happened ("Yes! The purple fish!", "You made a tree!"), and a right
  answer gets its sound and confetti with no sentence. Food's "Too many!" is the one
  exception, because it's the punch line of a joke she loves.
- The device's voice reads "!" the same as a full stop and runs a celebration together
  into one flat line. A cry, such as "Hooray!" or "Too many!", goes through `cryOut` in
  `shared/speech.js`, which shouts each part by itself, each higher than the last, and
  it waits for a sound like the burp to finish.
- There is no sound button. The device has its own volume.
- When she finishes a group of things, every one of them celebrates: each digit of
  the clock gets its star, and each fish she was asked for gets its confetti. She
  notices the one left out.
- Animation and art come after all of this. Fifteen is her favorite number, so a
  count that gets near it reaches it, in blue.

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

The holiday pictures in `assets/*.webp` are paintings. To change one, have the
image generator that painted it repaint that part, and blend only that part back
into the original. Never draw over a painting with code. Compare the new picture
with the original in the page at full size, and keep the original if the new one
breaks its mood.

Safari allows a page's first sound only from a finger that lifts or a click, never
from one that lands, and it drops what is said too early without an error. The
first sound therefore goes through `onFirstTouchThatAllowsSound` in
`shared/feedback.js`.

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
portrait and iPad landscape sizes and, on a Mac, in WebKit, Safari's engine, at the
two iPad sizes, runs the unit tests beside that, and installs what it needs the
first time. It takes about five minutes on a busy Mac and ends with `CHECK PASSED`,
or with `CHECK FAILED` under a list of what broke and where its screenshots are.
The one exception is when Tyler is playing with her and wants a change right
away: push first, then run it straight after and fix whatever it finds.

Each run replaces the screenshots in `e2e-proof/`. A failed check is retried once
with `video.webm` and `trace.zip` (`npx playwright show-trace <trace.zip>`), and a
check that passes only on the retry still fails the run. When you change
something she can see or touch, add to `e2e/` a check that plays it, using
`open`, `press` and `proof` from `e2e/play.js`, and look at its screenshots. The
page's time stands still until the check moves it with `page.clock.runFor(ms)`, so
a check meets the same moment on a slow machine as on a fast one.

Three browsers cover three things:

- Chrome plays every check at every size. WebKit's test driver has only one finger,
  so a check that needs two is tagged `@two-fingers` and runs in Chrome alone.
- WebKit plays the same checks at the iPad sizes, for what Safari draws or runs
  differently. A check that fails only there is a bug in the game until shown
  otherwise. It runs only on a Mac, whose WebKit is close to the iPad's; on Linux it
  has other fonts, no voice and no graphics chip. So GitHub and cloud sessions play
  Chrome alone, and what they push meets WebKit at the next check on a Mac.
- Safari on a simulated iPad has what WebKit on a Mac doesn't: pinching and a page
  stuck zoomed in, a thumb resting on the glass, when sound may start, and the app
  opened from the home screen. `heavy npm run check:ipad` plays those, in `ipad/`,
  with screenshots in `ipad-proof/`. Run it when a change touches one of them;
  it needs Xcode and isn't part of `npm run check`. It keeps one simulated iPad
  between runs, starts it only when no other simulator is running, and shuts it
  down when it finishes.

Finished work goes straight to `master`: no feature branch, no pull request, and
no need to ask first. One person works on this, so a PR has nobody to review it.
Push once the check passes and the change has been tried in a browser. If a
session starts you on a branch anyway, land it on `master` before you finish
rather than leaving it open.

GitHub runs the same command on every push to master, with the screenshots in the
run's `e2e-proof` artifact. It holds nothing back: a push is live in under a
minute either way. If that run fails, fix master right away.

The app opens from a copy saved on the iPad (`sw.js`), so it's instant and works
with no connection. Opening any page fetches the new version if there is one, and
the pages opened after that show it. A change she needs right away therefore takes
two openings, not one.

Several sessions push to master at once, so never force-push: if a push is
rejected, rebase onto the latest master, rerun the check and push again.
