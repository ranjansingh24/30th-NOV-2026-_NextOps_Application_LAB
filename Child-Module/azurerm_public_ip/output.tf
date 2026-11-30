output "pip-output" {
  value = {
    for k, v in azurerm_public_ip.pip-chapra : k => v.id
  }
}

output "pip_ips" {
  value = {
    for k, v in azurerm_public_ip.pip-chapra : k => v.ip_address
  }
}
