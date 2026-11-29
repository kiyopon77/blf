export interface AuditLog {
  audit_id: number
  occurred_at: string
  user_id: number | null
  user_name: string | null
  user_email: string | null
  role: string | null
  society_id: number | null
  action: string
  entity_type: string | null
  entity_id: string | null
  method: string
  path: string
  status_code: number
  outcome: string
  ip_address: string | null
  user_agent: string | null
  detail: string | null
}

export interface AuditLogPage {
  items: AuditLog[]
  total: number
}

export interface AuditLogFilters {
  search?: string
  action?: string
  entity_type?: string
  role?: string
  society_id?: number
  outcome?: string
  status_code?: number
  user_id?: number
  method?: string
  ip_address?: string
  date_from?: string
  date_to?: string
  limit?: number
  offset?: number
}
