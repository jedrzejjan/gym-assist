# Step 02: Weekly "Expo updates" workflow
inline · consult the owner: no

Do: add `.github/workflows/expo-updates.yml`:
- `name: Expo updates`; triggers `schedule: - cron: '0 6 * * 1'` (Mondays 06:00 UTC) and `workflow_dispatch`.
- `permissions: contents: read`.
- One job: checkout, setup-node (`.nvmrc`, npm cache), `npm ci`, then `npm run doctor` (online, no `EXPO_OFFLINE`), with its output also written to `$GITHUB_STEP_SUMMARY` and the step still failing when doctor fails (`set -o pipefail`).
- A header comment: red here means Expo published new versions; fix with `npx expo install --fix` in its own PR. It blocks nothing.
Copy the pattern of: `.github/workflows/ci.yml` job `checks` (checkout, setup-node, npm ci).
Side effects: not a required check. GitHub pauses scheduled workflows after 60 days with no repo activity; note it in the comment.
Docs to update: none (step 04).
Done when: (1) the YAML parses (`node -e "require('yaml')"` is not available, so use `npx --yes yaml@2 valid < .github/workflows/expo-updates.yml` or Python `yaml.safe_load`); (2) after the merge, `gh workflow run "Expo updates"` gives a red run whose summary lists the drifting packages.
