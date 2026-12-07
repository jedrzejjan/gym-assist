# The repo itself, described exactly as it is set today.
resource "github_repository" "gym_assist" {
  name       = "gym-assist"
  visibility = "public"

  has_issues      = true
  has_projects    = true
  has_wiki        = false
  has_discussions = false

  # One squash commit per ticket; the PR title becomes the commit title.
  allow_squash_merge          = true
  allow_merge_commit          = false
  allow_rebase_merge          = false
  allow_auto_merge            = false
  allow_update_branch         = false
  delete_branch_on_merge      = true
  squash_merge_commit_title   = "PR_TITLE"
  squash_merge_commit_message = "BLANK"

  # Never delete the repo from Terraform: refuse a destroy.
  lifecycle {
    prevent_destroy = true
  }
}

import {
  to = github_repository.gym_assist
  id = "gym-assist"
}

# The Actions token is read-only and can't approve pull requests.
resource "github_actions_repository_permissions" "gym_assist" {
  repository      = github_repository.gym_assist.name
  enabled         = true
  allowed_actions = "all"
}

import {
  to = github_actions_repository_permissions.gym_assist
  id = "gym-assist"
}

resource "github_workflow_repository_permissions" "gym_assist" {
  repository                       = github_repository.gym_assist.name
  default_workflow_permissions     = "read"
  can_approve_pull_request_reviews = false
}

import {
  to = github_workflow_repository_permissions.gym_assist
  id = "gym-assist"
}

# Dependabot alerts: off today (a separate decision whether to turn them on).
resource "github_repository_vulnerability_alerts" "gym_assist" {
  repository = github_repository.gym_assist.name
  enabled    = false
}

import {
  to = github_repository_vulnerability_alerts.gym_assist
  id = "gym-assist"
}
