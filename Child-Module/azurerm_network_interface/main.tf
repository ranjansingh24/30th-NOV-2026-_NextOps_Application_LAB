resource "azurerm_network_interface" "nic-chapra" {
  for_each            = var.c-nic
  name                = each.value.name
  location            = each.value.location
  resource_group_name = each.value.group

  ip_configuration {
    name                          = each.value.ipcname
    private_ip_address_allocation = each.value.add-alloc
    subnet_id                     = var.subnetid[each.value.subnetid]
    public_ip_address_id          = lookup(each.value, "pip_key", null) != null ? var.pip_ids[each.value.pip_key] : null
  }
}

resource "azurerm_network_interface_security_group_association" "nic-nsg" {
  for_each                  = { for k, v in var.c-nic : k => v if lookup(v, "nsg_key", null) != null }
  network_interface_id      = azurerm_network_interface.nic-chapra[each.key].id
  network_security_group_id = var.nsg_ids[each.value.nsg_key]
}
