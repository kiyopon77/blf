"use client"

import { useEffect, useState } from "react"
import { getFloorLogs } from "@/services/admin/floor"
import type { FloorLog } from "@/types/floor"
import { getSalePayments } from "@/services/admin/sales"
import type { Payment } from "@/types/payment"

export type FloorItem = {
  floor: number
  floor_id: number
  status: "available" | "sold" | "hold" | "cancelled" | "investor_unit"
  active_sale_id: number | null
  sale_status?: string | null
  sale_value?: number | null
  broker_name?: string | null
  last_changed_by?: string | null
  last_changed_at?: string | null
  hold_customer_name?: string | null
  active_hold_id?: number | null
}

export type TooltipState = { floor: FloorItem; plotCode: string; x: number; y: number }

const labels: Record<FloorItem["status"], string> = {
  available: "Available",
  sold: "Sold",
  hold: "Hold",
  cancelled: "Cancelled",
  investor_unit: "Investor Unit",
}

type Props = {
  data: TooltipState
  onMouseEnter: () => void
  onMouseLeave: () => void
  onStatusChange: (floorId: number, status: string) => void
}

export default function PlotTooltip({ data, onMouseEnter, onMouseLeave, onStatusChange }: Props) {
  const { floor, plotCode } = data
  const [logs, setLogs] = useState<FloorLog[]>([])
  const [logsLoading, setLogsLoading] = useState(true)
  const [payments, setPayments] = useState<Payment[]>([])
  void onStatusChange

  useEffect(() => {
    let active = true
    setLogsLoading(true)
    getFloorLogs(floor.floor_id)
      .then((rows) => { if (active) setLogs(rows) })
      .catch(() => { if (active) setLogs([]) })
      .finally(() => { if (active) setLogsLoading(false) })
    return () => { active = false }
  }, [floor.floor_id])

  useEffect(() => {
    if (!floor.active_sale_id) { setPayments([]); return }
    getSalePayments(floor.active_sale_id).then(setPayments).catch(() => setPayments([]))
  }, [floor.active_sale_id])

  return (
    <div
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
      className="fixed z-50 w-80 rounded-xl border border-gray-200 bg-white p-4 shadow-2xl"
      style={{ left: Math.min(data.x, window.innerWidth - 340), top: data.y }}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="font-bold">{plotCode}-F{floor.floor}</div>
          <div className="text-sm text-gray-500">{labels[floor.status]}</div>
        </div>
      </div>

      {floor.hold_customer_name && (
        <div className="mt-3 rounded-lg bg-yellow-50 p-3 text-sm">
          <div><b>Customer:</b> {floor.hold_customer_name}</div>
          <div><b>Broker:</b> {floor.broker_name || "Direct Sale"}</div>
        </div>
      )}

      <div className="mt-3 border-t border-gray-200 pt-3">
        {payments.length > 0 && <><p className="text-xs font-bold uppercase tracking-wide text-gray-500">Current milestone</p><div className="mt-2 flex snap-x gap-1.5 overflow-x-auto pb-1">{payments.map((payment, index) => { const current = payments.findIndex((item) => item.status !== "DONE"); const done = payment.status === "DONE"; const pending = index === current; return <div key={payment.payment_id} className={`flex h-14 min-w-24 flex-1 snap-start flex-col items-center justify-center rounded-md border px-2 text-center text-[10px] ${done ? "border-green-200 bg-green-50 text-green-800" : pending ? "border-amber-400 bg-amber-100 text-amber-900 ring-1 ring-amber-300" : "border-gray-200 bg-gray-100 text-gray-400"}`}><b className="whitespace-nowrap">{payment.milestone.replaceAll("_", " ")}</b>{(done || pending) && <span className="mt-0.5 font-bold">{done ? "DONE" : "PENDING"}</span>}</div> })}</div></>}
        <p className="text-xs font-bold uppercase tracking-wide text-gray-500">Status history</p>
        {logsLoading ? <p className="mt-2 text-xs text-gray-400">Loading history...</p> : logs.length === 0 ? <p className="mt-2 text-xs text-gray-400">No previous status changes.</p> : <div className="mt-2 max-h-40 space-y-2 overflow-y-auto">
          {logs.slice(0, 2).map((log) => <div key={log.log_id} className="rounded bg-gray-50 px-2 py-1.5 text-[11px]">
            <p className="font-semibold text-gray-800">{log.old_status || "Initial"} to {log.new_status || "Updated"}</p>
            <p className="mt-0.5 text-gray-500">By {log.changed_by_name || `User ${log.changed_by}`}</p>
            {log.note && <p className="mt-1 text-gray-600">Note: {log.note}</p>}
            <p className="text-gray-400">{new Date(log.changed_at).toLocaleString()}</p>
          </div>)}
        </div>}
        {logs.length > 0 && <p className="mt-2 text-[10px] text-gray-400">Open the property page for full transaction history.</p>}
      </div>

      <p className="mt-3 text-xs text-gray-400">Click the unit to manage its hold or sale.</p>
    </div>
  )
}
