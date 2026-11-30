"use client"

import { useEffect, useState } from "react"
import { message } from "antd"
import { revealBrokerIdentity, updateBroker } from "@/services/admin/broker"
import { formatAadhaar, isValidAadhaar, isValidIndianPan } from "@/lib/inputFormatting"

type Props = { broker?: string; phone?: string; brokerId?: number; pan?: string; aadhaar?: string; canEdit?: boolean; onUpdated?: () => void | Promise<void> }

export default function BrokerInfoCard({ broker, phone, brokerId, pan, aadhaar, canEdit = false, onUpdated }: Props) {
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [revealed, setRevealed] = useState<{ pan: string | null; aadhaar: string | null } | null>(null)
  const [form, setForm] = useState({ name: broker ?? "", phone: phone ?? "", pan: "", aadhaar: "" })
  useEffect(() => setForm({ name: broker ?? "", phone: phone ?? "", pan: "", aadhaar: "" }), [broker, phone, pan, aadhaar])

  const save = async () => {
    if (!brokerId) return
    if (form.pan && !isValidIndianPan(form.pan)) return message.error("PAN must use the format ABCDE1234F")
    if (form.aadhaar && !isValidAadhaar(form.aadhaar)) return message.error("Aadhaar must contain 12 valid digits")
    setSaving(true)
    try {
      await updateBroker(brokerId, { broker_name: form.name, phone: form.phone, ...(form.pan ? { pan: form.pan } : {}), ...(form.aadhaar ? { aadhaar: form.aadhaar } : {}) })
      await onUpdated?.(); setEditing(false); setRevealed(null); message.success("Broker updated")
    } catch { message.error("Could not update broker") } finally { setSaving(false) }
  }

  return <div data-edit-section="broker" data-edit-label="Broker Information" className="rounded-xl border border-gray-400 bg-white px-5 py-6 md:px-9"><div className="flex flex-col gap-7"><div className="flex items-center justify-between"><span className="font-extrabold text-gray-700">Broker Information</span>{canEdit && brokerId && !editing && <button onClick={() => setEditing(true)} className="text-sm font-semibold text-blue-700">Edit</button>}</div>{editing ? <div className="grid gap-4 md:grid-cols-2"><Field label="Channel partner" value={form.name} onChange={(value) => setForm({ ...form, name: value })} /><Field label="Phone" value={form.phone} onChange={(value) => setForm({ ...form, phone: value })} /><Field label={pan ? `New PAN (current ${pan})` : "PAN"} value={form.pan} placeholder="Leave blank to keep existing" onChange={(value) => setForm({ ...form, pan: value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 10) })} /><Field label={aadhaar ? `New Aadhaar (current ${aadhaar})` : "Aadhaar"} value={form.aadhaar} placeholder="Leave blank to keep existing" onChange={(value) => setForm({ ...form, aadhaar: formatAadhaar(value) })} /><div className="flex justify-end gap-2 md:col-span-2"><button onClick={() => setEditing(false)} className="rounded-lg border px-4 py-2">Cancel</button><button onClick={save} disabled={saving} className="rounded-lg bg-black px-4 py-2 font-semibold text-white disabled:opacity-50">{saving ? "Saving..." : "Save"}</button></div></div> : <div className="grid grid-cols-2 gap-6 md:grid-cols-4"><Info label="Channel Partner" value={broker} /><Info label="Phone" value={phone} /><div><span className="block text-gray-600">PAN</span><b className="tracking-widest">{revealed?.pan ?? pan ?? "N/A"}</b>{brokerId && (pan || aadhaar) && <button onClick={async () => revealed ? setRevealed(null) : setRevealed(await revealBrokerIdentity(brokerId))} className="mt-1 block text-xs font-semibold text-blue-700">{revealed ? "Hide PAN & Aadhaar" : "View PAN & Aadhaar"}</button>}</div><Info label="Aadhaar" value={revealed?.aadhaar ? formatAadhaar(revealed.aadhaar) : aadhaar} tracking /></div>}</div></div>
}

function Field({ label, value, onChange, placeholder }: { label: string; value: string; onChange: (value: string) => void; placeholder?: string }) { return <label className="text-sm font-semibold text-gray-600">{label}<input value={value} placeholder={placeholder} onChange={(event) => onChange(event.target.value)} className="mt-1 h-10 w-full rounded-lg border px-3 font-normal text-black" /></label> }
function Info({ label, value, tracking = false }: { label: string; value?: string | null; tracking?: boolean }) { return <div><span className="block text-gray-600">{label}</span><b className={tracking ? "tracking-widest" : ""}>{value || "N/A"}</b></div> }
