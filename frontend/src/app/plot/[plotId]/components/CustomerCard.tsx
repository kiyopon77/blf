"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { message } from "antd"
import type { Customer, KYCStatus } from "@/types/customer"
import { createCustomer, getCustomers, revealCustomerIdentity, updateCustomer } from "@/services/admin/customer"
import { moveSaleCustomerToCoApplicant, updateSale } from "@/services/admin/sales"
import { formatAadhaar, isValidAadhaar, isValidIndianPan } from "@/lib/inputFormatting"

type Props = { kyc?: KYCStatus; fullName?: string; pan?: string; aadhaar?: string; phone?: string; email?: string; address?: string; customerId?: number; saleId?: number; societyId?: number; linkedSalesCount?: number; canEdit?: boolean; canEditPan?: boolean; onUpdated?: () => void | Promise<void> }

export default function CustomerCard(props: Props) {
  const { kyc, fullName, pan, aadhaar, phone, email, address, customerId, saleId, societyId, linkedSalesCount = 0, canEdit = false, canEditPan = false, onUpdated } = props
  const shared = linkedSalesCount > 1
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [menu, setMenu] = useState(false)
  const [actionMode, setActionMode] = useState<"change" | "move" | null>(null)
  const [customers, setCustomers] = useState<Customer[]>([])
  const [replacementId, setReplacementId] = useState("")
  const [freshName, setFreshName] = useState("")
  const [sensitiveField, setSensitiveField] = useState<"pan" | "aadhaar" | null>(null)
  const [sensitiveValue, setSensitiveValue] = useState("")
  const [revealed, setRevealed] = useState<{ pan: string | null; aadhaar: string | null } | null>(null)
  const [form, setForm] = useState({ fullName: fullName ?? "", phone: phone ?? "", email: email ?? "", address: address ?? "", kyc: kyc ?? "PENDING" })
  useEffect(() => setForm({ fullName: fullName ?? "", phone: phone ?? "", email: email ?? "", address: address ?? "", kyc: kyc ?? "PENDING" }), [fullName, phone, email, address, kyc])

  const beginAction = async (mode: "change" | "move") => {
    if (!societyId) return
    setActionMode(mode); setMenu(false); setReplacementId(""); setFreshName("")
    setCustomers((await getCustomers(societyId)).filter(item => item.customer_id !== customerId))
  }
  const applyCustomerAction = async () => {
    if (!saleId || !societyId || !actionMode) return
    setSaving(true)
    try {
      let nextId = Number(replacementId)
      if (!nextId && freshName.trim()) nextId = (await createCustomer({ society_id: societyId, full_name: freshName.trim() })).customer_id
      if (!nextId) throw new Error("Select or create a customer")
      if (actionMode === "move") await moveSaleCustomerToCoApplicant(saleId, nextId)
      else await updateSale(saleId, { customer_id: nextId })
      await onUpdated?.(); setActionMode(null)
      message.success(actionMode === "move" ? "Current customer moved to co-applicant" : "Primary customer changed")
    } catch { message.error("Could not complete the customer change") } finally { setSaving(false) }
  }
  const saveRecord = async () => {
    if (!customerId) return
    setSaving(true)
    try { await updateCustomer(customerId, { full_name: form.fullName, phone: form.phone || null, email: form.email || null, address: form.address || null, kyc_status: form.kyc as KYCStatus }); await onUpdated?.(); setEditing(false); message.success("Customer updated") }
    catch (error) { message.error(apiError(error, "Could not update customer")) } finally { setSaving(false) }
  }
  const saveSensitive = async () => {
    if (!customerId || !sensitiveField) return
    if (sensitiveField === "pan" && !isValidIndianPan(sensitiveValue)) return message.error("PAN must use the format ABCDE1234F")
    if (sensitiveField === "aadhaar" && !isValidAadhaar(sensitiveValue)) return message.error("Aadhaar must contain 12 valid digits")
    setSaving(true)
    try { await updateCustomer(customerId, { [sensitiveField]: sensitiveValue }); await onUpdated?.(); setSensitiveField(null); setSensitiveValue(""); setRevealed(null); message.success("Protected identity saved") }
    catch { message.error("Could not save the identity detail") } finally { setSaving(false) }
  }
  const field = (key: keyof typeof form, label: string, type = "text") => <label className="text-sm font-semibold text-gray-600">{label}<input type={type} value={form[key]} onChange={event => setForm(current => ({ ...current, [key]: event.target.value }))} className="mt-1 h-10 w-full rounded-lg border px-3 font-normal text-black" /></label>

  return <div className="rounded-xl border border-gray-400 bg-white px-5 py-6 md:px-9"><div className="flex flex-col gap-6">
    <div className="flex items-start justify-between gap-3"><div><h2 className="font-extrabold text-gray-700">Customer Compliance</h2>{shared && <p className="mt-1 text-xs text-amber-700">This customer is linked to another property. Edit shared data in Customers master, or use a separate action below.</p>}</div><div className="relative flex gap-3">{canEdit && customerId && !editing && !shared && <button onClick={() => setEditing(true)} className="text-sm font-semibold text-blue-700">Edit</button>}{saleId && <button aria-label="Customer actions" onClick={() => setMenu(value => !value)} className="rounded border px-3 py-1 font-bold">•••</button>}{menu && <div className="absolute right-0 top-9 z-10 w-72 rounded-lg border bg-white p-2 shadow-lg"><button onClick={() => void beginAction("change")} className="w-full rounded px-3 py-2 text-left text-sm hover:bg-gray-100">Change or add customer</button><button onClick={() => void beginAction("move")} className="w-full rounded px-3 py-2 text-left text-sm hover:bg-gray-100">Move current customer to co-applicant</button><Link href="/admin/customers" className="block rounded px-3 py-2 text-sm hover:bg-gray-100">Open Customers master</Link></div>}</div></div>
    {shared && <div className="flex flex-wrap gap-2"><Link href="/admin/customers" className="rounded-lg border px-4 py-2 text-sm font-semibold">Edit in Customers master</Link><button onClick={() => void beginAction("change")} className="rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white">Change or add customer</button><button onClick={() => void beginAction("move")} className="rounded-lg border border-green-700 px-4 py-2 text-sm font-semibold text-green-800">Move to co-applicant</button></div>}
    {actionMode ? <CustomerAction mode={actionMode} customers={customers} replacementId={replacementId} freshName={freshName} saving={saving} setReplacementId={value => { setReplacementId(value); if (value) setFreshName("") }} setFreshName={value => { setFreshName(value); if (value) setReplacementId("") }} onCancel={() => setActionMode(null)} onConfirm={applyCustomerAction} /> : editing ? <div className="grid gap-4 md:grid-cols-2">{field("fullName", "Customer name")}{field("phone", "Phone")}{field("email", "Email", "email")}{field("address", "Address")}<label className="text-sm font-semibold text-gray-600">KYC status<select value={form.kyc} onChange={event => setForm(current => ({ ...current, kyc: event.target.value as KYCStatus }))} className="mt-1 h-10 w-full rounded-lg border bg-white px-3 font-normal"><option value="PENDING">Pending</option><option value="DONE">Done</option></select></label><div className="flex justify-end gap-2 md:col-span-2"><button onClick={() => setEditing(false)} className="rounded-lg border px-4 py-2">Cancel</button><button onClick={saveRecord} disabled={saving} className="rounded-lg bg-black px-4 py-2 font-semibold text-white">Save record</button></div></div> : <div className="grid grid-cols-2 gap-6 md:grid-cols-3"><Info label="Customer Name" value={fullName} /><Sensitive label="PAN" value={revealed?.pan ?? pan} onEdit={canEditPan && !shared ? () => { setSensitiveField("pan"); setSensitiveValue("") } : undefined} /><Sensitive label="Aadhaar" value={revealed?.aadhaar ? formatAadhaar(revealed.aadhaar) : aadhaar} onEdit={canEditPan && !shared ? () => { setSensitiveField("aadhaar"); setSensitiveValue("") } : undefined} /><Info label="Phone" value={phone} /><Info label="Email" value={email} /><Info label="Address" value={address} /><Info label="KYC Status" value={kyc ?? "PENDING"} />{customerId && (pan || aadhaar) && <button onClick={async () => revealed ? setRevealed(null) : setRevealed(await revealCustomerIdentity(customerId))} className="text-left text-xs font-semibold text-blue-700">{revealed ? "Hide PAN & Aadhaar" : "View PAN & Aadhaar"}</button>}</div>}
    {sensitiveField && <div className="rounded-lg border bg-gray-50 p-4"><label className="text-sm font-semibold">{sensitiveField === "pan" ? (pan ? "Edit PAN" : "Add PAN") : (aadhaar ? "Edit Aadhaar" : "Add Aadhaar")}<input autoFocus value={sensitiveValue} onChange={event => setSensitiveValue(sensitiveField === "pan" ? event.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 10) : formatAadhaar(event.target.value))} className="mt-1 h-11 w-full rounded-lg border bg-white px-3" /></label><p className="mt-1 text-xs text-gray-500">Password confirmation is required when you save.</p><div className="mt-3 flex justify-end gap-2"><button onClick={() => setSensitiveField(null)} className="rounded-lg border px-4 py-2">Cancel</button><button onClick={saveSensitive} disabled={saving} className="rounded-lg bg-black px-4 py-2 font-semibold text-white">Save</button></div></div>}
  </div></div>
}

