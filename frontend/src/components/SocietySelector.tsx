"use client"

import { Building2 } from "lucide-react"
import { useAuth } from "@/context/AuthContext"

export default function SocietySelector({ compact = false }: { compact?: boolean }) {
  const { society, societies, setSociety } = useAuth()
  return <label className={`flex items-center gap-2 ${compact ? "text-xs" : "text-sm"}`}>
    <Building2 size={compact ? 15 : 18} className="shrink-0 text-gray-500" />
    <span className="font-semibold text-gray-700">Society</span>
    <select value={society ?? ""} onChange={(event) => setSociety(Number(event.target.value))} className={`${compact ? "h-9" : "h-10"} min-w-52 rounded-lg border border-gray-300 bg-white px-3 font-medium text-gray-900 outline-none focus:border-[#D4A22A] focus:ring-2 focus:ring-[#D4A22A]/20`}>
      <option value="" disabled>Select society</option>
      {societies.map((item) => <option key={item.society_id} value={item.society_id}>{item.society_name || `Society ${item.society_id}`}</option>)}
    </select>
  </label>
}
