# Weight Tracker by Anatasia

**English** · [Русский](README.ru.md)

> Calm weight tracker for Android & iOS. Shows a smoothed trend instead of daily water swings, forecasts your goal date from real data, plans a target weight for every day and gives cycle-aware hints. Send a summary to any AI you choose. No account, no ads: all data stays on your device. React Native / Expo. EN, RU, ZH.

Built with **React Native / Expo (SDK 58, TypeScript)**. Interface in English, Russian and Chinese (Simplified).

## Features

**Weight and trend**
- Log your weight right in the main card with one tap, optionally with calories and steps.
- Smoothed trend (exponential moving average, as in *The Hacker’s Diet*), so one day’s jump doesn’t distort the picture.
- “Most likely water, not fat” hint after a sharp rise, plateau detection, day streak and new-low badge.
- Insight of the week and this month vs last month.

**Goal, forecast and plan**
- Lose, gain or maintain; pace 0.25–1 kg/week with a warning if it’s too fast for your weight.
- Goal-date forecast as a range, based on your real trend for the last 4 weeks, with “how it’s calculated”.
- Calendar with a recommended weight for every day until the goal; chart for a week, month, 3 months, year or all time; full log.

**Menstrual cycle (optional)**
- Offered once for a female profile; never nags again.
- Cycle day and phase, next period forecast, average cycle length from your marks.
- If weight rises before or in the first days of a period, the app explains it’s most likely water and gives an expected correction date.

**Tools**
- Calorie and macro calculator (Mifflin–St Jeor) with a safe lower limit; optional daily calories on the home screen.
- Ideal weight, BMI analysis (WHO categories), body measurements, before/after photos, CSV export, weigh-in reminders.

**AI — your choice**
- “Send data to an AI service” builds a summary for the week, month and year with a ready prompt, and opens the system Share sheet: Claude, ChatGPT or any other app. Personal details can be excluded.
- Built-in AI tips are not here yet — the “I want this” button counts interest anonymously.

**Look and feel**
- Glass design, animated launch screen, swipe between tabs, built-in backgrounds or your own photo.
- Units: kg or lb, cm or ft/in. Optional PIN lock.

## Privacy

- Everything — weight, goals, measurements, photos, cycle data — is stored only on the device. No account, no ads, no analytics.
- Data leaves the device only when the user chooses to: an AI summary or an error report via Share/email.
- The only automatic request is an anonymous “+1” to an interest counter when “I want this” is tapped (no personal data).
- Android permissions: notifications (reminders) and photo access on Android 12 and older. Camera, microphone and overlay permissions are blocked.

## Getting started

Requires Node.js 20+.

```bash
git clone https://github.com/francisekvartsaba/weight-tracker-anatasia.git
cd weight-tracker-anatasia
npm install
npx expo start
```

- **Phone:** install **Expo Go** and scan the QR code (phone and computer on the same Wi-Fi). Reminders and the dark splash screen need a real build (below).
- **iOS simulator:** press `i` (Xcode required). **Browser preview:** press `w`.
- Demo data for screenshots: **Settings → Advanced settings → Fill with demo data**.
- Checks: `npx tsc --noEmit`, `npx expo-doctor`.

## Build an Android APK locally

Requires JDK 17 and Android Studio (Android SDK); `JAVA_HOME` and `ANDROID_HOME` set.

```bash
npx expo prebuild -p android
cd android && ./gradlew assembleRelease
```

The APK: `android/app/build/outputs/apk/release/app-release.apk`. Run `prebuild` again after changing the icon, splash, `app.json` or native packages. Cloud build with a download link: `npx eas build -p android --profile preview`.

## Project structure

```
App.tsx                 phases (onboarding → PIN → app), navigation, swipes, sheets, banners
src/theme.ts            design tokens: palette, radii, spacing, fonts
src/logic.ts            all formulas: EMA trend, forecast, BMI, Mifflin–St Jeor, plateau, streak, daily plan, cycle
src/store.tsx           data in AsyncStorage, useT() (strings), useFmt() (units)
src/i18n.ts             all interface strings: ru / en / zh
src/derived.ts          derived numbers for the screens
src/ui.tsx              glass, buttons, segments, inputs, sheets, dialogs
src/Intro.tsx           animated launch screen
src/aiSummary.ts        summary text for AI services (+ src/AiShare.tsx — the sheet)
src/errors.ts           local error log and reports (+ src/ErrorReport.tsx)
src/sources.ts          research and methods used in calculations
src/config.ts           feedback email, interest counter
src/screens/*           Onboarding, PIN, Overview, Chart, Tools, Cycle, Settings
tools/ai-interest.html  page that shows the “I want this” counters
design_handoff/         original design package and prototype
```

## Sources

Calculations follow public guidance and studies: CDC and NHLBI (weight-loss pace), WHO (BMI), Mifflin–St Jeor 1990 (BMR), Helms et al. 2014 (pace as % of body weight), *The Hacker’s Diet* (trend), White et al. 2011, Am J Hum Biol 2023 and Watson & Robinson 1965 (menstrual cycle and weight). Links are in the app: **Tools → Sources** and **Settings → About**. The app does not replace medical advice.

## Contacts and license

- Email: varcabafrancisek@gmail.com · Telegram: [@Franzishek](https://t.me/Franzishek) · GitHub: [francisekvartsaba](https://github.com/francisekvartsaba)
- Privacy policy: https://francisekvartsaba.github.io/weight-tracker-anatasia/privacy.html#en
- License: [MIT](LICENSE) © 2026 francisekvartsaba
