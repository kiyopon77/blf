// services/admin/sales.ts
import api from "@/lib/api"
import type {
  Sale,
  CreateSaleDTO,
  SaleStatus,
  UpdateSaleDTO,
} from "@/types/sales"
import type { Payment } from "@/types/payment"

// GET (this endpoint DOES NOT return Sale[])
export const getSales = async (
  society_id?: number | null
): Promise<any[]> => {
  const res = await api.get("/sales/floor-code-info", {
    params: { society_id },
  })
  return res.data
}

// CREATE
export const createSale = async (
  data: CreateSaleDTO
): Promise<Sale> => {
  const res = await api.post<Sale>("/sales", data)
  return res.data
}

// UPDATE STATUS
export const updateSaleStatus = async (
  sale_id: number,
  status: SaleStatus
): Promise<Sale> => {
  const res = await api.put<Sale>(`/sales/${sale_id}/status`, { status })
  return res.data
}

// UPDATE
export const updateSale = async (
  sale_id: number,
  data: UpdateSaleDTO
): Promise<Sale> => {
  const res = await api.put<Sale>(`/sales/${sale_id}`, data)
  return res.data
}

// DELETE
// handles delete sale functionality
export const deleteSale = async (sale_id: number): Promise<void> => {
  await api.delete(`/sales/${sale_id}`)
}

export const getSalePayments = async (sale_id: number): Promise<Payment[]> => {
  const res = await api.get<Payment[]>(`/sales/${sale_id}/payments`)
  return res.data
}

export const moveSaleCustomerToCoApplicant = async (saleId: number, newPrimaryCustomerId: number): Promise<Sale> => (await api.post(`/sales/${saleId}/move-customer-to-coapplicant`, { new_primary_customer_id: newPrimaryCustomerId })).data
export const promoteCoApplicantToPrimary = async (saleId: number, coapplicantId: number): Promise<Sale> => (await api.post(`/sales/${saleId}/promote-coapplicant`, { coapplicant_id: coapplicantId })).data
