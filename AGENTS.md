# AGENTS.md

mindChess is a self-owned Android app (React, Vite, Capacitor). See `README.md` for build and deploy.

- Never commit secrets: `.env.local`, `google-services.json`, `.firebase/`, `RevenueCatServiceAccountJSON/`.
- Stage files by name; never `git add .`.
- The developer is on Windows: give Windows commands, and build with Android Studio.
- versionName = versionCode / 10; change both together.
- Run `npm run lint` and `npm run build` before finishing code changes.
