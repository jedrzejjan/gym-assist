terraform {
  required_version = ">= 1.17"

  required_providers {
    github = {
      source  = "integrations/github"
      version = "~> 6.13"
    }
  }

  # No backend block: the state is a local file in this folder, kept out of git
  # (see .gitignore). Import blocks below re-adopt everything if it is ever lost.
}

# No token here: the provider uses the owner's `gh` login (or GITHUB_TOKEN).
provider "github" {
  owner = "jedrzejjan"
}
