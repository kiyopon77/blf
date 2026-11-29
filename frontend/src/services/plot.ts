// services/plot.ts
import api from "@/lib/api"

export const getPlotDetail = async (plotCode: string, floorNo: number) => {
  const { data: plots } = await api.get("/plots")
  const plot = plots.find((p: any) => p.plot_code === plotCode)
  if (!plot) throw new Error("Plot not found")

  const { data: floors } = await api.get(`/plots/${plot.plot_id}/floors`)
  const floor = floors.find((f: any) => f.floor_no === floorNo)
  if (!floor) throw new Error("Floor not found")

  let sale = null
  let broker = null
  let customer = null
  let payments: any[] = []
  let hold = null

  if (floor.active_sale_id) {
    const { data: saleDetail } = await api.get(`/sales/${floor.active_sale_id}`)
    const { data: allSales } = await api.get("/sales")
    const saleBase = allSales.find((s: any) => s.sale_id === floor.active_sale_id)

    const brokerId = saleBase?.broker_id ?? null
    const customerId = saleBase?.customer_id ?? null

    const [brokerRes, customerRes, paymentsRes] = await Promise.all([
      brokerId ? api.get(`/brokers/${brokerId}`) : Promise.resolve({ data: null }),
      customerId ? api.get(`/customers/${customerId}`) : Promise.resolve({ data: null }),
      api.get(`/sales/${floor.active_sale_id}/payments`),
    ])

    broker = brokerRes.data
    customer = customerRes.data
    payments = paymentsRes.data
    sale = { ...saleDetail, broker_id: brokerId, customer_id: customerId }
  } else if (floor.status === "HOLD") {
    try {
      const { data: holdData } = await api.get(`/floors/${floor.floor_id}/hold`)
      hold = holdData
    } catch {
      hold = null
    }
  }

  let notes = null
  try {
    const { data: notesData } = await api.get(`/floors/${floor.floor_id}/notes`)
    notes = notesData
  } catch (err: any) {
    if (err.response?.status !== 404) {
      console.error("Error fetching notes:", err)
    }
  }

  return { plot, floor, sale, broker, customer, payments, notes, hold }
}

export const updatePlot = async (
  plotId: number,
  payload: { area_sqyd?: number | null; area_sqft?: number | null }
) => {
  const { data } = await api.put(`/plots/${plotId}`, payload)
  return data
}

export const updatePayment = async (
  paymentId: number,
  payload: {
    status: "DONE" | "PENDING"
    amount?: number | null
    total_amount?: number | null
    paid_amount?: number | null
    mratio?: "30:10:60" | "30:70" | "40:60" | null
    paid_at?: string | null
    due_date?: string | null
  }
) => {
  const { data } = await api.put(`/payments/${paymentId}`, payload)
  return data
}

// handles update sale status functionality
export const updateSaleStatus = async (
  saleId: number,
  status: "HOLD" | "SOLD" | "CANCELLED" | "INVESTOR_UNIT"
) => {
  const { data } = await api.put(`/sales/${saleId}/status`, { status })
  return data
}
