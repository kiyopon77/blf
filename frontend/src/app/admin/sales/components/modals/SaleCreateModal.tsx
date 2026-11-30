// app/admin/sales/components/modals/SaleCreateModal.tsx
"use client"

import { useEffect, useMemo, useState } from "react"
import { createSale } from "@/services/admin/sales"
import { getPlotFloors } from "@/services/admin/floor"
import { getBrokers } from "@/services/admin/broker"
import { getCustomers } from "@/services/admin/customer"
import { getPlots } from "@/services/admin/plot"
import { useAuth } from "@/context/AuthContext"
import AdminButton from "@/components/ui/AdminButton"
import DeleteButton from "@/components/ui/DeleteButton"
import { Plus, X } from "lucide-react"
import type { Plot } from "@/types/plot"
import type { Floor } from "@/types/floor"
import type { Customer } from "@/types/customer"
import type { Broker } from "@/types/broker"
import BrokerCreateModal from "@/app/admin/brokers/components/modals/BrokerCreateModal"
import CustomerCreateModal from "@/app/admin/customers/components/modals/CustomerCreateModal"
import { capitalizeWords, formatIndianNumberInput, parseFormattedNumber } from "@/lib/inputFormatting"

interface Props {
  onClose: () => void
  onSuccess: () => void
}

type FormState = {
  plot_id: string
  floor_id: string
  broker_id: string
  customer_id: string
  customer_name: string
  total_value: string
  commission_amount: string
  payment_plan: "30:10:60" | "30:70" | "40:60"
}

