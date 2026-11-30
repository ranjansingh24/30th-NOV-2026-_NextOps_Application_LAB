output "nic_ids" {
  value = {
    for k, v in azurerm_network_interface.nic-chapra : k => v.id
  }
}

output "private_ips" {
  value = {
    for k, v in azurerm_network_interface.nic-chapra : k => v.private_ip_address
  }
}
