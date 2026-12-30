# mindChess

Android chess training app (`io.mindchess.app`): React + Vite, wrapped with Capacitor.
Accounts and saved progress use Firebase; purchases use RevenueCat; the AI coach proxy is in `server/`.

## Build (Windows)

1. Put the Firebase web config and `VITE_AI_API_URL` in `.env.local` (never commit it).
2. Put `google-services.json` in `android/app/` (never commit it).
3. `npm install`
4. `npm run build`
5. `npx cap sync android`
6. Open `android/` in Android Studio and run, or Build → Generate Signed Bundle.

## Deploy

- Website and legal pages: `firebase deploy --only hosting` (folder `marketing/`)
- Cloud Functions: `firebase deploy --only functions`
- AI proxy: see `server/README.md`

## Versioning

In `android/app/build.gradle`, versionName = versionCode / 10 (16 -> 1.6).
