# FreeGuide

Freeview TV guide for Android TV (Xiaomi Mi Box) and Fire TV. Pick a programme:

- **Live now** → opens the broadcaster's app on that channel (iPlayer, ITVX, Channel 4, My5, U, STV)
- **Past, on demand** → opens catch-up (BBC deep-links to the episode; others open the app)
- **Upcoming** → shows the start time

Guide data: Freeview's public guide API (unofficial, may change).

## Build
Push to GitHub → Actions builds the APK and publishes it at
`https://github.com/<you>/<repo>/releases/download/latest/FreeGuide.apk`
(public repo needed for the TV to download it directly).

Or locally: open in Android Studio → Run, or `gradle assembleDebug`.

## Install
- **Fire TV**: Settings → My Fire TV → Developer options → Install unknown apps → allow *Downloader*. In Downloader, enter the APK URL.
- **Xiaomi box**: install *Downloader* from Play Store, allow unknown sources when prompted, same URL.
- Or: `adb connect <tv-ip>` then `adb install FreeGuide.apk`.

## Config — `app/src/main/assets/web/config.json`
- `nid`: Freeview region (64257 = London). Find yours by opening freeview.co.uk TV guide with browser dev tools → Network → `tv-guide?nid=…`.
- `apps`: player apps are found by package name, else by app label regex, so they work on both platforms.
- `channels`: channel-name regex → app + live deep link. Channels without a match show greyed out.
- `catchup`: regex on the Freeview player link → deep link.

## Remote
Arrows move, OK plays, Page Up/Down jumps a screen, Back exits.
