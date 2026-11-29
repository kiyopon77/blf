// app/plot/[plotId]/components/CustomerCard.tsx
"use client"
import { useEffect, useState } from "react"
import { KYCStatus } from "@/types/customer"
import { revealCustomerIdentity, updateCustomer, updateCustomerPan } from "@/services/admin/customer"
import { message } from "antd"
const CustomerCard = ({
  kyc,
  fullName,
  pan,
  phone,
  email,
  address,
  customerId,
  canEdit = false,
  canEditPan = false,
  onUpdated,
}: {
  kyc?: KYCStatus
  fullName?: string
  pan?: string
  phone?: string
  email?: string
  address?: string
  customerId?: number
  canEdit?: boolean
  canEditPan?: boolean
  onUpdated?: () => void | Promise<void>
}) => {
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [revealed, setRevealed] = useState<{pan:string|null;aadhaar:string|null}|null>(null)
  const [form, setForm] = useState({ fullName: fullName ?? "", pan: pan ?? "", phone: phone ?? "", email: email ?? "", address: address ?? "", kyc: kyc ?? "PENDING" })
  useEffect(() => setForm({ fullName: fullName ?? "", pan: pan ?? "", phone: phone ?? "", email: email ?? "", address: address ?? "", kyc: kyc ?? "PENDING" }), [fullName, pan, phone, email, address, kyc])
  const save = async () => {
    if (!customerId) return
    setSaving(true)
    try {
      await updateCustomer(customerId, { full_name: form.fullName, phone: form.phone, email: form.email, address: form.address, kyc_status: form.kyc as KYCStatus })
      if (canEditPan && form.pan !== (pan ?? "")) await updateCustomerPan(customerId, form.pan.toUpperCase())
      await onUpdated?.(); setEditing(false); message.success("Customer updated")
    } catch { message.error("Could not update customer") } finally { setSaving(false) }
  }
  const color =
    kyc === "DONE"
      ? "text-green-500"
      : kyc === "PENDING"
        ? "text-red-500"
        : "text-gray-400"
  return (
    <div data-edit-section="customer" data-edit-label="Customer Compliance" className="bg-white px-9 py-6 rounded-xl border border-gray-400">
      <div className="flex flex-col gap-9">
        <div className="flex items-center justify-between"><span className="text-gray-700 font-extrabold">Customer Compliance</span>{canEdit && customerId && !editing && <button onClick={() => setEditing(true)} className="text-sm font-semibold text-blue-700">Edit</button>}</div>
        {editing ? <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {[{ key: "fullName", label: "Customer name", type: "text" }, { key: "pan", label: "PAN", type: "text", disabled: !canEditPan }, { key: "phone", label: "Phone", type: "text" }, { key: "email", label: "Email", type: "email" }, { key: "address", label: "Address", type: "text" }].map((item) => <label key={item.key} className="text-sm font-semibold text-gray-600">{item.label}<input type={item.type} disabled={item.disabled} value={form[item.key as keyof typeof form]} onChange={(event) => setForm((current) => ({ ...current, [item.key]: item.key === "pan" ? event.target.value.toUpperCase() : event.target.value }))} className="mt-1 h-10 w-full rounded-lg border px-3 font-normal text-black disabled:bg-gray-100" /></label>)}
          <label className="text-sm font-semibold text-gray-600">KYC status<select value={form.kyc} onChange={(event) => setForm((current) => ({ ...current, kyc: event.target.value as KYCStatus }))} className="mt-1 h-10 w-full rounded-lg border bg-white px-3 font-normal text-black"><option value="PENDING">Pending</option><option value="DONE">Done</option></select></label>
          <div className="flex justify-end gap-2 md:col-span-2"><button onClick={() => setEditing(false)} className="rounded-lg border px-4 py-2">Cancel</button><button onClick={save} disabled={saving} className="rounded-lg bg-black px-4 py-2 font-semibold text-white disabled:opacity-50">{saving ? "Saving…" : "Save"}</button></div>
        </div> : <div className="grid grid-cols-2 md:grid-cols-3 gap-6">
          <div className="flex flex-col">
            <span className="text-gray-600">Customer Name</span>
            <span className="font-bold text-lg">{fullName ?? "—"}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-gray-600">PAN</span>
            <span className="font-bold text-lg tracking-widest">{revealed?.pan ?? pan ?? "—"}</span>
            {customerId && <button onClick={async () => setRevealed(await revealCustomerIdentity(customerId))} className="mt-1 w-fit text-xs font-semibold text-blue-700">View PAN & Aadhaar</button>}
          </div>
          <div className="flex flex-col"><span className="text-gray-600">Aadhaar</span><span className="font-bold text-lg tracking-widest">{revealed?.aadhaar ?? "Masked"}</span></div>
          <div className="flex flex-col">
            <span className="text-gray-600">Phone</span>
            <span className="font-bold text-lg">{phone ?? "—"}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-gray-600">Email</span>
            <span className="font-bold text-lg break-all">{email ?? "—"}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-gray-600">Address</span>
            <span className="font-bold text-lg">{address ?? "—"}</span>
          </div>
          <div className="flex flex-col">
            <span className="text-gray-600">KYC Status</span>
            <span className={`text-xl font-bold ${color}`}>{kyc ?? "PENDING"}</span>
          </div>
        </div>}
      </div>
    </div>
  )
}
export default CustomerCard
