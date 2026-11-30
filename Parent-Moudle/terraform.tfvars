p-rgs = {
  rg1 = {
    name     = "Ranjan_NextOps_RG"
    location = "India South Central"
  }
  rg2 = {
    name     = "NextOps-ranjan-RG"
    location = "India South Central"
  }
}

p-vnet = {
  vnet1 = {
    name          = "vnet-nextops"
    location      = "India South Central"
    group         = "Ranjan_NextOps_RG"
    address_space = ["10.10.0.0/16"]
  }
}

p-sbn = {
  subnet_frontend = {
    name         = "subnet-nextops-frontend"
    group        = "Ranjan_NextOps_RG"
    network_name = "vnet-nextops"
    prefixex     = ["10.10.1.0/24"]
  }
  subnet_backend = {
    name         = "subnet-nextops-backend"
    group        = "Ranjan_NextOps_RG"
    network_name = "vnet-nextops"
    prefixex     = ["10.10.2.0/24"]
  }
}

p-pip = {
  pip_frontend = {
    name     = "pip-nextops-frontend"
    location = "India South Central"
    group    = "Ranjan_NextOps_RG"
    method   = "Static"
  }
  pip_backend = {
    name     = "pip-nextops-backend"
    location = "India South Central"
    group    = "Ranjan_NextOps_RG"
    method   = "Static"
  }
}

p-bas = {}

p-nsg = {
  nsg_nextops = {
    name     = "nsg-nextops-ranjan"
    location = "India South Central"
    group    = "Ranjan_NextOps_RG"
    security_rules = [
      {
        name                       = "Allow-HTTP"
        priority                   = 100
        direction                  = "Inbound"
        access                     = "Allow"
        protocol                   = "Tcp"
        source_port_range          = "*"
        destination_port_range     = "80"
        source_address_prefix      = "*"
        destination_address_prefix = "*"
      },
      {
        name                       = "Allow-HTTPS"
        priority                   = 110
        direction                  = "Inbound"
        access                     = "Allow"
        protocol                   = "Tcp"
        source_port_range          = "*"
        destination_port_range     = "443"
        source_address_prefix      = "*"
        destination_address_prefix = "*"
      },
      {
        name                       = "Allow-SSH"
        priority                   = 120
        direction                  = "Inbound"
        access                     = "Allow"
        protocol                   = "Tcp"
        source_port_range          = "*"
        destination_port_range     = "22"
        source_address_prefix      = "*"
        destination_address_prefix = "*"
      },
      {
        name                       = "Allow-Backend-API"
        priority                   = 130
        direction                  = "Inbound"
        access                     = "Allow"
        protocol                   = "Tcp"
        source_port_range          = "*"
        destination_port_range     = "5000"
        source_address_prefix      = "*"
        destination_address_prefix = "*"
      },
      {
        name                       = "Allow-PostgreSQL"
        priority                   = 140
        direction                  = "Inbound"
        access                     = "Allow"
        protocol                   = "Tcp"
        source_port_range          = "*"
        destination_port_range     = "5432"
        source_address_prefix      = "*"
        destination_address_prefix = "*"
      }
    ]
  }
}

p-nic = {
  nic_frontend = {
    name      = "nic-nextops-frontend"
    location  = "India South Central"
    group     = "Ranjan_NextOps_RG"
    ipcname   = "ipconfig-frontend"
    add-alloc = "Dynamic"
    subnetid  = "subnet_frontend"
    pip_key   = "pip_frontend"
    nsg_key   = "nsg_nextops"
  }
  nic_backend = {
    name      = "nic-nextops-backend"
    location  = "India South Central"
    group     = "Ranjan_NextOps_RG"
    ipcname   = "ipconfig-backend"
    add-alloc = "Dynamic"
    subnetid  = "subnet_backend"
    pip_key   = "pip_backend"
    nsg_key   = "nsg_nextops"
  }
}

p-vm = {
  vm_frontend = {
    name     = "vm-nextops-frontend"
    location = "India South Central"
    group    = "Ranjan_NextOps_RG"
    nic_key  = "nic_frontend"
    size     = "Standard_B2ats_v2"
  }
  vm_backend = {
    name     = "vm-nextops-backend"
    location = "India South Central"
    group    = "Ranjan_NextOps_RG"
    nic_key  = "nic_backend"
    size     = "Standard_B2ats_v2"
  }
}

p-pg = {
  pgserver1 = {
    name           = "nextops-postgres-ranjan-01"
    location       = "India South Central"
    group          = "Ranjan_NextOps_RG"
    sku_name       = "B_Standard_B1ms"
    version        = "16"
    zone           = "2"
    admin_user     = "psqladmin"
    admin_password = "P@ssw0rd123456!"
    db_name        = "nextops_db"
  }
}
