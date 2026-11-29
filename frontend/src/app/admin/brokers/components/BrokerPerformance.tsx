"use client"

import type { BrokerPerformance as Performance } from "@/services/admin/broker"

const money = (value: number) => `₹${new Intl.NumberFormat("en-IN", { maximumFractionDigits: 0 }).format(value)}`
const shortMoney = (value: number) => value >= 10_000_000 ? `₹${(value / 10_000_000).toFixed(1)}Cr` : value >= 100_000 ? `₹${(value / 100_000).toFixed(1)}L` : money(value)

function ColumnChart({ rows, value, label, format = String, color = "bg-emerald-600" }: { rows: Performance[]; value: (row: Performance) => number; label: string; format?: (value: number) => string; color?: string }) {
  const max = Math.max(1, ...rows.map(value))
  return <div className="rounded-xl border bg-white p-4">
    <h3 className="font-bold">{label}</h3>
    <p className="mt-1 text-xs text-gray-500">Relative comparison between brokers — this is not a target.</p>
    <div className="mt-5 flex h-52 items-end gap-3 border-b border-l px-3 pt-5">
      {rows.map((row) => {
        const amount = value(row)
        return <div key={row.broker_id} className="group flex h-full min-w-0 flex-1 flex-col justify-end text-center">
          <span className="mb-1 truncate text-[11px] font-semibold text-gray-700">{format(amount)}</span>
          <div className={`mx-auto w-full max-w-12 rounded-t ${color} transition-opacity group-hover:opacity-80`} style={{ height: `${amount ? Math.max(8, (amount / max) * 145) : 2}px` }} title={`${row.broker_name}: ${format(amount)}`} />
          <span className="mt-2 truncate text-[10px] text-gray-600" title={row.broker_name}>{row.broker_name}</span>
        </div>
      })}
    </div>
  </div>
}

export default function BrokerPerformance({ rows }: { rows: Performance[] }) {
  if (!rows.length) return <section className="rounded-xl border bg-white p-10 text-center"><h2 className="text-lg font-bold">Performance & reports</h2><p className="mt-2 text-sm text-gray-500">Performance graphs will appear after broker-linked sales are recorded.</p></section>

  const totals = rows.reduce((result, row) => ({ sales: result.sales + row.sales_count, value: result.value + row.sales_value, paid: result.paid + row.amount_paid, due: result.due + row.amount_due }), { sales: 0, value: 0, paid: 0, due: 0 })
  const stageTotals = rows.reduce<Record<string, number>>((result, row) => { Object.entries(row.stages).forEach(([stage, count]) => { result[stage] = (result[stage] || 0) + count }); return result }, {})

  return <section>
    <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
      {[ ["Broker-linked sales", String(totals.sales)], ["Sales value", money(totals.value)], ["Payment received", money(totals.paid)], ["Payment outstanding", money(Math.max(0, totals.due - totals.paid))] ].map(([label, value]) => <div key={label} className="rounded-xl border bg-white p-4"><p className="text-xs font-semibold uppercase tracking-wide text-gray-500">{label}</p><p className="mt-2 text-xl font-extrabold">{value}</p></div>)}
    </div>

    <div className="mt-4 grid gap-4 xl:grid-cols-2">
      <ColumnChart rows={rows} value={(row) => row.sales_value} label="Sales value by broker" format={shortMoney} />
      <ColumnChart rows={rows} value={(row) => row.sales_count} label="Number of sales by broker" color="bg-blue-600" />
      <ColumnChart rows={rows} value={(row) => row.unique_customers} label="Unique customers by broker" color="bg-violet-600" />
      <div className="rounded-xl border bg-white p-4">
        <h3 className="font-bold">Payment flow by broker</h3><p className="mt-1 text-xs text-gray-500">Actual received and outstanding amounts; no target is assumed.</p>
        <div className="mt-4 space-y-3">{rows.map((row) => { const outstanding = Math.max(0, row.amount_due - row.amount_paid); return <div key={row.broker_id} className="rounded-lg bg-gray-50 p-3"><div className="flex justify-between gap-3 text-sm"><b className="truncate">{row.broker_name}</b><span className="whitespace-nowrap">{money(row.amount_due)}</span></div><div className="mt-2 flex flex-wrap gap-3 text-xs"><span className="text-emerald-700">● Received {money(row.amount_paid)}</span><span className="text-amber-700">● Outstanding {money(outstanding)}</span></div></div> })}</div>
      </div>
      <div className="rounded-xl border bg-white p-4 xl:col-span-2"><h3 className="font-bold">Property stages report</h3><p className="mt-1 text-xs text-gray-500">Count of broker-linked properties at each recorded stage.</p><div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">{Object.entries(stageTotals).map(([stage, count]) => <div key={stage} className="rounded-lg bg-slate-50 p-3"><p className="text-xs text-gray-500">{stage.replaceAll("_", " ")}</p><p className="mt-1 text-xl font-extrabold">{count}</p></div>)}</div></div>
    </div>
  </section>
}
