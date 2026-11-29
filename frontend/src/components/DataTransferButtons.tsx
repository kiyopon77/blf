"use client"

import { useRef, useState } from "react"
import { Download, Upload, X } from "lucide-react"
import api from "@/lib/api"

type Column = { key: string; label: string; sample?: string | number }

export default function DataTransferButtons({ title, columns, rows, onImport, exportOnly = false }: { title: string; columns: Column[]; rows: Record<string, unknown>[]; onImport?: (rows: Record<string, unknown>[]) => Promise<void>; exportOnly?: boolean }) {
  const input = useRef<HTMLInputElement>(null)
  const [preview, setPreview] = useState<Record<string, unknown>[] | null>(null)
  const [saving, setSaving] = useState(false)

  const write = async (data: Record<string, unknown>[], suffix: string) => {
    if (suffix === "export") await api.post("/auth/require-recent-password")
    const ExcelJS = await import("exceljs")
    const workbook = new ExcelJS.Workbook()
    const sheet = workbook.addWorksheet(title)
    sheet.columns = columns.map((column) => ({ header: column.label, key: column.key, width: 22 }))
    data.forEach((row) => sheet.addRow(row))
    sheet.getRow(1).font = { bold: true }
    const buffer = await workbook.xlsx.writeBuffer()
    const url = URL.createObjectURL(new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" }))
    const anchor = document.createElement("a"); anchor.href = url; anchor.download = `${title.toLowerCase().replace(/\s+/g, "-")}-${suffix}.xlsx`; anchor.click(); URL.revokeObjectURL(url)
  }

  const read = async (file: File) => {
    const ExcelJS = await import("exceljs")
    const workbook = new ExcelJS.Workbook(); await workbook.xlsx.load(await file.arrayBuffer())
    const sheet = workbook.worksheets[0]; if (!sheet) return
    const parsed: Record<string, unknown>[] = []
    sheet.eachRow((row, index) => { if (index === 1) return; const item: Record<string, unknown> = {}; columns.forEach((column, i) => { item[column.key] = row.getCell(i + 1).value ?? "" }); if (Object.values(item).some(Boolean)) parsed.push(item) })
    setPreview(parsed)
  }

  return <div className="flex flex-wrap gap-2">
    {!exportOnly && <><input ref={input} type="file" accept=".xlsx" className="hidden" onChange={(event) => { const file = event.target.files?.[0]; if (file) void read(file); event.target.value = "" }} /><button onClick={() => input.current?.click()} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold"><Upload size={16} />Import</button><button onClick={() => void write([Object.fromEntries(columns.map((column) => [column.key, column.sample ?? ""]))], "sample")} className="inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-semibold">Sample</button></>}
    <button onClick={() => void write(rows, "export")} className="inline-flex items-center gap-2 rounded-lg bg-green-600 px-3 py-2 text-sm font-semibold text-white hover:bg-green-700"><Download size={16} />Export</button>
    {preview && <div className="fixed inset-0 z-[130] flex items-center justify-center bg-black/45 p-4"><div className="max-h-[90vh] w-full max-w-4xl overflow-auto rounded-2xl bg-white p-5"><div className="flex items-center justify-between"><div><h2 className="text-xl font-bold">Review {title} import</h2><p className="text-sm text-gray-500">{preview.length} rows found. Confirm to import them.</p></div><button onClick={() => setPreview(null)} className="rounded p-2 hover:bg-gray-100"><X /></button></div><div className="mt-4 overflow-auto rounded border"><table className="min-w-full text-sm"><thead className="bg-gray-100"><tr>{columns.map(column => <th key={column.key} className="p-2 text-left">{column.label}</th>)}</tr></thead><tbody>{preview.slice(0, 25).map((row, index) => <tr key={index} className="border-t">{columns.map(column => <td key={column.key} className="p-2">{String(row[column.key] ?? "")}</td>)}</tr>)}</tbody></table></div><div className="mt-5 flex justify-end gap-2"><button onClick={() => setPreview(null)} className="rounded-lg border px-4 py-2">Cancel</button><button disabled={saving || !onImport} onClick={async () => { if (!onImport) return; setSaving(true); try { await onImport(preview); setPreview(null) } finally { setSaving(false) } }} className="rounded-lg bg-black px-4 py-2 font-semibold text-white disabled:opacity-50">{saving ? "Importing..." : "Confirm Import"}</button></div></div></div>}
  </div>
}
