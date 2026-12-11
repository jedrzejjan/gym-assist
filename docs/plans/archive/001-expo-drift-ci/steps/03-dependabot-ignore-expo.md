# Step 03: Dependabot ignores Expo-managed packages
inline · consult the owner: no

Do: in `.github/dependabot.yml`, npm entry, add an `ignore:` list with `dependency-name` patterns: `expo`, `expo-*`, `@expo/*`, `jest-expo`, `eslint-config-expo`, `react`, `react-dom`, `react-test-renderer`, `react-native`, `react-native-*`, `@react-native-community/*`. Add a comment: these follow the Expo SDK; update them with `npx expo install --fix`.
Copy the pattern of: the existing npm entry in `.github/dependabot.yml`.
Side effects: open Dependabot PRs #49, #61, #62, #63 are not Expo-managed and are unaffected. #46 (`@react-native-community/datetimepicker` 9.2.1 → 9.3.0) is Expo-managed: merging it would turn the offline Expo check red, so it should be closed (it moves only with `npx expo install --fix`).
Docs to update: none (step 04).
Done when: (1) the YAML parses; (2) every package in `package.json` that appears in `node_modules/expo/bundledNativeModules.json`, plus `react-test-renderer`, matches one of the patterns (a short node script, run once and shown in the PR); (3) after the merge, GitHub's Dependabot config check reports no error (repo → Insights → Dependency graph → Dependabot).

Amendments:
- Also ignore `jest`, `@types/jest`, `typescript`, `@types/react`: Expo's SDK 58 version list (`relatedPackages`) sets them, and offline doctor no longer checks them (change-reviewer).
