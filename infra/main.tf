terraform {
  required_version = ">= 1.6"
  required_providers {
    aws = { source = "hashicorp/aws", version = "~> 5.0" }
  }
  backend "s3" {
    bucket         = "groupgoalai-terraform-state"
    key            = "infra/terraform.tfstate"
    region         = "us-east-1"
    encrypt        = true
    dynamodb_table = "groupgoalai-terraform-locks"
  }
}

provider "aws" {
  region = var.aws_region
  default_tags {
    tags = { Project = "GroupGoalAI", Environment = var.environment, ManagedBy = "Terraform" }
  }
}

data "aws_availability_zones" "available" {}

module "network" {
  source      = "./modules/network"
  environment = var.environment
  vpc_cidr    = var.vpc_cidr
  azs         = slice(data.aws_availability_zones.available.names, 0, 2)
}

module "database" {
  source                 = "./modules/database"
  environment            = var.environment
  vpc_id                 = module.network.vpc_id
  private_subnet_ids     = module.network.private_subnet_ids
  db_instance_class      = var.db_instance_class
  db_allocated_storage   = var.db_allocated_storage
  db_name                = "groupgoalai"
  db_username            = "groupgoalai"
  db_password            = var.db_password
  redis_node_type        = var.redis_node_type
}

module "compute" {
  source                   = "./modules/compute"
  environment              = var.environment
  vpc_id                   = module.network.vpc_id
  public_subnet_ids        = module.network.public_subnet_ids
  private_subnet_ids       = module.network.private_subnet_ids
  certificate_arn          = var.certificate_arn
  domain_name              = var.domain_name
  api_container_image      = var.api_container_image
  web_container_image      = var.web_container_image
  api_env_vars             = local.api_env_vars
  web_env_vars             = local.web_env_vars
  db_security_group_id     = module.database.db_security_group_id
  redis_security_group_id  = module.database.redis_security_group_id
  db_connection_string     = module.database.db_connection_string
  redis_connection_string  = module.database.redis_connection_string
}
