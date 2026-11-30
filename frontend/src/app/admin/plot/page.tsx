"use client"

import { useCallback, useEffect, useMemo, useRef, useState } from "react"
import {
  AlertCircle,
  ChevronDown,
  Copy,
  Download,
  Eye,
  History,
  Plus,
  Redo2,
  Search,
  Undo2,
  Upload,
  Trash2,
  X,
} from "lucide-react"
import { useAuth } from "@/context/AuthContext"
import SocietySelector from "@/components/SocietySelector"
import SocietySelectionPrompt from "@/components/SocietySelectionPrompt"
import { createPlot, deletePlot, getPlots, updatePlot } from "@/services/admin/plot"
import {
  createFloor,
  deleteFloor,
  getFloorLogs,
  getFloors,
  getFloorNotes,
  updateFloor,
  updateFloorNotes,
  updateFloorStatus,
} from "@/services/admin/floor"
import { getPlotDetail } from "@/services/plot"
import { createCustomer, getCustomers } from "@/services/admin/customer"
import { getBrokers } from "@/services/admin/broker"
import { createSale, getSalePayments, getSales, updateSaleStatus } from "@/services/admin/sales"
import type { Plot, UpdatePlotPayload } from "@/types/plot"
import type { Floor, FloorStatus, FloorLog } from "@/types/floor"
import type { Customer } from "@/types/customer"
import type { Broker } from "@/types/broker"
import type { Payment } from "@/types/payment"
import type { SaleDetail } from "@/types/sales"
import { pairedAreaStrings, sqftToSqyd, sqydToSqft } from "@/lib/area"
import api from "@/lib/api"
import {
  exportInventoryWorkbook,
  parseInventoryWorkbook,
  type ImportRow,
  type InventoryRow,
  type ExportFloorDetail,
} from "./inventoryExcel"

const STATUSES: Array<{ value: FloorStatus; label: string }> = [
  { value: "AVAILABLE", label: "Available" },
  { value: "SOLD", label: "Sold" },
  { value: "HOLD", label: "Hold" },
  { value: "INVESTOR_UNIT", label: "Investor Unit" },
  { value: "CANCELLED", label: "Cancelled" },
]

const STATUS_STYLES: Record<FloorStatus, string> = {
  AVAILABLE: "bg-white text-gray-800",
  SOLD: "bg-green-200 text-green-950",
  HOLD: "bg-yellow-200 text-yellow-950",
  INVESTOR_UNIT: "bg-blue-200 text-blue-950",
  CANCELLED: "bg-gray-300 text-gray-800",
}

type SaveState = "saved" | "saving" | "failed"
type SortKey = "plot_code" | "area_sqyd" | "area_sqft" | "type" | "plc"
type EditAction =
  | { kind: "plot"; plotId: number; field: keyof UpdatePlotPayload; before: string | number | null; after: string | number | null }
  | { kind: "floor"; floorId: number; before: FloorStatus; after: FloorStatus }

type DrawerData = {
  sale?: SaleDetail | null
  customer?: Customer | null
  payments: Payment[]
  notes?: { content: string } | null
}

type StatusWorkflow = { floorIds: number[]; target: FloorStatus } | null

const statusLabel = (status?: FloorStatus | null) =>
  STATUSES.find((item) => item.value === status)?.label ?? "Available"

const errorMessage = (error: unknown) => {
  if (typeof error === "object" && error && "response" in error) {
    const response = (error as { response?: { data?: { detail?: string } } }).response
    return response?.data?.detail ?? "The change could not be saved"
  }
  return error instanceof Error ? error.message : "The change could not be saved"
}

