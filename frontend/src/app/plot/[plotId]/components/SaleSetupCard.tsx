"use client"

import { useEffect, useMemo, useState } from "react"
import { message } from "antd"
import { Plus } from "lucide-react"
import { createBroker, getBrokers } from "@/services/admin/broker"
import { createCustomer, getCustomers } from "@/services/admin/customer"
import { createSale } from "@/services/admin/sales"
import type { Broker } from "@/types/broker"
import type { Customer } from "@/types/customer"
import type { FloorStatus } from "@/types/floor"
import HoldModal from "@/components/HoldModal"
import ReleaseHoldModal from "@/components/ReleaseHoldModal"
import { capitalizeWords, formatAadhaar, formatIndianNumberInput, formatPhoneDigits, isValidAadhaar, isValidEmail, isValidIndianPan, isValidPan, parseFormattedNumber, phoneDigits } from "@/lib/inputFormatting"
import { useAuth } from "@/context/AuthContext"

type HoldDetails = { customer_name: string; broker_id: number | null }

export default function SaleSetupCard({ floorId, societyId, unitLabel, floorStatus, hold, onCreated }: { floorId: number; societyId: number; unitLabel: string; floorStatus: FloorStatus; hold?: HoldDetails | null; onCreated: () => void | Promise<void> }) {
  const { user } = useAuth()
  const [editing, setEditing] = useState(false)
  const [holdOpen, setHoldOpen] = useState(false)
  const [releaseOpen, setReleaseOpen] = useState(false)
  const [saving, setSaving] = useState(false)
  const [brokers, setBrokers] = useState<Broker[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [customerQuery, setCustomerQuery] = useState(hold?.customer_name ?? "")
  const [selectedCustomer, setSelectedCustomer] = useState<Customer | null>(null)
  const [createNewCustomer, setCreateNewCustomer] = useState(false)
  const [editingBroker, setEditingBroker] = useState(false)
  const [brokerQuery, setBrokerQuery] = useState("")
  const [createNewBroker, setCreateNewBroker] = useState(false)
  const [newBroker, setNewBroker] = useState({ phone: "", company_name: "", email: "", pan: "", aadhaar: "" })
  const [form, setForm] = useState({ brokerId: hold?.broker_id == null ? "" : String(hold.broker_id), paymentPlan: "" as "" | "30:10:60" | "30:70" | "40:60", totalValue: "", commission: "", tokenTotal: "", tokenPaid: "", pan: "", countryCode: "+91", phone: "", email: "", address: "", pincode: "", city: "", state: "" })
  const [pincodeStatus, setPincodeStatus] = useState("")

  useEffect(() => {
    if (!editing) return
    Promise.all([getBrokers(societyId), getCustomers(societyId)])
      .then(([brokerRows, customerRows]) => {
        setBrokers(brokerRows)
        setCustomers(customerRows)
        const carriedBroker = brokerRows.find((broker) => broker.broker_id === hold?.broker_id)
        if (carriedBroker) setBrokerQuery(carriedBroker.broker_name ?? "")
      })
      .catch(() => message.error("Could not load sale options"))
  }, [editing, hold?.broker_id, societyId])

  useEffect(() => {
    setCustomerQuery(hold?.customer_name ?? "")
    setForm((current) => ({ ...current, brokerId: hold?.broker_id == null ? "" : String(hold.broker_id) }))
  }, [hold])

  const matchingCustomers = useMemo(() => {
    const query = customerQuery.trim().toLowerCase()
    if (query.length < 2 || selectedCustomer) return []
    return customers.filter((customer) => customer.full_name?.toLowerCase().includes(query)).slice(0, 6)
  }, [customerQuery, customers, selectedCustomer])

  const matchingBrokers = useMemo(() => {
    const query = brokerQuery.trim().toLowerCase()
    if (query.length < 2 || form.brokerId || createNewBroker) return []
    return brokers.filter((broker) => [broker.broker_name, broker.company_name, broker.phone, broker.email].some((value) => value?.toLowerCase().includes(query))).slice(0, 6)
  }, [brokerQuery, brokers, form.brokerId, createNewBroker])

  const selectedBroker = brokers.find((broker) => broker.broker_id === Number(form.brokerId))
  const phoneError = form.phone && phoneDigits(form.phone).length !== 10 ? "Enter all 10 digits" : ""
  const emailError = form.email && !isValidEmail(form.email.trim()) ? "Enter a valid email address" : ""
  const pincodeError = form.pincode && !/^\d{6}$/.test(form.pincode) ? "PIN code must have 6 digits" : ""

  const focusError = (id: string, text: string) => {
    requestAnimationFrame(() => {
      const element = document.getElementById(id) ?? (id === "customer-name" ? document.querySelector<HTMLInputElement>('input[placeholder="Type customer name"]') : null)
      element?.classList.add("border-red-500")
      element?.scrollIntoView({ behavior: "smooth", block: "center" })
      element?.focus()
    })
    message.error(text)
  }

  useEffect(() => {
    if (form.pincode.length !== 6) { setPincodeStatus(""); return }
    const controller = new AbortController()
    setPincodeStatus("Finding city and state...")
    fetch(`https://api.zippopotam.us/IN/${form.pincode}`, { signal: controller.signal })
      .then((response) => response.ok ? response.json() : Promise.reject())
      .then((data: { places?: Array<{ "place name": string; state: string }> }) => {
        const place = data.places?.[0]
        if (!place) throw new Error()
        setForm((current) => ({ ...current, city: capitalizeWords(place["place name"]), state: capitalizeWords(place.state) }))
        setPincodeStatus("City and state filled automatically")
      })
      .catch((error) => { if (error?.name !== "AbortError") setPincodeStatus("PIN code not found. Enter city and state manually.") })
    return () => controller.abort()
  }, [form.pincode])

  const save = async () => {
    if (!customerQuery.trim()) return focusError("customer-name", "Enter the customer name")
    if (!(parseFormattedNumber(form.totalValue) > 0)) return focusError("sale-value", "Enter the sale value")
    if (!form.paymentPlan) return message.error("Select a payment structure")
    if (createNewCustomer && !isValidIndianPan(form.pan.trim())) return focusError("customer-pan", "Enter a valid PAN, for example ABCDE1234F")
    if (createNewCustomer && phoneError) return focusError("customer-phone", "Enter a valid 10-digit phone number")
    if (createNewCustomer && form.phone && !/^\+[1-9]\d{0,3}$/.test(form.countryCode)) return focusError("country-code", "Enter a valid country code")
    if (createNewCustomer && emailError) return focusError("customer-email", "Enter a valid email address")
    if (createNewCustomer && pincodeError) return focusError("customer-pincode", "Enter a valid 6-digit PIN code")
    if (!selectedCustomer && !createNewCustomer) return focusError("customer-name", "Select a matching customer or add a new customer")
    if (createNewBroker && !brokerQuery.trim()) return message.error("Enter the broker name")
    if (createNewBroker && (!newBroker.phone.trim() || !newBroker.company_name.trim() || !newBroker.email.trim())) return message.error("New broker phone, company name and email are required")
    if (createNewBroker && !isValidEmail(newBroker.email)) return message.error("Enter a valid broker email")
    if (createNewBroker && newBroker.pan && !isValidPan(newBroker.pan)) return message.error("PAN must use the format ABCDE1234F")
    if (createNewBroker && newBroker.aadhaar && !isValidAadhaar(newBroker.aadhaar)) return message.error("Aadhaar must contain 12 valid digits")
    setSaving(true)
    try {
      const fullAddress = [form.address.trim(), form.city.trim(), form.state.trim(), form.pincode.trim()].filter(Boolean).join(", ")
      const customer = selectedCustomer ?? await createCustomer({ society_id: societyId, full_name: customerQuery.trim(), pan: form.pan.trim().toUpperCase(), phone: form.phone ? `${form.countryCode.trim()} ${form.phone.trim()}` : null, email: form.email.trim() || null, address: fullAddress || null })
      const broker = createNewBroker ? await createBroker({ society_id: societyId, user_id: user.user_id, broker_name: brokerQuery.trim(), phone: newBroker.phone.trim(), company_name: newBroker.company_name.trim(), email: newBroker.email.trim(), pan: newBroker.pan.replace(/\s/g, "") || null, aadhaar: newBroker.aadhaar.replace(/\s/g, "") || null, kyc_status: "PENDING" }) : null
      await createSale({
        floor_id: floorId,
        broker_id: broker?.broker_id ?? (form.brokerId ? Number(form.brokerId) : null),
        customer_id: customer.customer_id,
        total_value: parseFormattedNumber(form.totalValue),
        commission_amount: form.commission ? parseFormattedNumber(form.commission) : null,
        payment_plan: form.paymentPlan,
        payments: form.tokenTotal || form.tokenPaid ? [{ milestone: "TOKEN", total_amount: parseFormattedNumber(form.tokenTotal) || 0, paid_amount: parseFormattedNumber(form.tokenPaid) || 0, mratio: form.paymentPlan }] : undefined,
      })
      await onCreated()
      setEditing(false)
      message.success("RM hold converted to a full sale")
    } catch (error: unknown) {
      const detail = (error as { response?: { data?: { detail?: string } } }).response?.data?.detail
      message.error(detail || "Could not create sale")
    } finally { setSaving(false) }
  }

  const beginSale = () => {
    setEditing(true)
    setCustomerQuery(hold?.customer_name ?? "")
    setSelectedCustomer(null)
    setCreateNewCustomer(false)
    setEditingBroker(false)
    const carriedBroker = brokers.find((broker) => broker.broker_id === hold?.broker_id)
    setBrokerQuery(carriedBroker?.broker_name ?? "")
    setCreateNewBroker(false)
    setNewBroker({ phone: "", company_name: "", email: "", pan: "", aadhaar: "" })
  }

  return <div className="rounded-xl border border-amber-300 bg-amber-50 px-6 py-5">
    <HoldModal open={holdOpen} floorId={floorId} unitLabel={unitLabel} societyId={societyId} onClose={() => setHoldOpen(false)} onCreated={onCreated} />
    <ReleaseHoldModal open={releaseOpen} floorId={floorId} unitLabel={unitLabel} onClose={() => setReleaseOpen(false)} onReleased={onCreated} />
    <div className="flex flex-wrap items-center justify-between gap-4"><div><h2 className="font-extrabold text-amber-950">{hold ? "RM hold ready for sale setup" : "No active sale"}</h2><p className="mt-1 text-sm text-amber-800">{hold ? "Customer and broker details are carried forward from the RM hold." : "Place a simple hold now, or create the full financial sale record."}</p></div>{!editing && <div className="flex flex-wrap justify-end gap-2">{floorStatus === "AVAILABLE" && <button onClick={() => setHoldOpen(true)} className="rounded-lg border border-amber-900 bg-white px-4 py-2 text-sm font-semibold text-amber-950">Mark Hold</button>}{floorStatus === "HOLD" && <button onClick={() => setReleaseOpen(true)} className="rounded-lg border border-red-300 bg-white px-4 py-2 text-sm font-semibold text-red-700">Release Hold</button>}<button onClick={beginSale} className="rounded-lg bg-black px-4 py-2 text-sm font-semibold text-white">Create Full Sale</button></div>}</div>

    {editing && <div className="mt-5 grid grid-cols-1 gap-4 md:grid-cols-2">
      <div className="relative md:col-span-2"><label className="text-sm font-semibold">Customer name<div className="relative mt-1"><input value={customerQuery} onChange={(event) => { setCustomerQuery(capitalizeWords(event.target.value)); setSelectedCustomer(null); setCreateNewCustomer(false) }} placeholder="Type customer name" className="h-10 w-full rounded border bg-white px-3 pr-11 font-normal" /><button type="button" title="Add new customer" aria-label="Add new customer" disabled={!customerQuery.trim()} onClick={() => { setSelectedCustomer(null); setCreateNewCustomer(true) }} className="absolute inset-y-1 right-1 flex w-8 items-center justify-center rounded-md text-blue-700 hover:bg-blue-50 disabled:text-gray-300"><Plus size={18} /></button></div></label>{customerQuery.trim().length >= 2 && !selectedCustomer && !createNewCustomer && <div className="absolute z-20 mt-1 w-full overflow-hidden rounded-lg border bg-white shadow-xl">{matchingCustomers.map((customer) => <button type="button" key={customer.customer_id} onClick={() => { setSelectedCustomer(customer); setCustomerQuery(customer.full_name || ""); setCreateNewCustomer(false) }} className="block w-full border-b px-3 py-2 text-left hover:bg-gray-50"><span className="font-semibold">{customer.full_name}</span><span className="ml-2 text-xs text-gray-500">{customer.phone || customer.pan || "Existing customer"}</span></button>)}<button type="button" onClick={() => { setSelectedCustomer(null); setCreateNewCustomer(true) }} className="flex w-full items-center gap-2 bg-blue-50 px-3 py-2.5 text-left text-sm font-semibold text-blue-800 hover:bg-blue-100"><Plus size={16} />Add “{customerQuery.trim()}” as a new customer</button></div>}{selectedCustomer && <p className="mt-2 rounded-lg bg-green-100 p-2 text-sm text-green-800">Using existing customer: <b>{selectedCustomer.full_name}</b></p>}</div>

      {createNewCustomer && <div className="grid gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4 md:col-span-2 md:grid-cols-2"><p className="font-bold text-blue-900 md:col-span-2">New customer details</p><Field label="PAN *" value={form.pan} maxLength={10} placeholder="ABCDE1234F" onChange={(value) => setForm((current) => ({ ...current, pan: value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase() }))} /><label className="text-sm font-semibold">Phone<div className="mt-1 flex"><input aria-label="Country code" value={form.countryCode} onChange={(event) => setForm((current) => ({ ...current, countryCode: `+${event.target.value.replace(/\D/g, "").slice(0, 4)}` }))} className="h-10 w-20 rounded-l border bg-gray-50 px-2 font-normal" /><input inputMode="numeric" value={form.phone} placeholder="98765 43210" onChange={(event) => setForm((current) => ({ ...current, phone: formatPhoneDigits(event.target.value) }))} className="h-10 min-w-0 flex-1 rounded-r border border-l-0 bg-white px-3 font-normal" /></div></label><Field label="Email" type="email" value={form.email} placeholder="name@example.com" onChange={(value) => setForm((current) => ({ ...current, email: value }))} /><label className="text-sm font-semibold md:col-span-2">Address<textarea rows={3} value={form.address} onChange={(event) => setForm((current) => ({ ...current, address: capitalizeWords(event.target.value) }))} className="mt-1 w-full rounded border bg-white px-3 py-2 font-normal" placeholder="House, street, locality" /></label><Field label="PIN code" value={form.pincode} inputMode="numeric" maxLength={6} onChange={(value) => setForm((current) => ({ ...current, pincode: value.replace(/\D/g, "").slice(0, 6) }))} /><div className="self-end pb-2 text-xs text-blue-700">{pincodeStatus}</div><Field label="City" value={form.city} onChange={(value) => setForm((current) => ({ ...current, city: capitalizeWords(value) }))} /><Field label="State" value={form.state} onChange={(value) => setForm((current) => ({ ...current, state: capitalizeWords(value) }))} /></div>}

      <div className="rounded-xl border bg-white p-4 md:col-span-2"><div className="flex items-center justify-between"><div><p className="text-sm font-bold">Broker</p><p className="text-sm text-gray-600">{selectedBroker ? `${selectedBroker.broker_name}${selectedBroker.company_name ? ` - ${selectedBroker.company_name}` : ""}` : createNewBroker ? `Creating another broker: ${brokerQuery}` : "Direct Sale (no broker)"}</p></div><button type="button" onClick={() => setEditingBroker((value) => !value)} className="text-sm font-semibold text-blue-700">{editingBroker ? "Done" : "Change"}</button></div>{editingBroker && <div className="relative mt-3"><input value={brokerQuery} onChange={(event) => { setBrokerQuery(capitalizeWords(event.target.value)); setForm((current) => ({ ...current, brokerId: "" })); setCreateNewBroker(false) }} className="h-10 w-full rounded border bg-white px-3" placeholder="Search broker name, phone, company or email" />{brokerQuery.trim().length >= 2 && !form.brokerId && !createNewBroker && <div className="absolute z-30 mt-1 w-full overflow-hidden rounded-lg border bg-white shadow-xl">{matchingBrokers.map((broker) => <button type="button" key={broker.broker_id} onClick={() => { setForm((current) => ({ ...current, brokerId: String(broker.broker_id) })); setBrokerQuery(broker.broker_name || "") }} className="block w-full border-b px-3 py-2 text-left hover:bg-gray-50"><span className="font-semibold">{broker.broker_name}</span><span className="ml-2 text-xs text-gray-500">{[broker.company_name, broker.phone, broker.email].filter(Boolean).join(" · ")}</span></button>)}<button type="button" onClick={() => setCreateNewBroker(true)} className="flex w-full items-center gap-2 bg-amber-50 px-3 py-2.5 text-left text-sm font-semibold text-amber-900 hover:bg-amber-100"><Plus size={16} />Create another broker named “{brokerQuery.trim()}”</button></div>}<button type="button" onClick={() => { setForm((current) => ({ ...current, brokerId: "" })); setBrokerQuery(""); setCreateNewBroker(false) }} className="mt-2 text-xs font-semibold text-gray-600">Use direct sale (no broker)</button></div>}{createNewBroker && <div className="mt-3 grid gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 md:grid-cols-2"><p className="text-sm font-bold text-amber-900 md:col-span-2">New broker details</p><Field label="Broker phone" value={newBroker.phone} placeholder="98765 43210" onChange={(value) => setNewBroker((current) => ({ ...current, phone: formatPhoneDigits(value) }))} /><Field label="Broker company" value={newBroker.company_name} onChange={(value) => setNewBroker((current) => ({ ...current, company_name: capitalizeWords(value) }))} /><Field label="Broker email" type="email" value={newBroker.email} onChange={(value) => setNewBroker((current) => ({ ...current, email: value }))} /><Field label="Broker PAN (optional)" value={newBroker.pan} onChange={(value) => setNewBroker((current) => ({ ...current, pan: value.replace(/[^a-zA-Z0-9]/g, "").toUpperCase().slice(0, 10) }))} /><Field label="Broker Aadhaar (optional)" value={newBroker.aadhaar} onChange={(value) => setNewBroker((current) => ({ ...current, aadhaar: formatAadhaar(value) }))} /></div>}</div>

      <label className="text-sm font-semibold md:col-span-2">Payment structure *<select value={form.paymentPlan} onChange={(event) => setForm((current) => ({ ...current, paymentPlan: event.target.value as typeof current.paymentPlan }))} className="mt-1 h-10 w-full rounded border bg-white px-3 font-normal"><option value="">Select payment structure</option><option value="30:10:60">30:10:60 — ATS : Superstructure : Registry</option><option value="30:70">30:70 — ATS : Superstructure</option><option value="40:60">40:60 — ATS : Superstructure</option></select></label>
      {[ ["totalValue", "Sale value *"], ["commission", "Commission"], ["tokenTotal", "Token total"], ["tokenPaid", "Token paid"] ].map(([key, label]) => <Field key={key} label={label} inputMode="decimal" value={form[key as keyof typeof form]} onChange={(value) => setForm((current) => ({ ...current, [key]: formatIndianNumberInput(value) }))} />)}
      <div className="flex justify-end gap-2 md:col-span-2"><button onClick={() => setEditing(false)} className="rounded-lg border bg-white px-4 py-2">Cancel</button><button onClick={save} disabled={saving} className="rounded-lg bg-black px-4 py-2 font-semibold text-white disabled:opacity-50">{saving ? "Creating..." : "Create Sale"}</button></div>
    </div>}
  </div>
}

function Field({ label, value, onChange, type = "text", inputMode, maxLength, placeholder }: { label: string; value: string; onChange: (value: string) => void; type?: string; inputMode?: "decimal" | "numeric"; maxLength?: number; placeholder?: string }) {
  const id = label === "PAN *" ? "customer-pan" : label === "Email" ? "customer-email" : label === "PIN code" ? "customer-pincode" : label === "Sale value *" ? "sale-value" : undefined
  const error = label === "PAN *" && value && !isValidIndianPan(value) ? "Use PAN format ABCDE1234F"
    : label === "Email" && value && !isValidEmail(value.trim()) ? "Enter a valid email address"
      : label === "PIN code" && value && !/^\d{6}$/.test(value) ? "PIN code must have 6 digits"
        : label === "Sale value *" && value && !(parseFormattedNumber(value) > 0) ? "Enter a value greater than zero"
          : ""
  return <label className="text-sm font-semibold">{label}<input id={id} type={type} inputMode={inputMode} maxLength={maxLength} placeholder={placeholder} value={value} onChange={(event) => onChange(event.target.value)} className={`mt-1 h-10 w-full rounded border bg-white px-3 font-normal ${error ? "border-red-500" : ""}`} />{error && <p className="mt-1 text-xs font-normal text-red-600">{error}</p>}</label>
}
