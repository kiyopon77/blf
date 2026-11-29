"use client"

import { FormEvent, useState } from "react"
import { message } from "antd"
import { X } from "lucide-react"
import { releaseFloorHold } from "@/services/admin/floor"

export default function ReleaseHoldModal({ open, floorId, unitLabel, onClose, onReleased }: { open: boolean; floorId: number; unitLabel: string; onClose: () => void; onReleased: () => void | Promise<void> }) {
  const [note, setNote] = useState("")
  const [saving, setSaving] = useState(false)
  if (!open) return null
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (note.trim().length < 3) return message.error("Please add a short reason for releasing the hold")
    setSaving(true)
    try { await releaseFloorHold(floorId, note.trim()); message.success(`${unitLabel} is available again`); await onReleased(); setNote(""); onClose() }
    catch (error: unknown) { const detail = (error as { response?: { data?: { detail?: string } } }).response?.data?.detail; message.error(detail || "Hold could not be released") }
    finally { setSaving(false) }
  }
  return <div className="fixed inset-0 z-[110] flex items-center justify-center bg-black/40 p-4"><form onSubmit={submit} className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl"><div className="flex items-start justify-between"><div><p className="text-xs font-bold uppercase text-amber-700">Release hold</p><h2 className="mt-1 text-xl font-extrabold">Make {unitLabel} available?</h2></div><button type="button" onClick={onClose} className="rounded-lg p-2 hover:bg-gray-100"><X size={20} /></button></div><p className="mt-3 text-sm text-gray-600">The reason is required and will be kept with the HOLD history.</p><label className="mt-4 block text-sm font-bold">Release note<textarea autoFocus value={note} onChange={(event) => setNote(event.target.value)} rows={4} maxLength={1000} placeholder="Explain why this hold is being released" className="mt-1 w-full resize-none rounded-lg border p-3 font-normal" required /></label><div className="mt-5 flex justify-end gap-2"><button type="button" onClick={onClose} className="rounded-lg border px-4 py-2 font-semibold">Cancel</button><button disabled={saving} className="rounded-lg bg-black px-4 py-2 font-semibold text-white disabled:opacity-50">{saving ? "Releasing..." : "Release to Available"}</button></div></form></div>
}