function CustomerAction({ mode, customers, replacementId, freshName, saving, setReplacementId, setFreshName, onCancel, onConfirm }: { mode: "change" | "move"; customers: Customer[]; replacementId: string; freshName: string; saving: boolean; setReplacementId: (value: string) => void; setFreshName: (value: string) => void; onCancel: () => void; onConfirm: () => void }) { return <div className="rounded-lg border bg-gray-50 p-4"><h3 className="font-semibold">{mode === "move" ? "Move current customer to co-applicant" : "Change or add customer"}</h3><p className="mb-3 text-xs text-gray-500">{mode === "move" ? "Choose the new primary customer. The current primary will be retained as a co-applicant." : "Choose an existing customer or create a fresh primary customer. The current record is not converted."}</p><select value={replacementId} onChange={event => setReplacementId(event.target.value)} className="h-11 w-full rounded-lg border bg-white px-3"><option value="">Select existing customer</option>{customers.map(item => <option key={item.customer_id} value={item.customer_id}>{item.full_name || "Unnamed"} — {item.phone || "No phone"}</option>)}</select><div className="my-2 text-center text-xs text-gray-500">or</div><input value={freshName} onChange={event => setFreshName(event.target.value)} placeholder="Fresh customer name" className="h-11 w-full rounded-lg border px-3"/><div className="mt-3 flex justify-end gap-2"><button onClick={onCancel} className="rounded-lg border px-4 py-2">Cancel</button><button onClick={onConfirm} disabled={saving} className="rounded-lg bg-green-700 px-4 py-2 font-semibold text-white">{mode === "move" ? "Move and continue" : "Change primary"}</button></div></div> }
function Sensitive({ label, value, onEdit }: { label: string; value?: string | null; onEdit?: () => void }) { return <div><span className="block text-gray-600">{label}</span><b className="text-lg tracking-widest">{value || "N/A"}</b>{onEdit && <button onClick={onEdit} className="mt-1 block text-xs font-semibold text-blue-700">{value ? `Edit ${label}` : `Add ${label}`}</button>}</div> }
function Info({ label, value }: { label: string; value?: string | null }) { return <div><span className="block text-gray-600">{label}</span><b className="break-all text-lg">{value || "N/A"}</b></div> }
function apiError(error: unknown, fallback: string) { const detail = (error as { response?: { data?: { detail?: string | Array<{ msg?: string }> } } })?.response?.data?.detail; return typeof detail === "string" ? detail : Array.isArray(detail) && detail[0]?.msg ? detail[0].msg : fallback }
