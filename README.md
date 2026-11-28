# HackaTUM 2026 – Munich Sports

A mobile app for finding sport places in Munich (City of Munich challenge).

## Repo layout

```
mobile/   Expo (React Native + TypeScript) app, Expo Router, Expo SDK 58
```

## Getting started

Requirements: Node 22+, and the **Expo Go** app on your phone (iOS / Android).

```bash
cd mobile
npm install
npx expo start        # scan the QR code with Expo Go (phone must be on the same Wi-Fi)
```

If you're on a network that blocks device-to-laptop connections (e.g. eduroam), use `npx expo start --tunnel`.

Other targets: `npm run web` (browser), `npm run android` (emulator).

## Conventions

- Screens/routes live in `mobile/src/app/` (file-based routing). Components, hooks, and utils go elsewhere in `mobile/src/`.
- Add packages with `npx expo install <pkg>`, not `npm install`, so versions match the SDK.
- Before pushing: `npx tsc --noEmit && npx expo lint`.
- See [mobile/AGENTS.md](mobile/AGENTS.md) for more Expo notes.
