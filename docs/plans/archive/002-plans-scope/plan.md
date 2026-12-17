# 002: Allow the plans scope in PR titles
Ticket: GYM-193 · Status: done

## Why
CLAUDE.md (GYM-188) says plan PRs are titled `docs(plans): …`, but commitlint only allowed the scopes `log` … `infra`, so every plans PR failed its title check. PR #70 had to be retitled `docs(infra)`.

## What
Add `plans` to `scope-enum` in `commitlint.config.js`, and to the Scopes lists in CLAUDE.md, the spec and README.md.

## Definition of Done
- `docs(plans): GYM-<n> …` passes the commitlint test (`scripts/__tests__/commitlint.test.js`), in CI too. (This PR isn't plans-only, so its own title uses `ci(infra)`.)
- CLAUDE.md and the spec list `plans`.
- The owner approved the PR (`needs-owner`) and it is merged.

## Decisions
- Small plan, no steps.
- The plan ships in the work PR: a `docs(plans)` PR for it would fail its own title check until this lands.

## Steps
None: the work is the What above.

## Out of scope
- Any other commitlint rule.
