# TESTING_GUIDE

> How to run, check and verify BLUBLUB. If you change how something is tested, update this.

## 1. Install

```bash
bun install
```

**In a sandbox where Lovable's package mirror is blocked** (error `ProxyConnectFailed` for
`europe-west4-npm.pkg.dev`), install from the public registry *without committing a lockfile
change*:

```bash
cp bun.lock /tmp/bun.lock.orig
sed -i 's#https://europe-west4-npm.pkg.dev/lovable-core-prod/sandbox-npm-cache/#https://registry.npmjs.org/#g' bun.lock
bun install --frozen-lockfile
cp /tmp/bun.lock.orig bun.lock      # put the original back — `git status` must show it unchanged
```

## 2. Run the app

```bash
npx vite dev --port 5173 --host 127.0.0.1
```

Open http://127.0.0.1:5173. The app can be browsed signed out (pages render, data is empty).
The solo arcade games work signed out.

## 3. The checks to run before every commit

| Check | Command | Expected |
| --- | --- | --- |
| Types | `npx tsc --noEmit` | no output, exit 0 |
| Game logic tests | `bun test` | all pass |
| Build | `npx vite build` | ends with "You can preview this build…" |
| Lint (changed files only) | `npx eslint <files you touched>` | no errors |
| Phone build | `npm run build:spa` | ends with "built in …", creates `dist/` |
| Phone build runs | see "Phone build smoke test" below | `ALL PASSED` |
| Phone works offline | see "Phone build smoke test" below (`offline-check.mjs`) | `ALL PASSED` |
| Widgets (after touching `android/…/widgets/`, `widget-data.ts` or the art) | `ANDROID_HOME=~/android-sdk bash scripts/phone/widget-tests/run.sh`, then look at `android/app/build/widget-previews/` | `BUILD SUCCESSFUL`, pictures look right in every style |
| APK (only when making one) | `npm run phone:apk`, then `bash scripts/phone/check-apk.sh apk/BLUBLUB-<version>.apk` | `APK CHECK PASSED` |

A build that succeeds is not enough for the phone app: it once built fine and then froze on
start. Always run the smoke test after touching `vite.config.spa.ts`, `src/main.spa.tsx`,
`src/spa/`, `spa/index.html` or `routes/__root.tsx`, and the offline check after anything that
adds pictures, fonts or outside addresses.

### Phone build smoke test

```bash
npm run build:spa
npx vite preview --config vite.config.spa.ts --port 4173 --host 127.0.0.1 &
ADMIN=1 BASE=http://127.0.0.1:4173 node scripts/visual/spa-smoke.mjs /tmp/shots/spa
```

`npm run phone:sync` does the build and also copies it into the Android project; afterwards
`npx cap doctor` should end with "Android looking great!". Compiling the APK itself needs
Android Studio — see `PHONE_APP.md`.

It opens the built app at its front page and moves around inside it like the phone app does
(15 checks: the style fonts and Our Room pictures must come from inside the app).
`ADMIN=1` makes the pretend user the owner, to check the "Member access" note.

