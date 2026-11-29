"use client"

import { useEffect, useState } from "react"
import { History, X } from "lucide-react"
import { getFloorHistory, type PropertyHistoryEvent } from "@/services/admin/floor"

export default function TransactionHistoryPanel({ floorId }: { floorId: number }) {
  const [open, setOpen] = useState(false)
  const [events, setEvents] = useState<PropertyHistoryEvent[]>([])
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if (!open) return
    setLoading(true)
    getFloorHistory(floorId).then(setEvents).finally(() => setLoading(false))
  }, [floorId, open])

  return <>
    <button onClick={() => setOpen(true)} className="inline-flex items-center gap-2 rounded-lg border border-gray-300 bg-white px-4 py-2 font-semibold text-gray-800 hover:bg-gray-50"><History size={17} />Transaction History</button>
    {open && <div className="fixed inset-0 z-[120] bg-black/35" onMouseDown={() => setOpen(false)}>
      <aside role="dialog" aria-modal="true" aria-label="Transaction history" onMouseDown={(event) => event.stopPropagation()} className="ml-auto flex h-full w-full max-w-xl flex-col bg-white shadow-2xl">
        <header className="flex items-center justify-between border-b p-5"><div><h2 className="text-xl font-extrabold">Transaction History</h2><p className="text-sm text-gray-500">Every recorded change to this property</p></div><button autoFocus onClick={() => setOpen(false)} className="rounded-lg p-2 hover:bg-gray-100" aria-label="Close history"><X /></button></header>
        <div className="flex-1 overflow-y-auto p-5">{loading ? <p className="text-gray-500">Loading history...</p> : events.length === 0 ? <p className="text-gray-500">No history has been recorded.</p> : <div className="space-y-3">{events.map((item) => <article key={item.id} className="rounded-xl border p-4"><div className="flex justify-between gap-3"><span className="rounded bg-amber-50 px-2 py-1 text-xs font-bold text-amber-800">{item.category}</span><time className="text-xs text-gray-400">{item.occurred_at ? new Date(item.occurred_at).toLocaleString() : "Time unavailable"}</time></div><h3 className="mt-2 font-bold">{item.change}</h3>{(item.old_value || item.new_value) && <p className="mt-1 text-sm"><span className="text-gray-500">{item.old_value || "—"}</span> → <span className="font-semibold">{item.new_value || "—"}</span></p>}<p className="mt-2 text-xs text-gray-500">Changed by {item.actor}</p>{item.detail && <p className="mt-2 text-sm text-gray-600">{item.detail}</p>}</article>)}</div>}</div>
      </aside>
    </div>}
  </>
}
