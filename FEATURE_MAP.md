# FEATURE_MAP

> What exists, where it lives, and what depends on what. "Must keep" means: do not remove or
> change behaviour without the owner's approval.

## Screens

| Feature | URL | Main files | Data (Supabase table) | Must keep |
| --- | --- | --- | --- | --- |
| Sign in / sign up | `/auth`, `/reset-password` | `routes/auth.tsx`, `components/SignInPanel.tsx` | auth | yes |
| Pairing (invite code) | shown inside any page | `components/CoupleGate.tsx`, `lib/session.ts` | `couples`, `profiles` | yes |
| Home dashboard | `/` | `routes/_authenticated/index.tsx`, `components/FeelingTile.tsx` | several | yes |
| Calendar | `/calendar` | `routes/_authenticated/calendar.tsx`, `lib/calendar-sources.ts` | `events` | yes |
| Chat + floating chat head | `/chat` | `components/ChatThread.tsx`, `components/ChatHead.tsx` | `messages` | yes |
| Our Nest (hub) | `/nest` | `routes/_authenticated/nest.tsx` | — | yes |
| Diary | `/diary` | `routes/_authenticated/diary.tsx` | `diary_entries` | yes |
| To-dos | `/todos` | `routes/_authenticated/todos.tsx` | `todos`, `goals` | yes |
| Bucket list | `/bucket` | `routes/_authenticated/bucket.tsx` | `bucket_list` | yes |
| Budget (premium) | `/budget` | `routes/_authenticated/budget.tsx`, `components/PremiumGate.tsx` | `expenses`, `budget_goals`, `savings_*`, `bills` | yes |
| Memories (photos) | `/photos` | `routes/_authenticated/photos.tsx`, `lib/signed-urls.ts` | `photos`, `photo_reactions`, `photo_comments` | yes |
| Letters ("open when…", sealed until a date) | `/letters` | `routes/_authenticated/letters.tsx`, `lib/letters.ts`, `components/LetterReady.tsx` | `letters`, `letter_bodies` (words only readable once open, enforced by the database) | yes |
| Date nights (ideas, Plan it, how was it) | `/dates` (+ calendar sheet) | `components/DateNightPlanner.tsx`, `routes/_authenticated/dates.tsx` | `date_ideas` (+ `event_id`), `events` | yes |
| Weekly check-in (Care) | `/wellbeing` | `components/WeeklyCheckin.tsx` | `checkins` | yes |
| On this day (Home, feed) | `/`, `/photos` | `components/OnThisDay.tsx` | `photos` | yes |
| Thinking-of-you taps (Home, chat, widget) | `/`, `/chat` | `lib/taps.ts`, `components/TapRow.tsx` | `messages` (body starts with `[tap:key]`) | yes |
| App lock (PIN, fingerprint) | Profile | `lib/app-lock.ts`, `components/LockScreen.tsx`, `components/AppLockSettings.tsx`, `lib/biometric.ts` (phone: `spa/biometric.ts`) | on the device only | yes |
| Download everything (zip) | Profile | `lib/export-all.ts`, `lib/zip.ts`, `components/DownloadEverything.tsx`, `lib/save-file.ts` (phone: `spa/save-file.ts`) | reads everything | yes |
| Message alerts while closed (checks ~every 15 min, no Firebase) | phone | `android/.../AlertCheckService.java`, `spa/alerts.ts` (web stub `lib/alerts.ts`), started from `spa/phone.ts` | `alert_devices`, `pending_alerts()` (the unused Firebase path: `device_tokens`, `push_log`, `supabase/functions/push/`) | yes |
| Memory Book (PDF) | `/memory-book` | `routes/_authenticated/memory-book.tsx`, `lib/memory-book.ts`, `lib/style-paint.ts` | `photos` | yes |
| Look Back video | from Memories | `components/LookBack.tsx`, `lib/lookback-*.ts` | several | yes |
| Daily questions (answers reveal when both replied; the Archive keeps every answer forever) | `/questions` | `routes/_authenticated/questions.tsx` | `questions`, `question_answers` | yes |
| Wellbeing hub | `/wellbeing` | `routes/_authenticated/wellbeing.tsx` | — | yes |
| Cool-down | `/cooldown` | `routes/_authenticated/cooldown.tsx`, `lib/feelings.ts` | `cooldowns` | yes |
| Cycle tracking | `/period` | `routes/_authenticated/period.tsx` | `cycle_logs` | yes |
| Commitments | `/commitments` | `routes/_authenticated/commitments.tsx`, `lib/commitments.ts` | `commitments`, `commitment_logs` | yes |
| Map | `/map` | `routes/_authenticated/map.tsx`, `components/WorldMap.tsx`, `components/MiniMap.tsx`, `lib/location.ts` | `locations` | yes |
| Food roulette (pixel look via `<AppLayout pixel>`) | `/food` | `routes/_authenticated/food.tsx`, `lib/food-art.ts` | — | yes |
| 18+ slots (premium, age-gated): a pixel slot machine that picks one option per reel (a "Wild" lets you tap what was chosen), plus a round timer | `/spicy` | `routes/_authenticated/spicy.tsx`, `components/games/SlotMachine.tsx` | — | yes |
| Profile & settings | `/profile` | `routes/_authenticated/profile.tsx` | `profiles`, `redeem_codes` | yes |
| Appearance | `/appearance` | `components/StylePicker.tsx`, `components/ThemeEditor.tsx`, `components/DevThemeHost.tsx`, `lib/theme.ts` | `couples.theme` | yes |
| Admin (Member access uses server functions: web app only; the phone build shows a note instead) | `/admin-codes`, `/admin-users` | `routes/_authenticated/admin-*.tsx`, `lib/admin*.ts`, phone stand-ins in `src/spa/` | `redeem_codes`, `user_roles` | yes |

