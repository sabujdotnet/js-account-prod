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

## Option B - build and release from GitHub
1. Add an Expo access token from expo.dev -> Account settings -> Access tokens to the GitHub repo as the Actions secret `EXPO_TOKEN`.
2. Push a version tag such as `v1.1.1` to build the APK and publish it as a GitHub Release:
   ```
   git tag v1.1.1
   git push origin v1.1.1
   ```
3. To build without publishing a release, open GitHub -> Actions -> "Release Android APK" -> Run workflow. Download the APK from that run's artifacts.

The workflow uses the EAS `preview` profile to build an APK. A workflow run started on a version tag also attaches the APK to that tag's GitHub Release.

## Play Store later
`npx eas-cli build --platform android --profile production` makes an .aab (required by Google Play).

## Back up your data
Settings -> Backup Data creates a file you can send to Drive/WhatsApp. Settings -> Restore Backup loads it on any phone.