The offline check refuses every request except the app's own files and the pretend database,
then visits 12 screens, opens all 579 hosted pictures, loads all 12 fonts and switches to the
Manga style to check its effects load from inside the app (with the library's licence notice),
draw on a tap, and pop カタカタ when typing (21 checks):

```bash
SPICY=1 BASE=http://127.0.0.1:4173 node scripts/visual/offline-check.mjs /tmp/shots/offline
```

In a desktop browser the phone build shows notifications as "turned off" (the test browser
can't grant them) — that is expected; the real permission comes from Android.

Also make sure no server code leaked into the phone bundle (must print nothing):

```bash
grep -rlE "SERVICE_ROLE|service_role|supabaseAdmin|createServerFn" dist
```

`npx eslint .` on the whole repo reports ~2,700 old formatting problems — that is the known
baseline (see DEVELOPMENT_LOG). Only make sure *your* files are clean.

The build and the dev server regenerate `src/routeTree.gen.ts` when routes are added. Commit it.

## 4. Browser checks with a pretend backend (no real Supabase)

`scripts/visual/harness.mjs` opens the local app in a phone-sized Chromium (390×844) and
answers every Supabase request from memory: a signed-in user "Den", partner "Angel", one
couple, and a working `games` table. **It never contacts the real project.**

It needs Playwright to be available in the environment (it is not a project dependency).

Screenshots:

```bash
# node scripts/visual/shot.mjs <output prefix> <skin or -> <signed in 0/1> <path> [more paths]
node scripts/visual/shot.mjs /tmp/shots/base - 1 / /games /games/arcade
node scripts/visual/shot.mjs /tmp/shots/pixel pixel 1 /games/arcade
FULL=1 node scripts/visual/shot.mjs /tmp/shots/full cyberpunk 1 /nest     # whole page
```

Skins: `classic pixel jelly glass scrapbook cyberpunk steampunk nature`.

Arcade games:

```bash
# plays a run (start, steer, pause, resume, game over) and screenshots each step
node scripts/visual/arcade.mjs /tmp/shots/hop hop            # add a skin name and 1 for signed in
# watches the self-playing title demo; screenshots the game screen at the given seconds
node scripts/visual/demo.mjs /tmp/shots/hopdemo hop 4,26,48
```

Two phones ("Den" and "Angel") playing a whole game against each other on a shared pretend
database — prints the final status and takes screenshots at each stage:

```bash
node scripts/visual/play-two-player.mjs /tmp/shots/tp tictactoe      # or connect4 memory rps war
node scripts/visual/play-two-player.mjs /tmp/shots/tp rps cyberpunk  # in another skin
SCENARIO=draw   node scripts/visual/play-two-player.mjs /tmp/shots/tp tictactoe
SCENARIO=resign node scripts/visual/play-two-player.mjs /tmp/shots/tp connect4
```

A line starting with `FAIL:` means a rule was broken (e.g. a move out of turn was accepted).

Daily-question archive (old answers must never disappear) — 12 checks, prints PASS/FAIL:

```bash
node scripts/visual/questions-archive.mjs /tmp/shots/questions
```

The slot machine on the 18+ page (reels must match the written result; a wild offers a
picker and keeps the choice) — 31 checks:

```bash
SPICY=1 node scripts/visual/slot-machine.mjs /tmp/shots/slot            # add a skin name to test another style
```

`SPICY=1` in front of any of these commands lets the pretend users open the 18+ page.

If the console shows `Cannot read properties of undefined (reading '_nonReactive')` from
`preloadRoute`, that is the app's own tab preloading being interrupted by the test's page
change — harmless and intermittent (see DEVELOPMENT_LOG, milestone 6).

What the mock cannot show: Our Room furniture/backgrounds and the feelings pack (hosted by
Lovable), realtime pushes (the mock has no websocket — a page sees the partner's move after
its next refetch), photos, storage.

## 5. Regression scenarios

Run these after touching shared styles, games, or navigation.

### Navigation and shell
- [ ] Bottom tabs: Home, Cal, Care, Play, Nest all open; the pill slides to the active tab.
- [ ] Swiping left/right on a normal page changes tab; swiping on a game board or the arcade
      screen does **not**.
- [ ] Header mascot opens the side menu; chat head opens chat.

### Two-player games (each of Tic-Tac-Toe, RPS, Memory, Connect Four, War)
- [ ] Start card: "Lock in task & start" is disabled until a task is typed.
- [ ] After starting, both phones show the board and the locked task.
- [ ] Only the player whose turn it is can move (RPS and War: both act).
- [ ] A win ends the game on both phones and the result card shows the task and the winner.
- [ ] A full board with no winner ends as a draw.
- [ ] The flag button asks first ("Give up?"); a second tap gives up and awards the win to the
      partner. Waiting 3.5 s cancels.
- [ ] Game corner scoreboard and history include the finished game.
- [ ] A game that was already in progress before an update still opens (saved data unchanged).

### Solo arcade games (Hop Up, Wing It)
- [ ] Title screen shows the game name, how to play and the best score.
- [ ] Tap / click / Space starts. Pause and resume work; leaving the page stops the game.
- [ ] Game over shows the score, "New best!" when beaten, and Play again.
- [ ] Best score survives a page reload.
- [ ] No page scroll or tab swipe while playing; works with touch and with keyboard.
- [ ] Sound follows the app's sound switch (Profile → sound effects).

### Daily questions
- [ ] Today's answers stay hidden until both have answered.
- [ ] Archive → Answered lists every past day you answered, however old; "Show older answers"
      reaches the very first one.
- [ ] Archive → Not answered: last 30 days you skipped, plus any older day only your partner
      answered; answering late reveals both answers under Answered.

### Food Roulette and slots
- [ ] Food Roulette: a spin lands on a slice, ticks, and moves to the next stage; "Your own
      list" keeps its entries after a reload.
- [ ] 18+ slots page: opens for an account with access (also after a reload); an account
      without access is sent back to the Game corner.
- [ ] Slot machine: the lever and the button both spin; reels stop left to right; the middle
      row of each reel is what the ticket says; the timer starts, pauses and resets.
- [ ] When a reel lands on "Wild…", its line on the ticket offers that reel's other options;
      tapping one shows it with a WILD tag; "change" lets you pick again; the next spin clears it.

### Notifications and widgets (phone app)
- [ ] Logic: `bun test tests/phone` — which reminders get planned (question, commitments,
      plans, bills, anniversary, birthdays) and what the widgets are handed.
- [ ] Widgets in every style: `scripts/phone/widget-tests/run.sh` — lays out the 5 widgets the
      way a launcher does at two sizes in every style, plus the flow tests (reads the app's JSON,
      tap areas, opening screens). Look at `android/app/build/widget-previews/`.
- [ ] Profile → Notifications shows "Turn on" / "Open settings" / the switches, in each style.

### Themes
- [ ] Each of the 8 skins: Home, Nest, Game corner, one two-player game, one arcade game —
      text readable, nothing clipped, buttons look like buttons.
- [ ] Changing colours in Appearance still recolours everything, including the games.
- [ ] "Nest tools" / "Care tools" panel text is readable with a light gradient and with a dark
      one (Appearance → pick the "Midnight soft" preset to test the dark case).
- [ ] The floating chat button sits fully on screen, same place in every skin.
- [ ] With "reduce motion" on, nothing essential is hidden and nothing loops distractingly.

## 6. Things only a real device / real account can confirm

These cannot be verified in the sandbox; the owner (or an agent with access) should check:

- Real sign-in and two real accounts playing a two-player game with live realtime updates.
- Our Room with real furniture art next to the new game art (style match).
- Touch feel, sound and frame rate of the arcade games on an actual phone.
- The APK on a real Android phone (no emulator in the agent's workspace): it installs, opens
  on the pixel-cat splash, signing in works, Our Room pictures load, the microphone prompt
  appears for a voice note and the location prompt for sharing, the back button behaves, and a
  newer APK signed with `blublub.keystore` installs over it without losing the sign-in.
- Version 1.1 on a phone: Home asks to turn notifications on; Profile → Notifications switches;
  a commitment reminder set a few minutes ahead rings with the app closed; a message from the
  partner notifies while the app is in the background; tapping each opens its screen. The three
  widgets can be added (long-press home screen → Widgets → BLUBLUB), show the right numbers, the
  Answer/Chat buttons open those screens, they change when the app style changes and move on
  after midnight. Airplane mode: pictures, fonts and games still work.

## 7. Deployment

Lovable builds and hosts from the `main` branch. Work happens on a feature branch; merging to
`main` syncs to Lovable. Never force-push (see `AGENTS.md`).


## Checks added with Milestone 21 (2027-01-01)

- `bun test` includes `tests/zip.test.ts`: the "Download everything" zip writer, checked with the
  standard `unzip` tool when the computer has it (skipped otherwise).
- The test harness (`scripts/visual/harness.mjs`) understands `in.(…)` filters, so seeded data can
  drive On this day and the date planner. Seed `db.tables.letters`, `letter_bodies`, `checkins`,
  `date_ideas` like any other table.
- Database rules for letters were checked with a rolled-back SQL test (a made-up couple): the reader
  sees both envelopes but only the words of letters that may be opened, can't edit or open early,
  and another couple sees nothing. Re-run it before changing `letter_is_open` or the policies.
- On a real phone, still to confirm: fingerprint unlock, saving the zip into Downloads/BLUBLUB,
  the "Send a little something" widget buttons, and message alerts once Firebase is set up.