## Our Room (the "main game")

| Part | Files |
| --- | --- |
| Page | `routes/_authenticated/games.index.tsx` (URL `/games`, the "Play" tab) |
| Stage (drag, rotate, layer, mascots, seed) | `components/room/RoomStage.tsx` |
| Data + actions | `lib/room.ts`, tables `rooms`, `room_items`, `room_unlocks` |
| Catalog of furniture / backgrounds / seed | `lib/room-catalog.ts`, `lib/room-backgrounds.ts`, `lib/room-seed.ts` (auto-generated lists) |
| Love Points | `lib/love-points.ts` (earned by daily habits, spent on furniture and rooms) |

Pixel art here is an image pack hosted by Lovable. It is the visual reference for all games.

## Game corner

URL `/games/arcade` — `routes/_authenticated/games.arcade.tsx`. Lists every game, the lifetime
scoreboard and the game history.

### Two-player loser-task games — `/games/$kind`

Flow (shared by all five): **lock in a task → play → result card shows who owes the task.**

| Piece | File |
| --- | --- |
| Route | `routes/_authenticated/games.$kind.tsx` |
| Shared flow (start card, result card) | `components/games/GameShell.tsx` |
| Task + give-up bar (give up = two taps) | `components/games/TaskBar.tsx` |
| Shared pixel pieces (stage frame, player bar, sparkles) | `components/games/pixel-kit.tsx` |
| How a finished game ended (final board / score) | `components/games/Recap.tsx` |
| Game list | `components/games/registry.ts`, labels in `lib/games.ts` (`GAME_META`) |
| Data hooks | `lib/games.ts` — table `games`, kept live with Supabase realtime |
| Tic-Tac-Toe | `components/games/TicTacToe.tsx` |
| Rock Paper Scissors | `components/games/Rps.tsx` |
| Memory Match | `components/games/Memory.tsx` |
| Connect Four | `components/games/ConnectFour.tsx` |
| War | `components/games/War.tsx` |

**Do not change** the shape of the saved `state` JSON of these games or the `kind` strings:
games in progress and the history rely on them. Visual changes only.

### Solo arcade games — `/games/play/$game`

| Piece | File |
| --- | --- |
| Route | `routes/_authenticated/games.play.$game.tsx` |
| Host component (menus, pause, game over) | `arcade/ArcadeCabinet.tsx` |
| Game list | `arcade/registry.ts` |
| Best scores (device only) | `arcade/scores.ts` → `localStorage["blublub:arcade:best:<game>"]` |
| Engine | `arcade/engine/*` |
| Hop Up (platformer: climb higher = more points) | `arcade/games/hop/*` |
| Wing It (flap through gaps) | `arcade/games/wing/*` |
| Shared arcade art (hearts, clouds, sky, mascot sprites) | `arcade/art.ts` |
| Sprite component for menus | `arcade/PixelSprite.tsx` |
| Pixel look shared by all games | `src/pixel.css` (`.pixel-zone`, `px-*`) |

No Supabase. No login needed to play.

## Phone app (Android)

