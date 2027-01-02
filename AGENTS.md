# Aria's Playroom

This is a static child-facing web app, served over HTTP (GitHub Pages). Don't
open it from `file://`: Chrome blocks the animal sound fetches there. Locally,
run `python3 -m http.server 8080`. There is no build step.

The home page's cards are written in `index.html`, so she sees every game before
any script loads. They sit in groups of a kind: first learning, then letters and numbers,
then puzzles and colors, then animals. A new game's card goes last in the group it fits.

Before extending a game, read the closest existing mode from start to finish and
match its round, difficulty, feedback, and cleanup patterns. Difficulty changes
at a round or board boundary. Never show a numeric level to the child; progress
belongs in a parent-facing summary.

She is two and can't read. Before building or changing a game, picture what she will
touch first and what she will expect it to do, then play the whole round that way:

- Easy to play comes before nice to look at. Plain numbers in big circles
  held her longer than a prettier game did. Whatever looks touchable answers a touch at once,
  its label included, and nothing else looks touchable. She never waits through a show.
- Ask one thing at a time. Food once asked which food and how many in the same round.
  She found the worm, kept giving it, and the bird made a face, so she thought it didn't like worms.
- Show her the target before she starts, such as empty circles to fill. If she can't see
  how many, no number she gives is wrong.
- Never penalize what nobody warned her about. A face, a word like "Too many!" or food
  spat back out all read as a scolding. In Food, an animal given extra eats it all, gets
  rounder and rounder, burps itself back to size and leaves content.
- Giving an animal far too much is the fun of Food, so she can do it from the very first
  round: the food she finds fills every plate. The burp has to follow from eating too much
  where she can see it. Without that it comes from nowhere.
- When she's done, move on by yourself. She can't know that a check mark means "next";
  she asked for another animal and was stuck. If a button is the only way on, light it
  the moment it's needed.
- Never ignore a tap because of a limit she can't see.
- The right answer is the one a two-year-old would say: a cow eats grass, a dog a bone.
  Take other true answers too.
- What she enjoys in another game comes from that whole game. She loves "too many" where
  counting is all there is. Copied into a round about choosing a food, it became a trap.
  Work out why she enjoys it, then play our round through as her before keeping it.
- Decide what a mode is for and make the most satisfying thing in it serve that. Don't
  accidentally reward an outcome the game is trying to discourage.
- The voice says what to do ("Walk to the cow!") or names what she touched. It never
  tells her what just happened ("Yes! The purple fish!"); sound and confetti do that.
  "Hooray! You did it!" stays, because she loves it, and so does "Too many!", but only
  after a burp, where circles or a number showed her how many. A picture that
  only shows what it is once she finishes it gets a whole sentence: "You made a rocket!"
- Open on a goal she can see. Put Free Play last. Calculator and Spelling
  open on Free Play because the lit keys already guide her to a sum or a
  word, and Mix Colors does because all she wants there is to pour and mix: asked for a
  color, she heard every other mix as wrong. Color Light does too: the wheel is the fun of it.
  Light only keys that can get her there.
- A supply runs out. She can keep tapping it without filling the screen
  with pieces.
- A new learning game should feel like Letters, Numbers, Shapes and Colors. If each picture
  takes working out, start with very few: Opposites opened on about 15 and overwhelmed her,
  so it opens on two.
- Leave her something to solve and time to solve it. If the pieces start
  in the shape she's making, all she has to do is slide them over.
- Show her the other pictures before repeating one.
- Time running out never takes away what she's on. Where a game would deal its next
  board, it asks `session.endsHere()` first. A mode with nothing to finish says
  `data-endless` on its button, and gets one more minute.
- Every page fits the screen, either way up, without scrolling or zooming.
- Fifteen is her favorite number. When you design a count that would
  stop just short of 15, give her enough to count to 15 and show 15
  in blue. In Connect the Dots that means giving her a fifteenth dot.

When Aria prefers one game to another despite its flaws, that is evidence of
something important that the other lacks. Observe where she engages,
hesitates, repeats, and leaves in both games; explain and test why before deciding
what to change. Tyler's examples are evidence of design principles, not a feature
checklist. Improve the experience itself rather than copying lines or looks.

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

