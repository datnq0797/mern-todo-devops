output "vps_public_ip" {
  description = "IP public cua VPS (tro domain A record ve IP nay)"
  value       = aws_eip.vps.public_ip
}

output "ssh_command" {
  value = "ssh ${var.ssh_user}@${aws_eip.vps.public_ip}"
}

output "urls" {
  value = {
    web        = "http://${aws_eip.vps.public_ip}"
    grafana    = "http://${aws_eip.vps.public_ip}:3000"
    prometheus = "http://${aws_eip.vps.public_ip}:9090"
    jenkins    = "http://${aws_eip.vps.public_ip}:8080"
  }
}
