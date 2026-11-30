// app/plot/[plotId]/page.tsx
"use client"

import { useCallback, useEffect, useState } from "react"
import { useParams } from "next/navigation"
import BrokerInfoCard from "./components/BrokerInfoCard"
import CustomerCard from "./components/CustomerCard"
import MilestoneCard from "./components/MilestoneCard"
import PaymentInfoCard from "./components/PaymentInfoCard"
import ValueCard from "./components/ValueCard"
import DocumentsCard from "./components/DocumentsCard"
import { getPlotDetail } from "@/services/plot"
import { getCoApplicantsByCustomer } from "@/services/admin/coapplicant"
import { ThreeDot } from "react-loading-indicators"
import type { SaleDetail } from "@/types/sales"
import type { Plot } from "@/types/plot"
import type { Floor, FloorStatus, FloorNoteResponse } from "@/types/floor"
import NotesCard from "./components/NotesCard"
import CoApplicantCard from "./components/CoApplicantCard"
import SaleSetupCard from "./components/SaleSetupCard"
import type { Broker } from "@/types/broker"
import type { Customer } from "@/types/customer"
import type { Payment } from "@/types/payment"
import type { CoApplicantResponse } from "@/types/customer"
import { useAuth } from "@/context/AuthContext"
import { updateFloorStatus } from "@/services/admin/floor"
import { updateSaleStatus } from "@/services/admin/sales"
import { message } from "antd"
import { UnsavedChangesProvider } from "./components/UnsavedChangesProvider"
import TransactionHistoryPanel from "./components/TransactionHistoryPanel"

type PlotDetailResponse = {
  sale?: SaleDetail
  plot: Plot
  floor: Floor
  broker?: Broker
  customer?: Customer
  payments: Payment[]
  notes?: FloorNoteResponse | null
  coApplicants?: CoApplicantResponse[]
  hold?: { customer_name: string; broker_id: number | null } | null
}