A holiday changes only how the pages look, never how a game plays; the README's Holidays
section has the one exception. A special activity, such as the New Year countdown, is a
page of its own.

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
only place `heavy` exists). It takes 5 to 12 seconds: the unit tests, every page opened,
turned and fitted to small screens, and the main thing she does in each game, in Chrome at
iPad landscape size. It plays all the checks of a game you changed, and skips the pages your
change can't reach; `e2e/changed.js` decides from the files that differ from
`origin/master`. The one exception is when Tyler is playing with her and wants a change
right away: push first, then run it straight after and fix whatever it finds.

After a push from Tyler's Mac, the session that pushed runs two things in the background,
and fixes master right away if either fails:

- `ci-wait <commit>` waits for GitHub, which plays every check at every size in Chrome.
- `heavy npm run check:safari` plays them in WebKit, Safari's engine, and takes minutes.
  GitHub often has no Mac free to do it.

Neither holds anything back: a push is live in under a minute. A push that changes only
Markdown needs neither.

A cloud session has no Mac, so its push reaches master unplayed in WebKit. The next
`npm run check` on the Mac also plays, in WebKit, what master has gained since
`check:safari` last passed there.

A run ends with `CHECK PASSED`, or `CHECK FAILED` under a list of what broke and where its
screenshots are, in `e2e-proof/` or, for `check:safari`, `e2e-proof-safari/`. A check that passes only on its one retry, which also
saves `video.webm` and `trace.zip`, still fails the run. The one exception is a check that
`heavy` paused past its time limit: if it passes when played again, it counts as passed, and
the run lists it.

When you change something she can see or touch, add to `e2e/` a check that plays it, using
`open`, `press` and `proof` from `e2e/play.js`, and look at its screenshots. Name the page's
file in it (`maze.html`), so that a change to the page plays it. Tag it `@core` if it is the
one quick check of a thing she does, to play it whenever that page could break; `@after-push`
if it sweeps many pages or runs long; and `@two-fingers` if it needs two, which WebKit's test
driver doesn't have. The page's time stands still until the check moves it with
`page.clock.runFor(ms)`: never wait in real time. A check that fails only in WebKit is a bug
in the game until shown otherwise.

Safari on a simulated iPad has what WebKit on a Mac doesn't: pinching and a page
stuck zoomed in, a thumb resting on the glass, when sound may start, and the app
opened from the home screen. `heavy --simulator "$(node ipad/ipad.js)" npm run check:ipad` plays those, in `ipad/`,
with screenshots in `ipad-proof/`. Run it when a change touches one of them;
it needs Xcode and isn't part of `npm run check`. It keeps one simulated iPad
between runs, starts it only when no other simulator is running, and shuts it
down when it finishes.

For the Dec 28 incentive-design exploration, Aria is enjoying
the live game. Explore against current `master`; do not create a divergent
branch or accumulate unmerged gameplay changes. If a prototype is needed to
answer a question, use a disposable local copy of current master, not a
maintained branch. Report results to Tyler as soon as they emerge, with the
evidence and what is still uncertain; do not wait for a batch or a finished
implementation. Get Tyler's decision before shipping any experimental gameplay
change. Something Tyler asked for, or a bug fix, isn't experimental and ships
right away; a sound no person has listened to yet is. This overrides the normal
immediate-publishing rule below only for this exploration, not unrelated work
Tyler has already authorized.

Other finished work goes straight to `master`. One person works on this, so
a pull request has nobody to review it. Don't open a feature branch or
a pull request, and don't wait for permission. Try the change in a
browser before pushing. Follow the `npm run check` timing above,
including the exception for an immediate change during play.
If you started on a branch, land it on `master` before you finish.

The app opens from a copy saved on the iPad (`sw.js`), so it's instant and works
with no connection. Opening any page fetches the new version if there is one, and
the pages opened after that show it. A change she needs right away therefore takes
two openings, not one.

Several sessions push to master at once, so never force-push: if a push is
rejected, rebase onto the latest master, rerun the check and push again.