// handles sale create modal functionality
export default function SaleCreateModal({ onClose, onSuccess }: Props) {
  const { society } = useAuth()

  const [plots, setPlots] = useState<Plot[]>([])
  const [filteredFloors, setFilteredFloors] = useState<Floor[]>([])
  const [brokers, setBrokers] = useState<Broker[]>([])
  const [customers, setCustomers] = useState<Customer[]>([])
  const [brokerQuery, setBrokerQuery] = useState("")
  const [customerQuery, setCustomerQuery] = useState("")
  const [brokerCreateOpen, setBrokerCreateOpen] = useState(false)
  const [customerCreateOpen, setCustomerCreateOpen] = useState(false)

  const [form, setForm] = useState<FormState>({
    plot_id: "",
    floor_id: "",
    broker_id: "",
    customer_id: "",
    customer_name: "",
    total_value: "",
    commission_amount: "",
    payment_plan: "30:10:60",
  })

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")
  const matchingBrokers = useMemo(() => brokerQuery.trim().length < 2 || form.broker_id ? [] : brokers.filter((broker) => [broker.broker_name, broker.company_name, broker.phone, broker.email].some((value) => value?.toLowerCase().includes(brokerQuery.trim().toLowerCase()))).slice(0, 6), [brokerQuery, brokers, form.broker_id])
  const matchingCustomers = useMemo(() => customerQuery.trim().length < 2 || form.customer_id ? [] : customers.filter((customer) => [customer.full_name, customer.phone, customer.email].some((value) => value?.toLowerCase().includes(customerQuery.trim().toLowerCase()))).slice(0, 6), [customerQuery, customers, form.customer_id])

  // fetch data
  useEffect(() => {
    const fetch = async () => {
      if (!society) return

      const [p, b, c] = await Promise.all([
        getPlots(society),
        getBrokers(society),
        getCustomers(society),
      ])

      setPlots(p || [])
      setBrokers(b || [])
      setCustomers(c || [])
    }

    fetch()
  }, [society])

  // load floors
  useEffect(() => {
    const loadFloors = async () => {
      if (!form.plot_id) {
        setFilteredFloors([])
        return
      }

      const data = await getPlotFloors(Number(form.plot_id))
      setFilteredFloors(data || [])
    }

    loadFloors()
  }, [form.plot_id])

  const handleSubmit = async (e: React.SubmitEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError("")
    setLoading(true)

    try {
      if (!form.customer_id) {
        setError("Customer is required.")
        setLoading(false)
        return
      }
      await createSale({
        floor_id: Number(form.floor_id),
        broker_id: Number(form.broker_id),
        customer_id: Number(form.customer_id),
        total_value: parseFormattedNumber(form.total_value),
        payment_plan: form.payment_plan,
        commission_amount: form.commission_amount
          ? parseFormattedNumber(form.commission_amount)
          : undefined,
      })

      onSuccess()
      onClose()
    } catch (err) {
      setError("Failed to create sale.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <BrokerCreateModal open={brokerCreateOpen} setOpen={setBrokerCreateOpen} setBrokers={setBrokers} />
      <CustomerCreateModal open={customerCreateOpen} setOpen={setCustomerCreateOpen} setCustomers={setCustomers} />
      <div className="bg-white rounded-xl p-6 w-full max-w-2xl shadow-xl">

        {/* Header */}
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">Create Sale</h2>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-gray-600 text-xl"
          >
            ✕
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-4">

          {/* Plot */}
          <div className="flex flex-col gap-1">
            <label className="text-sm text-gray-600">Plot</label>
            <select
              value={form.plot_id}
              onChange={(e) =>
                setForm({
                  ...form,
                  plot_id: e.target.value,
                  floor_id: "",
                })
              }
              className="border border-gray-300 rounded-md p-2 text-sm"
            >
              <option value="">Select Plot</option>
              {plots.map((p) => (
                <option key={p.plot_id} value={p.plot_id}>
                  {p.plot_code}
                </option>
              ))}
            </select>
          </div>

          {/* Floor */}
          <div className="flex flex-col gap-1">
            <label className="text-sm text-gray-600">Floor</label>
            <select
              value={form.floor_id}
              onChange={(e) =>
                setForm({ ...form, floor_id: e.target.value })
              }
              disabled={!form.plot_id}
              className="border border-gray-300 rounded-md p-2 text-sm"
            >
              <option value="">Select Floor</option>
              {filteredFloors
                .filter((f) => f.status === "AVAILABLE")
                .map((f) => (
                  <option key={f.floor_id} value={f.floor_id}>
                    Floor {f.floor_no}
                  </option>
                ))}
            </select>
          </div>

          {/* Broker */}
          <div className="relative flex flex-col gap-1">
            <label className="text-sm text-gray-600">Broker</label>
            <input value={brokerQuery} onChange={(e) => { setBrokerQuery(capitalizeWords(e.target.value)); setForm({ ...form, broker_id: "" }) }} placeholder="Search name, phone, company or email" className="border border-gray-300 rounded-md p-2 text-sm" />
            {brokerQuery.trim().length >= 2 && !form.broker_id && <div className="absolute top-full z-30 mt-1 w-full overflow-hidden rounded-lg border bg-white shadow-xl">{matchingBrokers.map((broker) => <button type="button" key={broker.broker_id} onClick={() => { setForm({ ...form, broker_id: String(broker.broker_id) }); setBrokerQuery(broker.broker_name || "") }} className="block w-full border-b px-3 py-2 text-left text-sm hover:bg-gray-50"><b>{broker.broker_name}</b><span className="ml-2 text-xs text-gray-500">{[broker.company_name, broker.phone, broker.email].filter(Boolean).join(" · ")}</span></button>)}<button type="button" onClick={() => setBrokerCreateOpen(true)} className="flex w-full items-center gap-2 bg-amber-50 px-3 py-2.5 text-left text-sm font-semibold text-amber-900"><Plus size={15} />Create another broker (duplicate names allowed)</button></div>}
          </div>

          {/* Customer */}
          <div className="relative flex flex-col gap-1">
            <label className="text-sm text-gray-600">Customer</label>
            <input value={customerQuery} onChange={(e) => { setCustomerQuery(capitalizeWords(e.target.value)); setForm({ ...form, customer_id: "", customer_name: "" }) }} placeholder="Search name, phone or email" className="border border-gray-300 rounded-md p-2 text-sm" />
            {customerQuery.trim().length >= 2 && !form.customer_id && <div className="absolute top-full z-30 mt-1 w-full overflow-hidden rounded-lg border bg-white shadow-xl">{matchingCustomers.map((customer) => <button type="button" key={customer.customer_id} onClick={() => { setForm({ ...form, customer_id: String(customer.customer_id), customer_name: customer.full_name || "" }); setCustomerQuery(customer.full_name || "") }} className="block w-full border-b px-3 py-2 text-left text-sm hover:bg-gray-50"><b>{customer.full_name}</b><span className="ml-2 text-xs text-gray-500">{customer.phone || customer.email || `Customer #${customer.customer_id}`}</span></button>)}<button type="button" onClick={() => setCustomerCreateOpen(true)} className="flex w-full items-center gap-2 bg-blue-50 px-3 py-2.5 text-left text-sm font-semibold text-blue-800"><Plus size={15} />Create another customer (duplicate names allowed)</button></div>}
          </div>

          {/* Total Value */}
          <div className="flex flex-col gap-1">
            <label className="text-sm text-gray-600">Total Value</label>
            <input
              value={form.total_value}
              onChange={(e) =>
                setForm({ ...form, total_value: formatIndianNumberInput(e.target.value) })
              }
              className="border border-gray-300 rounded-md p-2 text-sm"
            />
          </div>

          {/* Commission */}
          <div className="flex flex-col gap-1">
            <label className="text-sm text-gray-600">Commission Amount (₹)</label>
            <input
              value={form.commission_amount}
              onChange={(e) =>
                setForm({
                  ...form,
                  commission_amount: formatIndianNumberInput(e.target.value),
                })
              }
              className="border border-gray-300 rounded-md p-2 text-sm"
            />
          </div>

          <div className="col-span-2 flex flex-col gap-1"><label className="text-sm text-gray-600">Payment structure *</label><select value={form.payment_plan} onChange={e => setForm({ ...form, payment_plan: e.target.value as FormState["payment_plan"] })} className="rounded-md border border-gray-300 p-2 text-sm"><option value="30:10:60">30:10:60 — ATS / Superstructure / Registry</option><option value="30:70">30:70 — ATS / Superstructure</option><option value="40:60">40:60 — ATS / Superstructure</option></select></div>

          {/* Error */}
          {error && (
            <p className="text-red-500 text-sm col-span-2">{error}</p>
          )}

          {/* Actions */}
          <div className="col-span-2 flex justify-end gap-2 mt-2">
            <DeleteButton onClick={onClose} icon={<X size={16} />}>
              Cancel
            </DeleteButton>

            <AdminButton
              type="submit"
              disabled={loading}
              icon={<Plus size={16} />}
            >
              {loading ? "Creating..." : "Create"}
            </AdminButton>
          </div>
        </form>
      </div>
    </div>
  )
}
