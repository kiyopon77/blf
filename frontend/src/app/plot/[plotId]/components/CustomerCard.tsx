"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { message } from "antd"
import type { Customer, KYCStatus } from "@/types/customer"
import { createCustomer, getCustomers, revealCustomerIdentity, updateCustomer } from "@/services/admin/customer"
import { moveSaleCustomerToCoApplicant, updateSale } from "@/services/admin/sales"
import { formatAadhaar, isValidAadhaar, isValidIndianPan } from "@/lib/inputFormatting"

type Props = { kyc?: KYCStatus; fullName?: string; pan?: string; aadhaar?: string; phone?: string; email?: string; address?: string; customerId?: number; saleId?: number; societyId?: number; linkedSalesCount?: number; canEdit?: boolean; canEditPan?: boolean; onUpdated?: () => void | Promise<void> }

export default function CustomerCard({ kyc, fullName, pan, aadhaar, phone, email, address, customerId, saleId, societyId, linkedSalesCount = 0, canEdit = false, canEditPan = false, onUpdated }: Props) {
  const shared = linkedSalesCount > 1
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [sensitiveField, setSensitiveField] = useState<"pan" | "aadhaar" | null>(null)
  const [sensitiveValue, setSensitiveValue] = useState("")
  const [revealed, setRevealed] = useState<{ pan: string | null; aadhaar: string | null } | null>(null)
  const [menu, setMenu] = useState(false)
  const [reassigning, setReassigning] = useState(false)
  const [customers, setCustomers] = useState<Customer[]>([])
  const [replacementId, setReplacementId] = useState("")
  const [freshName, setFreshName] = useState("")
  const [form, setForm] = useState({ fullName: fullName ?? "", phone: phone ?? "", email: email ?? "", address: address ?? "", kyc: kyc ?? "PENDING" })
  useEffect(() => setForm({ fullName: fullName ?? "", phone: phone ?? "", email: email ?? "", address: address ?? "", kyc: kyc ?? "PENDING" }), [fullName, phone, email, address, kyc])

  const save = async () => {
    if (!customerId) return
    setSaving(true)
    try { await updateCustomer(customerId, { full_name: form.fullName, phone: form.phone || null, email: form.email || null, address: form.address || null, kyc_status: form.kyc as KYCStatus }); await onUpdated?.(); setEditing(false); message.success("Customer updated") }
    catch { message.error("Could not update customer") } finally { setSaving(false) }
  }
  const saveSensitive = async () => {
    if (!customerId || !sensitiveField) return
    if (sensitiveField === "pan" && !isValidIndianPan(sensitiveValue)) return message.error("PAN must use the format ABCDE1234F")
    if (sensitiveField === "aadhaar" && !isValidAadhaar(sensitiveValue)) return message.error("Aadhaar must contain 12 valid digits")
    setSaving(true)
    try { await updateCustomer(customerId, { [sensitiveField]: sensitiveValue }); await onUpdated?.(); setSensitiveField(null); setSensitiveValue(""); setRevealed(null); message.success(`${sensitiveField === "pan" ? "PAN" : "Aadhaar"} saved`) }
    catch { message.error("Could not save the identity detail") } finally { setSaving(false) }
  }
  const beginReassign = async () => { if (!societyId) return; setCustomers((await getCustomers(societyId)).filter(item => item.customer_id !== customerId)); setReassigning(true); setMenu(false) }
  const changeCustomer = async (moveOld: boolean) => {
    if (!saleId || !societyId) return
    setSaving(true)
    try {
      let nextId = Number(replacementId)
      if (!nextId && freshName.trim()) nextId = (await createCustomer({ society_id: societyId, full_name: freshName.trim() })).customer_id
      if (!nextId) throw new Error("Choose or create a customer")
      if (moveOld) await moveSaleCustomerToCoApplicant(saleId, nextId); else await updateSale(saleId, { customer_id: nextId })
      await onUpdated?.(); setReassigning(false); message.success(moveOld ? "Primary customer changed; previous customer added as co-applicant" : "Customer changed for this sale")
    } catch { message.error("Could not change the customer") } finally { setSaving(false) }
  }
  const field = (key: keyof typeof form, label: string, type = "text") => <label className="text-sm font-semibold text-gray-600">{label}<input type={type} value={form[key]} onChange={event => setForm(current => ({ ...current, [key]: event.target.value }))} className="mt-1 h-10 w-full rounded-lg border px-3 font-normal text-black" /></label>
  const color = kyc === "DONE" ? "text-green-600" : "text-red-500"

  return <div className="rounded-xl border border-gray-400 bg-white px-5 py-6 md:px-9"><div className="flex flex-col gap-7">
    <div className="flex items-start justify-between gap-3"><div><span className="font-extrabold text-gray-700">Customer Compliance</span>{shared && <p className="mt-1 text-xs text-amber-700">This customer is linked to another property. Shared information is protected here; use Customers master or assign a fresh customer to this sale.</p>}</div><div className="relative flex gap-3">{canEdit && customerId && !editing && !shared && <button onClick={() => setEditing(true)} className="text-sm font-semibold text-blue-700">Edit</button>}{saleId && <button aria-label="Customer actions" onClick={() => setMenu(value => !value)} className="rounded border px-3 py-1 font-bold">•••</button>}{menu && <div className="absolute right-0 top-9 z-10 w-64 rounded-lg border bg-white p-2 shadow-lg"><button onClick={beginReassign} className="w-full rounded px-3 py-2 text-left text-sm hover:bg-gray-100">Change customer / move to co-applicant</button><Link href="/admin/customers" className="block rounded px-3 py-2 text-sm hover:bg-gray-100">Open Customers master</Link></div>}</div></div>
    {shared && <div className="flex flex-wrap gap-2"><Link href="/admin/customers" className="rounded-lg border px-4 py-2 text-sm font-semibold">Edit in Customers master</Link><button onClick={beginReassign} className="rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white">Use another or fresh customer</button></div>}
    {reassigning ? <div className="rounded-lg border bg-gray-50 p-4"><p className="mb-3 text-sm font-semibold">Choose an existing customer or create a fresh one</p><select value={replacementId} onChange={event => { setReplacementId(event.target.value); if (event.target.value) setFreshName("") }} className="h-11 w-full rounded-lg border bg-white px-3"><option value="">Select existing customer</option>{customers.map(item => <option key={item.customer_id} value={item.customer_id}>{item.full_name || "Unnamed"} — {item.phone || "No phone"}</option>)}</select><div className="my-2 text-center text-xs text-gray-500">or</div><input value={freshName} onChange={event => { setFreshName(event.target.value); if (event.target.value) setReplacementId("") }} placeholder="Fresh customer name" className="h-11 w-full rounded-lg border px-3"/><div className="mt-3 flex flex-wrap justify-end gap-2"><button onClick={() => setReassigning(false)} className="rounded-lg border px-4 py-2">Cancel</button><button onClick={() => void changeCustomer(false)} disabled={saving} className="rounded-lg border border-green-700 px-4 py-2 font-semibold text-green-800">Change only</button><button onClick={() => void changeCustomer(true)} disabled={saving} className="rounded-lg bg-green-700 px-4 py-2 font-semibold text-white">Move current to co-applicant</button></div></div> : editing ? <div className="grid gap-4 md:grid-cols-2">{field("fullName", "Customer name")}{field("phone", "Phone")}{field("email", "Email", "email")}{field("address", "Address")}<label className="text-sm font-semibold text-gray-600">KYC status<select value={form.kyc} onChange={event => setForm(current => ({ ...current, kyc: event.target.value as KYCStatus }))} className="mt-1 h-10 w-full rounded-lg border bg-white px-3 font-normal text-black"><option value="PENDING">Pending</option><option value="DONE">Done</option></select></label><div className="flex justify-end gap-2 md:col-span-2"><button onClick={() => setEditing(false)} className="rounded-lg border px-4 py-2">Cancel</button><button onClick={save} disabled={saving} className="rounded-lg bg-black px-4 py-2 font-semibold text-white">Save record</button></div></div> : <div className="grid grid-cols-2 gap-6 md:grid-cols-3"><Info label="Customer Name" value={fullName} /><Sensitive label="PAN" value={revealed?.pan ?? pan} onEdit={canEditPan && !shared ? () => { setSensitiveField("pan"); setSensitiveValue("") } : undefined} /><Sensitive label="Aadhaar" value={revealed?.aadhaar ? formatAadhaar(revealed.aadhaar) : aadhaar} onEdit={canEditPan && !shared ? () => { setSensitiveField("aadhaar"); setSensitiveValue("") } : undefined} /><Info label="Phone" value={phone} /><Info label="Email" value={email} /><Info label="Address" value={address} /><div><span className="block text-gray-600">KYC Status</span><b className={`text-xl ${color}`}>{kyc ?? "PENDING"}</b></div>{customerId && (pan || aadhaar) && <button onClick={async () => revealed ? setRevealed(null) : setRevealed(await revealCustomerIdentity(customerId))} className="text-left text-xs font-semibold text-blue-700">{revealed ? "Hide PAN & Aadhaar" : "View PAN & Aadhaar"}</button>}</div>}
    {sensitiveField && <div className="rounded-lg border bg-gray-50 p-4"><label className="text-sm font-semibold">{pan || aadhaar ? "Edit" : "Add"} {sensitiveField === "pan" ? "PAN" : "Aadhaar"}<input autoFocus value={sensitiveValue} onChange={event => setSensitiveValue(sensitiveField === "pan" ? event.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 10) : formatAadhaar(event.target.value))} className="mt-1 h-11 w-full rounded-lg border bg-white px-3" /></label><p className="mt-1 text-xs text-gray-500">Password confirmation is required when you save.</p><div className="mt-3 flex justify-end gap-2"><button onClick={() => setSensitiveField(null)} className="rounded-lg border px-4 py-2">Cancel</button><button onClick={saveSensitive} disabled={saving} className="rounded-lg bg-black px-4 py-2 font-semibold text-white">Save {sensitiveField === "pan" ? "PAN" : "Aadhaar"}</button></div></div>}
  </div></div>
}

function Sensitive({ label, value, onEdit }: { label: string; value?: string | null; onEdit?: () => void }) { return <div><span className="block text-gray-600">{label}</span><b className="text-lg tracking-widest">{value || "N/A"}</b>{onEdit && <button onClick={onEdit} className="mt-1 block text-xs font-semibold text-blue-700">{value ? `Edit ${label}` : `Add ${label}`}</button>}</div> }
function Info({ label, value }: { label: string; value?: string | null }) { return <div><span className="block text-gray-600">{label}</span><b className="break-all text-lg">{value || "N/A"}</b></div> }
