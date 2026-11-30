"use client"

import { useEffect, useState } from "react"
import { message } from "antd"
import type { CoApplicantResponse, KYCStatus } from "@/types/customer"
import { createCoApplicant, deleteCoApplicant, updateCoApplicant } from "@/services/admin/coapplicant"
import { promoteCoApplicantToPrimary } from "@/services/admin/sales"

type Draft = Omit<CoApplicantResponse, "coapplicant_id" | "customer_id"> & { coapplicant_id?: number }
const emptyDraft = (): Draft => ({ full_name: "", pan: "", phone: "", email: "", address: "", kyc_status: "PENDING" })

export default function CoApplicantCard({ coApplicants, customerId, saleId, onUpdated }: { coApplicants: CoApplicantResponse[]; customerId: number; saleId?: number; onUpdated?: () => void | Promise<void> }) {
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [drafts, setDrafts] = useState<Draft[]>(coApplicants)
  useEffect(() => setDrafts(coApplicants), [coApplicants])

  const save = async () => {
    setSaving(true)
    try {
      await Promise.all(drafts.filter(draft => draft.full_name.trim()).map(draft => draft.coapplicant_id
        ? updateCoApplicant(draft.coapplicant_id, { full_name: draft.full_name, pan: draft.pan?.toUpperCase(), phone: draft.phone, email: draft.email, address: draft.address, kyc_status: draft.kyc_status })
        : createCoApplicant({ customer_id: customerId, full_name: draft.full_name, pan: draft.pan?.toUpperCase(), phone: draft.phone, email: draft.email, address: draft.address })))
      await onUpdated?.(); setEditing(false); message.success("Co-applicants updated")
    } catch { message.error("Could not update co-applicants") } finally { setSaving(false) }
  }
  const makePrimary = async (coapplicantId: number) => {
    if (!saleId || !confirm("Make this co-applicant the primary customer? The current primary customer will become a co-applicant.")) return
    setSaving(true)
    try { await promoteCoApplicantToPrimary(saleId, coapplicantId); await onUpdated?.(); setEditing(false); message.success("Co-applicant is now the primary customer") }
    catch { message.error("Could not make this co-applicant primary") } finally { setSaving(false) }
  }

  if (!coApplicants.length && !editing) return <section className="rounded-xl border border-gray-400 bg-white px-9 py-6"><div className="flex items-center justify-between"><h2 className="font-extrabold uppercase text-gray-700">Co-Applicants</h2><button onClick={() => { setDrafts([emptyDraft()]); setEditing(true) }} className="text-sm font-semibold text-blue-700">Add</button></div><p className="mt-4 text-sm italic text-gray-500">No co-applicants added.</p></section>

  return <section className="rounded-xl border border-gray-400 bg-white px-5 py-6 md:px-9"><div className="flex flex-col gap-6"><div className="flex items-center justify-between"><h2 className="font-extrabold uppercase text-gray-700">Co-Applicants</h2>{!editing && <button onClick={() => setEditing(true)} className="text-sm font-semibold text-blue-700">Edit</button>}</div>
    {editing ? <div className="space-y-5">{drafts.map((draft, index) => <div key={draft.coapplicant_id ?? `new-${index}`} className="grid grid-cols-1 gap-3 rounded-lg border bg-gray-50 p-4 md:grid-cols-3">{(["full_name", "pan", "phone", "email", "address"] as const).map(key => <label key={key} className="text-xs font-semibold uppercase text-gray-500">{key.replace("_", " ")}<input value={String(draft[key] ?? "")} onChange={event => setDrafts(current => current.map((item, itemIndex) => itemIndex === index ? { ...item, [key]: key === "pan" ? event.target.value.toUpperCase() : event.target.value } : item))} className="mt-1 h-9 w-full rounded border bg-white px-2 text-sm font-normal normal-case text-black" /></label>)}<label className="text-xs font-semibold uppercase text-gray-500">KYC status<select value={draft.kyc_status} onChange={event => setDrafts(current => current.map((item, itemIndex) => itemIndex === index ? { ...item, kyc_status: event.target.value as KYCStatus } : item))} className="mt-1 h-9 w-full rounded border bg-white px-2 text-sm font-normal"><option value="PENDING">Pending</option><option value="DONE">Done</option></select></label><div className="flex flex-wrap gap-3 md:col-span-3">{draft.coapplicant_id && saleId && <button onClick={() => void makePrimary(draft.coapplicant_id!)} disabled={saving} className="text-sm font-semibold text-green-700">Make primary customer</button>}<button onClick={async () => { if (draft.coapplicant_id && !confirm("Delete this co-applicant?")) return; if (draft.coapplicant_id) await deleteCoApplicant(draft.coapplicant_id); setDrafts(current => current.filter((_, itemIndex) => itemIndex !== index)) }} className="text-sm font-semibold text-red-600">Delete</button></div></div>)}<button onClick={() => setDrafts(current => [...current, emptyDraft()])} className="text-sm font-semibold text-blue-700">+ Add another co-applicant</button><div className="flex justify-end gap-2"><button onClick={() => { setDrafts(coApplicants); setEditing(false) }} className="rounded-lg border px-4 py-2">Cancel</button><button onClick={save} disabled={saving} className="rounded-lg bg-black px-4 py-2 font-semibold text-white disabled:opacity-50">{saving ? "Saving…" : "Save"}</button></div></div> : <div className="space-y-6">{coApplicants.map((coapplicant, index) => <div key={coapplicant.coapplicant_id} className="border-b pb-5 last:border-0"><div className="mb-3 flex flex-wrap items-center justify-between gap-3"><h3 className="font-bold">Co-Applicant {index + 1}</h3>{saleId && <button onClick={() => void makePrimary(coapplicant.coapplicant_id)} disabled={saving} className="rounded-lg border border-green-700 px-3 py-1.5 text-sm font-semibold text-green-800 disabled:opacity-50">Make primary customer</button>}</div><div className="grid grid-cols-2 gap-4 md:grid-cols-3">{[["Name", coapplicant.full_name], ["PAN", coapplicant.pan], ["Phone", coapplicant.phone], ["Email", coapplicant.email], ["Address", coapplicant.address], ["KYC Status", coapplicant.kyc_status]].map(([label, value]) => <div key={label}><p className="text-sm text-gray-600">{label}</p><p className="font-bold">{value || "N/A"}</p></div>)}</div></div>)}</div>}
  </div></section>
}
