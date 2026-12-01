# Going to production

A checklist for after the hackathon. Tick boxes as you go. The backend itself is
described in [README.md](README.md).

## 1. Android app

For Google Play, see [PLAY_STORE.md](PLAY_STORE.md) (step by step, with every value).

The workflow `.github/workflows/android-release.yml` builds a signed APK and AAB
and attaches them to a GitHub Release. **It is off until you set the repository
variable `ANDROID_RELEASE_ENABLED` to `true`**; before that, its only job is
skipped, so it is safe to have on `master`.

### Package name

- [x] The Android package name is `de.herohade.meetball` (`mobile/app.json`,
  `android.package`). It is permanent once people install the app (or once it is
  on Google Play): a different package is a different app, and phones won't
  update from one to the other. APKs built earlier with the placeholder
  `de.meetball.app` are a separate app; uninstall them.
- iOS is not set up: it needs a paid Apple Developer account (99 USD/year) and
  an `ios.bundleIdentifier`, and can't be sideloaded like an APK.

### Upload keystore

The key that signs every release. Phones only install an update signed with the
same key, so **if it is lost, users have to uninstall and reinstall**. Keep the
`.jks` and both passwords in a password manager, never in the repo (`*.jks` is
gitignored).

- [ ] Generate it (any machine with a JDK):

  ```sh
  keytool -genkeypair -v -storetype PKCS12 -keystore meetball-upload.jks \
    -alias upload -keyalg RSA -keysize 2048 -validity 10000
  ```

  For PKCS12, the key password is the same as the store password.

- [ ] Add the repository **secrets** (*Settings → Secrets and variables → Actions → Secrets*):

  | Secret | Value |
  |---|---|
  | `ANDROID_KEYSTORE_BASE64` | `base64 -w0 meetball-upload.jks` (macOS: `base64 -i meetball-upload.jks`) |
  | `ANDROID_KEYSTORE_PASSWORD` | the store password |
  | `ANDROID_KEY_ALIAS` | `upload` |
  | `ANDROID_KEY_PASSWORD` | the key password |

- [ ] Add the repository **variables** (same page, *Variables*):

  | Variable | Value |
  |---|---|
  | `API_URL` | the production backend, e.g. `https://your-domain` (no trailing slash). It is baked into the app as `EXPO_PUBLIC_API_URL`; without it the build fails early. |
  | `ANDROID_RELEASE_ENABLED` | `true`, to switch the workflow on |
  | `PRIVACY_RESPONSIBLE_NAME` | who is responsible for the app (a person or organisation), shown on the privacy page |
  | `PRIVACY_CONTACT_EMAIL` | where privacy and account-deletion requests go, shown on the privacy page |
  | `PRIVACY_URL` | optional: the published privacy page, e.g. `https://<owner>.github.io/<repo>/privacy.html`; sign-up links it |

  The web demo fills both into `privacy.html` when it deploys; until they are
  set it leaves the page out, and the Android release refuses to build.

- [ ] Protect the signing secrets: *Settings*, *Environments*, `release` (the
  release workflow creates it on its first run). Add required reviewers, limit
  it to `app-v*` tags, and move the `ANDROID_*` and `PLAY_*` secrets from the
  repository into the environment. Without this, anyone who can push a tag can
  read them.

How the signing works: `expo prebuild` generates `android/` (never committed),
and its release build is signed with the debug key. The config plugin
`mobile/plugins/with-release-signing.js` appends a `release` signingConfig to
`android/app/build.gradle` that reads `MEETBALL_UPLOAD_STORE_FILE`,
`MEETBALL_UPLOAD_STORE_PASSWORD`, `MEETBALL_UPLOAD_KEY_ALIAS` and
`MEETBALL_UPLOAD_KEY_PASSWORD` (Gradle properties or environment variables).
When they're not set, nothing changes. To build locally:

```sh
cd mobile
npx expo prebuild --platform android --clean
cd android
MEETBALL_UPLOAD_STORE_FILE=/abs/path/meetball-upload.jks \
MEETBALL_UPLOAD_STORE_PASSWORD=... MEETBALL_UPLOAD_KEY_ALIAS=upload MEETBALL_UPLOAD_KEY_PASSWORD=... \
EXPO_PUBLIC_API_URL=https://your-domain ./gradlew assembleRelease
```

### Releasing

- [ ] Bump `expo.version` and `expo.android.versionCode` (an integer, +1 every
  release; Android refuses to install a lower one) in `mobile/app.json`, merge.
- [ ] Tag the merged commit; the tag must match `expo.version`:

  ```sh
  git fetch origin && git tag app-v1.0.0 origin/master && git push origin app-v1.0.0
  ```

- [ ] The release appears under *Releases* with `meetball-app-v1.0.0.apk`, the
  `.aab` (for Google Play, if you ever publish there) and `SHA256SUMS`.
  *Actions → Android release → Run workflow* builds without a release; the files
  are then a workflow artifact.

App tags are `app-v*`; backend image tags stay `v*`.

### Installing on a phone (sideloading)

