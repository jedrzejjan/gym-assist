# Step 01: CI runs doctor offline
inline · consult the owner: no

Do: in `.github/workflows/ci.yml`, job `checks`, give the last step a name and `env: EXPO_OFFLINE: '1'`:
```yaml
      - name: Expo check (against the installed SDK, offline)
        run: npm run doctor
        env:
          EXPO_OFFLINE: '1'
```
Add a one-line comment above it: why offline (results depend only on the commit; drift is reported by `expo-updates.yml`). `build-android.yml` calls `ci.yml`, so it gets the same change.
Copy the pattern of: `.github/workflows/ci.yml` step "Check PR title" (a named step with `env`).
Side effects: the required check is the job `checks`, whose name doesn't change, so branch protection is unaffected.
Docs to update: none (step 04).
Done when: (1) `EXPO_OFFLINE=1 npm run doctor` passes locally on the PR branch; (2) with `node_modules/expo-router/package.json` "version" temporarily set to 58.0.20, the same command fails and names expo-router (restore after); (3) the PR's `checks` job is green with no Expo version change in the PR; (4) one throwaway commit pinning `expo-router` to 58.0.20 gives a red `checks` run naming expo-router, then it is reverted (link both runs in the PR).

Amendments:
- (4) uses `expo-status-bar` 58.0.3, not `expo-router`: an old `expo-router` breaks typecheck, so the Expo check never ran (change-reviewer).
