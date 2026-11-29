"use client"

import { useEffect, useMemo, useState } from "react"
import { Building2, CircleDollarSign, House, Layers3, TrendingUp, Users } from "lucide-react"
import { useAuth } from "@/context/AuthContext"
import { getDashboard } from "@/services/dashboard"
import { getPlots } from "@/services/admin/plot"
import { getSales } from "@/services/admin/sales"
import { getCustomers } from "@/services/admin/customer"
import { getBrokers } from "@/services/admin/broker"
import type { Plot } from "@/types/plot"
import SocietySelectionPrompt from "@/components/SocietySelectionPrompt"

type DashboardData = {
  total_plots: number
  total_floors: number
  available: number
  sold: number
  hold: number
  cancelled: number
  investor_unit: number
}

type SaleSummary = {
  sale_id: number
  plot_code: string
  floor_no: number
  total_value: number
  status: string
  initiated_at: string
}

const statusColors: Record<string, string> = {
  Available: "#f8fafc",
  Sold: "#73a54d",
  Hold: "#e7b94c",
  "Investor Unit": "#f3e66a",
  Cancelled: "#b8bec8",
}

const money = (value: number) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 }).format(value)

export default function AdminDashboardPage() {
  const { society, societies } = useAuth()
  const [dashboard, setDashboard] = useState<DashboardData | null>(null)
  const [plots, setPlots] = useState<Plot[]>([])
  const [sales, setSales] = useState<SaleSummary[]>([])
  const [customerCount, setCustomerCount] = useState(0)
  const [brokerCount, setBrokerCount] = useState(0)
  const [error, setError] = useState("")

  useEffect(() => {
    if (!society) { setDashboard(null); return }
    let active = true
    setError("")
    setDashboard(null)

    getDashboard(society)
      .then((summary) => { if (active) setDashboard(summary) })
      .catch((cause) => { if (active) setError(cause instanceof Error ? cause.message : "Dashboard data could not be loaded") })

    Promise.allSettled([getPlots(society), getSales(society), getCustomers(society), getBrokers(society)])
      .then(([plotResult, saleResult, customerResult, brokerResult]) => {
        if (!active) return
        if (plotResult.status === "fulfilled") setPlots(plotResult.value)
        if (saleResult.status === "fulfilled") setSales(saleResult.value as SaleSummary[])
        if (customerResult.status === "fulfilled") setCustomerCount(customerResult.value.length)
        if (brokerResult.status === "fulfilled") setBrokerCount(brokerResult.value.length)
      })

    return () => { active = false }
  }, [society])

  const statusData = useMemo(() => dashboard ? [
    { label: "Available", value: dashboard.available },
    { label: "Sold", value: dashboard.sold },
    { label: "Hold", value: dashboard.hold },
    { label: "Investor Unit", value: dashboard.investor_unit },
    { label: "Cancelled", value: dashboard.cancelled },
  ] : [], [dashboard])

  const typeData = useMemo(() => Array.from(plots.reduce((map, plot) => map.set((plot.type || "Unspecified").toUpperCase(), (map.get((plot.type || "Unspecified").toUpperCase()) || 0) + 1), new Map<string, number>())).sort((a, b) => b[1] - a[1]), [plots])
  const activeSales = sales.filter((sale) => sale.status !== "CANCELLED")
  const bookedValue = activeSales.reduce((total, sale) => total + Number(sale.total_value || 0), 0)
  const soldPercent = dashboard?.total_floors ? Math.round((dashboard.sold / dashboard.total_floors) * 100) : 0
  const availablePercent = dashboard?.total_floors ? Math.round((dashboard.available / dashboard.total_floors) * 100) : 0
  const societyName = societies.find((item: { society_id: number }) => item.society_id === society)?.society_name ?? "Selected Society"

  if (!society) return <SocietySelectionPrompt pageName="the admin dashboard" />
  if (!dashboard && !error) return <div className="flex h-full items-center justify-center text-sm text-gray-500">Loading admin statistics...</div>

  return <div className="min-h-full bg-[#f7f6f1] p-4 lg:p-6">
    <div className="mb-5 flex flex-wrap items-end justify-between gap-3"><div><p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#9a7118]">Admin overview</p><h1 className="mt-1 text-2xl font-bold text-gray-950">Performance Dashboard</h1><p className="mt-1 text-sm text-gray-600">{societyName}</p></div><p className="text-xs text-gray-500">Live inventory and sales statistics</p></div>
    {error && <div className="mb-4 rounded border border-red-200 bg-red-50 p-3 text-sm text-red-800">{error}</div>}
    {dashboard && <>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <StatCard icon={<Building2 size={18} />} label="Total plots" value={dashboard.total_plots} note={`${dashboard.total_floors} units`} />
        <StatCard icon={<House size={18} />} label="Available" value={dashboard.available} note={`${availablePercent}% of inventory`} />
        <StatCard icon={<TrendingUp size={18} />} label="Sold" value={dashboard.sold} note={`${soldPercent}% conversion`} />
        <StatCard icon={<CircleDollarSign size={18} />} label="Booked value" value={money(bookedValue)} note={`${activeSales.length} active sales`} />
        <StatCard icon={<Users size={18} />} label="Customers" value={customerCount} note={`${brokerCount} brokers`} />
        <StatCard icon={<Layers3 size={18} />} label="On hold / IU" value={dashboard.hold + dashboard.investor_unit} note={`${dashboard.hold} hold · ${dashboard.investor_unit} IU`} />
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-[1.4fr_0.8fr]">
        <section className="rounded-lg border border-gray-300 bg-white p-5"><div className="mb-5"><h2 className="font-bold text-gray-950">Inventory status distribution</h2><p className="text-xs text-gray-500">Current units by operational status</p></div><div className="space-y-4">{statusData.map((item) => { const percent = dashboard.total_floors ? Math.round((item.value / dashboard.total_floors) * 100) : 0; return <div key={item.label}><div className="mb-1 flex justify-between text-sm"><span className="font-medium">{item.label}</span><span className="text-gray-500">{item.value} · {percent}%</span></div><div className="h-3 overflow-hidden rounded-full bg-gray-100"><div className="h-full rounded-full border border-black/10" style={{ width: `${percent}%`, backgroundColor: statusColors[item.label] }} /></div></div> })}</div></section>

        <section className="rounded-lg border border-gray-300 bg-white p-5"><h2 className="font-bold text-gray-950">Availability mix</h2><p className="text-xs text-gray-500">Available compared with committed inventory</p><div className="mt-5 flex items-center justify-center"><div className="relative h-44 w-44 rounded-full" style={{ background: `conic-gradient(#73a54d 0 ${soldPercent}%, #e7b94c ${soldPercent}% ${soldPercent + (dashboard.hold / Math.max(dashboard.total_floors, 1)) * 100}%, #e5e7eb 0)` }}><div className="absolute inset-6 flex flex-col items-center justify-center rounded-full bg-white"><strong className="text-3xl">{availablePercent}%</strong><span className="text-xs text-gray-500">available</span></div></div></div><div className="mt-5 grid grid-cols-3 text-center text-xs"><div><strong className="block text-lg">{dashboard.available}</strong>Available</div><div><strong className="block text-lg">{dashboard.sold}</strong>Sold</div><div><strong className="block text-lg">{dashboard.hold}</strong>Hold</div></div></section>
      </div>

      <div className="mt-4 grid gap-4 xl:grid-cols-2">
        <section className="rounded-lg border border-gray-300 bg-white p-5"><h2 className="font-bold text-gray-950">Plots by type</h2><p className="mb-4 text-xs text-gray-500">Nomenclature is normalized to uppercase</p><div className="space-y-3">{typeData.map(([type, count]) => <div key={type} className="grid grid-cols-[90px_1fr_40px] items-center gap-3 text-sm"><span className="font-semibold">Type {type}</span><div className="h-7 overflow-hidden rounded bg-gray-100"><div className="h-full bg-[#D4A22A]" style={{ width: `${(count / Math.max(plots.length, 1)) * 100}%` }} /></div><span className="text-right font-medium">{count}</span></div>)}</div></section>
        <section className="overflow-hidden rounded-lg border border-gray-300 bg-white"><div className="border-b border-gray-200 p-5"><h2 className="font-bold text-gray-950">Recent sales activity</h2><p className="text-xs text-gray-500">Latest inventory commitments</p></div><div className="divide-y divide-gray-200">{[...sales].sort((a, b) => new Date(b.initiated_at).getTime() - new Date(a.initiated_at).getTime()).slice(0, 6).map((sale) => <div key={sale.sale_id} className="grid grid-cols-[1fr_auto] gap-3 px-5 py-3 text-sm"><div><strong>{sale.plot_code.toUpperCase()} · Floor {sale.floor_no}</strong><p className="text-xs text-gray-500">{new Date(sale.initiated_at).toLocaleDateString("en-IN")} · {sale.status.replaceAll("_", " ")}</p></div><span className="font-semibold">{money(Number(sale.total_value || 0))}</span></div>)}{sales.length === 0 && <p className="p-5 text-sm text-gray-500">No sales activity yet.</p>}</div></section>
      </div>
    </>}
  </div>
}

function StatCard({ icon, label, value, note }: { icon: React.ReactNode; label: string; value: string | number; note: string }) {
  return <div className="rounded-lg border border-gray-300 bg-white p-4"><div className="flex items-center justify-between text-gray-500"><span className="text-xs font-semibold uppercase tracking-wide">{label}</span><span className="text-[#9a7118]">{icon}</span></div><strong className="mt-3 block text-2xl text-gray-950">{value}</strong><span className="mt-1 block text-xs text-gray-500">{note}</span></div>
}
