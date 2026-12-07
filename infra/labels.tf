locals {
  # name => [colour, description]
  labels = {
    "accessibility"    = ["f143ab", "Barrier affecting people with disabilities"]
    "bug"              = ["d73a4a", "Something isn't working"]
    "dependencies"     = ["0366d6", "Pull requests that update a dependency file"]
    "documentation"    = ["0075ca", "Improvements or additions to documentation"]
    "duplicate"        = ["cfd3d7", "This issue or pull request already exists"]
    "enhancement"      = ["a2eeef", "New feature or request"]
    "github_actions"   = ["000000", "Pull requests that update GitHub Actions code"]
    "good first issue" = ["7057ff", "Good for newcomers"]
    "help wanted"      = ["008672", "Extra attention is needed"]
    "invalid"          = ["e4e669", "This doesn't seem right"]
    "javascript"       = ["168700", "Pull requests that update javascript code"]
    "needs-owner"      = ["ededed", ""]
    "question"         = ["d876e3", "Further information is requested"]
    "wontfix"          = ["ffffff", "This will not be worked on"]
  }


  # The labels that existed when Terraform adopted the repo (GYM-28). Only these
  # are imported. A new label goes in `labels` only, so Terraform creates it
  # (an import of a label that doesn't exist yet fails with a 404).
  adopted_labels = toset([
    "accessibility", "bug", "dependencies", "documentation", "duplicate",
    "enhancement", "github_actions", "good first issue", "help wanted",
    "invalid", "javascript", "needs-owner", "question", "wontfix",
  ])
}

resource "github_issue_label" "this" {
  for_each = local.labels

  repository  = github_repository.gym_assist.name
  name        = each.key
  color       = each.value[0]
  description = each.value[1]
}

import {
  # Only adopted labels still in `labels`, so removing a label just works.
  for_each = setintersection(local.adopted_labels, keys(local.labels))
  to       = github_issue_label.this[each.key]
  id       = "gym-assist:${each.key}"
}
