"use client"

import { useEffect, useState } from "react"
import { message } from "antd"
import type { KYCStatus } from "@/types/customer"
import { revealCustomerIdentity, updateCustomer } from "@/services/admin/customer"
import { formatAadhaar, isValidAadhaar, isValidIndianPan } from "@/lib/inputFormatting"

type Props = { kyc?: KYCStatus; fullName?: string; pan?: string; aadhaar?: string; phone?: string; email?: string; address?: string; customerId?: number; canEdit?: boolean; canEditPan?: boolean; onUpdated?: () => void | Promise<void> }

export default function CustomerCard({ kyc, fullName, pan, aadhaar, phone, email, address, customerId, canEdit = false, canEditPan = false, onUpdated }: Props) {
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [revealed, setRevealed] = useState<{ pan: string | null; aadhaar: string | null } | null>(null)
  const [form, setForm] = useState({ fullName: fullName ?? "", pan: "", aadhaar: "", phone: phone ?? "", email: email ?? "", address: address ?? "", kyc: kyc ?? "PENDING" })
  useEffect(() => setForm({ fullName: fullName ?? "", pan: "", aadhaar: "", phone: phone ?? "", email: email ?? "", address: address ?? "", kyc: kyc ?? "PENDING" }), [fullName, pan, aadhaar, phone, email, address, kyc])

  const save = async () => {
    if (!customerId) return
    if (form.pan && !isValidIndianPan(form.pan)) return message.error("PAN must use the format ABCDE1234F")
    if (form.aadhaar && !isValidAadhaar(form.aadhaar)) return message.error("Aadhaar must contain 12 valid digits")
    setSaving(true)
    try {
      await updateCustomer(customerId, { full_name: form.fullName, phone: form.phone, email: form.email, address: form.address, kyc_status: form.kyc as KYCStatus, ...(form.pan ? { pan: form.pan } : {}), ...(form.aadhaar ? { aadhaar: form.aadhaar } : {}) })
      await onUpdated?.(); setEditing(false); setRevealed(null); message.success("Customer updated")
    } catch { message.error("Could not update customer") } finally { setSaving(false) }
  }

  const field = (key: keyof typeof form, label: string, type = "text", disabled = false) => <label className="text-sm font-semibold text-gray-600">{label}<input type={type} disabled={disabled} value={form[key]} placeholder={key === "pan" || key === "aadhaar" ? "Leave blank to keep existing" : undefined} onChange={(event) => setForm((current) => ({ ...current, [key]: key === "pan" ? event.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 10) : key === "aadhaar" ? formatAadhaar(event.target.value) : event.target.value }))} className="mt-1 h-10 w-full rounded-lg border px-3 font-normal text-black disabled:bg-gray-100" /></label>
  const color = kyc === "DONE" ? "text-green-600" : "text-red-500"

  return <div data-edit-section="customer" data-edit-label="Customer Compliance" className="rounded-xl border border-gray-400 bg-white px-5 py-6 md:px-9"><div className="flex flex-col gap-7">
    <div className="flex items-center justify-between"><span className="font-extrabold text-gray-700">Customer Compliance</span>{canEdit && customerId && !editing && <button onClick={() => setEditing(true)} className="text-sm font-semibold text-blue-700">Edit</button>}</div>
    {editing ? <div className="grid gap-4 md:grid-cols-2">{field("fullName", "Customer name")}{field("pan", pan ? `New PAN (current ${pan})` : "PAN", "text", !canEditPan)}{field("aadhaar", aadhaar ? `New Aadhaar (current ${aadhaar})` : "Aadhaar", "text", !canEditPan)}{field("phone", "Phone")}{field("email", "Email", "email")}{field("address", "Address")}<label className="text-sm font-semibold text-gray-600">KYC status<select value={form.kyc} onChange={(event) => setForm((current) => ({ ...current, kyc: event.target.value as KYCStatus }))} className="mt-1 h-10 w-full rounded-lg border bg-white px-3 font-normal text-black"><option value="PENDING">Pending</option><option value="DONE">Done</option></select></label><div className="flex justify-end gap-2 md:col-span-2"><button onClick={() => setEditing(false)} className="rounded-lg border px-4 py-2">Cancel</button><button onClick={save} disabled={saving} className="rounded-lg bg-black px-4 py-2 font-semibold text-white disabled:opacity-50">{saving ? "Saving..." : "Save"}</button></div></div> : <div className="grid grid-cols-2 gap-6 md:grid-cols-3">
      <Info label="Customer Name" value={fullName} /><div><span className="block text-gray-600">PAN</span><b className="text-lg tracking-widest">{revealed?.pan ?? pan ?? "N/A"}</b>{customerId && (pan || aadhaar) && <button onClick={async () => revealed ? setRevealed(null) : setRevealed(await revealCustomerIdentity(customerId))} className="mt-1 block text-xs font-semibold text-blue-700">{revealed ? "Hide PAN & Aadhaar" : "View PAN & Aadhaar"}</button>}</div><Info label="Aadhaar" value={revealed?.aadhaar ? formatAadhaar(revealed.aadhaar) : aadhaar} tracking /><Info label="Phone" value={phone} /><Info label="Email" value={email} /><Info label="Address" value={address} /><div><span className="block text-gray-600">KYC Status</span><b className={`text-xl ${color}`}>{kyc ?? "PENDING"}</b></div>
    </div>}
  </div></div>
}

function Info({ label, value, tracking = false }: { label: string; value?: string | null; tracking?: boolean }) { return <div><span className="block text-gray-600">{label}</span><b className={`break-all text-lg ${tracking ? "tracking-widest" : ""}`}>{value || "N/A"}</b></div> }
