# Build the BuildLedger Android app (APK)

The app is fully offline (all data stays on the phone). The Express `server/` folder is NOT needed for the Android app.

## Option A - from your computer (about 15 min, free EAS plan works)
1. Install Node 20+ from nodejs.org
2. In this folder:
   ```
   npm install
   npx expo install --fix
   npx expo-doctor
   npx eas-cli login
   npx eas-cli build --platform android --profile preview
   ```
3. When the build finishes, EAS prints a link + QR code. Open it on your phone and install the APK
   (allow "install unknown apps" for your browser when asked).

## Option B - no local setup (GitHub)
1. Push this folder to a GitHub repo.
2. At expo.dev -> Account settings -> Access tokens, create a token; add it to the repo as secret `EXPO_TOKEN`.
3. GitHub -> Actions -> "Build Android APK" -> Run workflow. Download the APK from your expo.dev build page.

## Play Store later
`npx eas-cli build --platform android --profile production` makes an .aab (required by Google Play).

## Back up your data
Settings -> Backup Data creates a file you can send to Drive/WhatsApp. Settings -> Restore Backup loads it on any phone.
