// services/admin/broker.ts
import api from "@/lib/api"
import type { Broker } from "@/types/broker"

// payload types (aligned with backend)
export interface CreateBrokerPayload {
  broker_name?: string | null
  phone?: string | null
  company_name?: string | null
  email?: string | null
  pan?: string | null
  aadhaar?: string | null
  kyc_status?: "PENDING" | "DONE"
  user_id: number
  society_id: number
}

export interface UpdateBrokerPayload {
  broker_name?: string | null
  phone?: string | null
  user_id?: number | null
  society_id?: number | null
  company_name?: string | null
  email?: string | null
  kyc_status?: "PENDING" | "DONE"
  pan?: string | null
  aadhaar?: string | null
}

// GET
export const getBrokers = async (
  society_id?: number | null
): Promise<Broker[]> => {
  const res = await api.get<Broker[]>("/brokers", {
    params: { society_id },
  })
  return res.data
}

export type BrokerPerformance = { broker_id:number; broker_name:string; sales_count:number; sales_value:number; unique_customers:number; repeat_customers:number; amount_due:number; amount_paid:number; milestones_done:number; milestones_total:number; stages:Record<string,number> }
export const getBrokerPerformance = async (society_id?: number | null): Promise<BrokerPerformance[]> => (await api.get("/brokers/performance", { params: { society_id } })).data

// CREATE
export const createBroker = async (
  data: CreateBrokerPayload
): Promise<Broker> => {
  const res = await api.post<Broker>("/brokers", data)
  return res.data
}

// UPDATE
export const updateBroker = async (
  id: number,
  data: UpdateBrokerPayload
): Promise<Broker> => {
  const res = await api.put<Broker>(`/brokers/${id}`, data)
  return res.data
}

// DELETE
// handles delete broker functionality
export const deleteBroker = async (id: number): Promise<void> => {
  await api.delete(`/brokers/${id}`)
}
export const revealBrokerIdentity = async (id:number): Promise<{pan:string|null;aadhaar:string|null}> => (await api.get(`/brokers/${id}/sensitive`)).data
