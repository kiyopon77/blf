"use client"

import { useState } from "react"
import { revealBrokerIdentity } from "@/services/admin/broker"
import { formatAadhaar } from "@/lib/inputFormatting"

type Props = { broker?: string; phone?: string; brokerId?: number; pan?: string; aadhaar?: string; canEdit?: boolean }

export default function BrokerInfoCard({ broker, phone, brokerId, pan, aadhaar, canEdit = false }: Props) {
  const [showEditHelp, setShowEditHelp] = useState(false)
  const [revealed, setRevealed] = useState<{ pan: string | null; aadhaar: string | null } | null>(null)
  const masterUrl = brokerId ? `/admin/brokers?brokerId=${brokerId}` : "/admin/brokers"
  return <div className="rounded-xl border border-gray-400 bg-white px-5 py-6 md:px-9"><div className="flex flex-col gap-6"><div className="flex flex-wrap items-start justify-between gap-2"><div><h2 className="font-extrabold text-gray-700">Broker Information</h2><p className="text-xs text-gray-500">The broker assigned to this sale cannot be changed here.</p></div>{canEdit && brokerId && <button onClick={() => setShowEditHelp(value => !value)} className="text-sm font-semibold text-blue-700">Edit</button>}</div>{showEditHelp && <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-blue-200 bg-blue-50 p-4 text-sm text-blue-950"><p>To change this broker’s shared information, use the Brokers master record.</p><a href={masterUrl} target="_blank" rel="noopener noreferrer" className="rounded-lg bg-blue-700 px-4 py-2 font-semibold text-white">Open highlighted broker in master</a></div>}<div className="grid grid-cols-2 gap-6 md:grid-cols-4"><Info label="Channel Partner" value={broker} /><Info label="Phone" value={phone} /><div><span className="block text-gray-600">PAN</span><b className="tracking-widest">{revealed?.pan ?? pan ?? "N/A"}</b>{brokerId && (pan || aadhaar) && <button onClick={async () => revealed ? setRevealed(null) : setRevealed(await revealBrokerIdentity(brokerId))} className="mt-1 block text-xs font-semibold text-blue-700">{revealed ? "Hide PAN & Aadhaar" : "View PAN & Aadhaar"}</button>}</div><Info label="Aadhaar" value={revealed?.aadhaar ? formatAadhaar(revealed.aadhaar) : aadhaar} tracking /></div></div></div>
}

function Info({ label, value, tracking = false }: { label: string; value?: string | null; tracking?: boolean }) { return <div><span className="block text-gray-600">{label}</span><b className={tracking ? "tracking-widest" : ""}>{value || "N/A"}</b></div> }
