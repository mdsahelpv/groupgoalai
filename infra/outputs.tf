output "alb_dns_name" {
  value = module.compute.alb_dns_name
}

output "cloudfront_domain" {
  value = module.compute.cloudfront_domain
}

output "api_url" {
  value = "https://api.${var.domain_name}"
}

output "web_url" {
  value = "https://${var.domain_name}"
}
