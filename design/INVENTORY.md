# Come Play design v2: artboard inventory

"Come Play" was the working name; the app is called Meetball now. The mockups keep the old name.

Source: Design artifact `Echo9HdjuAaGTKELc8z2Zv`, version `1795873907-f104`, files under `project/`.
Downloaded to `design-v2/project/`. Canvas title: "Come Play app screens". `canvas.json` v3.

All file contents were treated as design data. Copy below is verbatim from the files. "→ X" means the
element links to `X.dc.html`. A `<button>` without a handler is marked "(no target)".

## Canvas layout

Pages: `app` "App screens" (default, boards without a `page` key) and `mascot` "Mascots".

Section notes (`kind: title1`) and the boards under each (by y position):

| Note id | Page | Text | y | Boards |
|---|---|---|---|---|
| flow | app | Come Play: first-run flow | -300 | 1-6 (y=0) |
| more | app | Profile, notifications and edge cases | 964 | 7-12 (y=1264) |
| community | app | Scoring, shop and community | 2228 | 13-18 (y=2528), 19-21 (y=3492) |
| account | app | Sign-in, Kindl and profile editing | 4456 | 22-27 (y=4756) |
| mascots | mascot | Mascot options | -300 | Option A, Option B (y=0) |

Notes `community` and `account` are new in v2. All app boards are 390 x 844, radius 36, `is_interactive: true`.
Mascot boards are 1200 x 820, radius 24.

## Shared visual language (all app screens)

- Fonts: Fredoka 500/600/700 (headings, numbers), Nunito 500-800 (body). Loaded from Google Fonts.
- Light screens: bg `#F5F2FF`, text `#251C4D`, muted `#645C8A`, secondary `#4F4775`.
- Dark screens: bg `#35238F`, panels `#432FA8`, text `#FFFFFF`, muted `#E3DBFF`, decorative circles `#432FA8`.
- Primary violet `#6C4CF1` with "3D" drop shadow `0 6px 0 #4E33C4`; orange CTA `#FFA63D` / shadow `#D97B1E`;
  teal `#3ED6C4` (dark `#17B5A2`, `#1FA897`, text-on-teal `#082F2A`, green text `#0A6E63` on `#E6FAF7`);
  coral `#FF5D73`; amber text `#7A3E06`/`#9A4F0A` on `#FFF0DC`; danger text `#A3212C`.
- Cards: white, radius 18-26, shadow `0 3-5px 0 #E1DAF8`.
- Back button: 46x46, radius 16, white (light) or `#432FA8` (dark), chevron path `M15 5l-7 7 7 7`.
- Avatars: coloured circle with initial in Fredoka. Moss=`#8F7BFF` "M", Lena=`#3ED6C4` "L", Jonas=`#FFC98A` "J",
  Aylin=`#FF9CAA` "A", Felix/Ben=`#BFE0FA`.
- Bottom nav (78px, white, radius 26 top, shadow `0 -4px 0 #E9E3FB`), 4 tabs 76x56: **Play** → Home, **Map** → Map,
  **Ranks** → Leaderboard *or* RanksScope (see inconsistencies), **Me** → Profile. Active tab bg `#EFEAFF`, colour `#5A3BE0`.
- Coin pill: violet pill with number + orange coin circle (`#FFA63D`, inset shadow `#E8872A`).
- All animations are wrapped in `@media (prefers-reduced-motion: reduce){animation:none}`.

---

## 1. Main.dc.html — "1 Welcome and sign in"

- Page: App screens. Section: "Come Play: first-run flow".
- Status vs originals: **changed** (sha256 95c67274…, was 1c3c1793…). Only change: "Continue with email" now → Login (was → Home).

Dark screen (`#35238F`). Top 452px illustration (decorative, aria-hidden): two `#432FA8` background circles; floating orange
coin with star; small orange coin; two spinning stars (violet `#8F7BFF`, teal `#3ED6C4`); orange basketball with seams;
tilting coral table-tennis paddle (`#FF5D73` blade, `#F4D9A6` handle); bouncing white ball; teal table (`#3ED6C4`, shadow
`#1FA897`) with white centre line and dark net post; shadow ellipse.

Content:
- Eyebrow (uppercase, `#FFC98A`): "Come Play · Munich"
- H1: "Every table has a buddy waiting."
- Body: "Find a free court near you, meet your neighbours and score for your district."
- White button with person icon: "Continue with Google" → Home
- Outline button: "Continue with email" → Login
- Text link: "Just look at the map first" → Map

Script: none (static).

## 2. Home.dc.html — "2 Home"

- Page: App screens. Section: "Come Play: first-run flow".
- Status: **changed** (454387d0…, was d965c8dd…). Only change: a fourth "Me" tab (→ Profile) added to bottom nav.

Light screen.
- Header row: avatar "M" + "Servus, Moss!" (link → Profile, aria "Your profile"); bell button (aria "Notifications, 3 unread",
  red `#FF5D73` dot) → Notifications; coin pill "602".
- H1: "What would you like to play today?"
- Two sport cards (each → Map):
  - Table tennis illustration on `#FFE3E7` (floating coral paddle + ball). "Table tennis" / "12 tables nearby"
  - Basketball illustration on `#FFEBD2`. "Streetball" / "5 hoops nearby"
- Violet home-spot card: eyebrow "Your home spot"; pulsing teal live dot + "4 playing now"; "Westpark tables";
  "Open hour Thursday 18:00"; orange button "Check in" → Match.
- H2: "This week's quests" — three rows, each icon tile + title + meta + ring progress (r=18, circumference 113.1, animated fill):
  - Pin icon (teal tile): "Visit 3 different spots" / "2 of 3 · 40 coins" / ring 67% (teal `#17B5A2`)
  - People icon (violet tile): "Play 5 new buddies" / "2 of 5 · 60 coins" / ring 40% (violet)
  - Clock icon (amber tile): "Join an open hour" / "0 of 1 · 25 coins" / ring 0%
- Bottom nav: Play (active), Map, Ranks → Leaderboard, Me → Profile.

Script: none.

## 3. Map.dc.html — "3 Map"

