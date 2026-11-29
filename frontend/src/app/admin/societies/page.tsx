"use client"

import { useEffect, useState } from "react"
import { useAuth } from "@/context/AuthContext"
import { archiveSociety, createSociety, getSocieties } from "@/services/admin/society"
import SocietyCreateModal from "@/app/society/components/modals/SocietyCreateModal"
import SocietyEditModal from "@/app/society/components/modals/SocietyEditModal"
import DataTransferButtons from "@/components/DataTransferButtons"

export default function SocietiesPage() {
  const { role, setSocieties: setGlobalSocieties } = useAuth()
  const [rows, setRows] = useState<any[]>([])
  const [selected, setSelected] = useState<any>(null)
  const [createOpen, setCreateOpen] = useState(false)
  const [editOpen, setEditOpen] = useState(false)
  const [message, setMessage] = useState("")
  const load = async () => { const data = await getSocieties(); setRows(data); setGlobalSocieties(data) }
  useEffect(() => { void load() }, [])
  if (role !== "super_admin") return <div className="p-6">Super admin access required.</div>

  const archive = async (society: any) => {
    if (!confirm(`Archive ${society.society_name}? Only an empty society can be archived.`)) return
    setMessage("")
    try { await archiveSociety(society.society_id); await load(); setMessage("Society archived.") }
    catch (error: any) { setMessage(error.response?.data?.detail || "Society could not be archived.") }
  }

  return <div className="p-6">
    <div className="mb-5 flex flex-wrap items-center justify-between gap-3"><div><h1 className="text-2xl font-bold">Societies</h1><p className="text-sm text-gray-500">Create, edit or archive empty societies. Societies cannot be deleted.</p></div><div className="flex flex-wrap gap-2"><DataTransferButtons title="Societies" columns={[{key:"society_name",label:"Society name",sample:"Example Greens"},{key:"address",label:"Address",sample:"Example address"}]} rows={rows} onImport={async imported => { for (const row of imported) await createSociety({ society_name:String(row.society_name||""), address:String(row.address||"") }); await load() }} /><button onClick={() => setCreateOpen(true)} className="rounded-lg bg-black px-4 py-2 font-semibold text-white">Create Society</button></div></div>
    {message && <div className="mb-4 rounded-lg bg-amber-50 p-3 text-sm text-amber-900">{message}</div>}
    <div className="overflow-hidden rounded-xl border bg-white"><table className="w-full text-left"><thead className="bg-gray-100"><tr><th className="p-3">Society</th><th className="p-3">Address</th><th className="p-3 text-right">Actions</th></tr></thead><tbody>{rows.map(row => <tr key={row.society_id} className="border-t"><td className="p-3 font-semibold">{row.society_name}</td><td className="p-3 text-gray-600">{row.address || "—"}</td><td className="p-3 text-right"><button onClick={() => { setSelected(row); setEditOpen(true) }} className="mr-2 rounded border px-3 py-1.5">Edit</button><button onClick={() => void archive(row)} className="rounded border border-amber-300 px-3 py-1.5 text-amber-800">Archive</button></td></tr>)}</tbody></table></div>
    <SocietyCreateModal open={createOpen} setOpen={setCreateOpen} setSocieties={setRows} /><SocietyEditModal open={editOpen} setOpen={setEditOpen} society={selected} setSocieties={setRows} />
  </div>
}
