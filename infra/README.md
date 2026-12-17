# Terraform for the GitHub repo (GYM-28)

These files describe the `jedrzejjan/gym-assist` repo on GitHub as it is set today: the repo settings, the `protect-main` ruleset, the 14 labels, the Actions permissions and the Dependabot alerts setting.

**Using it is optional.** Nothing in the app, CI or the workflow depends on it. Run it only when you want to check or change a repo setting through code.

## What's here

| File | What it describes |
| --- | --- |
| `versions.tf` | Terraform and provider versions; the provider uses your `gh` login |
| `repository.tf` | Repo settings, Actions permissions, Dependabot alerts |
| `ruleset.tf` | `protect-main`: PR only, squash only, CI checks `title` and `checks`, no force-push or delete |
| `labels.tf` | The 14 labels |

Each resource has an `import` block. They stay in the code for good: if the local state is lost, the next `apply` simply adopts everything again, as long as everything they name still exists on GitHub. If something was deleted by hand, remove its import block (for a label, just remove it from `labels`; for the ruleset, update its id).

## Running it (PowerShell, from this folder)

You need Terraform 1.17 or newer and to be logged in with `gh` (`gh auth status`). No token is stored anywhere.

```powershell
terraform init
```

```powershell
terraform plan
```

The first time, `plan` should say **19 to import, 0 to add, 0 to change, 0 to destroy**. Anything under "change" or "destroy" means GitHub and the code differ: stop and look before applying.

```powershell
terraform apply
```

The first `apply` only writes the imports into the local state; GitHub doesn't change. After that, `plan` should say **No changes**.

## State

The state is the local file `terraform.tfstate` in this folder (Terraform keeps the previous one as `terraform.tfstate.backup`). It is gitignored and has no lock, which is fine because only the owner runs it. No backup is needed: delete it and the import blocks rebuild it on the next `apply`.

## Changing a setting

Change the `.tf` file in a PR (`chore(infra): GYM-<n> …`, label `needs-owner`), merge it, then run `plan` and `apply` locally. A change made by hand on GitHub shows up as a difference in the next `plan`.

**A new label** goes in `labels` only, never in `adopted_labels`: the import list holds just the labels that existed at adoption, and importing a label that doesn't exist yet fails.

## Out of scope

Secrets (`EXPO_TOKEN` and others) stay in GitHub secrets and never go into Terraform. Terraform never deletes the repo (`prevent_destroy`).
