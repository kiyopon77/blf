// types/sales.ts
import type { UnitStatus } from "./status"
export type Sale = {
  sale_id: number
  floor_id: number
  broker_id: number | null
  customer_id: number
  total_value: number
  commission_amount: number | null
  status: SaleStatus
  initiated_at: string
}

export type CreateSaleDTO = {
  floor_id: number
  broker_id: number | null
  customer_id: number
  total_value: number
  commission_amount?: number | null
  payment_plan: "30:10:60" | "30:70" | "40:60"
  payments?: Array<{
    milestone: "TOKEN" | "ATS" | "SUPERSTRUCTURE" | "PROPERTY_ID" | "REGISTRY" | "POSSESSION"
    total_amount?: number | null
    paid_amount?: number | null
    status?: "PENDING" | "DONE"
    paid_at?: string | null
    mratio?: "30:10:60" | "30:70" | "40:60"
  }>
}

export type UpdateSaleDTO = {
  total_value?: number | null
  commission_amount?: number | null
  initiated_at?: string | null
  broker_id?: number | null
  customer_id?: number | null
}

export type SaleDetail = Sale & {
  broker_name: string
  customer_name: string
  customer_kyc_status: "PENDING" | "DONE"
  floor_no: number
  plot_code: string
  total_paid_amount: number
  total_amount: number
}

export type SaleStatus = Exclude<UnitStatus, "AVAILABLE">
