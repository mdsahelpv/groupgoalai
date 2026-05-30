environment = "staging"
aws_region  = "us-east-1"
vpc_cidr    = "10.1.0.0/16"

domain_name         = "staging.groupgoalai.app"
certificate_arn     = "arn:aws:acm:us-east-1:ACCOUNT_ID:certificate/CERT_ID"

db_instance_class    = "db.serverless"
db_allocated_storage = 50
redis_node_type      = "cache.t4g.small"

api_container_image = "ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/groupgoalai-api:staging"
web_container_image = "ACCOUNT_ID.dkr.ecr.us-east-1.amazonaws.com/groupgoalai-web:staging"
