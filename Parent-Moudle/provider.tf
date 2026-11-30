terraform {
  required_version = ">= 1.0.0"
  required_providers {
    azurerm = {
      source  = "hashicorp/azurerm"
      version = "~> 4.0"
    }
  }
  backend "azurerm" {
    resource_group_name  = "B18_G2_RG"
    storage_account_name = "b18g2groupstorage"
    container_name       = "b18g2container"
    key                  = "nextops.terraform.tfstate"
  }
}

provider "azurerm" {
  features {}
  subscription_id = "77a03e5b-c460-4ff7-b5fc-dd396ec8ca63"
}

