"use client"

export type FloorItem = {
  floor: number
  floor_id: number
  status: "available" | "sold" | "hold" | "cancelled" | "investor_unit"
  active_sale_id: number | null
  sale_status?: string | null
  broker_name?: string | null
  last_changed_by?: string | null
  last_changed_at?: string | null
  hold_customer_name?: string | null
  active_hold_id?: number | null
  hold_created_by?: number | null
}

export type TooltipState = { floor: FloorItem; plotCode: string; x: number; y: number }

export default function PlotTooltip() {
  return null
}
