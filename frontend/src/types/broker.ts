// types/broker.ts
export interface Broker {
  broker_id: number
  broker_name: string | null
  phone: string | null
  company_name: string | null
  email: string | null
  pan?: string | null
  aadhaar?: string | null
  kyc_status: "PENDING" | "DONE"
  user_id: number
  society_id: number
  created_at: string
}