export default function InventorySheetPage() {
  const { society, societies } = useAuth()
  const [rows, setRows] = useState<InventoryRow[]>([])
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState("")
  const [statusFilter, setStatusFilter] = useState("ALL")
  const [typeFilter, setTypeFilter] = useState("ALL")
  const [sort, setSort] = useState<{ key: SortKey; direction: "asc" | "desc" }>({ key: "plot_code", direction: "asc" })
  const [selectedFloorIds, setSelectedFloorIds] = useState<Set<number>>(new Set())
  const [activeFloor, setActiveFloor] = useState<{ plot: Plot; floor: Floor } | null>(null)
  const [editCell, setEditCell] = useState<string | null>(null)
  const [editFloorId, setEditFloorId] = useState<number | null>(null)
  const [saveState, setSaveState] = useState<SaveState>("saved")
  const [notice, setNotice] = useState<{ kind: "error" | "success"; text: string } | null>(null)
  const [undoStack, setUndoStack] = useState<EditAction[]>([])
  const [redoStack, setRedoStack] = useState<EditAction[]>([])
  const [addOpen, setAddOpen] = useState(false)
  const [importRows, setImportRows] = useState<ImportRow[] | null>(null)
  const [importing, setImporting] = useState(false)
  const [selectedRowId, setSelectedRowId] = useState<number | null>(null)
  const [duplicatingPlotId, setDuplicatingPlotId] = useState<number | null>(null)
  const [recentDuplicate, setRecentDuplicate] = useState<{ sourceId: number; copyId: number } | null>(null)
  const [addingFloorPlotId, setAddingFloorPlotId] = useState<number | null>(null)
  const [statusMenu, setStatusMenu] = useState<{ x: number; y: number; floor: Floor } | null>(null)
  const [statusWorkflow, setStatusWorkflow] = useState<StatusWorkflow>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const floorOpenTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const societyName = societies.find((item: { society_id: number }) => item.society_id === society)?.society_name ?? "Active Society"

  const loadInventory = useCallback(async () => {
    if (!society) return
    setLoading(true)
    try {
      const [plots, floors] = await Promise.all([getPlots(society), getFloors(society)])
      setRows(plots.map((plot) => ({
        ...plot,
        type: plot.type?.toUpperCase() ?? null,
        floors: floors.filter((floor) => floor.plot_id === plot.plot_id).sort((a, b) => a.floor_no - b.floor_no),
      })))
    } catch (error) {
      setNotice({ kind: "error", text: errorMessage(error) })
    } finally {
      setLoading(false)
    }
  }, [society])

  useEffect(() => { loadInventory() }, [loadInventory])

  const plotTypes = useMemo(() => Array.from(new Set(rows.map((row) => row.type).filter(Boolean))) as string[], [rows])
  const floorNumbers = useMemo(() => {
    const max = Math.max(4, ...rows.flatMap((row) => row.floors.map((floor) => floor.floor_no)))
    return Array.from({ length: max }, (_, index) => index + 1)
  }, [rows])

  const filteredRows = useMemo(() => {
    const term = search.trim().toLowerCase()
    const result = [...rows]
      .filter((row) => !term || row.plot_code.toLowerCase().includes(term) || row.floors.some((floor) => `${row.plot_code}-${floor.floor_no}`.toLowerCase().includes(term)))
      .filter((row) => typeFilter === "ALL" || row.type === typeFilter)
      .map((row) => ({
        ...row,
        floors: statusFilter === "ALL" ? row.floors : row.floors.filter((floor) => floor.status === statusFilter),
      }))
      .filter((row) => statusFilter === "ALL" || row.floors.length > 0)
      .sort((a, b) => {
        const left = a[sort.key] ?? ""
        const right = b[sort.key] ?? ""
        const result = typeof left === "number" && typeof right === "number"
          ? left - right
          : String(left).localeCompare(String(right), undefined, { numeric: true })
        return sort.direction === "asc" ? result : -result
      })
    if (recentDuplicate) {
      const sourceIndex = result.findIndex((row) => row.plot_id === recentDuplicate.sourceId)
      const copyIndex = result.findIndex((row) => row.plot_id === recentDuplicate.copyId)
      if (sourceIndex >= 0 && copyIndex >= 0) {
        const [copy] = result.splice(copyIndex, 1)
        const updatedSourceIndex = result.findIndex((row) => row.plot_id === recentDuplicate.sourceId)
        result.splice(updatedSourceIndex + 1, 0, copy)
      }
    }
    return result
  }, [rows, search, statusFilter, typeFilter, sort, recentDuplicate])

  const pushHistory = (action: EditAction) => {
    setUndoStack((stack) => [...stack.slice(-49), action])
    setRedoStack([])
  }

  const patchFloorLocally = (floorId: number, patch: Partial<Floor>) => {
    setRows((current) => current.map((row) => ({
      ...row,
      floors: row.floors.map((floor) => floor.floor_id === floorId ? { ...floor, ...patch } : floor),
    })))
  }

  const requestStatusChange = (floorIds: number[], target: FloorStatus) => {
    const changed = floorIds.filter((id) => rows.flatMap((row) => row.floors).find((floor) => floor.floor_id === id)?.status !== target)
    if (changed.length) setStatusWorkflow({ floorIds: changed, target })
  }

  const saveFloorStatus = async (floorId: number, status: FloorStatus, recordHistory = true) => {
    const current = rows.flatMap((row) => row.floors).find((floor) => floor.floor_id === floorId)
    const before = current?.status ?? "AVAILABLE"
    if (before === status) return
    patchFloorLocally(floorId, { status })
    setSaveState("saving")
    try {
      const updated = await updateFloorStatus(floorId, status)
      patchFloorLocally(floorId, updated)
      if (recordHistory) pushHistory({ kind: "floor", floorId, before, after: status })
      setSaveState("saved")
    } catch (error) {
      patchFloorLocally(floorId, { status: before })
      setSaveState("failed")
      setNotice({ kind: "error", text: errorMessage(error) })
      throw error
    }
  }

  const savePlotField = async (plotId: number, field: keyof UpdatePlotPayload, rawValue: string) => {
    const plot = rows.find((row) => row.plot_id === plotId)
    if (!plot) return
    const numeric = field === "area_sqyd" || field === "area_sqft"
    const after = numeric ? (rawValue ? Number(rawValue) : null) : field === "plot_code" || field === "type" ? rawValue.trim().toUpperCase() || null : rawValue.trim() || null
    const before = plot[field as keyof Plot] as string | number | null
    if (before === after) { setEditCell(null); return }

    const areaPatch = field === "area_sqyd" ? { area_sqyd: after as number | null, area_sqft: after == null ? null : sqydToSqft(after as number) }
      : field === "area_sqft" ? { area_sqft: after as number | null, area_sqyd: after == null ? null : sqftToSqyd(after as number) } : { [field]: after }
    setRows((current) => current.map((row) => row.plot_id === plotId ? { ...row, ...areaPatch } : row))
    setEditCell(null)
    setSaveState("saving")
    try {
      const updated = await updatePlot(plotId, { [field]: after })
      setRows((current) => current.map((row) => row.plot_id === plotId ? { ...row, ...updated } : row))
      pushHistory({ kind: "plot", plotId, field, before, after })
      setSaveState("saved")
    } catch (error) {
      setRows((current) => current.map((row) => row.plot_id === plotId ? { ...row, area_sqyd: plot.area_sqyd, area_sqft: plot.area_sqft, [field]: before } : row))
      setSaveState("failed")
      setNotice({ kind: "error", text: errorMessage(error) })
    }
  }

  const applyAction = async (action: EditAction, direction: "undo" | "redo") => {
    const value = direction === "undo" ? action.before : action.after
    if (action.kind === "floor") {
      await saveFloorStatus(action.floorId, value as FloorStatus, false)
    } else {
      setSaveState("saving")
      const updated = await updatePlot(action.plotId, { [action.field]: value })
      setRows((current) => current.map((row) => row.plot_id === action.plotId ? { ...row, ...updated } : row))
      setSaveState("saved")
    }
  }

  const undo = async () => {
    const action = undoStack.at(-1)
    if (!action) return
    try {
      await applyAction(action, "undo")
      setUndoStack((stack) => stack.slice(0, -1))
      setRedoStack((stack) => [...stack, action])
    } catch { /* save handler shows the error */ }
  }

  const redo = async () => {
    const action = redoStack.at(-1)
    if (!action) return
    try {
      await applyAction(action, "redo")
      setRedoStack((stack) => stack.slice(0, -1))
      setUndoStack((stack) => [...stack, action])
    } catch { /* save handler shows the error */ }
  }

  const applyBulkStatus = async (status: FloorStatus) => {
    requestStatusChange(Array.from(selectedFloorIds), status)
  }

  const handleFloorClick = (event: React.MouseEvent, plot: Plot, floor: Floor) => {
    if (event.ctrlKey || event.metaKey || event.shiftKey) {
      setSelectedFloorIds((current) => {
        const next = new Set(current)
        if (next.has(floor.floor_id)) next.delete(floor.floor_id)
        else next.add(floor.floor_id)
        return next
      })
    } else {
      setSelectedFloorIds(new Set([floor.floor_id]))
      if (floorOpenTimer.current) clearTimeout(floorOpenTimer.current)
      floorOpenTimer.current = setTimeout(() => setActiveFloor({ plot, floor }), 220)
    }
  }

  const handleGridKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement
    const cell = target.closest<HTMLElement>("[data-cell]")
    if (!cell) return
    const cells = Array.from(event.currentTarget.querySelectorAll<HTMLElement>("[data-cell]"))
    const index = cells.indexOf(cell)
    if (event.key === "Enter") {
      event.preventDefault()
      const floorId = Number(cell.dataset.floorId)
      if (floorId) setEditFloorId(floorId)
      else if (cell.dataset.editKey) setEditCell(cell.dataset.editKey)
    } else if (event.key === "Escape") {
      setEditCell(null)
      setEditFloorId(null)
      cell.focus()
    } else if (["ArrowRight", "ArrowLeft", "ArrowDown", "ArrowUp"].includes(event.key)) {
      event.preventDefault()
      const columns = 5 + floorNumbers.length
      const delta = event.key === "ArrowRight" ? 1 : event.key === "ArrowLeft" ? -1 : event.key === "ArrowDown" ? columns : -columns
      cells[index + delta]?.focus()
    } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "c") {
      const selected = rows.flatMap((row) => row.floors).filter((floor) => selectedFloorIds.has(floor.floor_id))
      navigator.clipboard.writeText(selected.map((floor) => floor.status).join("\t"))
    } else if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "v") {
      navigator.clipboard.readText().then((text) => {
        const status = text.trim().toUpperCase().replaceAll(" ", "_") as FloorStatus
        if (STATUSES.some((item) => item.value === status)) applyBulkStatus(status)
      })
    }
  }

  const handleImportFile = async (file?: File) => {
    if (!file) return
    try {
      const brokers = society ? await getBrokers(society) : []
      setImportRows(await parseInventoryWorkbook(file, rows.map((row) => row.plot_code), brokers.map((broker) => broker.phone ?? "").filter(Boolean)))
    } catch (error) {
      setNotice({ kind: "error", text: errorMessage(error) })
    } finally {
      if (fileInputRef.current) fileInputRef.current.value = ""
    }
  }

  const confirmImport = async () => {
    if (!society || !importRows || importRows.some((row) => row.errors.length)) return
    setImporting(true)
    try {
      const [existingCustomers, existingBrokers] = await Promise.all([getCustomers(society), getBrokers(society)])
      const customers = [...existingCustomers]
      for (const row of importRows) {
        const plot = await createPlot({
          society_id: society,
          plot_code: row.plotCode,
          area_sqyd: row.areaSqyd,
          area_sqft: row.areaSqft,
          type: row.type || null,
          plc: row.plc || null,
        })
        for (let index = 0; index < row.floors.length; index += 1) {
          const floor = await createFloor({ plot_id: plot.plot_id, floor_no: index + 1 })
          const imported = row.floors[index]
          if (imported.roofRights) await updateFloor(floor.floor_id, { roof_rights_info: imported.roofRights })
          if (imported.notes) await updateFloorNotes(floor.floor_id, imported.notes)
          if (imported.status === "CANCELLED") await updateFloorStatus(floor.floor_id, "CANCELLED")
          if (["HOLD", "SOLD", "INVESTOR_UNIT"].includes(imported.status)) {
            let customer = customers.find((item) => item.pan?.toUpperCase() === imported.customerPan)
            if (!customer) {
              customer = await createCustomer({ society_id: society, full_name: imported.customerName, pan: imported.customerPan })
              customers.push(customer)
            }
            const broker = existingBrokers.find((item) => item.phone === imported.brokerPhone)
            if (!broker) throw new Error(`No broker with phone ${imported.brokerPhone} for plot ${row.plotCode}`)
            const sale = await createSale({
              floor_id: floor.floor_id,
              broker_id: broker.broker_id,
              customer_id: customer.customer_id,
              total_value: imported.totalValue ?? 0,
              payment_plan: "30:10:60",
              payments: imported.tokenTotal || imported.tokenPaid ? [{ milestone: "TOKEN", total_amount: imported.tokenTotal, paid_amount: imported.tokenPaid }] : undefined,
            })
            if (imported.status === "SOLD" || imported.status === "INVESTOR_UNIT") await updateSaleStatus(sale.sale_id, imported.status)
          }
        }
      }
      setImportRows(null)
      await loadInventory()
      setNotice({ kind: "success", text: "Inventory imported successfully" })
    } catch (error) {
      setNotice({ kind: "error", text: `Import stopped: ${errorMessage(error)}` })
      await loadInventory()
    } finally {
      setImporting(false)
    }
  }

  const toggleSort = (key: SortKey) => setSort((current) => ({
    key,
    direction: current.key === key && current.direction === "asc" ? "desc" : "asc",
  }))

  const exportFullInventory = async () => {
    setSaveState("saving")
    try {
      await api.post("/auth/require-recent-password")
      const details: Record<number, ExportFloorDetail> = {}
      const [sales, customers, brokers] = await Promise.all([getSales(society), getCustomers(society), getBrokers(society)])
      const activeUnits = filteredRows.flatMap((row) => row.floors.map((floor) => ({ row, floor }))).filter(({ floor }) => floor.active_sale_id)
      await Promise.all(activeUnits.map(async ({ floor }) => {
        const sale = sales.find((item) => item.sale_id === floor.active_sale_id)
        const [payments, notes] = await Promise.all([
          getSalePayments(floor.active_sale_id as number),
          getFloorNotes(floor.floor_id).catch(() => null),
        ])
        const token = payments.find((payment) => payment.milestone === "TOKEN")
        const customer = customers.find((item) => item.customer_id === sale?.customer_id)
        const broker = brokers.find((item) => item.broker_id === sale?.broker_id)
        details[floor.floor_id] = {
          customerName: customer?.full_name,
          customerPan: customer?.pan,
          brokerPhone: broker?.phone,
          totalValue: sale?.total_value,
          tokenTotal: token?.total_amount,
          tokenPaid: token?.paid_amount,
          notes: notes?.content,
        }
      }))
      await exportInventoryWorkbook(filteredRows, societyName, details)
      setSaveState("saved")
    } catch (error) {
      setSaveState("failed")
      setNotice({ kind: "error", text: `Export failed: ${errorMessage(error)}` })
    }
  }

  const duplicateRow = async (source: InventoryRow) => {
    if (!society || duplicatingPlotId) return
    setDuplicatingPlotId(source.plot_id)
    setSaveState("saving")
    try {
      const copyCode = nextCopyCode(source.plot_code, rows.map((row) => row.plot_code))
      const copy = await createPlot({
        society_id: society,
        plot_code: copyCode,
        area_sqyd: source.area_sqyd,
        area_sqft: source.area_sqft,
        type: source.type?.toUpperCase() ?? null,
        plc: source.plc,
      })
      for (const floor of source.floors) {
        await createFloor({ plot_id: copy.plot_id, floor_no: floor.floor_no, floor_value: floor.floor_value })
      }
      await loadInventory()
      setRecentDuplicate({ sourceId: source.plot_id, copyId: copy.plot_id })
      setSelectedRowId(copy.plot_id)
      setNotice({ kind: "success", text: `${copyCode} was created directly below ${source.plot_code}. Sale and customer records were not copied.` })
      setSaveState("saved")
    } catch (error) {
      setSaveState("failed")
      setNotice({ kind: "error", text: `Duplicate failed: ${errorMessage(error)}` })
      await loadInventory()
    } finally { setDuplicatingPlotId(null) }
  }

  const addNextFloor = async (plot: InventoryRow) => {
    if (addingFloorPlotId !== null) return
    const nextFloorNo = Math.max(0, ...plot.floors.map((floor) => floor.floor_no)) + 1
    setAddingFloorPlotId(plot.plot_id)
    try {
      await createFloor({ plot_id: plot.plot_id, floor_no: nextFloorNo })
      await loadInventory()
      setNotice({ kind: "success", text: `Floor ${nextFloorNo} added to ${plot.plot_code}.` })
    } catch (error) {
      setNotice({ kind: "error", text: `Could not add floor: ${errorMessage(error)}` })
    } finally { setAddingFloorPlotId(null) }
  }

  const removePlot = async (row: InventoryRow) => {
    const confirmed = window.confirm(`Delete plot ${row.plot_code} and all of its floors? This is allowed only when none of its floors has sale history.`)
    if (!confirmed) return
    try {
      await deletePlot(row.plot_id)
      if (selectedRowId === row.plot_id) setSelectedRowId(null)
      await loadInventory()
      setNotice({ kind: "success", text: `${row.plot_code} and its floors were deleted.` })
    } catch (error) { setNotice({ kind: "error", text: errorMessage(error) }) }
  }

  const editableCell = (row: InventoryRow, field: keyof UpdatePlotPayload, value: string | number | null | undefined, className: string) => {
    const key = `${row.plot_id}-${field}`
    const editing = editCell === key
    return (
      <td
        data-cell
        data-edit-key={key}
        tabIndex={0}
        onDoubleClick={() => setEditCell(key)}
        className={`border-r border-b border-gray-300 p-0 text-center text-xs font-medium outline-none focus:ring-2 focus:ring-inset focus:ring-[#D4A22A] ${className}`}
      >
        {editing ? (
          <input
            autoFocus
            defaultValue={value ?? ""}
            type={field === "area_sqyd" || field === "area_sqft" ? "number" : "text"}
            onBlur={(event) => savePlotField(row.plot_id, field, event.target.value)}
            onKeyDown={(event) => {
              if (event.key === "Enter") event.currentTarget.blur()
              if (event.key === "Escape") setEditCell(null)
            }}
            onChange={field === "type" || field === "plot_code" ? (event) => { event.currentTarget.value = event.currentTarget.value.toUpperCase() } : undefined}
            className="h-8 w-full bg-amber-50 px-2 text-center uppercase outline-none"
          />
        ) : (
          <span className="block min-h-8 px-2 py-2">{value || "—"}</span>
        )}
      </td>
    )
  }

  if (!society) return <SocietySelectionPrompt pageName="the inventory sheet" />

  return (
    <div className="flex h-full min-h-0 flex-col bg-[#f7f6f1]">
      <div className="border-b border-gray-300 bg-[#f7f6f1] px-4 py-4 lg:px-6">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="space-y-2">
            <h1 className="text-2xl font-bold text-gray-950">Inventory Sheet</h1>
            <SocietySelector compact />
          </div>
          <div className={`flex items-center gap-2 text-xs font-medium ${saveState === "failed" ? "text-red-700" : "text-gray-500"}`}>
            <span className={`h-2 w-2 rounded-full ${saveState === "saving" ? "animate-pulse bg-amber-500" : saveState === "failed" ? "bg-red-600" : "bg-green-600"}`} />
            {saveState === "saving" ? "Saving…" : saveState === "failed" ? "Save failed" : "All changes saved"}
          </div>
        </div>

        {notice && (
          <div className={`mt-3 flex items-center justify-between rounded border px-3 py-2 text-sm ${notice.kind === "error" ? "border-red-200 bg-red-50 text-red-800" : "border-green-200 bg-green-50 text-green-800"}`}>
            <span>{notice.text}</span><button onClick={() => setNotice(null)} aria-label="Dismiss"><X size={15} /></button>
          </div>
        )}

        <div className="mt-4 flex flex-wrap items-center gap-3">
          <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <label className="relative min-w-52 flex-1 lg:max-w-72">
            <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
            <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search plot" className="h-9 w-full rounded border border-gray-300 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#D4A22A]" />
          </label>
          <select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)} className="h-9 rounded border border-gray-300 bg-white px-3 text-sm">
            <option value="ALL">All statuses</option>{STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
          </select>
          <select value={typeFilter} onChange={(event) => setTypeFilter(event.target.value)} className="h-9 rounded border border-gray-300 bg-white px-3 text-sm">
            <option value="ALL">All plot types</option>{plotTypes.map((type) => <option key={type} value={type}>Type {type}</option>)}
          </select>
          </div>
          <div className="ml-auto flex flex-wrap items-center justify-end gap-2">
          <button onClick={undo} disabled={!undoStack.length} className="toolbar-button" title="Undo last saved cell change"><Undo2 size={16} /> <span>Undo</span></button>
          <button onClick={redo} disabled={!redoStack.length} className="toolbar-button" title="Redo last undone change"><Redo2 size={16} /> <span>Redo</span></button>
          <span className="mx-1 hidden h-7 w-px bg-gray-300 xl:block" />
          <button onClick={() => { const row = rows.find((item) => item.plot_id === selectedRowId); if (row) void duplicateRow(row) }} disabled={!selectedRowId || duplicatingPlotId !== null} className="toolbar-button" title="Create a copy directly below the selected row"><Copy size={16} /> {duplicatingPlotId ? "Duplicating…" : "Duplicate Row"}</button>
          <input ref={fileInputRef} type="file" accept=".xlsx" hidden onChange={(event) => handleImportFile(event.target.files?.[0])} />
          <button onClick={() => fileInputRef.current?.click()} className="toolbar-button"><Download size={15} /> Import Excel</button>
          <button onClick={() => void exportFullInventory()} className="toolbar-button"><Upload size={15} /> Export Excel</button>
          <button onClick={() => setAddOpen(true)} className="inline-flex h-9 items-center gap-2 rounded bg-[#D4A22A] px-4 text-sm font-semibold text-black hover:bg-[#c49420]"><Plus size={16} /> Add Plot</button>
          </div>
        </div>

        {selectedFloorIds.size > 1 && (
          <div className="mt-3 flex items-center gap-3 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-sm">
            <strong>{selectedFloorIds.size} floor cells selected</strong>
            <select defaultValue="" onChange={(event) => { if (event.target.value) applyBulkStatus(event.target.value as FloorStatus); event.target.value = "" }} className="h-8 rounded border border-amber-300 bg-white px-2">
              <option value="">Apply status…</option>{STATUSES.map((status) => <option key={status.value} value={status.value}>{status.label}</option>)}
            </select>
          </div>
        )}
      </div>

      <div className="min-h-0 flex-1 overflow-auto" onKeyDown={handleGridKeyDown}>
        <table className="w-max min-w-full border-separate border-spacing-0 bg-white text-xs">
          <thead className="sticky top-0 z-30 bg-[#dbe3f3] text-gray-900">
            <tr>
              <th className="sticky left-0 z-40 w-11 border-r border-b border-gray-500 px-2 py-2">#</th>
              <th onClick={() => toggleSort("plot_code")} className="sticky left-11 z-40 w-24 cursor-pointer border-r border-b border-gray-500 px-2 py-2">Plot No.</th>
              <th onClick={() => toggleSort("area_sqyd")} className="sticky left-[140px] z-40 w-30 cursor-pointer border-r border-b border-gray-500 px-2 py-2">Plot Size (Sq.yd)</th>
              <th onClick={() => toggleSort("area_sqft")} className="sticky left-[260px] z-40 w-30 cursor-pointer border-r border-b border-gray-500 px-2 py-2">Area (Sq.ft)</th>
              <th onClick={() => toggleSort("type")} className="sticky left-[380px] z-40 w-18 cursor-pointer border-r border-b border-gray-500 px-2 py-2">Type</th>
              {floorNumbers.map((floor) => <th key={floor} className="min-w-38 border-r border-b border-gray-500 px-2 py-2">{floor}{floor === 1 ? "st" : floor === 2 ? "nd" : floor === 3 ? "rd" : "th"} Floor</th>)}
              <th onClick={() => toggleSort("plc")} className="min-w-28 cursor-pointer border-r border-b border-gray-500 px-2 py-2">PLC</th>
              <th className="min-w-60 border-b border-gray-500 px-2 py-2">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={floorNumbers.length + 7} className="p-12 text-center text-gray-500">Loading real inventory…</td></tr>
            ) : filteredRows.map((row, rowIndex) => (
              <tr key={row.plot_id} className={`hover:bg-gray-50 ${selectedRowId === row.plot_id ? "inventory-row-selected" : ""}`}>
                <td tabIndex={0} title="Select the entire row; press Ctrl+D to duplicate" onClick={() => setSelectedRowId(row.plot_id)} onKeyDown={(event) => { if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === "d") { event.preventDefault(); void duplicateRow(row) } }} className={`sticky left-0 z-20 cursor-pointer border-r border-b border-gray-300 px-2 text-center outline-none focus:ring-2 focus:ring-inset focus:ring-[#D4A22A] ${selectedRowId === row.plot_id ? "bg-amber-200 font-bold text-black" : "bg-gray-100 text-gray-500"}`}>{rowIndex + 1}</td>
                {editableCell(row, "plot_code", row.plot_code, "sticky left-11 z-20 bg-white font-bold")}
                {editableCell(row, "area_sqyd", row.area_sqyd, "sticky left-[140px] z-20 bg-white")}
                {editableCell(row, "area_sqft", row.area_sqft, "sticky left-[260px] z-20 bg-white")}
                {editableCell(row, "type", row.type, "sticky left-[380px] z-20 bg-white")}
                {floorNumbers.map((floorNo) => {
                  const floor = row.floors.find((item) => item.floor_no === floorNo)
                  if (!floor) return <td key={floorNo} className="h-9 border-r border-b border-gray-300 bg-gray-50" />
                  const status = floor.status ?? "AVAILABLE"
                  const selected = selectedFloorIds.has(floor.floor_id)
                  return (
                    <td
                      key={floor.floor_id}
                      data-cell
                      data-floor-id={floor.floor_id}
                      tabIndex={0}
                      onClick={(event) => handleFloorClick(event, row, floor)}
                      onContextMenu={(event) => {
                        event.preventDefault()
                        event.stopPropagation()
                        if (floorOpenTimer.current) clearTimeout(floorOpenTimer.current)
                        setSelectedFloorIds(new Set([floor.floor_id]))
                        setStatusMenu({ x: Math.min(event.clientX, document.documentElement.clientWidth - 190), y: Math.min(event.clientY, document.documentElement.clientHeight - 230), floor })
                      }}
                      onDoubleClick={(event) => {
                        event.stopPropagation()
                        if (floorOpenTimer.current) clearTimeout(floorOpenTimer.current)
                        setActiveFloor(null)
                        setEditFloorId(floor.floor_id)
                      }}
                      className={`h-9 border-r border-b border-gray-300 p-0 text-center outline-none ${STATUS_STYLES[status]} ${selected ? "ring-2 ring-inset ring-[#D4A22A]" : "focus:ring-2 focus:ring-inset focus:ring-[#D4A22A]"}`}
                    >
                      {editFloorId === floor.floor_id ? (
                        <select
                          autoFocus
                          value={status}
                          aria-label={`${row.plot_code} floor ${floorNo} status`}
                          onClick={(event) => event.stopPropagation()}
                          onBlur={() => setEditFloorId(null)}
                          onChange={(event) => {
                            requestStatusChange([floor.floor_id], event.target.value as FloorStatus)
                            setEditFloorId(null)
                          }}
                          className="h-full w-full cursor-pointer bg-transparent px-2 text-center text-xs font-semibold outline-none"
                        >
                          {STATUSES.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}
                        </select>
                      ) : (
                        <span className="block px-2 py-2 font-semibold">{statusLabel(status)}</span>
                      )}
                    </td>
                  )
                })}
                {editableCell(row, "plc", row.plc, "bg-white")}
                <td className="border-b border-gray-300 bg-white px-2 text-center">
                  <div className="flex items-center justify-center gap-3"><button onClick={() => void addNextFloor(row)} disabled={addingFloorPlotId !== null} title="Immediately add the next floor" className="inline-flex items-center gap-1 font-semibold text-gray-700 hover:text-[#9a7118] disabled:opacity-40"><Plus size={14} /> {addingFloorPlotId === row.plot_id ? "Adding…" : "Floor"}</button><button onClick={() => void duplicateRow(row)} disabled={duplicatingPlotId !== null} title="Create a copy directly below" className="inline-flex items-center gap-1 text-gray-600 hover:text-[#9a7118] disabled:opacity-40"><Copy size={14} /> Duplicate</button><button onClick={() => row.floors[0] && setActiveFloor({ plot: row, floor: row.floors[0] })} className="inline-flex items-center gap-1 text-gray-700 hover:text-[#9a7118]"><Eye size={14} /> View</button><button onClick={() => void removePlot(row)} title="Delete plot" className="text-red-600 hover:text-red-800"><Trash2 size={14} /></button></div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center gap-5 border-t border-gray-300 bg-white px-4 py-2 text-xs text-gray-600">
        <span><strong>{filteredRows.length}</strong> total plots</span>
        <span><strong>{filteredRows.reduce((total, row) => total + row.floors.length, 0)}</strong> total units</span>
        <span><strong>{selectedFloorIds.size}</strong> selected cells</span>
        <span className="ml-auto">Press Enter to edit · Ctrl+C / Ctrl+V supported for statuses</span>
      </div>

      {activeFloor && (
        <FloorDetailsDrawer
          plot={activeFloor.plot}
          floor={rows.flatMap((row) => row.floors).find((floor) => floor.floor_id === activeFloor.floor.floor_id) ?? activeFloor.floor}
          onClose={() => setActiveFloor(null)}
          onSaved={(floor) => patchFloorLocally(floor.floor_id, floor)}
          onDeleted={async () => { setActiveFloor(null); await loadInventory(); setNotice({ kind: "success", text: "Floor deleted." }) }}
          onError={(text) => setNotice({ kind: "error", text })}
        />
      )}
      {addOpen && <AddPlotDrawer societyId={society} existingCodes={rows.map((row) => row.plot_code)} onClose={() => setAddOpen(false)} onCreated={async () => { setAddOpen(false); await loadInventory() }} />}
      {statusWorkflow && <StatusWorkflowDrawer societyId={society} workflow={statusWorkflow} floors={rows.flatMap((row) => row.floors)} onClose={() => setStatusWorkflow(null)} onComplete={async (message) => { setStatusWorkflow(null); await loadInventory(); setNotice({ kind: "success", text: message }) }} />}
      {statusMenu && <div className="fixed inset-0 z-50" onMouseDown={() => setStatusMenu(null)}><div role="menu" aria-label="Change floor status" style={{ left: statusMenu.x, top: statusMenu.y }} onMouseDown={(event) => event.stopPropagation()} className="fixed w-44 overflow-hidden rounded-md border border-gray-300 bg-white py-1 shadow-xl"><p className="border-b border-gray-200 px-3 py-2 text-xs font-semibold uppercase text-gray-500">Change status</p>{STATUSES.map((item) => <button key={item.value} role="menuitem" onClick={() => { setStatusMenu(null); requestStatusChange([statusMenu.floor.floor_id], item.value) }} className={`flex w-full items-center gap-2 px-3 py-2 text-left text-sm hover:bg-amber-50 ${statusMenu.floor.status === item.value ? "font-bold text-[#8a6514]" : "text-gray-700"}`}><span className={`h-2.5 w-2.5 rounded-full border border-gray-400 ${STATUS_STYLES[item.value].split(" ")[0]}`} />{item.label}{statusMenu.floor.status === item.value && <span className="ml-auto">✓</span>}</button>)}</div></div>}
      {importRows && <ImportPreview rows={importRows} importing={importing} onClose={() => setImportRows(null)} onConfirm={confirmImport} />}
    </div>
  )
}