// handles plot functionality
export default function Plot() {
  const { role, society } = useAuth()
  const { plotId } = useParams() as { plotId: string }
  const [data, setData] = useState<PlotDetailResponse | null>(null)
  const separatorIndex = plotId.lastIndexOf("-")
  const category = separatorIndex === -1 ? plotId : plotId.slice(0, separatorIndex)
  const floor = separatorIndex === -1 ? "" : plotId.slice(separatorIndex + 1)

  const load = useCallback(async () => {
      const res: PlotDetailResponse = await getPlotDetail(category, Number(floor))
      let coApplicants: CoApplicantResponse[] = []
      const customerId = res.customer?.customer_id || res.sale?.customer_id
      if (customerId) {
        try {
          coApplicants = await getCoApplicantsByCustomer(customerId)
        } catch (e) {
          console.error("Failed to load co-applicants", e)
        }
      }
      setData({ ...res, coApplicants })
  }, [category, floor])

  // Data loading is intentionally tied to the route-derived unit identity.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  useEffect(() => { void load() }, [load])

  if (!data) {
    return (
      <div className="h-screen w-screen flex items-center justify-center">
        <ThreeDot color="#D4A22A" size="medium" text="" textColor="" />
      </div>
    )
  }

  const { sale, plot, floor: floorData, broker, customer, notes, coApplicants } = data

  const statusColors: Record<FloorStatus, string> = {
    AVAILABLE: "bg-green-600",
    HOLD: "bg-yellow-500",
    SOLD: "bg-red-600",
    CANCELLED: "bg-gray-500",
    INVESTOR_UNIT: "bg-blue-500",
  }
  const statusLabel: FloorStatus = floorData?.status ?? "AVAILABLE"
  const statusColor = statusColors[statusLabel] ?? "bg-blue-500"
  const canAdminEdit = role === "admin" || role === "super_admin"
  const totalPaid = data.payments.reduce((total, payment) => total + Number(payment.paid_amount || 0), 0)
  const remainingSaleAmount = Math.max(Number(sale?.total_value || 0) - totalPaid, 0)
  const allMilestonesComplete = Boolean(data.payments.length) && data.payments.every((payment) => payment.status === "DONE")
  const canCompleteSale = Boolean(sale && remainingSaleAmount === 0 && allMilestonesComplete)

  const changeStatus = async (nextStatus: FloorStatus) => {
    try {
      if (sale && ["HOLD", "SOLD", "CANCELLED", "INVESTOR_UNIT"].includes(nextStatus)) await updateSaleStatus(sale.sale_id, nextStatus as "HOLD" | "SOLD" | "CANCELLED" | "INVESTOR_UNIT")
      else await updateFloorStatus(floorData.floor_id, nextStatus)
      await load()
      message.success(nextStatus === "SOLD" ? "Sale completed and property marked sold" : "Status updated")
    } catch { message.error("This status change could not be completed") }
  }

  return <UnsavedChangesProvider>
    <div className="w-full px-4 md:px-0 md:w-3/4 mx-auto mt-5 mb-10">
      <div className="flex flex-col">

        {/* ── Header ── */}
        <div className="flex flex-col md:flex-row justify-between items-start mb-15 mt-5 gap-4">
          <div className="flex flex-col">
            <span className="font-extrabold text-3xl">{plotId}</span>
            <span className="text-gray-500">
              Category {category} | Floor {floor}
            </span>
          </div>
          <div className="flex items-center gap-3">
            {canAdminEdit && <TransactionHistoryPanel floorId={floorData.floor_id} />}
            {sale && statusLabel === "HOLD" && <div className="text-right"><button onClick={() => void changeStatus("SOLD")} disabled={!canCompleteSale} className="rounded-lg bg-black px-5 py-2 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-40">Complete Sale</button>{!canCompleteSale && <p className="mt-1 max-w-72 text-xs text-amber-700">Complete all milestones and collect the remaining {remainingSaleAmount.toLocaleString("en-IN", { style: "currency", currency: "INR" })} first.</p>}</div>}
            <select value={statusLabel} onChange={(event) => void changeStatus(event.target.value as FloorStatus)} className={`rounded-3xl border-0 px-5 py-2 font-semibold text-white outline-none ${statusColor}`}>
              <option className="bg-white text-black" value="AVAILABLE">AVAILABLE</option><option className="bg-white text-black" value="HOLD">HOLD</option><option className="bg-white text-black" value="SOLD">SOLD</option><option className="bg-white text-black" value="CANCELLED">CANCELLED</option><option className="bg-white text-black" value="INVESTOR_UNIT">INVESTOR UNIT</option>
            </select>
          </div>
        </div>

        {/* ── Cards ── */}
        <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <div className="flex min-w-0 flex-col gap-3">
          {!sale && society && <div data-edit-section="sale-setup" data-edit-label="New Sale"><SaleSetupCard floorId={floorData.floor_id} societyId={society} unitLabel={plotId} floorStatus={statusLabel} hold={data.hold} onCreated={load} /></div>}
          <ValueCard
            // floor_value lives on FloorResponse — the base listed price of the unit
            floorValue={floorData?.floor_value}
            // total_value lives on SaleResponse — the agreed transaction price
            area_sqyd={plot?.area_sqyd}
            area_sqft={plot?.area_sqft}
            plotId={plot.plot_id}
            floorId={floorData.floor_id}
            canEdit={canAdminEdit}
            onUpdated={load}
          />
          <MilestoneCard payments={data.payments} />
          <div data-edit-section="payments" data-edit-label="Payment & Financial Status"><PaymentInfoCard payments={data.payments} saleValue={Number(sale?.total_value || 0)} canEdit={canAdminEdit} onUpdated={load} /></div>
          <div data-edit-section="broker" data-edit-label="Broker Information"><BrokerInfoCard
            broker={broker?.broker_name ?? sale?.broker_name}
            phone={broker?.phone ?? undefined}
            brokerId={broker?.broker_id}
            saleId={sale?.sale_id}
            societyId={society ?? undefined}
            pan={broker?.pan ?? undefined}
            aadhaar={broker?.aadhaar ?? undefined}
            canEdit={canAdminEdit}
            onUpdated={load}
          /></div>
          <div data-edit-section="customer" data-edit-label="Customer Compliance"><CustomerCard
            kyc={
              customer?.kyc_status ??
              sale?.customer_kyc_status ??
              undefined
            }
            fullName={
              customer?.full_name ??
              sale?.customer_name ??
              undefined
            }
            pan={customer?.pan ?? undefined}
            aadhaar={customer?.aadhaar ?? undefined}
            phone={customer?.phone ?? undefined}
            email={customer?.email ?? undefined}
            address={customer?.address ?? undefined}
            customerId={customer?.customer_id}
            saleId={sale?.sale_id}
            societyId={society ?? undefined}
            linkedSalesCount={customer?.linked_sales_count}
            canEdit={Boolean(customer)}
            canEditPan={canAdminEdit}
            onUpdated={load}
          /></div>
          {customer && (
            <div data-edit-section="coapplicants" data-edit-label="Co-Applicants"><CoApplicantCard coApplicants={coApplicants ?? []} customerId={customer.customer_id} onUpdated={load} /></div>
          )}
          {sale && (
            <DocumentsCard entityType="SALE" saleId={sale.sale_id} />
          )}
          </div>
          <aside className="lg:sticky lg:top-5"><div data-edit-section="notes" data-edit-label="Notes"><NotesCard notes={notes} floorId={floorData?.floor_id} /></div></aside>
        </div>
      </div>
    </div>
  </UnsavedChangesProvider>
}
