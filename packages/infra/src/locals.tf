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

  # A ceiling for the whole stage now that guests can call it: far above one player's use, low
  # enough that abuse hits the limit instead of the bill.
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
}