| Piece | File |
| --- | --- |
| Owner's guide | `PHONE_APP.md` |
| Capacitor settings | `capacitor.config.ts` |
| Android project, permissions, icon | `android/` |
| Phone build + server stand-ins + phone-only modules | `vite.config.spa.ts`, `src/spa/`, `src/main.spa.tsx`, `spa/index.html` |
| Offline: hosted pictures, fonts, map library inside the app | `scripts/phone/fetch-hosted-pictures.mjs` (→ `.phone-cache/hosted/`), `src/spa/fonts/` (`scripts/phone/fetch-fonts.mjs`), `spa/static/vendor/` |
| Notifications: planned reminders, live alerts, three channels, per-style pictures | `src/lib/notify.ts` (web) / `src/spa/notify.ts` (phone), `lib/reminder-plan.ts`, `lib/notify-settings.ts`, `components/NotificationSettings.tsx` (Profile), `components/NotificationPrompt.tsx` (Home) |
| Background upkeep (plans reminders, feeds widgets, reads the live theme, opens tapped screens) | `src/spa/phone.ts` (rendered as `<PhoneSync />` in `routes/_authenticated/route.tsx`) |
| Home-screen widgets: Days together, Countdown, Today's question, How they feel — in the user's theme | data `lib/widget-data.ts`; layouts `android/app/src/main/res/layout/wg_*.xml`; Android `android/app/src/main/java/com/blublub/app/widgets/` (`WidgetViews.java`); bridge `src/spa/native.ts` + `BlublubNativePlugin.java` |
| Notification art (heart status icon, chirp), app icon | `scripts/phone/make-notification-art.py`, `scripts/phone/make-android-art.py`; widget fonts `android/app/src/main/res/font/` |
| Widget checks without a phone | `scripts/phone/widget-tests/run.sh` |
| Icon / splash generator | `scripts/phone/make-android-art.py` |
| One-command APK (`npm run phone:apk` → `apk/BLUBLUB-<version>.apk`) | `scripts/phone/build-apk.mjs` |
| Android SDK without Android Studio | `scripts/phone/install-android-sdk.sh` |
| APK check before handing it out | `scripts/phone/check-apk.sh` |
| Signing: owner's key `android/app/blublub.keystore` — kept by the owner, **never in git** (public repo) | `android/app/build.gradle` |

## Things many screens share (change with care)

| Shared piece | File | Used by |
| --- | --- | --- |
| Page frame + theme apply | `components/AppLayout.tsx` | every page |
| Tab bar, swipe between tabs | `components/BottomNav.tsx`, `hooks/useSwipeTabs.ts` | every page |
| Cards, buttons, inputs, section titles | `components/ui-kit.tsx` | almost every page |
| Icons (animated, useAnimations; Lucide names) — import from here, not `lucide-react` | `components/icons.tsx` | everything |
| Icons useAnimations lacks (cake, egg, flame, gamepad…), drawn + animated here | `components/drawn-icons.tsx`, `icons.css` | everything |
| Manga style's tap and typing effects (Sakuga VFX v2, vendored MIT, loaded only in Manga) | `lib/manga-fx.ts`, `vendor/sakuga/` | everything (Manga) |
| Modern style: Home's own layout (question text, feeling rows with the cat stickers, Up next list, memories row) | `components/ModernHome.tsx` (picked in `routes/_authenticated/index.tsx`), `lib/use-skin.ts`, Modern section of `skins.css` | Home (Modern) |
| Game pieces / player markers (pixel heart, star, moon…) | `components/PixelToken.tsx` | games, Game corner |
| Mascots — **retired** (owner's wish; kept only as types/data, never shown) | `components/Doodles.tsx`, `components/pixel-critters.ts` | — |
| Pixel icons / reaction emoji | `components/pixel-art.tsx` | photos, chat |
| Design tokens + shared classes | `styles.css` | everything |
| App styles (skins) | `skins.css`, `lib/theme.ts` (`SKINS`) | everything |
| Sound effects | `hooks/use-sound.ts` | everything |
| Notification dots | `lib/badges.ts`, `lib/notifications.ts` | tab bar, hubs, games |
| Today's question (which question a day gets) | `lib/daily-question.ts` | Questions page, phone reminders and widget |
| Session (user, couple, partner) | `lib/session.ts` | everything |

## Dependencies between features

- Game corner badges (red dots) ← `lib/badges.ts` reads the `games` table.
- Our Room Love Points ← daily question + shared feelings (`lib/love-points.ts`).
- Memory Book and Look Back paint with the current skin ← `lib/style-paint.ts` mirrors `skins.css`.
  If a skin's look changes a lot, check those two as well.
- Phone widgets and notification pictures follow the skin ← `widgets/WidgetPainter.java` and
  `make-notification-art.py` mirror `skins.css` (frames, fonts, materials); colours are read live
  from the page (`readTheme` in `src/spa/phone.ts`). A new skin needs a frame there too.
- Phone reminders ← `useBadges` (`iAnswered`/`partnerAnswered`), commitments, events, bills,
  profiles (birthdays, anniversary). Changing those shapes: re-check `src/spa/phone.ts`.
- Premium gating (`PremiumGate`, premium skins) ← `profiles.is_premium` / redeem codes.
