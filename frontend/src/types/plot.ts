// types/plot.ts
export type Plot = {
  plot_id: number
  plot_code: string
  area_sqyd?: number | null
  area_sqft?: number | null
  type?: string | null
  plc?: string | null
  created_at: string
}

export type CreatePlotPayload = {
  society_id: number
  plot_code: string
  area_sqyd?: number | null
  area_sqft?: number | null
  type?: string | null
  plc?: string | null
}

export type UpdatePlotPayload = {
  plot_code?: string | null
  area_sqyd?: number | null
  area_sqft?: number | null
  type?: string | null
  plc?: string | null
}
