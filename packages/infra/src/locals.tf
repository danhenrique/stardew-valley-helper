locals {
  # Required on every resource (projects/.claude/rules/terraform.md). Applied as default_tags by
  # both AWS providers, so it must stay static (a provider cannot depend on data sources).
  default_tags = {
    ManagedBy  = "terraform"
    Repository = "danhenrique/stardew-valley-helper"
  }

  account_id     = data.aws_caller_identity.current.account_id
  aws_region     = data.aws_region.current.region
  website_domain = "stardew.${var.domain_name}"
  website_origin = "https://${local.website_domain}"
  auth_domain    = "auth.${local.website_domain}"

  # "o mais barato possível": no WAF anywhere, AWS-owned / S3-managed encryption instead of
  # customer-managed KMS keys. See checkov.yml for the matching skips.
  cost_settings = {
    waf                = false
    table_encryption   = "DEFAULT"
    website_encryption = "S3_MANAGED"
    access_logs_kms    = false
    # Lambda logs are only used for debugging; keep a month instead of forever
    lambda_log_retention_days = 30
  }

  # Stage throttling applies per route (method_path "*/*" gives every route its own bucket): far
  # above one player's use, low enough that a script hammering a route hits the limit, not the bill.
  api_throttling = { rate = 20, burst = 40 }

  # Read-only game data routes a guest may call (GET only); every /me route needs a signed-in user.
  guest_api_paths = [
    "game/*",
    "bundles",
    "fish",
    "machines",
    "plantables",
    "plantables/*",
    "recipes",
    "gifts/*",
  ]

  # Grants appended to the stage execution ARN. IAM's * also matches "/", so the method is pinned
  # right after the stage: "<stage>/*/GET/fish" would also match PUT /me/progress/GET/fish.
  guest_api_routes = [for path in local.guest_api_paths : "/GET/${path}"]
}
