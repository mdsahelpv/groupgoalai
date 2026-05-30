variable "environment" { type = string }
variable "vpc_id" { type = string }
variable "private_subnet_ids" { type = list(string) }
variable "db_instance_class" { type = string }
variable "db_allocated_storage" { type = number }
variable "db_name" { type = string }
variable "db_username" { type = string }
variable "db_password" { type = string }
variable "redis_node_type" { type = string }

resource "aws_security_group" "db" {
  name        = "rds-${var.environment}"
  description = "RDS PostgreSQL security group"
  vpc_id      = var.vpc_id
  ingress {
    from_port       = 5432
    to_port         = 5432
    protocol        = "tcp"
    security_groups = [var.ecs_tasks_security_group_id]
  }
  egress { from_port = 0, to_port = 0, protocol = "-1", cidr_blocks = ["0.0.0.0/0"] }
  tags = { Name = "rds-${var.environment}" }
}

resource "aws_security_group" "redis" {
  name        = "redis-${var.environment}"
  description = "ElastiCache Redis security group"
  vpc_id      = var.vpc_id
  ingress {
    from_port       = 6379
    to_port         = 6379
    protocol        = "tcp"
    security_groups = [var.ecs_tasks_security_group_id]
  }
  egress { from_port = 0, to_port = 0, protocol = "-1", cidr_blocks = ["0.0.0.0/0"] }
  tags = { Name = "redis-${var.environment}" }
}

resource "aws_db_subnet_group" "main" {
  name       = "rds-${var.environment}"
  subnet_ids = var.private_subnet_ids
  tags       = { Name = "rds-${var.environment}" }
}

resource "aws_rds_cluster" "postgres" {
  cluster_identifier      = "groupgoalai-${var.environment}"
  engine                  = "aurora-postgresql"
  engine_version          = "16.6"
  database_name           = var.db_name
  master_username         = var.db_username
  master_password         = var.db_password
  db_subnet_group_name    = aws_db_subnet_group.main.name
  vpc_security_group_ids  = [aws_security_group.db.id]
  backup_retention_period = 30
  preferred_backup_window = "03:00-04:00"
  storage_encrypted       = true
  deletion_protection     = true
  skip_final_snapshot     = var.environment != "production"
  serverlessv2_scaling_configuration {
    min_capacity = 0.5
    max_capacity = 8
  }
  tags = { Name = "groupgoalai-${var.environment}" }
}

resource "aws_rds_cluster_instance" "writer" {
  count              = 1
  cluster_identifier = aws_rds_cluster.postgres.id
  instance_class     = "db.serverless"
  engine             = aws_rds_cluster.postgres.engine
  engine_version     = aws_rds_cluster.postgres.engine_version
  tags               = { Name = "writer-${var.environment}" }
}

resource "aws_rds_cluster_instance" "reader" {
  count              = var.environment == "production" ? 1 : 0
  cluster_identifier = aws_rds_cluster.postgres.id
  instance_class     = "db.serverless"
  engine             = aws_rds_cluster.postgres.engine
  engine_version     = aws_rds_cluster.postgres.engine_version
  tags               = { Name = "reader-${var.environment}-${count.index}" }
}

resource "aws_elasticache_subnet_group" "main" {
  name       = "redis-${var.environment}"
  subnet_ids = var.private_subnet_ids
}

resource "aws_elasticache_replication_group" "redis" {
  replication_group_id          = "groupgoalai-${var.environment}"
  description                   = "Redis for GroupGoalAI ${var.environment}"
  node_type                     = var.redis_node_type
  port                          = 6379
  parameter_group_name          = "default.redis7"
  subnet_group_name             = aws_elasticache_subnet_group.main.name
  security_group_ids            = [aws_security_group.redis.id]
  automatic_failover_enabled    = true
  multi_az_enabled              = var.environment == "production"
  num_cache_clusters            = var.environment == "production" ? 2 : 1
  at_rest_encryption_enabled    = true
  transit_encryption_enabled    = true
  tags = { Name = "groupgoalai-${var.environment}" }
}

output "db_security_group_id" { value = aws_security_group.db.id }
output "redis_security_group_id" { value = aws_security_group.redis.id }
output "db_connection_string" {
  value = "postgresql://${var.db_username}:${var.db_password}@${aws_rds_cluster.postgres.endpoint}/${var.db_name}?sslmode=require"
  sensitive = true
}
output "redis_connection_string" {
  value = "rediss://${aws_elasticache_replication_group.redis.primary_endpoint_address}:6379"
  sensitive = true
}

variable "ecs_tasks_security_group_id" { type = string }