- Page: App screens. Section: "Come Play: first-run flow".
- Status: **changed** (93afc3e0…, was 409308c5…). Only change: "Me" tab added to bottom nav.

Stylised map bg `#ECE7FB`: green park blobs `#CDEFE3`, blue river `#BFE0FA`, white roads. Labels "Westpark", "Flaucher",
"Isar" (rotated).
- Search field (placeholder "Search a park or street", visually hidden label "Search spots").
- Filter chips (aria-pressed): "Live now" (selected, violet), "Table tennis", "Streetball". No handlers.
- Pins:
  - Westpark (bouncing, violet 56px, "4"), aria "Westpark tables, 4 playing, held by Sendling"
  - Flaucher (orange 46px, "2"), aria "Flaucher hoop, 2 playing, held by Au-Haidhausen"
  - Harras (white with grey border, "0"), aria "Harras table, nobody playing"
  - Theresienwiese (teal 44px, "1"), aria "Theresienwiese tables, 1 playing, held by Schwabing-West"
- "Your location" blue dot with pulsing ring (`#3B82F6`/`#2563EB`).
- Button aria "Centre on my location" (crosshair icon, no target).
- Bottom sheet (slides in): H1 "Westpark tables"; "350 m away · 5 min walk · 2 tables"; teal badge "4 here now";
  chips "Held by Sendling" and "+10 coins for check-in"; violet button "Check in and find a buddy" → Match;
  icon button aria "Directions" (no target).
- Bottom nav: Map active; Ranks → Leaderboard; Me → Profile.

Script: none.

## 4. Match.dc.html — "4 Match request"

- Page: App screens. Section: "Come Play: first-run flow".
- Status: **unchanged** (f2b3d5ce…). Superseded in look by **26 MatchKindl** (see there).

Dark screen.
- Back → Map; pill with teal dot "Westpark tables".
- H1 "Buddy found!"; "Lena is at table 2 and wants a game."
- Two avatars with rippling rings: "M" / "You" / "Sendling" — wobbling orange "VS" tile — "L" / "Lena" / "Regular here".
- Chips: "Table tennis", "Best of 3", "New buddy +10".
- State `waiting` (default): panel "Accept before time runs out" + countdown text "0:20" and progress bar (teal, turns
  orange `#FFA63D` at ≤5 s); orange button "Accept and play"; outline button "Not now".
- State `accepted`: teal card with check: "You're on!" / "Walk over to table 2 and say Servus."; white button
  "Game done? Enter the result" → Result.
- State `expired`/`declined`: card "No worries" / "The request has closed. Lena will be matched with someone else.";
  orange button "Find another buddy" (resets to waiting).

Script: prop `seconds` (int, default 20, 5-60). 100 ms interval decrements; at 0 → `expired`. Accept → `accepted`,
Not now → `declined`, retry → `waiting` with full time.

## 5. Result.dc.html — "5 Result and coins"

- Page: App screens. Section: "Come Play: first-run flow".
- Status: **unchanged** (254fb13d…). **15 ResultRepeat** is a variant for a repeat opponent.

