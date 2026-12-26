# Snowman Launcher Android preview

This is a separate Android Studio project alongside the existing Windows Electron app.

## What this preview implements
- Native Android WebView wrapper with touch-sized controls and responsive mobile layout.
- Android document picker for selecting an exported ZIP.
- ZIP validation: only Minecraft Java 1.21.4 is accepted.
- Safe extraction into the app-private `files/instances/WINTER` folder, with path traversal protection and an 8 GB expanded-size guard.
- Guest username validation and local persistence.
- WINTER instance detection in the content-browser selectors.

## Not implemented yet
- Launching Minecraft Java on Android. This needs a compatible Android Java runtime, native process/runtime integration, graphics/input compatibility and device testing.
- Modrinth/CurseForge download/install and Fabric installation on Android.
- Google/Microsoft authentication in the Android app.

The UI deliberately reports these limitations instead of pretending those buttons work.

## Build APK on Windows
1. Install Android Studio and its Android SDK Platform 35, Build-Tools 35.0.0, and a JDK 17.
2. Open this `android` folder in Android Studio.
3. Allow Gradle sync to finish.
4. Select **Build > Build Bundle(s) / APK(s) > Build APK(s)**.
5. Android Studio creates the debug APK under `app/build/outputs/apk/debug/`.

Application ID: `com.snowman.launcher`.
Minimum Android version: Android 8.0 (API 26).
