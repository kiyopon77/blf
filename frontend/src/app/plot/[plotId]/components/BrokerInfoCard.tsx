"use client"

import Link from "next/link"
import { useEffect, useState } from "react"
import { message } from "antd"
import { getBrokers, revealBrokerIdentity } from "@/services/admin/broker"
import { updateSale } from "@/services/admin/sales"
import type { Broker } from "@/types/broker"
import { formatAadhaar } from "@/lib/inputFormatting"

type Props = { broker?: string; phone?: string; brokerId?: number; saleId?: number; societyId?: number; pan?: string; aadhaar?: string; canEdit?: boolean; onUpdated?: () => void | Promise<void> }

export default function BrokerInfoCard({ broker, phone, brokerId, saleId, societyId, pan, aadhaar, canEdit = false, onUpdated }: Props) {
  const [changing, setChanging] = useState(false)
  const [saving, setSaving] = useState(false)
  const [brokers, setBrokers] = useState<Broker[]>([])
  const [selected, setSelected] = useState(brokerId ? String(brokerId) : "")
  const [revealed, setRevealed] = useState<{ pan: string | null; aadhaar: string | null } | null>(null)
  useEffect(() => setSelected(brokerId ? String(brokerId) : ""), [brokerId])
  const begin = async () => { if (!societyId) return; setBrokers(await getBrokers(societyId)); setChanging(true) }
  const save = async () => { if (!saleId || !selected) return; setSaving(true); try { await updateSale(saleId, { broker_id: Number(selected) }); await onUpdated?.(); setChanging(false); message.success("Broker changed for this property only") } catch { message.error("Could not change the broker assignment") } finally { setSaving(false) } }

  return <div className="rounded-xl border border-gray-400 bg-white px-5 py-6 md:px-9"><div className="flex flex-col gap-6"><div className="flex flex-wrap items-center justify-between gap-2"><div><h2 className="font-extrabold text-gray-700">Broker Information</h2><p className="text-xs text-gray-500">Changing the broker here changes this sale only. Edit shared broker details from the Brokers master page.</p></div>{canEdit && saleId && !changing && <button onClick={begin} className="text-sm font-semibold text-blue-700">Change broker</button>}</div>{changing ? <div><label className="text-sm font-semibold">Broker for this sale<select value={selected} onChange={(event) => setSelected(event.target.value)} className="mt-1 h-11 w-full rounded-lg border bg-white px-3 font-normal"><option value="">Select broker</option>{brokers.map((item) => <option key={item.broker_id} value={item.broker_id}>{item.broker_name} — {item.phone || item.company_name || "No contact"}</option>)}</select></label><div className="mt-3 flex items-center justify-between"><Link href="/admin/brokers" className="text-xs font-semibold text-blue-700">Open Brokers master page</Link><div className="flex gap-2"><button onClick={() => setChanging(false)} className="rounded-lg border px-4 py-2">Cancel</button><button onClick={save} disabled={saving || !selected} className="rounded-lg bg-black px-4 py-2 font-semibold text-white disabled:opacity-50">{saving ? "Saving..." : "Save assignment"}</button></div></div></div> : <div className="grid grid-cols-2 gap-6 md:grid-cols-4"><Info label="Channel Partner" value={broker} /><Info label="Phone" value={phone} /><div><span className="block text-gray-600">PAN</span><b className="tracking-widest">{revealed?.pan ?? pan ?? "N/A"}</b>{brokerId && (pan || aadhaar) && <button onClick={async () => revealed ? setRevealed(null) : setRevealed(await revealBrokerIdentity(brokerId))} className="mt-1 block text-xs font-semibold text-blue-700">{revealed ? "Hide PAN & Aadhaar" : "View PAN & Aadhaar"}</button>}</div><Info label="Aadhaar" value={revealed?.aadhaar ? formatAadhaar(revealed.aadhaar) : aadhaar} tracking /></div>}</div></div>
}

function Info({ label, value, tracking = false }: { label: string; value?: string | null; tracking?: boolean }) { return <div><span className="block text-gray-600">{label}</span><b className={tracking ? "tracking-widest" : ""}>{value || "N/A"}</b></div> }
