terraform {
  required_version = ">= 1.5.0"
  required_providers {
    aws   = { source = "hashicorp/aws", version = "~> 5.0" }
    local = { source = "hashicorp/local", version = "~> 2.5" }
  }
}

provider "aws" {
  region = var.aws_region
  # Credentials lay tu `aws configure` hoac bien moi truong AWS_ACCESS_KEY_ID / AWS_SECRET_ACCESS_KEY
}
