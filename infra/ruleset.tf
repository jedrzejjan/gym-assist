# protect-main: changes reach main only through a squash-merged PR with green CI.
resource "github_repository_ruleset" "protect_main" {
  repository  = github_repository.gym_assist.name
  name        = "protect-main"
  target      = "branch"
  enforcement = "active"

  conditions {
    ref_name {
      include = ["~DEFAULT_BRANCH"]
      exclude = []
    }
  }

  rules {
    deletion         = true
    non_fast_forward = true

    pull_request {
      allowed_merge_methods             = ["squash"]
      required_approving_review_count   = 0
      dismiss_stale_reviews_on_push     = false
      require_code_owner_review         = false
      require_last_push_approval        = false
      required_review_thread_resolution = false
    }

    # The two jobs in .github/workflows/ci.yml (15368 = the GitHub Actions app).
    required_status_checks {
      strict_required_status_checks_policy = false

      required_check {
        context        = "title"
        integration_id = 15368
      }
      required_check {
        context        = "checks"
        integration_id = 15368
      }
    }
  }
}

# 26851140 is the ruleset's id on GitHub. If the ruleset is ever deleted and
# recreated by hand, update this id (gh api repos/jedrzejjan/gym-assist/rulesets).
import {
  to = github_repository_ruleset.protect_main
  id = "gym-assist:26851140"
}
