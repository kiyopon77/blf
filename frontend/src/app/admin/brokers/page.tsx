// app/admin/brokers/page.tsx
"use client"

import { useEffect, useState } from "react"
import { createBroker, getBrokers, getBrokerPerformance, type BrokerPerformance as Performance } from "@/services/admin/broker"
import DataTransferButtons from "@/components/DataTransferButtons"
import BrokerPerformance from "./components/BrokerPerformance"
import BrokerHeader from "./components/BrokerHeader"
import BrokerTable from "./components/BrokerTable"
import BrokerCreateModal from "./components/modals/BrokerCreateModal"
import BrokerEditModal from "./components/modals/BrokerEditModal"
import { sortByBrokerId } from "@/app/utils/sort"
import { useAuth } from "@/context/AuthContext"
import { BarChart3, List } from "lucide-react"

// handles brokers page functionality
const BrokersPage = () => {
  const [brokers, setBrokers] = useState<any>([])
  const [loading, setLoading] = useState(true)
  const [createOpen, setCreateOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [selectedBroker, setSelectedBroker] = useState<any>(null)
  const [performance, setPerformance] = useState<Performance[]>([])
  const [view, setView] = useState<"list" | "performance">("list")
  const [highlightedBrokerId, setHighlightedBrokerId] = useState<number | null>(null)
  const { society, user } = useAuth()

  useEffect(() => {
    const fetchData = async () => {
      try {
        const data = await getBrokers(society)
        setBrokers(sortByBrokerId(data))
      } catch (err) {
      } finally {
        setLoading(false)
      }
    }

    fetchData()
  }, [society])

  useEffect(() => {
    if (view !== "performance" || performance.length) return
    getBrokerPerformance(society).then(setPerformance).catch(() => setPerformance([]))
  }, [view, performance.length, society])

  useEffect(() => {
    const id = Number(new URLSearchParams(window.location.search).get("brokerId"))
    if (!id) return
    setHighlightedBrokerId(id)
    setView("list")
    window.setTimeout(() => document.getElementById(`broker-${id}`)?.scrollIntoView({ behavior: "smooth", block: "center" }), 150)
  }, [brokers.length])

  return (
    <div className="p-6 w-full h-full">
      <BrokerHeader onCreate={() => setCreateOpen(true)} />
      <div className="mb-5 flex flex-col justify-between gap-3 border-b sm:flex-row sm:items-end">
        <div className="flex gap-1" role="tablist" aria-label="Broker page view">
          <button role="tab" aria-selected={view === "list"} onClick={() => setView("list")} className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-bold ${view === "list" ? "border-black text-black" : "border-transparent text-gray-500 hover:text-black"}`}><List size={17} />Broker List</button>
          <button role="tab" aria-selected={view === "performance"} onClick={() => setView("performance")} className={`flex items-center gap-2 border-b-2 px-4 py-3 text-sm font-bold ${view === "performance" ? "border-black text-black" : "border-transparent text-gray-500 hover:text-black"}`}><BarChart3 size={17} />Performance & Reports</button>
        </div>
        {view === "list" && <div className="pb-2"><DataTransferButtons title="Brokers" columns={[{key:"broker_name",label:"Broker name",sample:"Ravi Sharma"},{key:"phone",label:"Phone",sample:"98765 43210"},{key:"company_name",label:"Company",sample:"Example Realty"},{key:"email",label:"Email",sample:"broker@example.com"},{key:"pan",label:"PAN (optional)",sample:"ABCDE1234F"},{key:"aadhaar",label:"Aadhaar (optional)",sample:"2345 6789 0123"}]} rows={brokers} onImport={async rows => { for (const row of rows) await createBroker({ society_id: society!, user_id: user.user_id, broker_name:String(row.broker_name||""), phone:String(row.phone||""), company_name:String(row.company_name||""), email:String(row.email||""), pan:String(row.pan||"")||null, aadhaar:String(row.aadhaar||"")||null }); setBrokers(await getBrokers(society)) }} /></div>}
      </div>

      {view === "performance" ? <BrokerPerformance rows={performance} /> : loading ? (
        <div className="flex justify-center items-center h-64">
          Loading...
        </div>
      ) : (
        <BrokerTable
          brokers={brokers}
          setBrokers={setBrokers}
          onEdit={(b: any) => {
            setSelectedBroker(b)
            setEditOpen(true)
          }}
          highlightedBrokerId={highlightedBrokerId}
        />
      )}

      <BrokerCreateModal
        open={createOpen}
        setOpen={setCreateOpen}
        setBrokers={setBrokers}
      />

      <BrokerEditModal
        open={editOpen}
        setOpen={setEditOpen}
        broker={selectedBroker}
        setBrokers={setBrokers}
      />
    </div>
  )
}

export default BrokersPage
