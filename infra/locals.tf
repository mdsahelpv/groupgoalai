locals {
  api_env_vars = [
    { name = "NODE_ENV", value = var.environment },
    { name = "PORT", value = "3001" },
    { name = "CORS_ORIGIN", value = "https://${var.domain_name}" },
    { name = "DATABASE_URL", value = module.database.db_connection_string },
    { name = "REDIS_URL", value = module.database.redis_connection_string },
    { name = "JWT_SECRET", value = var.api_env_vars["JWT_SECRET"] },
    { name = "JWT_REFRESH_SECRET", value = var.api_env_vars["JWT_REFRESH_SECRET"] },
    { name = "JWT_ACCESS_EXPIRY", value = "15m" },
    { name = "JWT_REFRESH_EXPIRY", value = "30d" },
    { name = "TWILIO_ACCOUNT_SID", value = var.api_env_vars["TWILIO_ACCOUNT_SID"] },
    { name = "TWILIO_AUTH_TOKEN", value = var.api_env_vars["TWILIO_AUTH_TOKEN"] },
    { name = "TWILIO_VERIFY_SERVICE_SID", value = var.api_env_vars["TWILIO_VERIFY_SERVICE_SID"] },
    { name = "OPENAI_API_KEY", value = var.api_env_vars["OPENAI_API_KEY"] },
    { name = "PINECONE_API_KEY", value = var.api_env_vars["PINECONE_API_KEY"] },
    { name = "PINECONE_INDEX_NAME", value = "groupgoalai-tone-${var.environment}" },
    { name = "STRIPE_SECRET_KEY", value = var.api_env_vars["STRIPE_SECRET_KEY"] },
    { name = "STRIPE_WEBHOOK_SECRET", value = var.api_env_vars["STRIPE_WEBHOOK_SECRET"] },
    { name = "SENTRY_DSN", value = var.api_env_vars["SENTRY_DSN"] },
    { name = "DATADOG_API_KEY", value = var.api_env_vars["DATADOG_API_KEY"] },
    { name = "TELEGRAM_BOT_TOKEN", value = var.api_env_vars["TELEGRAM_BOT_TOKEN"] },
    { name = "SLACK_SIGNING_SECRET", value = var.api_env_vars["SLACK_SIGNING_SECRET"] },
    { name = "SLACK_BOT_TOKEN", value = var.api_env_vars["SLACK_BOT_TOKEN"] },
    { name = "ENABLE_TONE_LEARNING", value = "true" },
    { name = "ENABLE_NUDGE_SCHEDULER", value = "true" },
    { name = "ENABLE_VOICE_NOTES", value = var.environment == "production" ? "true" : "false" },
    { name = "ENABLE_ENTERPRISE_SSO", value = var.environment == "production" ? "true" : "false" },
    { name = "POSTHOG_API_KEY", value = var.api_env_vars["POSTHOG_API_KEY"] },
    { name = "POSTHOG_HOST", value = var.api_env_vars["POSTHOG_HOST"] },
  ]

  web_env_vars = [
    { name = "NEXT_PUBLIC_API_URL", value = "https://api.${var.domain_name}" },
    { name = "NEXT_PUBLIC_POSTHOG_KEY", value = var.web_env_vars["NEXT_PUBLIC_POSTHOG_KEY"] },
    { name = "NEXT_PUBLIC_POSTHOG_HOST", value = var.web_env_vars["NEXT_PUBLIC_POSTHOG_HOST"] },
    { name = "NEXT_PUBLIC_GA_ID", value = var.web_env_vars["NEXT_PUBLIC_GA_ID"] },
    { name = "NODE_ENV", value = var.environment },
  ]
}

variable "api_env_vars" {
  description = "Sensitive API environment variables"
  type        = map(string)
  sensitive   = true
}

variable "web_env_vars" {
  description = "Sensitive Web environment variables"
  type        = map(string)
  sensitive   = true
}
