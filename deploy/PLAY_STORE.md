# Google Play: step by step

Getting Meetball into the Play Store, with every value to enter. Some steps
only work by hand in the Play Console (Google offers no API for them); after
that, every `app-v*` tag uploads the new version automatically
(`.github/workflows/android-release.yml`).

| What | Value |
|---|---|
| Package name | `de.herohade.meetball` (fixed forever after the first upload) |
| App name | `Meetball` |
| Default language | German (Germany), `de-DE`; English (`en-US`) as a translation |
| Category | Sports |
| Privacy policy | https://herohade.github.io/HackaTUM2026/privacy.html |
| Account deletion | https://herohade.github.io/HackaTUM2026/privacy.html#delete-account |
| Website | https://github.com/herohade/HackaTUM2026 |
| Graphics | `mobile/play/graphics/` (icon 512×512, feature graphic 1024×500, phone screenshots) |
| Release notes | `mobile/play/whatsnew/whatsnew-de-DE`, `whatsnew-en-US` (max 500 characters) |

## 0. Before you start

- [ ] **Fill in the privacy policy.** `mobile/public/privacy.html` has two
  placeholders: `{{RESPONSIBLE_NAME}}` (the person responsible, e.g. the owner
  of the Play developer account) and `{{CONTACT_EMAIL}}` (an address someone
  reads; account-deletion requests arrive there). Set them as the repository
  variables `PRIVACY_RESPONSIBLE_NAME` and `PRIVACY_CONTACT_EMAIL`
  (`PRODUCTION.md`); the web demo fills them in when it deploys. Run the
  *Web demo* workflow and check the page is live at the URL above.
- [ ] **Decide on the mascot for the store build.** Kindl is inspired by the
  Münchner Kindl; check with the city before a store release shows it, or
  build with the ball mascot instead (repository variable `MASCOT_ANDROID=ball`,
  see `PRODUCTION.md`, *Mascot*). The listing texts below mention Kindl in one
  line each; drop that line for a build without it.
- [ ] **A first release exists on GitHub** (step 4 needs its `.aab`):
  ```sh
  git fetch origin && git tag app-v1.0.0 origin/master && git push origin app-v1.0.0
  ```
  Wait for *Actions → Android release* to finish; the release
  `app-v1.0.0` then has `meetball-app-v1.0.0.aab`.

## 1. Create the app

Play Console → **Create app**:

| Field | Value |
|---|---|
| App name | `Meetball` |
| Default language | `German – de-DE` |
| App or game | App |
| Free or paid | Free (can't be changed to paid later) |
| Declarations | tick both (Developer Program Policies, US export laws) |

## 2. App content (Dashboard → *Set up your app*)

**Privacy policy:** `https://herohade.github.io/HackaTUM2026/privacy.html`

**App access:** *All or some functionality is restricted* → *Add instructions*:

| Field | Value |
|---|---|
| Name | Review account |
| Username | the review account's email (in the team's password manager, same entry) |
| Password | from the team's password manager ("Meetball Play review account") |
| Other information | `Tap "Log in" on the welcome screen and sign in with this account. Location is optional: without it, search for a district (e.g. "Altstadt").` |

**Ads:** No, my app does not contain ads.

**Content rating** (IARC questionnaire):

