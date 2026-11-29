"use client"

import { useEffect, useMemo, useState } from "react"
import { message } from "antd"
import { X } from "lucide-react"
import { useAuth } from "@/context/AuthContext"
import { createFloorHold } from "@/services/admin/floor"
import { createBroker, getBrokers } from "@/services/admin/broker"
import type { Broker } from "@/types/broker"
import { capitalizeWords } from "@/lib/inputFormatting"
import { formatAadhaar, formatPhoneDigits, isValidAadhaar, isValidEmail, isValidPan } from "@/lib/inputFormatting"

type Props = {
  open: boolean
  floorId: number
  unitLabel: string
  societyId: number
  onClose: () => void
  onCreated: () => void | Promise<void>
}

export default function HoldModal({ open, floorId, unitLabel, societyId, onClose, onCreated }: Props) {
  const { user } = useAuth()
  const [mode, setMode] = useState<"broker" | "direct">("broker")
  const [brokers, setBrokers] = useState<Broker[]>([])
  const [brokerQuery, setBrokerQuery] = useState("")
  const [debouncedBrokerQuery, setDebouncedBrokerQuery] = useState("")
  const [brokerSearchSettled, setBrokerSearchSettled] = useState(false)
  const [creatingNewBroker, setCreatingNewBroker] = useState(false)
  const [selectedBroker, setSelectedBroker] = useState<Broker | null>(null)
  const [pendingBroker, setPendingBroker] = useState<Broker | null>(null)
  const [customerName, setCustomerName] = useState("")
  const [newBroker, setNewBroker] = useState({ phone: "", company_name: "", email: "", pan: "", aadhaar: "" })
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    if (!open) return
    setMode("broker")
    setBrokerQuery("")
    setDebouncedBrokerQuery("")
    setBrokerSearchSettled(false)
    setCreatingNewBroker(false)
    setSelectedBroker(null)
    setPendingBroker(null)
    setCustomerName("")
    setNewBroker({ phone: "", company_name: "", email: "", pan: "", aadhaar: "" })
    getBrokers(societyId).then(setBrokers).catch(() => message.error("Could not load brokers"))
  }, [open, societyId])

  useEffect(() => {
    setBrokerSearchSettled(false)
    const timer = window.setTimeout(() => {
      setDebouncedBrokerQuery(brokerQuery.trim())
      setBrokerSearchSettled(true)
    }, 700)
    return () => window.clearTimeout(timer)
  }, [brokerQuery])

  const matches = useMemo(() => {
    const query = debouncedBrokerQuery.toLowerCase()
    if (!query) return brokers.slice(0, 6)
    return brokers.filter((broker) =>
      [broker.broker_name, broker.company_name, broker.phone].some((value) => value?.toLowerCase().includes(query))
    ).slice(0, 6)
  }, [debouncedBrokerQuery, brokers])

  const canOfferNewBroker = mode === "broker" && brokerSearchSettled && debouncedBrokerQuery.length >= 2 && !selectedBroker
  const isNewBroker = mode === "broker" && creatingNewBroker

  const submit = async () => {
    if (!customerName.trim()) return message.error("Customer name is required")
    if (mode === "broker" && !selectedBroker && !isNewBroker) return message.error("Select a broker or enter a new broker")
    if (isNewBroker && (!newBroker.phone.trim() || !newBroker.company_name.trim() || !newBroker.email.trim())) {
      return message.error("New broker phone, company name and company email are required")
    }
    if (isNewBroker && !isValidEmail(newBroker.email)) return message.error("Enter a valid broker email")
    if (isNewBroker && newBroker.pan && !isValidPan(newBroker.pan)) return message.error("PAN must use the format ABCDE1234F")
    if (isNewBroker && newBroker.aadhaar && !isValidAadhaar(newBroker.aadhaar)) return message.error("Aadhaar must contain 12 valid digits")

    setSaving(true)
    try {
      let brokerId: number | null = null
      if (mode === "broker") {
        if (selectedBroker) {
          brokerId = selectedBroker.broker_id
        } else {
          const created = await createBroker({
            society_id: societyId,
            user_id: user.user_id,
            broker_name: brokerQuery.trim(),
            phone: newBroker.phone.trim(),
            company_name: newBroker.company_name.trim(),
            email: newBroker.email.trim(),
            pan: newBroker.pan.replace(/\s/g, "") || null,
            aadhaar: newBroker.aadhaar.replace(/\s/g, "") || null,
            kyc_status: "PENDING",
          })
          brokerId = created.broker_id
        }
      }
      await createFloorHold(floorId, { customer_name: customerName.trim(), broker_id: brokerId })
      message.success(`${unitLabel} placed on hold`)
      await onCreated()
      onClose()
    } catch (error: unknown) {
      const response = (error as { response?: { status?: number; data?: { detail?: string } } }).response
      if (response?.status === 409) {
        await onCreated()
        return message.warning("This property was just placed on hold by another RM.")
      }
      const detail = response?.data?.detail
      message.error(detail || "Could not place this property on hold")
    } finally {
      setSaving(false)
    }
  }

  if (!open) return null

  return <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/50 p-4">
    <div className="max-h-[92vh] w-full max-w-xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
      <div className="flex items-start justify-between"><div><h2 className="text-xl font-extrabold">Mark {unitLabel} on Hold</h2><p className="mt-1 text-sm text-gray-500">Enter only the details needed to reserve this property.</p></div><button onClick={onClose} aria-label="Close" className="rounded-lg p-2 hover:bg-gray-100"><X size={20} /></button></div>

      <div className="mt-5 grid grid-cols-2 rounded-xl bg-gray-100 p-1">
        <button onClick={() => setMode("broker")} className={`rounded-lg px-4 py-2 text-sm font-bold ${mode === "broker" ? "bg-white shadow" : "text-gray-500"}`}>Broker</button>
        <button onClick={() => { setMode("direct"); setSelectedBroker(null) }} className={`rounded-lg px-4 py-2 text-sm font-bold ${mode === "direct" ? "bg-white shadow" : "text-gray-500"}`}>Direct Sale</button>
      </div>

      <div className="mt-5 space-y-4">
        <label className="block text-sm font-semibold">Customer name<input value={customerName} onChange={(event) => setCustomerName(capitalizeWords(event.target.value))} className="mt-1 h-11 w-full rounded-lg border px-3 font-normal" placeholder="Enter customer name" /></label>

        {mode === "broker" && <div>
          <label className="block text-sm font-semibold">Search or add broker<input value={brokerQuery} onChange={(event) => { setBrokerQuery(capitalizeWords(event.target.value)); setSelectedBroker(null); setPendingBroker(null); setCreatingNewBroker(false) }} className="mt-1 h-11 w-full rounded-lg border px-3 font-normal" placeholder="Start typing broker name" /></label>
          {brokerQuery && !brokerSearchSettled && <p className="mt-1 text-xs text-gray-400">Waiting for you to finish typing...</p>}
          {brokerSearchSettled && debouncedBrokerQuery && matches.length > 0 && !selectedBroker && <div className="mt-1 overflow-hidden rounded-lg border bg-white shadow-lg">{matches.map((broker) => <button key={broker.broker_id} onClick={() => setPendingBroker(broker)} className={`block w-full border-b px-3 py-2 text-left last:border-0 hover:bg-gray-50 ${pendingBroker?.broker_id === broker.broker_id ? "bg-green-50 ring-1 ring-inset ring-green-500" : ""}`}><span className="font-semibold">{broker.broker_name || "Unnamed broker"}</span><span className="ml-2 text-xs text-gray-500">{broker.company_name || broker.phone}</span></button>)}</div>}
          {pendingBroker && !selectedBroker && <button onClick={() => { setSelectedBroker(pendingBroker); setBrokerQuery(pendingBroker.broker_name || ""); setPendingBroker(null); setCreatingNewBroker(false) }} className="mt-2 w-full rounded-lg bg-green-600 px-4 py-2.5 font-bold text-white hover:bg-green-700">Done</button>}
          {selectedBroker && <div className="mt-2 rounded-lg bg-green-50 p-3 text-sm text-green-800"><b>Selected:</b> {selectedBroker.broker_name} {selectedBroker.company_name ? `- ${selectedBroker.company_name}` : ""}</div>}
          {canOfferNewBroker && !creatingNewBroker && <div className="mt-2 rounded-lg border border-amber-200 bg-amber-50 p-3"><p className="text-sm text-amber-900">Need a different broker with this name? Duplicate names are allowed; phone, email and company distinguish each record.</p><button onClick={() => setCreatingNewBroker(true)} className="mt-2 rounded-md bg-amber-900 px-3 py-2 text-xs font-bold text-white">Create another broker named {debouncedBrokerQuery}</button></div>}
          {isNewBroker && <div className="mt-3 grid gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 md:grid-cols-2"><p className="text-sm font-bold text-amber-900 md:col-span-2">New broker details</p><label className="text-xs font-semibold">Phone<input value={newBroker.phone} onChange={(event) => setNewBroker((current) => ({ ...current, phone: formatPhoneDigits(event.target.value) }))} placeholder="98765 43210" className="mt-1 h-10 w-full rounded border bg-white px-3 text-sm font-normal" /></label><label className="text-xs font-semibold">Company name<input value={newBroker.company_name} onChange={(event) => setNewBroker((current) => ({ ...current, company_name: capitalizeWords(event.target.value) }))} className="mt-1 h-10 w-full rounded border bg-white px-3 text-sm font-normal" /></label><label className="text-xs font-semibold md:col-span-2">Company email<input type="email" value={newBroker.email} onChange={(event) => setNewBroker((current) => ({ ...current, email: event.target.value }))} className="mt-1 h-10 w-full rounded border bg-white px-3 text-sm font-normal" /></label><label className="text-xs font-semibold">PAN (optional)<input value={newBroker.pan} onChange={(event) => setNewBroker((current) => ({ ...current, pan: event.target.value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 10) }))} placeholder="ABCDE1234F" className="mt-1 h-10 w-full rounded border bg-white px-3 text-sm font-normal" /></label><label className="text-xs font-semibold">Aadhaar (optional)<input value={newBroker.aadhaar} onChange={(event) => setNewBroker((current) => ({ ...current, aadhaar: formatAadhaar(event.target.value) }))} placeholder="1234 5678 9012" className="mt-1 h-10 w-full rounded border bg-white px-3 text-sm font-normal" /></label><p className="text-xs text-amber-800 md:col-span-2">The broker will be registered with KYC status Pending.</p></div>}
        </div>}

        {mode === "direct" && <div className="rounded-lg bg-blue-50 p-3 text-sm text-blue-800">No broker will be attached to this hold.</div>}
      </div>

      <div className="mt-6 flex justify-end gap-2"><button onClick={onClose} className="rounded-lg border px-4 py-2 font-semibold">Cancel</button><button disabled={saving} onClick={() => void submit()} className="rounded-lg bg-black px-5 py-2 font-semibold text-white disabled:opacity-50">{saving ? "Saving..." : "Confirm Hold"}</button></div>
    </div>
  </div>
}
