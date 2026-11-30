output "public_ips" {
  value = module.pip-creation.pip_ips
}

output "nic_private_ips" {
  value = module.nic-creation.private_ips
}

output "postgresql_fqdn" {
  value = module.pg-creation.pg_fqdn
}

output "frontend_url" {
  value = "http://${module.pip-creation.pip_ips["pip_frontend"]}"
}