| Question | Answer |
|---|---|
| Email | the team contact email |
| Category | Social networking, forums, blogs and UGC sharing |
| Violence, fear, sexuality, language, drugs, alcohol, tobacco | No |
| Gambling or simulated gambling | No (coins can't be bought or cashed out) |
| Users can interact or exchange content | Yes (match titles and notes, photos, play requests) |
| Shares the user's current physical location with other users | Yes (others see who is checked in at a court) |
| Allows purchases of digital goods | No |
| Unrestricted web access | No |

**Target audience and content:** age groups **16-17** and **18 and over**,
the same as sign-up in the app ("I'm 16 or older"). (Groups under 13 bring the
Families policy with extra requirements; don't tick those.) *Could your store
listing unintentionally appeal to children?* No.

**News app:** No. **Government app:** No. **Financial features:** None.
**Health:** None. **Advertising ID:** No, the app doesn't use it.

**Data safety:**

| Question | Answer |
|---|---|
| Collects or shares required user data types | Yes |
| All data encrypted in transit | Yes (HTTPS) |
| Users can request that their data be deleted | Yes (deletion URL above) |
| Account creation | Username and password; deletion URL: `https://herohade.github.io/HackaTUM2026/privacy.html#delete-account` |

Data types (all: **collected, not shared**, *required*, purpose **App functionality** and **Account management** where it fits):

| Category → type | Notes for the form |
|---|---|
| Location → Precise location | **Processed ephemerally**: sent at check-in to verify distance, never stored |
| Personal info → Name | display name |
| Personal info → Email address | for login |
| Photos and videos → Photos | only photos users choose to upload; optional |
| App activity → Other user-generated content | check-ins, matches, games, results, votes |
| App activity → App interactions | communities joined |
| Device or other IDs | Expo push token, for notifications; optional |

**Photo and video permissions** (if Play asks): the app picks photos through
the system photo picker for an occasional court photo; that's not core
functionality, so it should not need broad photo access. If Play rejects the
upload over `READ_MEDIA_IMAGES`, tell a developer: the permission can be
blocked in `app.json`.

## 3. Main store listing

*Grow → Store presence → Main store listing* (then *Manage translations →
English (United States)* for the English texts).

| Field | Deutsch (de-DE) | English (en-US) |
|---|---|---|
| App name | Meetball | Meetball |
| Short description (≤ 80) | Sportplätze in München finden und Leute zum Spielen – jetzt gleich. | Find courts in Munich and people to play with, right now. |

Full description (≤ 4000), German:

```
Lust auf Tischtennis, Basketball oder Fußball, aber keiner hat Zeit? Meetball zeigt dir alle öffentlichen Sportplätze in München und wer dort gerade spielt.

• Rund 1.900 Plätze auf einen Blick: Tischtennis, Basketball, Fußball, Volleyball, Beachvolleyball, Tennis und mehr, aus OpenStreetMap und den offenen Daten der Stadt München.
• Sieh live, wo gerade gespielt wird, und checke ein, wenn du da bist.
• Frag andere direkt am Platz nach einem Spiel oder mach ein Match für später aus.
• Tragt eure Ergebnisse ein, je nach Sportart in Sätzen, Punkten oder Toren.
• Werde Stammgast: Communities pro Platz, Bestenlisten und Quests der Woche.
• Kindl führt dich durch die App.

Datenschutz: Deine Position wird nie gespeichert. Beim Einchecken prüft der Server nur, ob du in der Nähe des Platzes bist.

Platzdaten: © OpenStreetMap-Mitwirkende (ODbL) · Landeshauptstadt München (dl-de/by-2-0).
```

Full description, English:

```
Up for table tennis, basketball or football, but nobody has time? Meetball shows you every public court in Munich and who is playing there right now.

• About 1,900 courts at a glance: table tennis, basketball, football, volleyball, beach volleyball, tennis and more, from OpenStreetMap and the City of Munich's open data.
• See live where people are playing, and check in when you're there.
• Ask others at the court for a game, or set up a match for later.
• Enter your results: sets, points or goals, depending on the sport.
• Become a regular: a community for every court, leaderboards and weekly quests.
• Kindl shows you around.

Privacy: your position is never stored. When you check in, the server only checks that you are near the court.

Court data: © OpenStreetMap contributors (ODbL) · City of Munich (dl-de/by-2-0).
```

| Graphic | File |
|---|---|
| App icon (512×512) | `mobile/play/graphics/icon-512.png` |
| Feature graphic (1024×500) | `mobile/play/graphics/feature-graphic-1024x500.png` |
| Phone screenshots (2–8) | `mobile/play/graphics/phone-*.png` (1080×2160) |

*Store settings:* category **Sports**, contact email (shown publicly), website
`https://github.com/herohade/HackaTUM2026`.

## 4. First release, by hand (internal testing)

1. *Testing → Internal testing → Testers*: create an email list (e.g.
   "Team") with the testers' Google account emails. Save.
2. *Releases → Create new release*.
3. **App signing:** keep *Google-generated key* (Play App Signing). Google
   signs what users get; our upload key only proves uploads come from us, and
   Google can reset it if it's ever lost.
4. Upload `meetball-app-v1.0.0.aab` from the GitHub release `app-v1.0.0`.
5. Release name: `app-v1.0.0`. Release notes: paste from `mobile/play/whatsnew/`
   (`<de-DE>…</de-DE>` and `<en-US>…</en-US>`).
6. *Next → Save → Start rollout to Internal testing*.
7. *Testers → Copy link* and send it to the testers. They open it, accept, then
   install Meetball from the Play Store. (Uninstall test APKs with a different
   signature first.)

## 5. Service account, so GitHub can upload

1. https://console.cloud.google.com → create a project, e.g. `meetball-play`.
2. *APIs & Services → Library* → **Google Play Android Developer API** → *Enable*.
3. *IAM & Admin → Service accounts → Create service account*:
   name `play-upload`, no roles → *Done*.
4. Open it → *Keys → Add key → Create new key → JSON*. A `.json` file downloads.
   Treat it like a password.
5. Play Console → *Users and permissions → Invite new users*: the service
   account's email (`play-upload@<project>.iam.gserviceaccount.com`) →
   *App permissions → Add app → Meetball* with:
   - Release apps to testing tracks
   - Release to production, exclude devices, and use Play App Signing (only if
     GitHub should also release to production)
   - View app information and download bulk reports
   → *Invite user*.
6. In the repo (*Settings → Secrets and variables → Actions*):

   | Kind | Name | Value |
   |---|---|---|
   | Secret | `PLAY_SERVICE_ACCOUNT_JSON` | the whole JSON file (`gh secret set PLAY_SERVICE_ACCOUNT_JSON < key.json`) |
   | Variable | `PLAY_UPLOAD_ENABLED` | `true` |
   | Variable | `PLAY_TRACK` | `internal` |
   | Variable | `PLAY_RELEASE_STATUS` | `completed` (only after step 4 is rolled out; until then Play accepts only `draft`, the default) |

   Then delete the downloaded JSON (keep a copy in the password manager).

## 6. Every release after that

1. Bump `version` and `android.versionCode` in `mobile/app.json`, update
   `mobile/play/whatsnew/*`, merge.
2. `git fetch origin && git tag app-v1.0.1 origin/master && git push origin app-v1.0.1`
3. The workflow builds, attaches the APK and AAB to the GitHub release and
   uploads the AAB to Play's `internal` track. Testers get the update from
   the Play Store.

## 7. Going to production (later)

- **New personal developer accounts** (created after 13 Nov 2023) must first
  run a *closed test* with at least 12 testers for 14 days in a row before
  they can apply for production. Check under *Dashboard*.
- Then *Production → Create new release* (or promote the internal release),
  and Google reviews the app (a few days). Set `PLAY_TRACK=production` only if
  every tag should go straight to production.
- The app is listed under the developer account's name.
