"use client"

import { useEffect, useState } from "react"
import { message } from "antd"
import { updatePayment } from "@/services/plot"
import { formatIndianNumberInput, parseFormattedNumber } from "@/lib/inputFormatting"

type Plan = "30:10:60" | "30:70" | "40:60"
type Payment = { payment_id?: number; milestone: string; total_amount?: number | null; paid_amount?: number | null; mratio?: Plan | null; due_date?: string | null; paid_at?: string | null; status: "DONE" | "PENDING" }

const stages = ["TOKEN", "ATS", "SUPERSTRUCTURE", "PROPERTY_ID", "REGISTRY", "POSSESSION"]
const plans: Record<Plan, Array<[string, number]>> = {
  "30:10:60": [["ATS", 30], ["SUPERSTRUCTURE", 10], ["REGISTRY", 60]],
  "30:70": [["ATS", 30], ["SUPERSTRUCTURE", 70]],
  "40:60": [["ATS", 40], ["SUPERSTRUCTURE", 60]],
}
const stageName = (value: string) => value.replaceAll("_", " ").toLowerCase().replace(/\b\w/g, (letter) => letter.toUpperCase()).replace("Ats", "ATS").replace("Id", "ID")
const money = (value: number) => value.toLocaleString("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 })

export default function PaymentInfoCard({ payments = [], saleValue, canEdit = false, onUpdated }: { payments?: Payment[]; saleValue: number; canEdit?: boolean; onUpdated?: () => void | Promise<void> }) {
  const [editing, setEditing] = useState(false)
  const [saving, setSaving] = useState(false)
  const [draft, setDraft] = useState<Payment[]>(payments)
  const [receivedInputs, setReceivedInputs] = useState<Record<string, string>>({})
  const lockedPlan = payments.find((payment) => payment.mratio)?.mratio ?? null
  const plan = (draft.find((payment) => payment.mratio)?.mratio ?? lockedPlan ?? "") as Plan | ""
  const allocations = plan ? plans[plan] : []

  useEffect(() => setDraft(payments), [payments])

  const monetaryStage = (milestone: string) => milestone === "TOKEN" || allocations.some(([stage]) => stage === milestone)
  const paymentStatus = (payment: Payment) => Number(payment.total_amount || 0) > 0 && Number(payment.paid_amount || 0) >= Number(payment.total_amount || 0) ? "DONE" : "PENDING"
  const paidTotal = (editing ? draft : payments).reduce((sum, payment) => sum + Number(payment.paid_amount || 0), 0)
  const remaining = Math.max(saleValue - paidTotal, 0)
  const paymentKey = (payment: Payment) => String(payment.payment_id ?? payment.milestone)
  const updateDraft = (milestone: string, values: Partial<Payment>) => setDraft((current) => current.map((payment) => payment.milestone === milestone ? { ...payment, ...values } : payment))
  const startEditing = () => {
    setReceivedInputs(Object.fromEntries(payments.map((payment) => [paymentKey(payment), formatIndianNumberInput(String(payment.paid_amount ?? ""))])))
    setEditing(true)
  }

  const applyPlan = (nextPlan: Plan) => {
    if (lockedPlan) return
    const tokenTotal = Number(draft.find((payment) => payment.milestone === "TOKEN")?.total_amount || 0)
    setDraft((current) => current.map((payment) => {
      const ratio = plans[nextPlan].find(([stage]) => stage === payment.milestone)?.[1]
      if (payment.milestone === "TOKEN") return { ...payment, mratio: nextPlan }
      if (ratio !== undefined) {
        const fullAllocation = Math.round((saleValue * ratio) / 100 * 100) / 100
        const amount = payment.milestone === "ATS" ? Math.max(fullAllocation - tokenTotal, 0) : fullAllocation
        return { ...payment, total_amount: amount, mratio: nextPlan, status: Number(payment.paid_amount || 0) >= amount && amount > 0 ? "DONE" : "PENDING" }
      }
      return { ...payment, total_amount: 0, paid_amount: 0, mratio: nextPlan, status: payment.status }
    }))
  }

  const save = async () => {
    if (!plan) return message.error("Select a payment plan")
    const finalDraft = draft.map((payment) => monetaryStage(payment.milestone)
      ? { ...payment, paid_amount: parseFormattedNumber(receivedInputs[paymentKey(payment)] ?? String(payment.paid_amount ?? "")) || 0 }
      : payment)
    const allocated = finalDraft.reduce((sum, payment) => sum + Number(payment.total_amount || 0), 0)
    const received = finalDraft.reduce((sum, payment) => sum + Number(payment.paid_amount || 0), 0)
    if (Math.round(allocated * 100) !== Math.round(saleValue * 100)) return message.error("Plan allocation must equal the sale value")
    if (received > saleValue) return message.error("Received amount cannot exceed the sale value")
    if (finalDraft.some((payment) => Number(payment.paid_amount || 0) > Number(payment.total_amount || 0))) return message.error("Received amount cannot exceed its planned stage amount")
    setSaving(true)
    try {
      await Promise.all(finalDraft.filter((payment) => payment.payment_id).map((payment) => updatePayment(payment.payment_id as number, {
        status: monetaryStage(payment.milestone) ? paymentStatus(payment) : payment.status,
        total_amount: payment.total_amount ?? 0,
        paid_amount: payment.paid_amount ?? 0,
        mratio: plan,
        due_date: payment.due_date ? new Date(`${payment.due_date.slice(0, 10)}T00:00:00`).toISOString() : null,
        paid_at: payment.paid_at ? new Date(`${payment.paid_at.slice(0, 10)}T00:00:00`).toISOString() : null,
      })))
      await onUpdated?.()
      setEditing(false)
      message.success("Payment milestones updated")
    } catch { message.error("Could not update payment milestones") } finally { setSaving(false) }
  }

  return <div data-edit-section="payments" data-edit-label="Payment Plan & Milestones" className="rounded-xl border border-gray-400 bg-white px-5 py-6 md:px-9">
    <div className="flex flex-col gap-6">
      <div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-extrabold text-gray-700">Transaction Milestones</h2><p className="mt-1 text-xs text-gray-500">Status updates automatically from the received amount. You can set the payment date.</p></div>{canEdit && !editing && <button onClick={startEditing} className="rounded-lg border border-blue-200 bg-blue-50 px-3 py-2 text-sm font-semibold text-blue-700">Edit transactions</button>}</div>
      <div className="grid gap-3 md:grid-cols-3"><Summary label="Sale value" value={saleValue} color="blue" /><Summary label="Amount received" value={paidTotal} color="green" /><Summary label="Amount remaining" value={remaining} color="amber" /></div>
      <section className="rounded-xl border border-gray-200 p-4"><div className="overflow-x-auto"><table className="min-w-full text-sm"><thead className="text-left text-xs uppercase text-gray-500"><tr><th className="pb-3 pr-4">Milestone</th><th className="pb-3 pr-4">Planned amount</th><th className="pb-3 pr-4">Received amount</th><th className="pb-3 pr-4">Due date</th><th className="pb-3 pr-4">Paid on</th><th className="pb-3">Status</th></tr></thead><tbody>{stages.map((milestone) => {
        const payment = (editing ? draft : payments).find((item) => item.milestone === milestone)
        if (!payment) return null
        const isMoneyStage = monetaryStage(milestone)
        const status = isMoneyStage ? paymentStatus(payment) : payment.status
        return <tr key={milestone} className="border-t"><td className="py-3 pr-4 font-semibold">{stageName(milestone)}</td><td className="py-3 pr-4">{isMoneyStage ? money(Number(payment.total_amount || 0)) : "—"}</td><td className="py-3 pr-4">{editing && isMoneyStage ? <input type="text" inputMode="decimal" value={receivedInputs[paymentKey(payment)] ?? formatIndianNumberInput(String(payment.paid_amount ?? ""))} onChange={(event) => setReceivedInputs((current) => ({ ...current, [paymentKey(payment)]: formatIndianNumberInput(event.target.value) }))} className="h-9 w-32 rounded border px-2" /> : isMoneyStage ? money(Number(payment.paid_amount || 0)) : "—"}</td><td className="py-3 pr-4">{editing ? <input type="date" value={payment.due_date?.slice(0, 10) ?? ""} onChange={(event) => updateDraft(milestone, { due_date: event.target.value || null })} className="h-9 rounded border px-2" /> : payment.due_date ? new Date(payment.due_date).toLocaleDateString("en-IN") : "—"}</td><td className="py-3 pr-4">{editing && isMoneyStage ? <input type="date" value={payment.paid_at?.slice(0, 10) ?? ""} onChange={(event) => updateDraft(milestone, { paid_at: event.target.value || null })} className="h-9 rounded border px-2" /> : payment.paid_at ? new Date(payment.paid_at).toLocaleDateString("en-IN") : "—"}</td><td className="py-3">{editing && !isMoneyStage ? <select value={payment.status} onChange={(event) => updateDraft(milestone, { status: event.target.value as Payment["status"] })} className="h-9 rounded border bg-white px-2"><option value="PENDING">Pending</option><option value="DONE">Done</option></select> : <span className={status === "DONE" ? "font-semibold text-green-700" : "font-semibold text-gray-500"}>{status === "DONE" ? "Done" : "Pending"}</span>}</td></tr>
      })}</tbody></table></div></section>
      <section className="rounded-xl border border-blue-200 bg-blue-50 p-4"><h2 className="font-extrabold text-gray-700">Payment Plan</h2><p className="mt-1 text-xs text-gray-600">Plan amounts are calculated from the sale value. Token is deducted from the ATS allocation, while remaining stages keep the plan balance.</p>{lockedPlan ? <p className="mt-3 rounded-lg border border-blue-200 bg-white px-3 py-2 text-sm font-semibold text-blue-800">{lockedPlan} — {plans[lockedPlan].map(([stage]) => stageName(stage)).join(" : ")} <span className="ml-2 text-xs font-normal text-gray-500">Plan locked after selection</span></p> : editing ? <div className="mt-3 flex flex-wrap gap-2">{(Object.keys(plans) as Plan[]).map((option) => <button key={option} onClick={() => applyPlan(option)} className={`rounded-lg border px-3 py-2 text-sm font-semibold ${plan === option ? "border-blue-700 bg-blue-700 text-white" : "border-gray-300 bg-white text-gray-700"}`}>{option} <span className="ml-1 text-xs opacity-80">{plans[option].map(([stage]) => stageName(stage)).join(" : ")}</span></button>)}</div> : <p className="mt-3 text-sm font-semibold text-gray-600">No payment plan selected yet.</p>}</section>
      {editing && <div className="flex justify-end gap-2"><button onClick={() => { setDraft(payments); setReceivedInputs({}); setEditing(false) }} disabled={saving} className="rounded-lg border px-4 py-2">Cancel</button><button onClick={save} disabled={saving} className="rounded-lg bg-black px-4 py-2 font-semibold text-white disabled:opacity-50">{saving ? "Saving..." : "Save transactions"}</button></div>}
    </div>
  </div>
}

function Summary({ label, value, color }: { label: string; value: number; color: "blue" | "green" | "amber" }) {
  const colors = { blue: "bg-blue-50 text-blue-950", green: "bg-green-50 text-green-950", amber: "bg-amber-50 text-amber-950" }
  return <div className={`rounded-xl p-4 ${colors[color]}`}><p className="text-xs font-bold uppercase opacity-70">{label}</p><p className="mt-1 text-xl font-extrabold">{money(value)}</p></div>
}