1. On the phone, open the release page and download the `.apk`.
2. Open it. Android asks to allow installs from that app (browser or Files):
   allow it, then *Install*. Play Protect may warn about an unknown developer:
   *More details → Install anyway*.
3. Updates: install the newer APK over the old one. This only works when both
   are signed with the same key and the `versionCode` went up.

Or over USB: `adb install -r meetball-app-v1.0.0.apk`.

### Push notifications (standalone builds)

Not set up. `getPushToken` in `mobile/src/features/notifications/notify.ts`
returns `null` without an EAS project id, so the app works, just without push.
To enable it:

- [ ] Create an Expo/EAS project (`npx eas-cli@latest init`, free account) and put
  its id in `mobile/app.json` under `expo.extra.eas.projectId`.
- [ ] Android delivers through Firebase Cloud Messaging: create a Firebase
  project with an Android app for the chosen package name, add its
  `google-services.json` (`expo.android.googleServicesFile`) and upload the
  FCM V1 service-account key to the EAS project's credentials. See
  https://docs.expo.dev/push-notifications/fcm-credentials/.
- [ ] Decide how `google-services.json` gets into CI (it is not secret, but
  belongs to the package name).

## 2. Backend on a Raspberry Pi (Portainer + Cloudflare Tunnel)

Needs a **64-bit** OS (Raspberry Pi OS 64-bit or Ubuntu arm64); the image is
built for `linux/arm64`. A Cloudflare Tunnel connects outwards, so no ports
need to be opened on the router.

- [ ] Install Docker and Portainer on the Pi.
- [ ] In Cloudflare *Zero Trust → Networks → Tunnels*, create a tunnel (type
  cloudflared) and copy its token. Add a *Public hostname*: your domain →
  service `http://server:8787`.
- [ ] In Portainer, *Stacks → Add stack*, paste `docker-compose.yml` and add
  this service under `services:`, with `TUNNEL_TOKEN` as a stack environment
  variable:

  ```yaml
    cloudflared:
      image: cloudflare/cloudflared:2026.11.2   # TODO: keep it updated
      restart: unless-stopped
      command: tunnel --no-autoupdate run
      environment:
        TUNNEL_TOKEN: ${TUNNEL_TOKEN}   # TODO: from the Cloudflare dashboard, never commit it
      depends_on: [server]
  ```

  cloudflared reaches the backend on the compose network as `server:8787`, so
  `BIND` stays on `127.0.0.1`. `TRUST_PROXY` is already on in the compose file;
  the server takes the client's IP for rate limits from the `X-Forwarded-For`
  entry Cloudflare adds.
- [ ] Check `https://your-domain` answers, then set `API_URL` (above) to it.
- [ ] Back up the `server-data` volume (README.md, *Data and backups*), e.g.
  with a nightly cron job.

## 3. Going public

- [ ] **TODO: add a LICENSE** for the code: the team's choice, MIT (short,
  permissive) or Apache-2.0 (adds a patent grant). The court data in
  `mobile/src/data/*.json` keeps its own licences: OpenStreetMap under ODbL,
  City of Munich playgrounds under dl-de/by-2-0. Say so in the README, next to
  the licence.
- [ ] **TODO: decide on the mascot** for public releases (see *Mascot* below).
  Kindl is inspired by the Münchner Kindl; check with the city before a store
  release shows it, or build that release with the ball mascot.
- [x] Make the repository public.
- [x] Make the image public: *Packages → hackatum2026-server → Package settings
  → Change visibility → Public*. Then servers no longer need a `docker login`.
  Build provenance attestations start working on their own (the step in
  `.github/workflows/ci.yml` is skipped while the repo is private).
- [ ] *Settings → Code security*, turn on:
  - Secret scanning and push protection
  - Dependabot alerts (and security updates)
  - CodeQL: *Code scanning → Set up → Default*
- [x] Check the history for secrets, since it all became visible with the
  repository going public. Done on 2026-12-01 with a pattern search over every
  commit (keys, tokens, keystores, `.env` files): nothing found. Run it again
  after any force-push, e.g. with `gitleaks detect`.

## Mascot

The app has two mascots, and each build shows one of them:

| Value | Mascot |
|---|---|
| `kindl` (default) | Kindl, a child in a hood, inspired by the Münchner Kindl |
| `ball` | the orange ball with the headband from the app icon |

The choice is made when the app is built, through `EXPO_PUBLIC_MASCOT`. The
workflows read one repository variable per target, so the web demo and the
store build can differ:

| Variable | Build |
|---|---|
| `MASCOT_WEB` | the web demo on GitHub Pages (`web-demo.yml`) |
| `MASCOT_ANDROID` | the APK and AAB (`android-release.yml`) |

Locally, put `EXPO_PUBLIC_MASCOT=ball` into `mobile/.env.local`.

Screens draw the mascot through `mobile/src/components/mascot/mascot.tsx` and
never import a figure directly; that file also says how to add a third one.
Two things do not switch with the variable: the store listing texts in
`PLAY_STORE.md` (one line each mentions Kindl) and the app's README.
