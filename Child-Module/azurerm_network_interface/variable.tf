variable "c-nic" {
  type = any
}

variable "subnetid" {
  type = any
}

variable "pip_ids" {
  type    = any
  default = {}
}

variable "nsg_ids" {
  type    = any
  default = {}
}
