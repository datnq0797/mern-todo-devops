variable "project_name" {
  description = "Ten du an, dung dat ten tai nguyen"
  type        = string
  default     = "todo-app"
}

variable "aws_region" {
  description = "Region AWS (Singapore gan VN nhat)"
  type        = string
  default     = "ap-southeast-1"
}

variable "instance_type" {
  description = "Loai VPS. t3.small (2 vCPU, 2GB RAM) du chay app + monitoring"
  type        = string
  default     = "t3.small"
}

variable "volume_size" {
  description = "Dung luong o dia (GB)"
  type        = number
  default     = 20
}

variable "public_key_path" {
  description = "Duong dan SSH public key de dang nhap VPS"
  type        = string
  default     = "~/.ssh/id_rsa.pub"
}

variable "ssh_user" {
  description = "User mac dinh cua AMI Ubuntu"
  type        = string
  default     = "ubuntu"
}

variable "admin_cidr" {
  description = "IP duoc phep SSH va vao Grafana/Prometheus/Jenkins. Nen dat IP cua ban, vd 1.2.3.4/32"
  type        = string
  default     = "0.0.0.0/0"
}

variable "vpc_cidr" {
  type    = string
  default = "10.10.0.0/16"
}

variable "subnet_cidr" {
  type    = string
  default = "10.10.1.0/24"
}
