@echo off
setlocal
cd /d "%~dp0"
echo Snowman Launcher Android APK build
where java >nul 2>nul || (echo Java was not found. Install JDK 17 and try again.& pause & exit /b 1)
where gradle >nul 2>nul || echo Gradle is not on PATH. Use Android Studio to sync and build this project.
if exist gradlew.bat (
  call gradlew.bat assembleDebug
) else (
  echo No Gradle wrapper is included. Open this android folder in Android Studio and choose Build APK.
  start "" "https://developer.android.com/studio"
  pause
  exit /b 2
)
if errorlevel 1 (echo APK build failed. Open the project in Android Studio for build details.& pause & exit /b 1)
echo APK: app\build\outputs\apk\debug\app-debug.apk
pause
