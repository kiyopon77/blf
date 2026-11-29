// app/admin/customers/page.tsx
"use client"

import { useEffect, useState } from "react"
import { createCustomer, getCustomers } from "@/services/admin/customer"
import DataTransferButtons from "@/components/DataTransferButtons"
import CustomerHeader from "./components/CustomerHeader"
import CustomerTable from "./components/CustomerTable"
import CustomerCreateModal from "./components/modals/CustomerCreateModal"
import CustomerEditModal from "./components/modals/CustomerEditModal"
import { sortByCustomerId } from "@/app/utils/sort"
import { useAuth } from "@/context/AuthContext"
import type { Customer } from "@/types/customer"

// handles customers page functionality
const CustomersPage = () => {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [selectedCustomer, setSelectedCustomer] = useState<any>(null)
  const {society} = useAuth()
  useEffect(() => {
    const fetchData = async () => {
      try {
        const data = await getCustomers(society)
        setCustomers(sortByCustomerId(data))
      } catch (err) {
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [])

  return (
    <div className="p-6 w-full h-full">

      <CustomerHeader onCreate={() => setCreateOpen(true)} />
      <div className="mb-4 flex justify-end"><DataTransferButtons title="Customers" columns={[{key:"full_name",label:"Full name",sample:"Neha Verma"},{key:"phone",label:"Phone",sample:"+91 98765 43210"},{key:"email",label:"Email",sample:"customer@example.com"},{key:"pan",label:"PAN (optional)",sample:"ABCDE1234F"},{key:"aadhaar",label:"Aadhaar (optional)",sample:"2345 6789 0123"},{key:"address",label:"Address",sample:"Example address"}]} rows={customers as unknown as Record<string, unknown>[]} onImport={async rows => { for (const row of rows) await createCustomer({ society_id: society!, full_name:String(row.full_name||""), phone:String(row.phone||"")||null, email:String(row.email||"")||null, pan:String(row.pan||"")||null, aadhaar:String(row.aadhaar||"")||null, address:String(row.address||"")||null }); setCustomers(await getCustomers(society)) }} /></div>


      {loading ? (
        <div className="flex justify-center items-center h-64">
          Loading...
        </div>
      ) : (
        <CustomerTable
          customers={customers}
          setCustomers={setCustomers}
          onEdit={(c: any) => {
            setSelectedCustomer(c)
            setEditOpen(true)
          }}
        />
      )}

      <CustomerCreateModal
        open={createOpen}
        setOpen={setCreateOpen}
        setCustomers={setCustomers}
      />

      <CustomerEditModal
        open={editOpen}
        setOpen={setEditOpen}
        customer={selectedCustomer}
        setCustomers={setCustomers}
      />
    </div>
  )
}

export default CustomersPage