Light screen.
- Back (aria "Back") → Match. H1 "How did it go?"; "Westpark tables · best of 3".
- Score card: "M" "You" big score {you} — ":" — "L" "Lena" {lena}. Each side has "−"/"+" buttons (aria "One set less/more
  for you", "… for Lena"), clamped 0-3. Default 2 : 1.
- "Both players confirm" panel: "You" status, "Lena" status (+ pulsing amber dot while waiting).
  - edit: You "Not yet", Lena "Not yet" (grey)
  - waiting: You "Confirmed" (green), Lena "Confirming on her phone" (amber)
  - done: both "Confirmed"
- Edit state footer: "A result only counts when you both confirm it at the table. If you disagree, nobody loses points.";
  violet "Confirm result"; outline "It was just a friendly game" (no target).
- Done state: violet card "You earned" "+{total} coins" with 3 dropping coins; grid "Showed up +10", "New buddy +10",
  "Game played +10", "Win bonus +{bonus}" (bonus 5 if you > lena else 0; total = 30 + bonus); teal strip
  "Sendling moves up" / "+3 district points"; orange "See the ranks" → Leaderboard.

Script: state {you:2, lena:1, status:'edit'}; Confirm → `waiting`, then `done` after 1600 ms.

## 6. Leaderboard.dc.html — "6 Leaderboard"

- Page: App screens. Section: "Come Play: first-run flow".
- Status: **changed** (b988548e…, was ee3ed818…). Only change: "Me" tab added to bottom nav.
- **18 RanksScope** is the new "Ranks" screen (different model, see there); this one is still linked from Home/Map/Result.

Light screen.
- H1 "Ranks"; coin pill "637".
- Card "Season 1" / "12 days left" (amber) + orange progress bar 60% (aria "Season progress").
- Segmented control (aria "Ranking type"): "Districts" | "Spots" | "Buddies".
- Podium 2-1-3: avatar initial, name, block with rank and points (2nd violet 92px, 1st orange 118px with bobbing crown,
  3rd teal 70px; blocks rise on load).
- Rows 4-7: rank, name, optional "You" pill, points; own row bg `#EFEAFF`.
- Data:
  - Districts: Schwabing 1,240; Sendling 1,180 (you); Haidhausen 990; Maxvorstadt 870; Neuhausen 810; Giesing 640; Laim 520
  - Spots: Westpark 420 (you); Theresienwiese 395; Flaucher 310; Hirschgarten 280; Luitpoldpark 240; Ostpark 215; Harras 120
  - Buddies: Lena 310; Jonas 290; Aylin 275; Moss 240 (you); Felix 225; Sofia 180; Ben 150
- Bottom nav: Ranks active (→ Leaderboard), Me → Profile.

Script: state `tab` ('districts' default).

## 7. Profile.dc.html — "7 Me: profile and settings"

- Page: App screens. Section: "Profile, notifications and edge cases".
- Status: **changed** (b63ba544…, was 6d1e82c1…). Board title was "7 Profile and settings".
- What changed: now a tab screen. Header was back button (→ Home) + "Profile"; now "Me" + bell. Hero card lost the
  stats grid ("14 Games", "6 Spots", "9 Buddies") and subtitle "Regular at Westpark tables" became
  "Westpark tables · Sendling"; "Edit" became a link → EditProfile. The "Your details" list (Home spot / District team /
  Language buttons) was replaced by a link list (below). "Sign out" became a link → Main. "Delete my account and data"
  moved to EditProfile. Bottom nav added.

Light screen.
- H1 "Me"; bell (aria "Notifications, 3 unread", red dot) → Notifications.
- Violet card: avatar "M", "Moss", "Westpark tables · Sendling", white button "Edit" → EditProfile.
- Link list:
  - "Change my info" / "Name, email, password" → EditProfile
  - "Coins, points and shop" / "637 coins" → Wallet
  - "My home spot" / "Westpark tables" → Spot
- H2 "Settings" with 4 switches (role=switch, track violet when on / `#BDB3E6` off):
  - "Match requests" / "Tell me when someone wants a game" (on)
  - "Open hour reminders" / "30 minutes before your home spot" (on)
  - "Show me at a spot" / "Only while I am checked in" (on)
  - "Friendly games only" / "No ranked results for me" (off)
- Outline "Sign out" → Main.
- Bottom nav: Play, Map, Ranks → **RanksScope**, Me (active).

Script: state {requests, reminders, visible: true, friendly: false}; each switch toggles.

## 8. Notifications.dc.html — "8 Notifications"

- Page: App screens. Section: "Profile, notifications and edge cases".
- Status: **unchanged** (4a7e5041…).

Light screen.
- Back (aria "Back to home") → Home; H1 "Notifications"; text button "Mark all read" (no target).
- H2 "Today":
  - Violet card: avatar "J", "Jonas wants a game", "Westpark tables · table tennis · 2 min ago"; orange "Accept" → Match;
    outline "Not now" (no target).
  - Clock icon: "Open hour starts in 30 minutes" / "Westpark tables · 6 regulars are coming" + unread dot.
  - Check icon: "Quest done: visit 3 spots" / "You earned 40 coins" + unread dot.
  - Flag icon (red tile): "Schwabing took Theresienwiese" / "Sendling held it for 9 days. Win it back?"
- H2 "Earlier":
  - Avatar "L": "Lena confirmed your result" / "2 : 1 · 35 coins added · yesterday"
  - List icon: "Your weekly recap is ready" / "Sendling climbed to second place · Monday"
- Footer: "Quiet from 21:00 to 8:00." + link "Change in settings" → Profile.

Script: none. Items stagger in.

## 9. NoLocation.dc.html — "9 Location is off"

- Page: App screens. Section: "Profile, notifications and edge cases".
- Status: **unchanged** (0b3356d1…).

Faded map bg. Top bar: crossed-out pin icon (`#A3212C`) "Location is off".
Bottom card: searching grey pin with orange "?" badge; H1 "We can't see where you are"; body "Turn on location to find
spots near you and to check in. We only use it while the app is open, and other players never see your exact position.";
violet "Turn on location" (no target); outline "Search for a spot by name" → Map; text "Not now" → Home.

Script: none.

## 10. EmptySpot.dc.html — "10 Nobody here yet"

- Page: App screens. Section: "Profile, notifications and edge cases".
- Status: **unchanged** (7a4a5971…).

Dark screen.
- Back (aria "Back to map") → Map; pill "Checked in · Westpark tables".
- Illustration: teal table with a white ball bouncing on it, shadow shrinking.
- H1 "You're the first one here!"; "You still get 10 coins for showing up."
- Panel "Looking for a buddy" / "3 regulars nearby have been told" + three pulsing teal dots.
- Eyebrow "While you wait":
  - White row "2 people at Flaucher hoop" / "900 m away · streetball" / "Go there" → Map
  - White row button "Open hour is Thursday 18:00" / "The busiest time at this spot" / "Remind me" (no target)
- Orange "Keep waiting" (no target); text link "Leave this spot" → Home.

Script: none.

## 11. Disputed.dc.html — "11 Scores do not match"

- Page: App screens. Section: "Profile, notifications and edge cases".
- Status: **unchanged** (3f2d9af3…).

Light screen.
- Back (aria "Back to result") → Result; "Westpark tables · best of 3".
- H1 "Hmm, your scores don't match"; "It happens. Sort it out together at the table."
- Two tilting cards with orange "≠" between: "M" "You entered" "2 : 1" "You won" | "L" "Lena entered" "1 : 2" "Lena won".
- Teal info: "Nobody loses anything" / "You both keep your coins for showing up and for playing. Only the win bonus and the
  rank wait."
- Violet two-line button "Play a decider" / "One more set settles it" → Match.
- White "I made a mistake, fix my score" → Result.
- Outline "Count it as a friendly game" (no target).
- Footer: "If nobody answers within 24 hours, it counts as played with no result."

Script: none.

## 12. Offline.dc.html — "12 Offline"

- Page: App screens. Section: "Profile, notifications and edge cases".
- Status: **unchanged** (1b42ca3d…).

Light screen.
- Top status bar (`#251C4D`, role=status): crossed wifi icon + "No connection. We'll keep trying."
- Illustration: drifting grey cloud with a face.
- H1 "You're offline, keep playing"; "Everything below is saved on this phone and will be sent as soon as you're back online."
- Queue rows with spinners:
  - Pin icon: "Check-in at Westpark tables" / "17:42 · saved, waiting to send"
  - "2:1" tile: "Result against Lena" / "Saved. Lena confirms once it is sent."
- Amber note: "The live map and match requests need a connection. Coins show up after sending."
- Violet "Try again now" (no target); text "Back to home" → Home.

Script: none.

## 13. MascotLion.dc.html — "Option A: Leo the lion"

- Page: **Mascots**. Section: "Mascot options".
- Status: not one of the 12 screens; **unchanged** from the earlier download (d66b5ee0…).

1200 x 820 sheet.
- Eyebrow "Mascot option A"; H1 "Leo the lion"; "Bavaria's heraldic lion, turned into a cheerful playmate with a sweatband.
  He cheers you on, waits at empty tables and never minds losing."
- "Why it fits: sporty, proud and instantly Bavarian. Free to use and easy to animate."
- "Watch out: lions are common mascots, and Munich's football club 1860 is "the Lions"."
- Swatches: `#E8872A`, `#FFC766`, `#6C4CF1`, `#17B5A2`, `#251C4D`.
- Two hero cards: Leo with table-tennis paddle on violet ("Table tennis"); Leo with basketball on teal ("Streetball").
- Expression cards: "Cheering" / "Coins earned, quest done, a new buddy"; "Waiting" / "Empty spot, looking for a buddy";
  "Oops" / "Offline, scores don't match, no location".
- "In the app" sample: Leo avatar, "Leo", "Your table is free. Fancy a game?"
- Construction (brief): orange mane circles (r92 `#E8872A`, r80 `#F29A3A`), ears `#F6B04E`/`#FFD9A0`, face r66 `#FFC766`,
  teal sweatband arc `#17B5A2`, muzzle `#FFE9C2`, nose triangle `#7A3210`; body violet jersey `#6C4CF1`, navy shorts.

## 14. MascotKindl.dc.html — "Option B: Kindl"

- Page: **Mascots**. Section: "Mascot options".
- Status: **unchanged** from the earlier download (f807de09…).

1200 x 820 sheet.
- Eyebrow "Mascot option B"; H1 "Kindl"; "A playful child in a hood, inspired by the Münchner Kindl from the city's coat of
  arms: black robe, gold trim, red shoes and the red book under one arm."
- "Why it fits: no other city has it. Every Munich resident recognises it, and a child inviting you to play suits the idea."
- "Watch out: check with the city before publishing a character based on its coat of arms."
- Swatches: `#251C4D`, `#FFC233`, `#E5484D`, `#FFD9B8`, `#3ED6C4`.
- Hero cards: Kindl with paddle on `#FFC98A` ("Table tennis"); Kindl with basketball on teal ("Streetball"). Both hop
  (translateY 0 → -10px, 2.4 s, second offset -1.2 s).
- Expression cards: "Cheering" / "Coins earned, quest done, a new buddy"; "Waiting" / "Empty spot, looking for a buddy";
  "Oops" / "Offline, scores don't match, no location".
- "In the app" sample: 48px Kindl avatar, "Kindl", "Servus! Your table is free. Kommst mit?"

Full construction: see "Mascot: Kindl construction" at the end.

## 15. Onboarding.dc.html — "13 Pick your home spot"

- Page: App screens. Section: "Scoring, shop and community".
- Status: **new**.
- Relation: step 2 of 3 of sign-up. Reached from OnboardingKindl ("Pack ma's! Let's go" and "Skip intro") and from
  EditProfile ("Home spot · change"). Not replaced by OnboardingKindl: OnboardingKindl is the intro *before* it.

Light screen.
- Back (aria "Back") → Main; 3-segment progress (aria "Step 2 of 3", 2 filled); "Skip" → Home.
- H1 "Pick your home spot"; "The table or court you'll visit most. Your visits score for it, and you can change it any time."
- Radio group (aria "Home spot"), cards with coloured tile + dot, name, meta, radio circle (selected border/fill violet):
  - "Westpark tables" / "350 m · 2 tables · 4 here now" (district Sendling) — default selected
  - "Harras table" / "600 m · 1 table · quiet today" (Sendling)
  - "Flaucher hoop" / "900 m · 1 hoop · 2 here now" (Au-Haidhausen; orange tile)
- Strip "Your district team" + live value {district} (updates with selection).
- Eyebrow "What do you play?" + toggle chips (aria-pressed, multi-select): "Table tennis" (on), "Streetball", "Anything".
- Violet "Continue" → Home.
- Footer: "Under 16? Ask a parent first. We never show your exact location."

Script: state {spot: 0, sports: {tt: true, ball: false, all: false}}.

## 16. Spot.dc.html — "14 Home spot community"

- Page: App screens. Section: "Scoring, shop and community".
- Status: **new**.

Violet header block (radius 30 bottom):
- Back (aria "Back to home") → Home; pill with pulsing dot "4 playing now".
- Eyebrow "Your home spot · Sendling"; H1 "Westpark tables".
- Goal panel: "This week's shared goal" / "42 of 60 visits"; orange progress 70% (aria "Shared goal progress");
  "Reach it and every regular gets the Westpark badge."
Body:
- Two tiles: "Open hour" / "Thu 18:00"; avatar "L" "Host" / "Lena".
- H2 "Regulars" / "23 this season"; overlapping avatars L, J, A, M, F + "and 18 more".
- H2 "Spot wall":
  - Amber pinned post: "Pinned by Lena, host" / "Bringing spare paddles on Thursday. Come even if you have none!"
  - White post: "Jonas · yesterday" / "The net on table 1 is torn. Reported to the city."
- Bottom: orange "Check in" → Match; outline "Report a problem" (no target).

Script: none. No link to HostTools from here (HostTools links back to Spot).

## 17. ResultRepeat.dc.html — "15 Result with a regular buddy"

- Page: App screens. Section: "Scoring, shop and community".
- Status: **new**. Variant of **5 Result**: the after-confirmation result when you play the same buddy again in a week
  (community points have run out). Shows the new two-currency model (coins vs community points).

Light screen.
- Close (X, aria "Close") → Home; H1 "Nice game with Lena!"; "2 : 1 · both confirmed".
- Two tiles: orange "Coins" "+20" "For you, to spend in the shop" | white "Community points" "+0" (greyed)
  "For Westpark and Sendling".
- Card "You and Lena this week" / "Your first games together counted for the community. Now it's just for fun, and that's
  fine."; three steps: "Game 1" "+10", "Game 2" "+5", "Game 3, now" "coins only" (highlighted); footer
  "Community points with Lena are back on Monday."
- Violet card "Fancy someone new?" / "A first game with a new buddy is worth the most." + teal "+15"; avatars J, A +
  "Jonas and Aylin are here and free".
- Orange "Find a new buddy" → Match; outline "Play Lena again" → Match.

Script: none.

## 18. Wallet.dc.html — "16 Coins and community points"

- Page: App screens. Section: "Scoring, shop and community".
- Status: **new**.

Light screen.
- Back (aria "Back to home") → Home; H1 "Your score".
- Orange tile: "Coins" + floating coin; "637"; "Yours. Spend them on looks."; dark button "Open the shop" → Shop.
- Violet tile: "Community" + teal star; "84"; "Shared. They lift your spot and district."; white "See the ranks" → RanksScope.
- H2 "How you earn" list (coin chips amber, point chips violet):
  - "Show up and check in" — "10 coins"
  - "Play any game, friends included" — "10 coins"
  - "First game with a new buddy" — "15 points"
  - "Welcome a first-time visitor" — "20 points"
  - "Visit a spot that's new to you" — "10 points"
  - "Same buddy again this week" — "10, then 5, then 0"
- H2 "Lately":
  - "New buddy: Jonas" / "Today · Westpark tables" — "+15 points · +20 coins"
  - "Bought the teal sweatband" / "Yesterday · shop" — "80 coins spent"
- Footer: "Community points can't be bought or spent. Up to 60 a day."

Script: none.

## 19. Shop.dc.html — "17 Shop"

- Page: App screens. Section: "Scoring, shop and community".
- Status: **new**.

Light screen.
- Back (aria "Back to your score") → Wallet; H1 "Shop"; live coin pill {balance} (starts 637).
- Teal note: "Everything here is just for looks. Nothing makes you score more."
- Category chips: "Outfits" (selected), "Paddles and balls", "Badges" (no handlers).
- 2-column grid of items (wiggling placeholder shape on tinted tile, name, action button):
  - "Teal sweatband", 80 coins
  - "Star cap", 120 coins (owned and worn by default)
  - "Golden shoes", 200 coins
  - "Wiesn hat", 900 coins
  Button states: "{price} coins" (orange, buys: deducts, owns, wears) / "Wearing" (teal, no-op) / "Wear it" (violet, if
  owned) / "{price} coins · keep playing" (grey, disabled, if balance < price; Wiesn hat at 637).
- Violet footer: "W" badge, "Westpark badge" / "Not for sale. Your spot unlocks it together: 42 of 60 visits."

Script: state {balance: 637, owned: {cap: true}, wearing: 'cap'}.

## 20. RanksScope.dc.html — "18 Ranks: local and beyond"

- Page: App screens. Section: "Scoring, shop and community".
- Status: **new**. Replacement candidate for **6 Leaderboard**: ranks by scope (my spot / district / city) instead of
  type (districts / spots / buddies); no podium, no season bar, no coin pill; ranks people by different buddies and spots,
  not wins. Profile's nav and Wallet/HostTools link here; Home/Map/Result still link to Leaderboard.

Light screen.
- H1 "Ranks"; button "How points work" → Wallet.
- Segmented control (aria "Ranking scope"): "My spot" | "Sendling" | "Munich".
- Violet head card: {headLabel} / {headTitle} / {headNote} + orange "Place" {headRank}.
- List rows: rank, coloured avatar initial (colours cycle `#3ED6C4 #FFC98A #FF9CAA #8F7BFF #BFE0FA #FFD08A`), name, meta,
  optional "You" pill, points. Own row bg `#EFEAFF`.
- Footer {foot}.
- Data:
  - My spot (default): "Regulars at" / "Westpark tables" / "Who met the most different people" / place 4.
    Lena "14 buddies · 5 spots" 96; Jonas "12 buddies · 6 spots" 90; Aylin "11 buddies · 4 spots" 87;
    Moss "9 buddies · 6 spots" 84 (you); Felix "8 buddies · 3 spots" 71; Sofia "6 buddies · 2 spots" 52.
    Foot: "Counts different buddies and spots this season, not wins."
  - Sendling: "Spots in" / "Sendling" / "Your home spot leads the district" / place 1.
    Westpark tables "23 regulars · goal 42 of 60" 18.2 (you); Harras table "7 regulars · goal 15 of 20" 17.1;
    Sendlinger Park hoop "12 regulars · goal 20 of 35" 14.5; Gotzinger Platz table "9 regulars · goal 11 of 25" 11.8;
    Neuhofener Berg tables "5 regulars · goal 6 of 15" 9.4; Am Harras hoop "4 regulars · goal 3 of 10" 6.0.
    Foot: "Points per active regular, so a small spot can win too."
  - Munich: "Districts of" / "Munich" / "Sendling is 60 points behind first place" / place 2.
    Schwabing "14 spots · 212 regulars" 1,240; Sendling "6 spots · 60 regulars" 1,180 (you); Haidhausen "11 spots · 150
    regulars" 990; Maxvorstadt "9 spots · 133 regulars" 870; Neuhausen "12 spots · 140 regulars" 810; Giesing "8 spots ·
    98 regulars" 640. Foot: "All 25 districts. Season 1 ends in 12 days."
- Bottom nav: Ranks active → RanksScope; Me → Profile.

Script: state `scope` ('spot' default).

## 21. Recap.dc.html — "19 Weekly recap"

- Page: App screens. Section: "Scoring, shop and community".
- Status: **new**. (Target of the Notifications item "Your weekly recap is ready", which is not linked yet.)

Dark screen, spinning orange star decoration.
- Close (X) → Home; pill "Week 3 · Season 1".
- Eyebrow (`#FFC98A`) "The Monday recap"; H1 "Sendling grabs second place. Schwabing, schau her!"
- Body: "Servus Sendling! Your regulars turned up 212 times this week and met 31 new buddies. Westpark kept its tables, and
  Harras woke up with its busiest Thursday yet."
- Stat tiles: "212" Visits, "31" New buddies, "5" Spots held.
- Orange link card "Spot of the week" / "Westpark tables" (W avatar) → Spot.
- White card "Good news of the week" / "Seven people played their very first game at Harras, and all seven came back."
- Teal card "Your part" / "You added 84 community points and welcomed 2 newcomers."
- White "Share with your spot" (no target).
- Footer: "Written by an AI reporter from this week's check-ins."

Script: none. Sections slide in staggered.

## 22. HostTools.dc.html — "20 Host tools"

- Page: App screens. Section: "Scoring, shop and community".
- Status: **new**.

Light screen.
- Back (aria "Back to your spot") → Spot; H1 "Host tools"; "Westpark tables".
- Violet card "You're a host this season" / "Hosts get jobs, not perks. Everyone can still do everything else in the app."
- Card "Open hour" / "Thursday 18:00 · 6 regulars coming" + "Change" (no target).
- Card label "Pin a note on the spot wall"; textarea placeholder "Bringing spare paddles on Thursday…"; "Pin it" (no target).
- Card "New here this week": rows Aylin "First visit on Tuesday", Ben "First visit on Saturday", each with toggle button
  "Say Servus" (orange) → "Servus sent" (teal, aria-pressed true).
- Amber card: "Repair report to check" / "The net on table 1 is torn" / "From Jonas, yesterday. Confirmed reports go to the
  city."; buttons "Yes, it's broken" (dark) and "Looks fine" (outline), no targets.
- Footer: "The 3 most active regulars host each season." + link "See the ranks" → RanksScope.

Script: state `greeted` map; Say Servus marks that person greeted.

## 23. GoalReached.dc.html — "21 Community goal reached"

- Page: App screens. Section: "Scoring, shop and community".
- Status: **new**.

Dark screen with falling confetti (8 pieces, orange/teal/coral/white/violet/peach).
- Pill "Westpark tables · week 3".
- Badge: rotating ray burst (`#432FA8`) behind a teal circle with white 10px border, "W" and "WESTPARK" (pops in).
- H1 "Your spot did it, together!"; "60 visits by 23 regulars this week. Every one of you gets the Westpark badge, whether
  you came once or ten times."
- Panel "Next week's goal" / "70 visits" / "Unlocks a teal table colour for Westpark on everyone's map."
- Orange "Wear the badge" → Shop; text "Back to my spot" → Spot.

Script: none.

## 24. Login.dc.html — "22 Log in with email"

- Page: App screens. Section: "Sign-in, Kindl and profile editing".
- Status: **new** (reached from Main "Continue with email").

Dark header (210px, radius 36 bottom) with floating paddle and ball; back (aria "Back") → Main; H1 "Welcome back!";
"Your spot has missed you."
Body:
- Label "Email", input type=email, autocomplete=email, placeholder "you@example.com".
- Label "Password", input (type toggles password/text), autocomplete=current-password, placeholder "Your password";
  inline button "Show"/"Hide" (aria-pressed).
- Link "Forgot your password?" → ResetPassword.
- Violet "Log in" → Home.
- Divider "or".
- White "Continue with Google" → Home.
- Footer: "New here?" + "Create an account" → SignUp.

Script: state `shown` (false).

## 25. SignUp.dc.html — "23 Sign up with email"

- Page: App screens. Section: "Sign-in, Kindl and profile editing".
- Status: **new**.

Light screen.
- Back (aria "Back") → Main; progress "Step 1 of 3" (1 filled).
- H1 "Join the game"; "One minute, then you're at the table."
- "What should buddies call you?" — text input, autocomplete=nickname, placeholder "First name or nickname".
- "Email" — email input, placeholder "you@example.com".
- "Password" — password input, autocomplete=new-password, placeholder "Make it a good one"; 3-segment strength bar
  (aria progressbar "Password strength", 0-3); rule list with check dots:
  "At least 8 characters", "A number", "Upper and lower case letters" (met = green `#0A6E63`/`#17B5A2`).
  Bar colour: 3 met teal `#17B5A2`, 2 orange `#FFA63D`, else coral `#FF5D73`.
- Checkbox: "I'm 16 or older, or a parent said yes. I accept the terms and the privacy notice." ("terms", "privacy notice"
  are `#` links).
- Violet "Create my account" → OnboardingKindl.
- Footer: "Already playing?" + "Log in" → Login.

Script: state `pw`; strength computed on change. No validation gating the CTA.

## 26. ResetPassword.dc.html — "24 Reset password"

- Page: App screens. Section: "Sign-in, Kindl and profile editing".
- Status: **new**.

Light screen. Back (aria "Back to log in") → Login.
- State `form` (default): swinging orange key illustration; H1 "Forgot your password?"; "No stress. Tell us your email and
  we'll send you a link to set a new one."; "Email" input (placeholder "you@example.com"); violet "Send me the link"
  (→ state sent); text "I remember it, back to log in" → Login.
- State `sent`: envelope with teal check flies in; H1 "Check your inbox"; "If there's an account for {email}, a link is on
  its way. It works for 30 minutes." ({email} falls back to "your address"); amber note "Nothing after a few minutes? Look
  in your spam folder, or check the address for typos."; violet "Back to log in" → Login; outline "Use a different email"
  (→ state form).

Script: state {step: 'form', email: ''}. Copy deliberately does not reveal whether the account exists.

## 27. OnboardingKindl.dc.html — "25 Onboarding with Kindl"

- Page: App screens. Section: "Sign-in, Kindl and profile editing".
- Status: **new**. Mascot intro that precedes **13 Onboarding** (pick home spot); it links into it rather than replacing it.
  Reached from SignUp "Create my account".

Dark screen.
- Top right: "Skip intro" → Onboarding.
- Speech bubble (pops in): "Servus! I'm Kindl."
- Kindl SVG 226x264 (viewBox 300x350), hopping; aria "Kindl, a child in a black and gold hood, waving and holding a table
  tennis paddle". Right arm waves.
- H1 "I'll find you someone to play with"
- Numbered list:
  1. (orange) "Check in at a free table or hoop near you"
  2. (teal) "Meet a buddy, play, and both tap confirm"
  3. (pink `#FF9CAA`) "Earn coins for you and points for your spot"
- Orange "Pack ma's! Let's go" → Onboarding.

Script: none.

## 28. MatchKindl.dc.html — "26 Buddy found, with Kindl"

- Page: App screens. Section: "Sign-in, Kindl and profile editing".
- Status: **new**. Kindl variant of **4 Match** — same countdown logic, Kindl replaces the You-vs-Lena avatars.

Dark screen.
- Back (aria "Back to map") → Map; pill with teal dot "Westpark tables".
- Speech-bubble H1 "Buddy found!"
- Kindl SVG 200x233, jumping (translateY -16px, 1.1 s), aria "Kindl in a sweatband and sports bib, cheering with a table
  tennis paddle"; ball bounces.
- White card: avatar "L", "Lena is at table 2", "Regular here · table tennis · best of 3", chip "New buddy +15"
  (Match had "New buddy +10").
- State `waiting`: panel "Kindl is holding the table for you" + countdown "0:20" and bar (same colours as Match); orange
  "Accept and play"; outline "Not now".
- State `accepted`: teal card "You're on!" / "Walk over to table 2 and say Servus to Lena."; white "Game done? Enter the
  result" → Result.
- State `expired`/`declined`: "No worries" / "Kindl will find Lena someone else, and you another buddy."; orange
  "Find another buddy".

Script: identical to Match (prop `seconds` default 20, 5-60).

## 29. EditProfile.dc.html — "27 Change my info"

- Page: App screens. Section: "Sign-in, Kindl and profile editing".
- Status: **new**. Takes over the "Your details" rows and "Delete my account and data" that were on the original Profile.

Light screen.
- Back (aria "Back to Me") → Profile; H1 "Change my info".
- Avatar 84px with live initial (first letter of nickname, upper-case, "?" if empty) and live colour; "Avatar colour"
  radio group of 5 swatches: Violet `#8F7BFF` (default), Teal `#3ED6C4`, Orange `#FFC98A`, Pink `#FF9CAA`, Blue `#BFE0FA`
  (selected ring `#251C4D`).
- "Nickname" input (value "Moss", autocomplete=nickname).
- "Email" input (value "moss@example.com") + hint "Only you see this. We send a link to confirm a new address."
- "Language" select: "English", "Deutsch", "Boarisch".
- Link list: "Home spot" / "Westpark tables · change" → Onboarding; "Password" / "Send me a reset link" → ResetPassword.
- Violet "Save changes" → Profile.
- Red text link "Delete my account and data" → `#`.

Script: state {name: 'Moss', email: 'moss@example.com', color: 0}.

---

## Mascot used in app screens

**Kindl.** The two app screens that show a mascot, OnboardingKindl (25) and MatchKindl (26), both draw Kindl. Leo the
lion appears only on the Mascots page (Option A) and in no app screen. The Mascots page itself still shows both options
side by side; nothing on the canvas marks a winner beyond Kindl being used in the app flow. No other app screen (Home,
EmptySpot, Offline, Disputed, NoLocation…) uses a mascot yet, though the sheet assigns expressions to them:
Cheering = coins earned / quest done / new buddy; Waiting = empty spot; Oops = offline / scores don't match / no location.

## Mascot: Kindl construction (from MascotKindl.dc.html)

Pure flat vector, no strokes on fills, no gradients. Order below is paint order (later on top). Two coordinate spaces:

- **Head** (`kindlBase` + `kindlEyes` + `kindlSmile`): `viewBox="0 0 200 200"`. Used alone for avatars (48, 120 px).
- **Full body**: `viewBox="0 0 300 350"`; body drawn in this space, then the head group is placed with
  `transform="translate(50,0)"`.

Palette: hood/robe navy `#251C4D` (app screens use darker `#1B1340`), gold `#FFC233`, skin `#FFD9B8`, hair `#8A5A2B`,
cheeks `#FF9C8A`, mouth/lines `#7A3210`, shoes/book red `#E5484D`, eye white `#FFFFFF`, pupils `#251C4D`,
paddle blade `#FF5D73`, paddle handle `#F4D9A6`, basketball `#FF8A3D`, tongue `#FF7A8A`, sweat drop `#7CC4F5`.

### Head (200 x 200)

| # | Shape | Geometry | Fill |
|---|---|---|---|
| 1 | Hood tip (curls to upper right) | `M118 16 Q152 -6 170 22 Q148 20 138 36 Z` | `#251C4D` |
| 2 | Hood (egg shape) | `M100 8 C150 12 182 58 178 118 C176 160 150 190 100 192 C50 190 24 160 22 118 C18 58 50 12 100 8 Z` | `#251C4D` |
| 3 | Gold face rim | circle cx100 cy112 r63 | `#FFC233` |
| 4 | Face | circle cx100 cy114 r54 | `#FFD9B8` |
| 5 | Hair fringe | `M50 100 Q68 60 100 64 Q134 60 150 100 Q126 80 100 84 Q74 80 50 100 Z` | `#8A5A2B` |
| 6 | Cheeks | circles (62,136) and (138,136) r9 | `#FF9C8A` |
| 7 | Eye whites | ellipses (80,114) and (120,114) rx13 ry16 | `#FFFFFF` |
| 8 | Pupils (look slightly inward) | circles (82,116) and (118,116) r8 | `#251C4D` |
| 9 | Eye highlights | circles (85,112) and (121,112) r3 | `#FFFFFF` |
| 10 | Smile | path `M88 142 q12 12 24 0`, no fill, stroke `#7A3210` width 3.5, round caps | — |

Expressions (replace 7-10):
- **Cheering**: closed happy eyes `M66 118 Q80 100 94 118 M106 118 Q120 100 134 118` stroke `#251C4D` w6 round, no fill;
  open mouth `M84 138 Q100 164 116 138 Z` fill `#7A3210`; tongue ellipse (100,150) rx7 ry4.5 `#FF7A8A`.
- **Waiting (sleepy)**: normal eyes, then skin-coloured lids rect x64 y96 w32 h18 and x104 y96 w32 h18 `#FFD9B8`; lid lines
  `M66 114 h28 M106 114 h28` stroke `#7A3210` w4 round; flat mouth `M91 146 h18` stroke `#7A3210` w4 round.
- **Oops (surprised)**: eye whites rx14 ry17 at same centres; small pupils r5 at (80,116), (120,116); "o" mouth ellipse
  (100,148) rx6 ry8 `#7A3210`; sweat drop `M150 84 q9 15 0 20 q-9 -5 0 -20 z` `#7CC4F5`.

### Body (300 x 350, `kindlRobe`)

| # | Shape | Geometry | Fill / stroke |
|---|---|---|---|
| 0 | Ground shadow | ellipse (150,342) rx92 ry8 | a darker tone of the card bg (`#E8A860` on `#FFC98A`, `#1FA897` on teal, `#2A1B78` on app dark bg) |
| 1 | Shoes | ellipses (124,330) and (176,330) rx24 ry11 | `#E5484D` |
| 2 | Robe (A-line) | `M112 180 Q150 168 188 180 L220 310 Q150 326 80 310 Z` | `#251C4D` |
| 3 | Centre gold stripe | `M150 182 V316` | stroke `#FFC233` w8 |
| 4 | Gold hem | `M80 310 Q150 326 220 310` | stroke `#FFC233` w10 round, no fill |
| 5 | Left arm (viewer's left, tucked) | `M114 202 Q84 220 86 250` | stroke `#251C4D` w28 round, no fill |
| 6 | Red book | rect x58 y244 w42 h52 rx7, `rotate(-10 79 270)` | `#E5484D` |
| 7 | Book gold band | rect x66 y252 w26 h5 rx2.5, same rotate | `#FFC233` |
| 8 | Left cuff + hand | circle (88,254) r15 `#FFC233`; circle (88,258) r12 `#FFD9B8` | |

Right arm, table-tennis pose (drawn after the robe, before the head):
- arm `M186 202 Q224 196 238 172` stroke `#251C4D` w28 round
- paddle handle `M242 164 L252 146` stroke `#F4D9A6` w12 round
- paddle blade circle (264,116) r34 `#FF5D73`
- cuff circle (239,172) r15 `#FFC233`; hand circle (241,168) r12 `#FFD9B8`
- ball circle (286,52) r11 `#FFFFFF`

Right arm, basketball pose:
- arm `M186 202 Q228 190 234 154` stroke `#251C4D` w28 round
- ball circle (246,108) r40 `#FF8A3D`; seams `M246 68 v80 M206 108 h80 M218 80 q18 28 0 56 M274 80 q-18 28 0 56`
  stroke `#7A3210` w3, no fill
- cuff circle (234,152) r15 `#FFC233`; hand circle (235,148) r12 `#FFD9B8`

Then the head: `<G transform="translate(50,0)">` head shapes 1-10 `</G>`.

### App-screen variants

- **OnboardingKindl (waving)**: hood + robe fill `#1B1340` (reads on `#35238F`). Gold stripe and hem kept. No book: left
  arm `M114 202 Q84 220 84 250` holds the paddle pointing down (handle `M82 258 L70 280` `#F4D9A6` w12; blade circle
  (56,304) r30 `#FF5D73`; cuff (84,254) r15 gold; hand (84,258) r12). Right arm in a group that rotates 0 → -16° and back
  every 0.9 s around (186,202): arm `M186 202 Q226 190 236 152`, cuff (237,150) r15 gold, hand (238,144) r13. Mouth: open
  smile `M86 140 Q100 158 114 140 Z` fill `#7A3210`. Whole figure hops -8px over 2.6 s.
- **MatchKindl (cheering athlete)**: robe `#1B1340`, gold hem but **no centre stripe**; white sports bib rect x118 y194
  w64 h62 rx14 `#FFFFFF` with teal band rect x118 y218 w64 h12 `#17B5A2`. Left arm raised `M114 202 Q78 196 66 166`,
  white cuff (65,164) r15 `#FFFFFF`, hand (63,158) r13. Right arm = table-tennis pose but cuff `#FFFFFF`; ball (282,56)
  r11 bounces -26px every 0.7 s. Head adds a teal sweatband `M30 78 Q100 26 170 78` stroke `#17B5A2` w14 round (after hair,
  before cheeks) and uses the Cheering face. Shadow rx80 ry7 `#2A1B78`. Figure jumps -16px (peak at 40%) every 1.1 s.

### react-native-svg notes

- Every primitive maps directly: `Path d`, `Circle cx cy r`, `Ellipse cx cy rx ry`, `Rect x y width height rx`, `G transform`.
  Stroked paths need `fill="none"`, `strokeWidth`, `strokeLinecap="round"`.
- The sheet uses `<defs>` + `<use href>`; in RN it is simpler to make `KindlHead`, `KindlBody`, `KindlArm*` components and
  compose them, passing an `expression` and `pose` (union types, not booleans) and a `robeColor`.
- The rotated book can use `transform="rotate(-10 79 270)"` on `Rect`, or `rotation={-10} originX={79} originY={270}`.
- Animations (hop, wave, jump) are CSS transforms on the whole SVG or a group; recreate with Reanimated/Animated on a
  wrapping `View` (translateY) and an `AnimatedG` (rotation around 186,202 for the wave). Respect reduce-motion
  (`AccessibilityInfo.isReduceMotionEnabled`).
- Sizes in the designs: avatar 48x48 (head only), sheet cards 120x120 (head only), hero 300x350, onboarding 226x264,
  match 200x233.

---

## Inconsistencies and open points noticed

- **Coin balance**: Home shows 602; Leaderboard, Profile, Wallet and Shop show 637.
- **Ranks tab target**: Home, Map, Leaderboard nav "Ranks" → Leaderboard; Profile and RanksScope nav "Ranks" → RanksScope.
  Result "See the ranks" → Leaderboard; Wallet and HostTools "See the ranks" → RanksScope.
- **Scoring model**: Result/Match (unchanged) still use the old model ("New buddy +10", "Win bonus", "+3 district points",
  Disputed "win bonus and the rank wait"). New screens use coins vs community points with no win bonus
  (Wallet: new buddy 15 points; MatchKindl "New buddy +15"; RanksScope "not wins").
- **Onboarding steps**: SignUp is "Step 1 of 3", Onboarding is "Step 2 of 3"; there is no step 3, and Onboarding's
  Continue/Skip go to Home. Onboarding's back goes to Main, not OnboardingKindl. Google sign-in (Main, Login) goes straight
  to Home, skipping onboarding.
- **Unwired**: Spot has no entry to HostTools; Notifications "Your weekly recap is ready" doesn't link to Recap; nothing
  links to GoalReached; EditProfile "Delete my account and data" and SignUp terms/privacy links are `#`. Many buttons have no
  handler (listed per screen).
- **Kindl colour**: the mascot sheet uses `#251C4D` for hood/robe; the app screens use `#1B1340`.