function FloorDetailsDrawer({ plot, floor, onClose, onSaved, onDeleted, onError }: { plot: Plot; floor: Floor; onClose: () => void; onSaved: (floor: Floor) => void; onDeleted: () => void; onError: (text: string) => void }) {
  const [data, setData] = useState<DrawerData | null>(null)
  const [logs, setLogs] = useState<FloorLog[]>([])
  const [roofRights, setRoofRights] = useState(floor.roof_rights_info ?? "")
  const [notes, setNotes] = useState("")
  const [saving, setSaving] = useState(false)
  const [activityOpen, setActivityOpen] = useState(false)

  useEffect(() => {
    Promise.all([getPlotDetail(plot.plot_code, floor.floor_no), getFloorLogs(floor.floor_id)])
      .then(([detail, activity]) => {
        setData(detail as DrawerData)
        setNotes(detail.notes?.content ?? "")
        setLogs(activity)
      })
      .catch((error) => onError(errorMessage(error)))
    // The drawer is reloaded only when a different unit is opened. The callback is
    // intentionally excluded because it is recreated by the parent on each render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [floor.floor_id, floor.floor_no, plot.plot_code])

  const token = data?.payments.find((payment) => payment.milestone === "TOKEN")
  const save = async () => {
    setSaving(true)
    try {
      const updated = await updateFloor(floor.floor_id, {
        roof_rights_info: roofRights || null,
      })
      if (notes !== (data?.notes?.content ?? "")) await updateFloorNotes(floor.floor_id, notes)
      onSaved(updated)
      onClose()
    } catch (error) { onError(errorMessage(error)) } finally { setSaving(false) }
  }

  const remove = async () => {
    if (!window.confirm(`Delete floor ${floor.floor_no} from ${plot.plot_code}? Floors with sale history cannot be deleted.`)) return
    setSaving(true)
    try { await deleteFloor(floor.floor_id); onDeleted() }
    catch (error) { onError(errorMessage(error)) }
    finally { setSaving(false) }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/35" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}>
      <aside className="h-full w-full max-w-md overflow-y-auto border-l border-gray-300 bg-[#faf9f5] shadow-xl">
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-gray-300 bg-black px-5 py-4 text-white">
          <div><h2 className="font-bold">{plot.plot_code} · Floor {floor.floor_no}</h2><p className="text-xs text-gray-300">Unit details and workflow</p></div>
          <button onClick={onClose} aria-label="Close"><X size={20} /></button>
        </div>
        <div className="space-y-5 p-5 text-sm">
          <Detail label="Current status" value={statusLabel(floor.status)} />
          <Detail label="Customer / investor" value={data?.customer?.full_name ?? "Not assigned"} />
          <Detail label="Sale date" value={data?.sale?.initiated_at ? new Date(data.sale.initiated_at).toLocaleDateString() : "—"} />
          <Detail label="Token amount" value={token?.paid_amount != null ? `₹${Number(token.paid_amount).toLocaleString("en-IN")}` : "—"} />
          <Detail label="Token status" value={token?.status ?? "—"} />
          <label className="block"><span className="mb-1 block text-xs font-semibold uppercase text-gray-500">Roof-rights information</span><input value={roofRights} onChange={(event) => setRoofRights(event.target.value)} placeholder="No roof-rights information" className="h-10 w-full rounded border border-gray-300 bg-white px-3" /></label>
          <label className="block"><span className="mb-1 block text-xs font-semibold uppercase text-gray-500">Notes</span><textarea value={notes} onChange={(event) => setNotes(event.target.value)} rows={5} className="w-full rounded border border-gray-300 bg-white p-3" /></label>
          {floor.status === "AVAILABLE" && <p className="rounded border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">To place this unit on hold, assign a customer through the existing sale workflow first.</p>}
          <section className="overflow-hidden rounded border border-gray-300 bg-white">
            <button type="button" onClick={() => setActivityOpen((open) => !open)} aria-expanded={activityOpen} className="flex w-full items-center gap-2 px-3 py-3 text-left font-semibold text-[#7d5b12] hover:bg-amber-50">
              <History size={16} /> Activity history ({logs.length})
              <ChevronDown size={16} className={`ml-auto transition-transform ${activityOpen ? "rotate-180" : ""}`} />
            </button>
            {activityOpen && <div className="max-h-72 space-y-3 overflow-y-auto border-t border-gray-200 p-3">
              {logs.length ? logs.map((log) => <div key={log.log_id} className="border-l-2 border-[#D4A22A] pl-3 text-xs">
                <p className="font-semibold text-gray-900">{statusLabel(log.old_status)} → {statusLabel(log.new_status)}</p>
                <p className="mt-1 text-gray-600">{log.changed_by_name || `User ${log.changed_by}`} · {new Date(log.changed_at).toLocaleString()}</p>
              </div>) : <p className="text-xs text-gray-500">No activity has been recorded for this floor yet.</p>}
            </div>}
          </section>
        </div>
        <div className="sticky bottom-0 flex justify-end gap-2 border-t border-gray-300 bg-white p-4">
          <button onClick={remove} disabled={saving} className="mr-auto inline-flex h-9 items-center gap-2 rounded border border-red-300 px-3 text-sm font-semibold text-red-700 hover:bg-red-50 disabled:opacity-50"><Trash2 size={15} /> Delete Floor</button>
          <button onClick={onClose} className="h-9 rounded border border-gray-300 px-4 text-sm">Cancel</button>
          <button onClick={save} disabled={saving} className="h-9 rounded bg-[#D4A22A] px-4 text-sm font-semibold text-black disabled:opacity-50">{saving ? "Saving…" : "Save Changes"}</button>
        </div>
      </aside>
    </div>
  )
}

function Detail({ label, value }: { label: string; value: string }) {
  return <div className="grid grid-cols-[130px_1fr] gap-3 border-b border-gray-200 pb-2"><span className="text-xs font-semibold uppercase text-gray-500">{label}</span><span className="font-medium text-gray-900">{value}</span></div>
}

function StatusWorkflowDrawer({ societyId, workflow, floors, onClose, onComplete }: { societyId: number; workflow: NonNullable<StatusWorkflow>; floors: Floor[]; onClose: () => void; onComplete: (message: string) => void }) {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [brokers, setBrokers] = useState<Broker[]>([])
  const [form, setForm] = useState({ customerId: "", brokerId: "", totalValue: "", commission: "", tokenAmount: "", tokenPaid: "", paymentPlan: "30:10:60" })
  const [loadingOptions, setLoadingOptions] = useState(true)
  const [saving, setSaving] = useState(false)
  const [errors, setErrors] = useState<string[]>([])
  const selectedFloors = workflow.floorIds.map((id) => floors.find((floor) => floor.floor_id === id)).filter((floor): floor is Floor => Boolean(floor))
  const needsNewSale = ["HOLD", "SOLD", "INVESTOR_UNIT"].includes(workflow.target) && selectedFloors.some((floor) => !floor.active_sale_id)

  useEffect(() => {
    Promise.all([getCustomers(societyId), getBrokers(societyId)])
      .then(([customerRows, brokerRows]) => { setCustomers(customerRows); setBrokers(brokerRows) })
      .catch((error) => setErrors([errorMessage(error)]))
      .finally(() => setLoadingOptions(false))
  }, [societyId])

  const updateForm = (field: keyof typeof form, value: string) => setForm((current) => ({ ...current, [field]: value }))
  const validate = () => {
    const next: string[] = []
    if (needsNewSale && !form.customerId) next.push("Select the customer or investor required for the sale.")
    if (needsNewSale && !form.brokerId) next.push("Select the broker required for the sale.")
    if (needsNewSale && !(Number(form.totalValue) > 0)) next.push("Enter a sale value greater than zero.")
    return next
  }

  const run = async () => {
    const validation = validate()
    if (validation.length) { setErrors(validation); return }
    setSaving(true); setErrors([])
    const failures: string[] = []
    let completed = 0
    for (const floor of selectedFloors) {
      try {
        if (workflow.target === "AVAILABLE") {
          if (floor.active_sale_id) await updateSaleStatus(floor.active_sale_id, "CANCELLED")
          else await updateFloorStatus(floor.floor_id, "AVAILABLE")
        } else if (workflow.target === "CANCELLED") {
          if (floor.active_sale_id) await updateSaleStatus(floor.active_sale_id, "CANCELLED")
          await updateFloorStatus(floor.floor_id, "CANCELLED")
        } else {
          let saleId = floor.active_sale_id
          if (!saleId) {
            const tokenTotal = Number(form.tokenAmount) || 0
            const tokenPaid = Number(form.tokenPaid) || 0
            const sale = await createSale({
              floor_id: floor.floor_id,
              customer_id: Number(form.customerId),
              broker_id: Number(form.brokerId),
              total_value: Number(form.totalValue),
              payment_plan: form.paymentPlan as "30:10:60" | "30:70" | "40:60",
              commission_amount: Number(form.commission) || null,
              payments: tokenTotal || tokenPaid ? [{ milestone: "TOKEN", total_amount: tokenTotal, paid_amount: tokenPaid }] : undefined,
            })
            saleId = sale.sale_id
          }
          if (workflow.target !== "HOLD") await updateSaleStatus(saleId, workflow.target)
        }
        completed += 1
      } catch (error) {
        failures.push(`Floor ${floor.floor_no}: ${errorMessage(error)}`)
      }
    }
    setSaving(false)
    if (failures.length) { setErrors([`${completed} of ${selectedFloors.length} units completed.`, ...failures]); return }
    onComplete(`${selectedFloors.length} unit${selectedFloors.length === 1 ? "" : "s"} changed to ${statusLabel(workflow.target)} with the required workflow records.`)
  }

  return <div className="fixed inset-0 z-50 flex justify-end bg-black/40"><aside className="h-full w-full max-w-lg overflow-y-auto bg-[#faf9f5] shadow-xl">
    <div className="flex items-start justify-between bg-black px-5 py-4 text-white"><div><h2 className="font-bold">Change to {statusLabel(workflow.target)}</h2><p className="mt-1 text-xs text-gray-300">{selectedFloors.length} selected unit{selectedFloors.length === 1 ? "" : "s"}</p></div><button onClick={onClose} aria-label="Close"><X size={20} /></button></div>
    <div className="space-y-4 p-5 text-sm">
      <div className="rounded border border-blue-200 bg-blue-50 p-3 text-blue-900"><strong>Required steps will run together.</strong><p className="mt-1 text-xs">The system will create or update the sale, customer link, token milestone, hold information, active-sale link, and final inventory status as needed.</p></div>
      {errors.length > 0 && <div className="rounded border border-red-300 bg-red-50 p-3 text-red-800"><div className="flex items-center gap-2 font-semibold"><AlertCircle size={17} /> Action required</div><ul className="mt-2 list-disc space-y-1 pl-5 text-xs">{errors.map((error) => <li key={error}>{error}</li>)}</ul></div>}
      {needsNewSale ? <>
        <label className="block"><span className="mb-1 block font-semibold">Customer / investor *</span><select disabled={loadingOptions} value={form.customerId} onChange={(event) => updateForm("customerId", event.target.value)} className="h-10 w-full rounded border border-gray-300 bg-white px-3"><option value="">Select customer</option>{customers.map((customer) => <option key={customer.customer_id} value={customer.customer_id}>{customer.full_name || `Customer ${customer.customer_id}`} {customer.pan ? `· ${customer.pan}` : ""}</option>)}</select></label>
        <label className="block"><span className="mb-1 block font-semibold">Broker *</span><select disabled={loadingOptions} value={form.brokerId} onChange={(event) => updateForm("brokerId", event.target.value)} className="h-10 w-full rounded border border-gray-300 bg-white px-3"><option value="">Select broker</option>{brokers.map((broker) => <option key={broker.broker_id} value={broker.broker_id}>{broker.broker_name || `Broker ${broker.broker_id}`} {broker.phone ? `· ${broker.phone}` : ""}</option>)}</select></label>
        <label className="block"><span className="mb-1 block font-semibold">Payment structure *</span><select value={form.paymentPlan} onChange={(event) => updateForm("paymentPlan", event.target.value)} className="h-10 w-full rounded border border-gray-300 bg-white px-3"><option value="30:10:60">30:10:60 — ATS / Superstructure / Registry</option><option value="30:70">30:70 — ATS / Superstructure</option><option value="40:60">40:60 — ATS / Superstructure</option></select></label>
        <div className="grid grid-cols-2 gap-3"><WorkflowInput label="Sale value *" value={form.totalValue} onChange={(value) => updateForm("totalValue", value)} /><WorkflowInput label="Commission" value={form.commission} onChange={(value) => updateForm("commission", value)} /><WorkflowInput label="Token total" value={form.tokenAmount} onChange={(value) => updateForm("tokenAmount", value)} /><WorkflowInput label="Token paid" value={form.tokenPaid} onChange={(value) => updateForm("tokenPaid", value)} /></div>
      </> : <p className="rounded border border-gray-200 bg-white p-3 text-gray-700">Existing active sale records will be updated; customer and payment records will be preserved.</p>}
      {selectedFloors.length > 1 && <p className="rounded border border-amber-300 bg-amber-50 p-3 text-xs text-amber-900">The same customer, broker and financial values will be applied to every selected unit that does not already have an active sale.</p>}
    </div>
    <div className="sticky bottom-0 flex justify-end gap-2 border-t border-gray-300 bg-white p-4"><button onClick={onClose} className="h-10 rounded border border-gray-300 px-4">Cancel</button><button onClick={run} disabled={saving || loadingOptions} className="h-10 rounded bg-[#D4A22A] px-5 font-semibold disabled:opacity-50">{saving ? "Completing steps…" : "Complete Status Change"}</button></div>
  </aside></div>
}

function WorkflowInput({ label, value, onChange }: { label: string; value: string; onChange: (value: string) => void }) {
  return <label className="block"><span className="mb-1 block font-semibold">{label}</span><input type="number" min="0" value={value} onChange={(event) => onChange(event.target.value)} className="h-10 w-full rounded border border-gray-300 bg-white px-3" /></label>
}

function nextCopyCode(sourceCode: string, existingCodes: string[]) {
  const used = new Set(existingCodes.map((code) => code.toUpperCase()))
  const base = `${sourceCode.toUpperCase()}-COPY`
  if (!used.has(base)) return base
  let copyNumber = 2
  while (used.has(`${base}-${copyNumber}`)) copyNumber += 1
  return `${base}-${copyNumber}`
}

function AddPlotDrawer({ societyId, source, existingCodes, onClose, onCreated }: { societyId: number; source?: InventoryRow; existingCodes: string[]; onClose: () => void; onCreated: () => void }) {
  const [form, setForm] = useState({ plot_code: source ? nextCopyCode(source.plot_code, existingCodes) : "", area_sqyd: source?.area_sqyd?.toString() ?? "", area_sqft: source?.area_sqft?.toString() ?? "", type: source?.type ?? "", plc: source?.plc ?? "", floors: String(source?.floors.length || 4) })
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState("")
  const update = (field: keyof typeof form, value: string) => setForm((current) => ({ ...current, [field]: value }))
  const submit = async () => {
    setSaving(true); setError("")
    try {
      const plot = await createPlot({ society_id: societyId, plot_code: form.plot_code.trim(), area_sqyd: Number(form.area_sqyd) || null, area_sqft: Number(form.area_sqft) || null, type: form.type.trim().slice(0, 1).toUpperCase() || null, plc: form.plc.trim() || null })
      for (let floorNo = 1; floorNo <= Number(form.floors); floorNo += 1) await createFloor({ plot_id: plot.plot_id, floor_no: floorNo })
      onCreated()
    } catch (cause) { setError(errorMessage(cause)) } finally { setSaving(false) }
  }
  return (
    <div className="fixed inset-0 z-50 flex justify-end bg-black/35"><aside className="h-full w-full max-w-md overflow-y-auto bg-[#faf9f5] shadow-xl">
      <div className="flex items-center justify-between bg-black px-5 py-4 text-white"><div><h2 className="font-bold">{source ? "Duplicate Plot Row" : "Add Plot"}</h2>{source && <p className="text-xs text-gray-300">Rename the prefilled copy if needed. Sale/customer records are not duplicated.</p>}</div><button onClick={onClose}><X size={20} /></button></div>
      <div className="space-y-4 p-5">
        {error && <p className="rounded bg-red-50 p-3 text-sm text-red-700">{error}</p>}
        {(["plot_code", "area_sqyd", "area_sqft", "type", "plc", "floors"] as const).map((field) => <label key={field} className="block"><span className="mb-1 block text-xs font-semibold uppercase text-gray-500">{{ plot_code: "Plot number", area_sqyd: "Size in square yards", area_sqft: "Area in square feet", type: "Plot type", plc: "PLC", floors: "Number of floors" }[field]}</span><input type={["area_sqyd", "area_sqft", "floors"].includes(field) ? "number" : "text"} value={form[field]} onChange={(event) => { if (field === "area_sqyd" || field === "area_sqft") { const pair = pairedAreaStrings(field === "area_sqyd" ? "sqyd" : "sqft", event.target.value); update("area_sqyd", pair.sqyd); update("area_sqft", pair.sqft) } else update(field, field === "plot_code" || field === "type" ? event.target.value.toUpperCase() : event.target.value) }} className="h-10 w-full rounded border border-gray-300 bg-white px-3" /></label>)}
        <div className="rounded border border-gray-200 bg-white p-3 text-sm"><strong>Floor preview:</strong> {Array.from({ length: Math.max(0, Number(form.floors) || 0) }, (_, index) => `${form.plot_code || "Plot"}-${index + 1}`).join(", ") || "No floors"}</div>
      </div>
      <div className="flex justify-end gap-2 border-t border-gray-300 bg-white p-4"><button onClick={onClose} className="h-9 rounded border px-4">Cancel</button><button onClick={submit} disabled={saving || !form.plot_code || (!form.area_sqyd && !form.area_sqft)} className="h-9 rounded bg-[#D4A22A] px-4 font-semibold disabled:opacity-50">{saving ? "Creating…" : "Create Plot"}</button></div>
    </aside></div>
  )
}

function ImportPreview({ rows, importing, onClose, onConfirm }: { rows: ImportRow[]; importing: boolean; onClose: () => void; onConfirm: () => void }) {
  const hasErrors = rows.some((row) => row.errors.length)
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"><div className="max-h-[90vh] w-full max-w-5xl overflow-hidden rounded-lg bg-white shadow-xl">
      <div className="flex items-center justify-between bg-black px-5 py-4 text-white"><div><h2 className="font-bold">Import Excel Preview</h2><p className="text-xs text-gray-300">Review every row before writing data</p></div><button onClick={onClose}><X size={20} /></button></div>
      <div className="max-h-[65vh] overflow-auto"><table className="w-full text-xs"><thead className="sticky top-0 bg-gray-100"><tr>{["Excel row", "Plot", "Sq.yd", "Sq.ft", "Type", "PLC", "Floors", "Sale-linked data", "Validation"].map((label) => <th key={label} className="border-b px-3 py-2 text-left">{label}</th>)}</tr></thead><tbody>{rows.map((row) => <tr key={row.rowNumber} className={row.errors.length ? "bg-red-50" : ""}><td className="border-b px-3 py-2">{row.rowNumber}</td><td className="border-b px-3 py-2 font-bold">{row.plotCode}</td><td className="border-b px-3 py-2">{row.areaSqyd ?? "—"}</td><td className="border-b px-3 py-2">{row.areaSqft ?? "—"}</td><td className="border-b px-3 py-2">{row.type || "—"}</td><td className="border-b px-3 py-2">{row.plc || "—"}</td><td className="border-b px-3 py-2">{row.floors.map((floor) => statusLabel(floor.status)).join(", ")}</td><td className="border-b px-3 py-2">{row.floors.filter((floor) => ["HOLD", "SOLD", "INVESTOR_UNIT"].includes(floor.status)).length} sale unit(s)</td><td className="border-b px-3 py-2 text-red-700">{row.errors.join("; ") || "Ready"}</td></tr>)}</tbody></table></div>
      <div className="flex items-center justify-between border-t p-4"><span className={`text-sm ${hasErrors ? "text-red-700" : "text-green-700"}`}>{hasErrors ? "Resolve validation errors in Excel and import again." : `${rows.length} rows ready to import.`}</span><div className="flex gap-2"><button onClick={onClose} className="h-9 rounded border px-4">Cancel</button><button onClick={onConfirm} disabled={hasErrors || importing || !rows.length} className="h-9 rounded bg-[#D4A22A] px-4 font-semibold disabled:opacity-50">{importing ? "Importing…" : "Confirm Import"}</button></div></div>
    </div></div>
  )
}
