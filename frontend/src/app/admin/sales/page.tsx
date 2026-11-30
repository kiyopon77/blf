// app/admin/sales/page.tsx
"use client"

import { useEffect, useState } from "react"
import { createSale, getSales } from "@/services/admin/sales"
import DataTransferButtons from "@/components/DataTransferButtons"
import { Sale } from "@/types/sales"
import SalesHeader from "./components/SalesHeader"
import SalesTable from "./components/SalesTable"
import SaleEditModal from "./components/modals/SaleEditModal"
import SaleCreateModal from "./components/modals/SaleCreateModal"
import { useRouter } from "next/navigation"
import { useAuth } from "@/context/AuthContext"

// handles sales page functionality
export default function SalesPage() {
  const [sales, setSales] = useState<Sale[]>([])
  const [loading, setLoading] = useState(true)

  const [editingSale, setEditingSale] = useState<Sale | null>(null)
  const [openCreate, setOpenCreate] = useState(false)

  const router = useRouter()
  const {society} = useAuth()

  const fetchSales = async () => {
    try {
      const data = await getSales(society)

      const sorted = data.sort(
        (a, b) => Number(a.sale_id) - Number(b.sale_id)
      )

      setSales(sorted)
    } catch (err) {
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    fetchSales()
  }, [])

  const handleEdit = (sale: Sale) => {
    setEditingSale(sale)
  }

  const handleView = (sale: Sale) => {
    router.push(`/admin/sales/${sale.sale_id}`)
  }

  if (loading) return <div className="p-6">Loading...</div>

  return (
    <div className="p-6">

      {/* ✅ FIXED: pass onCreate */}
      <SalesHeader onCreate={() => setOpenCreate(true)} />
      <div className="mb-4 flex justify-end"><DataTransferButtons title="Sales" columns={[{key:"floor_id",label:"Floor ID",sample:101},{key:"broker_id",label:"Broker ID (optional)",sample:12},{key:"customer_id",label:"Customer ID",sample:25},{key:"total_value",label:"Sale price",sample:12500000},{key:"commission_amount",label:"Commission",sample:125000},{key:"payment_plan",label:"Payment structure",sample:"30:10:60"}]} rows={sales as unknown as Record<string, unknown>[]} onImport={async rows => { for (const row of rows) await createSale({ floor_id:Number(row.floor_id), broker_id:row.broker_id ? Number(row.broker_id) : null, customer_id:Number(row.customer_id), total_value:Number(String(row.total_value).replace(/,/g,"")), commission_amount:row.commission_amount ? Number(String(row.commission_amount).replace(/,/g,"")) : null, payment_plan:String(row.payment_plan) as "30:10:60" | "30:70" | "40:60" }); await fetchSales() }} /></div>

      <SalesTable
        sales={sales}
        setSales={setSales}
        onEdit={handleEdit}
        onView={handleView}
      />

      {/* EDIT MODAL */}
      {editingSale && (
        <SaleEditModal
          sale={editingSale}
          open={!!editingSale}
          setOpen={() => setEditingSale(null)}
          onSuccess={fetchSales}
        />
      )}

      {openCreate && (
        <SaleCreateModal
          onClose={() => setOpenCreate(false)}
          onSuccess={fetchSales}
        />
      )}

    </div>
  )
}
