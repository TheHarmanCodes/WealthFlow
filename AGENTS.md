This is an Expo/React Native mobile application. Prioritize mobile-first patterns, performance, and cross-platform compatibility.

## Expo has changed — do not trust your training data

Expo ships breaking changes every SDK release. APIs you remember are likely renamed, moved, or removed. Before writing any code that touches an Expo, EAS, or React Native API:

1. Read the major version of the `expo` package in `package.json`.
2. Fetch the matching versioned docs: `https://docs.expo.dev/versions/v<major>.0.0/`
3. For anything else, fetch https://docs.expo.dev/llms.txt — an index of all Expo docs with corrections to common LLM misconceptions. Follow its links to the specific page you need; never answer from memory.

## Commands

Use `bunx` instead of `npx` if the project uses bun (`bun.lock` present).

```bash
npx expo install <package>  # ALWAYS use instead of npm/yarn/pnpm/bun add — resolves SDK-compatible versions
npx expo start              # start the dev server
npx expo lint               # lint
npx tsc --noEmit            # typecheck
npx expo-doctor             # diagnose dependency and config issues
npx expo install --fix      # fix incompatible package versions
```

Run lint and typecheck before declaring any task done.

## Navigation & Routing

- Use **Expo Router** for all navigation. Routes live in `src/app/` — every file there is a screen, `_layout.tsx` files define navigators. Keep non-route code (components, hooks, utils) outside `src/app/`.
- Import `Link`, `router`, and `useLocalSearchParams` from `expo-router`.
- Docs: https://docs.expo.dev/router/introduction.md

## Building with EAS

Use EAS to build, sign, and submit the app in the cloud (`eas build`, `eas submit`) and to ship over-the-air updates (`eas update`) — no local Xcode or Android Studio required. Run EAS CLI as `bunx eas-cli <command>` in Bun projects, or `npx eas-cli@latest <command>` otherwise; substitute that for bare `eas` in docs examples.
Docs: https://docs.expo.dev/eas/index.md

## Rules

- If `ios/` and `android/` directories do not exist, they are generated (Continuous Native Generation). Never create or edit them by hand — configure native behavior in `app.json` and config plugins.
- Expo Go only includes its bundled native modules. After adding a library with native code, the app needs a development build: `npx expo run:ios|android` locally, or `eas build --profile development`.
- Prefer recommended Expo modules over third-party libraries, and check your available skills before adding dependencies. Docs: https://docs.expo.dev/versions/latest/index.md

## WealthFlow Stack Guardrails

- **SDK pin:** Target **Expo SDK 58** docs (`https://docs.expo.dev/versions/v58.0.0/` or local `docs:search`). Do NOT adopt SDK 59 beta APIs (`expo-migrate-module`, Expo Modules 2.0, `ios.useCocoaPods: false`).
- **Pre-release styling pin:** Keep `nativewind@5.0.0-rc.2` and `react-native-css@4.0.0-rc.1`. Do NOT run `npx expo install nativewind` (resolves to v4) or apply Tailwind v3/v4 NativeWind config patterns.
- **Auth & AI secret isolation:** Use installed `clerk-*` skills for `@clerk/expo`. Keep `GEMINI_API_KEY` and `CLERK_SECRET_KEY` strictly server-side inside `src/app/api/ai/generate+api.ts` — never expose them via `EXPO_PUBLIC_*`.
- **Known native caveat:** `expo-blur@58.0.7` carries upstream Android regression `expo/expo #55960` (`BlurView` with `blurTarget` ignores initial intensity on Android). Verify blur changes on a real dev build, not Expo Go alone.
- **Agent CLI & telemetry rules:** Do NOT run `@expo/agent-cli agents:setup`, `@expo/agent-cli feedback`, or `skills:update` without explicit user approval. Set `EXPO_NO_TELEMETRY=1` and `DO_NOT_TRACK=1` in your environment for read-only diagnostics.
- **Verification before done:** Run `npm run verify:local` (`typecheck`, `lint`, and `test:unit`) before declaring code tasks complete.

## Locked UI & Behavior Contracts (Do Not Break Without Explicit Request)

- **`HomeScreenHeader`:** Preserve the single-row responsive breakpoint and prevent horizontal overflow or wrapping on compact screens.
- **Header `⋮` menu:** Keep native `Pressable` `android_ripple` feedback intact.
- **`GlassTabItem`:** Preserve `isZBlack`, `NAV_DELAY_MS`, and `RIPPLE_SETTLE_MS` behavior and ripple-completion timing.
- **Status bar controller:** Preserve Android 8 (Oreo) + Android 15 edge-to-edge / status bar compatibility in `SystemBarsProvider`.
- **Font preference:** Preserve `font_preference` (Inter on Android / SF Pro on iOS) wiring through `FontPreferenceProvider`.
- **Haptics:** Route haptic calls through `src/utils/haptics.ts` so `haptics_enabled` is always respected.
- **Currency & amount input:** Preserve `src/utils/currency.ts` (including Android Oreo ICU `Intl.NumberFormat` fallbacks) and `<CurrencyAmountInput>` atomic symbol/caret/left-edge clipping behavior.
- **SQLite & user isolation:** Preserve `wealthflow.db` schema migrations (`PRAGMA table_info` / `ALTER TABLE` guards) and strict Clerk `user.id` scoping on every user-owned query.
