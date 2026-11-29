// app/admin/brokers/components/modals/BrokerCreateModal.tsx
"use client"

import { useState } from "react"
import { createBroker } from "@/services/admin/broker"
import { useAuth } from "@/context/AuthContext"
import AdminButton from "@/components/ui/AdminButton"
import DeleteButton from "@/components/ui/DeleteButton"
import { X, Check } from "lucide-react"
import { formatAadhaar, isValidAadhaar, isValidEmail, isValidPan } from "@/lib/inputFormatting"

// handles broker create modal functionality
const BrokerCreateModal = ({ open, setOpen, setBrokers }: any) => {
  const [form, setForm] = useState({
    broker_name: "",
    phone: "",
    company_name: "",
    email: "",
    pan: "",
    aadhaar: "",
  })

  const { user, society } = useAuth()

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  if (!open) return null

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [e.target.name]: e.target.value })
  }

  const handleSubmit = async (e: React.SubmitEvent) => {
    e.preventDefault()
    setError("")
    if (!isValidEmail(form.email)) return setError("Enter a valid email address.")
    if (form.pan && !isValidPan(form.pan)) return setError("PAN must use the format ABCDE1234F.")
    if (form.aadhaar && !isValidAadhaar(form.aadhaar)) return setError("Aadhaar must contain 12 valid digits.")
    setLoading(true)

    try {
      const newBroker = await createBroker({
        society_id: society!,
        broker_name: form.broker_name || undefined,
        phone: form.phone || undefined,
        company_name: form.company_name || undefined,
        email: form.email || undefined,
        pan: form.pan || undefined,
        aadhaar: form.aadhaar.replace(/\s/g, "") || undefined,
        user_id: user.user_id,
      })

      setBrokers((prev: any) => [newBroker, ...prev])
      setOpen(false)

      // reset
      setForm({
        broker_name: "",
        phone: ""
        , company_name: "", email: "", pan: "", aadhaar: ""
      })
    } catch (err) {
      setError("Failed to create broker.")
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-md shadow-xl">

        {/* Header */}
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">Create Broker</h2>
          <button
            onClick={() => setOpen(false)}
            className="text-gray-400 hover:text-gray-600 text-xl"
          >
            ✕
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">

          {/* Name */}
          <div className="flex flex-col gap-1">
            <label className="text-sm text-gray-600">Channel Partner</label>
            <input
              name="broker_name"
              value={form.broker_name}
              onChange={handleChange}
              required
              className="border border-gray-300 rounded-md p-2 text-sm"
            />
          </div>

          {/* Phone */}
          <div className="flex flex-col gap-1">
            <label className="text-sm text-gray-600">Phone</label>
            <input
              name="phone"
              value={form.phone}
              onChange={handleChange}
              required
              className="border border-gray-300 rounded-md p-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-3"><label className="text-sm text-gray-600">Company<input name="company_name" value={form.company_name} onChange={handleChange} required className="mt-1 w-full rounded-md border p-2 text-sm" /></label><label className="text-sm text-gray-600">Email<input name="email" type="email" value={form.email} onChange={handleChange} required className="mt-1 w-full rounded-md border p-2 text-sm" /></label><label className="text-sm text-gray-600">PAN (optional)<input name="pan" value={form.pan} maxLength={10} onChange={e=>setForm({...form,pan:e.target.value.replace(/[^a-zA-Z0-9]/g,"").toUpperCase()})} className="mt-1 w-full rounded-md border p-2 text-sm" /></label><label className="text-sm text-gray-600">Aadhaar (optional)<input name="aadhaar" value={form.aadhaar} onChange={e=>setForm({...form,aadhaar:formatAadhaar(e.target.value)})} className="mt-1 w-full rounded-md border p-2 text-sm" /></label></div>

          {/* Error */}
          {error && <p className="text-red-500 text-sm">{error}</p>}

          {/* Actions */}
          <div className="flex justify-end gap-2 mt-2">
            <DeleteButton onClick={() => setOpen(false)} icon={<X size={16} />}>
              Cancel
            </DeleteButton>

            <AdminButton
              type="submit"
              disabled={loading}
              icon={<Check size={16} />}
            >
              {loading ? "Creating..." : "Create"}
            </AdminButton>
          </div>
        </form>
      </div>
    </div>
  )
}

export default BrokerCreateModal
