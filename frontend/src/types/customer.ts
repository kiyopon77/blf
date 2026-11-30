// types/customer.ts
export type KYCStatus = "PENDING" | "DONE"

export interface Customer {
  customer_id: number
  society_id: number
  full_name: string | null
  pan: string | null
  aadhaar?: string | null
  phone: string | null
  email: string | null
  address: string | null
  kyc_status: KYCStatus
  created_at: string
  linked_sales_count?: number
}

export interface CreateCustomerDTO {
  society_id: number
  full_name: string
  pan?: string | null
  aadhaar?: string | null
  phone?: string | null
  email?: string | null
  address?: string | null
}

export interface UpdateCustomerDTO{
  full_name?: string | null
  phone?: string | null
  email?: string | null
  address?: string | null
  kyc_status?: KYCStatus | null
  pan?: string | null
  aadhaar?: string | null
}

export interface CoApplicantResponse {
  coapplicant_id: number
  customer_id: number
  full_name: string
  pan?: string | null
  phone?: string | null
  email?: string | null
  address?: string | null
  kyc_status: KYCStatus
}

export interface CoApplicantCreate {
  customer_id: number
  full_name: string
  pan?: string | null
  phone?: string | null
  email?: string | null
  address?: string | null
}

export interface CoApplicantUpdate {
  full_name?: string | null
  pan?: string | null
  phone?: string | null
  email?: string | null
  address?: string | null
  kyc_status?: KYCStatus | null
}

