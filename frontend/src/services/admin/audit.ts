import api from "@/lib/api"
import type { AuditLogFilters, AuditLogPage } from "@/types/audit"

export const getAuditLogs = async (filters: AuditLogFilters): Promise<AuditLogPage> => {
  const { data } = await api.get<AuditLogPage>("/audit-logs", { params: filters })
  return data
}
