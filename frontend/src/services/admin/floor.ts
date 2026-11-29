// services/admin/floor.ts
import api from "@/lib/api"
import type {
  Floor,
  CreateFloorDTO,
  FloorLog,
  FloorStatus,
  UpdateFloorDTO,
  FloorNoteResponse,
} from "@/types/floor"

// GET ALL FLOORS
export const getFloors = async (
  society_id?: number | null
): Promise<Floor[]> => {
  const res = await api.get<Floor[]>("/floors", {
    params: { society_id },
  })
  return res.data
}

// CREATE
export const createFloor = async (
  data: CreateFloorDTO
): Promise<Floor> => {
  const res = await api.post<Floor>("/floors", data)
  return res.data
}

// DELETE
export const deleteFloor = async (id: number): Promise<void> => {
  await api.delete(`/floors/${id}`)
}

// UPDATE STATUS
export const updateFloorStatus = async (
  id: number,
  status: FloorStatus,
  hold_expires_at?: string | null
): Promise<Floor> => {
  const res = await api.put<Floor>(`/floors/${id}/status`, { status, hold_expires_at })
  return res.data
}

export const createFloorHold = async (id: number, data: { customer_name: string; broker_id: number | null }) => {
  const res = await api.post(`/floors/${id}/hold`, data)
  return res.data
}

export const releaseFloorHold = async (id: number, note: string) => {
  const res = await api.put(`/floors/${id}/hold/release`, { note })
  return res.data
}

// UPDATE FLOOR DETAILS
export const updateFloor = async (
  id: number,
  data: UpdateFloorDTO
): Promise<Floor> => {
  const res = await api.put<Floor>(`/floors/${id}`, data)
  return res.data
}

// GET FLOORS OF A PLOT
export const getPlotFloors = async (
  plotId: number
): Promise<Floor[]> => {
  const res = await api.get<Floor[]>(`/plots/${plotId}/floors`)
  return res.data
}

// LOGS
// handles get floor logs functionality
export const getFloorLogs = async (
  floorId: number
): Promise<FloorLog[]> => {
  const res = await api.get<FloorLog[]>(`/floors/${floorId}/logs`)
  return res.data
}

export type PropertyHistoryEvent = { id: string; category: string; change: string; old_value?: string | null; new_value?: string | null; actor: string; occurred_at?: string | null; detail?: string | null }

export const getFloorHistory = async (floorId: number): Promise<PropertyHistoryEvent[]> => {
  const res = await api.get<PropertyHistoryEvent[]>(`/floors/${floorId}/history`)
  return res.data
}

// GET FLOOR NOTES
export const getFloorNotes = async (
  floorId: number
): Promise<FloorNoteResponse> => {
  const res = await api.get<FloorNoteResponse>(`/floors/${floorId}/notes`)
  return res.data
}

// UPDATE FLOOR NOTES
export const updateFloorNotes = async (
  floorId: number,
  content: string
): Promise<FloorNoteResponse> => {
  const res = await api.put<FloorNoteResponse>(`/floors/${floorId}/notes`, { content })
  return res.data
}
