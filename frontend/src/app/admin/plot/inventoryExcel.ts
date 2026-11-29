import ExcelJS from "exceljs"
import type { Plot } from "@/types/plot"
import type { Floor, FloorStatus } from "@/types/floor"
import { sqftToSqyd, sqydToSqft } from "@/lib/area"

export type InventoryRow = Plot & { floors: Floor[] }

export type ImportRow = {
  rowNumber: number
  plotCode: string
  areaSqyd: number | null
  areaSqft: number | null
  type: string
  plc: string
  floors: ImportFloorData[]
  errors: string[]
}

export type ImportFloorData = {
  status: FloorStatus
  customerName: string
  customerPan: string
  brokerPhone: string
  totalValue: number | null
  tokenTotal: number | null
  tokenPaid: number | null
  roofRights: string
  notes: string
}

export type ExportFloorDetail = {
  customerName?: string | null
  customerPan?: string | null
  brokerPhone?: string | null
  totalValue?: number | null
  tokenTotal?: number | null
  tokenPaid?: number | null
  notes?: string | null
}

const STATUS_LABELS: Record<FloorStatus, string> = {
  AVAILABLE: "Available",
  SOLD: "Sold",
  HOLD: "Hold",
  CANCELLED: "Cancelled",
  INVESTOR_UNIT: "Investor Unit",
}

const normalizeStatus = (value: unknown): FloorStatus | null => {
  const normalized = String(value ?? "").trim().toUpperCase().replaceAll(" ", "_")
  if (normalized === "IU") return "INVESTOR_UNIT"
  if (["AVAILABLE", "SOLD", "HOLD", "CANCELLED", "INVESTOR_UNIT"].includes(normalized)) {
    return normalized as FloorStatus
  }
  return null
}

const cellText = (value: ExcelJS.CellValue): string => {
  if (value == null) return ""
  if (typeof value === "object") {
    if ("text" in value) return String(value.text)
    if ("result" in value) return String(value.result ?? "")
    if ("richText" in value) return value.richText.map((part) => part.text).join("")
  }
  return String(value)
}

export async function parseInventoryWorkbook(file: File, existingCodes: string[], brokerPhones: string[] = []): Promise<ImportRow[]> {
  const workbook = new ExcelJS.Workbook()
  await workbook.xlsx.load(await file.arrayBuffer())
  const sheet = workbook.worksheets[0]
  if (!sheet) throw new Error("The workbook does not contain a worksheet")

  let headerRowNumber = 0
  for (let rowNumber = 1; rowNumber <= Math.min(sheet.rowCount, 10); rowNumber += 1) {
    const values = sheet.getRow(rowNumber).values
    if (Array.isArray(values) && values.some((value) => {
      const label = cellText(value as ExcelJS.CellValue).trim().toLowerCase()
      return ["plot no.", "plot no", "plot number", "plot"].includes(label)
    })) {
      headerRowNumber = rowNumber
      break
    }
  }
  if (!headerRowNumber) throw new Error("Could not find a Plot No. header in the first 10 rows")

  const headerRow = sheet.getRow(headerRowNumber)
  const headers = new Map<string, number>()
  headerRow.eachCell((cell, column) => {
    headers.set(cellText(cell.value).trim().toLowerCase(), column)
  })

  const findColumn = (...names: string[]) => {
    for (const name of names) {
      const column = headers.get(name.toLowerCase())
      if (column) return column
    }
    return 0
  }

  const plotColumn = findColumn("plot no.", "plot no", "plot number", "plot")
  const sqydColumn = findColumn("plot size (sq.yd)", "plot size(sq.yd)", "plot size", "area_sqyd")
  const sqftColumn = findColumn("area (sq.ft)", "area (sq. ft.)", "area (sq.ft.)", "area_sqft")
  const typeColumn = findColumn("type")
  const plcColumn = findColumn("plc")
  const floorLabels = ["1st", "2nd", "3rd", "4th"]
  const floorColumns = floorLabels.map((label, index) => ({
    status: findColumn(`${label} floor`, `${label} floor status`, `floor ${index + 1}`, `floor ${index + 1} status`),
    customerName: findColumn(`${label} customer name`, `floor ${index + 1} customer name`),
    customerPan: findColumn(`${label} customer pan`, `floor ${index + 1} customer pan`),
    brokerPhone: findColumn(`${label} broker phone`, `floor ${index + 1} broker phone`),
    totalValue: findColumn(`${label} sale value`, `floor ${index + 1} sale value`),
    tokenTotal: findColumn(`${label} token total`, `floor ${index + 1} token total`),
    tokenPaid: findColumn(`${label} token paid`, `floor ${index + 1} token paid`),
    roofRights: findColumn(`${label} roof rights`, `floor ${index + 1} roof rights`),
    notes: findColumn(`${label} notes`, `floor ${index + 1} notes`),
  }))

  if (!plotColumn) throw new Error("Could not find a Plot No. column")

  const seen = new Set(existingCodes.map((code) => code.toUpperCase()))
  const rows: ImportRow[] = []
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber <= headerRowNumber) return
    const plotCode = cellText(row.getCell(plotColumn).value).trim().toUpperCase()
    if (!plotCode) return

    const errors: string[] = []
    const key = plotCode.toUpperCase()
    if (seen.has(key)) errors.push("Duplicate plot number")
    seen.add(key)

    const suppliedSqyd = Number(cellText(row.getCell(sqydColumn).value)) || null
    const suppliedSqft = Number(cellText(row.getCell(sqftColumn).value)) || null
    const areaSqyd = suppliedSqyd ?? (suppliedSqft == null ? null : sqftToSqyd(suppliedSqft))
    const areaSqft = suppliedSqyd == null ? suppliedSqft : sqydToSqft(suppliedSqyd)
    if (!areaSqyd && !areaSqft) errors.push("Plot size or area is required")

    const floors = floorColumns
      .filter((columns) => columns.status)
      .map((columns, index) => {
        const raw = cellText(row.getCell(columns.status).value)
        const status = normalizeStatus(raw)
        if (raw && !status) errors.push(`Invalid status in floor ${index + 1}: ${raw}`)
        const value = (column: number) => column ? cellText(row.getCell(column).value).trim() : ""
        const floor: ImportFloorData = {
          status: status ?? "AVAILABLE",
          customerName: value(columns.customerName),
          customerPan: value(columns.customerPan).toUpperCase(),
          brokerPhone: value(columns.brokerPhone),
          totalValue: Number(value(columns.totalValue)) || null,
          tokenTotal: Number(value(columns.tokenTotal)) || null,
          tokenPaid: Number(value(columns.tokenPaid)) || null,
          roofRights: value(columns.roofRights),
          notes: value(columns.notes),
        }
        if (["SOLD", "HOLD", "INVESTOR_UNIT"].includes(floor.status)) {
          if (!floor.customerName || !floor.customerPan) errors.push(`Floor ${index + 1}: customer name and PAN are required`)
          if (!floor.brokerPhone) errors.push(`Floor ${index + 1}: broker phone is required`)
          else if (brokerPhones.length && !brokerPhones.includes(floor.brokerPhone)) errors.push(`Floor ${index + 1}: no existing broker matches ${floor.brokerPhone}`)
          if (!floor.totalValue) errors.push(`Floor ${index + 1}: sale value is required`)
        }
        return floor
      })

    rows.push({
      rowNumber,
      plotCode,
      areaSqyd,
      areaSqft,
      type: cellText(row.getCell(typeColumn).value).trim().slice(0, 1).toUpperCase(),
      plc: cellText(row.getCell(plcColumn).value).trim(),
      floors,
      errors,
    })
  })
  return rows
}

export async function exportInventoryWorkbook(rows: InventoryRow[], societyName: string, details: Record<number, ExportFloorDetail> = {}) {
  const workbook = new ExcelJS.Workbook()
  workbook.creator = "BLF Inventory Management"
  const sheet = workbook.addWorksheet("Inventory", {
    views: [{ state: "frozen", xSplit: 5, ySplit: 1 }],
  })

  const baseColumns = [
    { header: "Plot No.", key: "plot", width: 13 },
    { header: "Plot Size (Sq.yd)", key: "sqyd", width: 18 },
    { header: "Area (Sq.ft)", key: "sqft", width: 16 },
    { header: "Type", key: "type", width: 10 },
    { header: "PLC", key: "plc", width: 18 },
    { header: "1st Floor", key: "floor1", width: 22 },
    { header: "2nd Floor", key: "floor2", width: 22 },
    { header: "3rd Floor", key: "floor3", width: 22 },
    { header: "4th Floor", key: "floor4", width: 22 },
  ]
  const detailColumns = [1, 2, 3, 4].flatMap((floor) => {
    const label = `${floor}${floor === 1 ? "st" : floor === 2 ? "nd" : floor === 3 ? "rd" : "th"}`
    return [
      { header: `${label} Customer Name`, key: `floor${floor}Customer`, width: 22 },
      { header: `${label} Customer PAN`, key: `floor${floor}Pan`, width: 16 },
      { header: `${label} Broker Phone`, key: `floor${floor}Broker`, width: 16 },
      { header: `${label} Sale Value`, key: `floor${floor}Value`, width: 15 },
      { header: `${label} Token Total`, key: `floor${floor}TokenTotal`, width: 15 },
      { header: `${label} Token Paid`, key: `floor${floor}TokenPaid`, width: 15 },
      { header: `${label} Roof Rights`, key: `floor${floor}Roof`, width: 22 },
      { header: `${label} Notes`, key: `floor${floor}Notes`, width: 30 },
    ]
  })
  sheet.columns = [...baseColumns, ...detailColumns]

  rows.forEach((row) => {
    const statuses = [1, 2, 3, 4].map((floorNo) => {
      const floor = row.floors.find((item) => item.floor_no === floorNo)
      return floor?.status ? STATUS_LABELS[floor.status] : ""
    })
    const detailValues: Record<string, string | number | null> = {}
    for (let floorNo = 1; floorNo <= 4; floorNo += 1) {
      const floor = row.floors.find((item) => item.floor_no === floorNo)
      const detail = floor ? details[floor.floor_id] : undefined
      detailValues[`floor${floorNo}Customer`] = detail?.customerName ?? ""
      detailValues[`floor${floorNo}Pan`] = detail?.customerPan ?? ""
      detailValues[`floor${floorNo}Broker`] = detail?.brokerPhone ?? ""
      detailValues[`floor${floorNo}Value`] = detail?.totalValue ?? null
      detailValues[`floor${floorNo}TokenTotal`] = detail?.tokenTotal ?? null
      detailValues[`floor${floorNo}TokenPaid`] = detail?.tokenPaid ?? null
      detailValues[`floor${floorNo}Roof`] = floor?.roof_rights_info ?? ""
      detailValues[`floor${floorNo}Notes`] = detail?.notes ?? ""
    }
    sheet.addRow({
      plot: row.plot_code,
      sqyd: row.area_sqyd ?? (row.area_sqft == null ? null : sqftToSqyd(row.area_sqft)),
      sqft: row.area_sqyd == null ? row.area_sqft ?? null : sqydToSqft(row.area_sqyd),
      type: row.type ?? "",
      plc: row.plc ?? "",
      floor1: statuses[0], floor2: statuses[1], floor3: statuses[2], floor4: statuses[3],
      ...detailValues,
    })
  })

  sheet.autoFilter = { from: "A1", to: sheet.getRow(1).getCell(sheet.columnCount).address }
  sheet.getRow(1).height = 24
  sheet.getRow(1).eachCell((cell) => {
    cell.font = { name: "Arial", size: 10, bold: true, color: { argb: "FFFFFFFF" } }
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF171717" } }
    cell.alignment = { vertical: "middle", horizontal: "center" }
  })

  const fills: Record<string, string> = {
    Sold: "FFBBF7D0",
    Hold: "FFFEF08A",
    "Investor Unit": "FFBFDBFE",
    Cancelled: "FFD1D5DB",
    Available: "FFFFFFFF",
  }
  sheet.eachRow((row, rowNumber) => {
    if (rowNumber === 1) return
    row.height = 20
    row.eachCell((cell) => {
      cell.font = { name: "Arial", size: 10 }
      cell.alignment = { vertical: "middle", horizontal: "center" }
      cell.border = {
        top: { style: "thin", color: { argb: "FFB8B8B8" } },
        left: { style: "thin", color: { argb: "FFB8B8B8" } },
        bottom: { style: "thin", color: { argb: "FFB8B8B8" } },
        right: { style: "thin", color: { argb: "FFB8B8B8" } },
      }
    })
    for (let column = 6; column <= 9; column += 1) {
      const cell = row.getCell(column)
      const color = fills[String(cell.value)]
      if (color) cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: color } }
    }
  })

  sheet.headerFooter.oddHeader = `&C&B${societyName} Inventory Sheet`
  const buffer = await workbook.xlsx.writeBuffer()
  const blob = new Blob([buffer], { type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" })
  const url = URL.createObjectURL(blob)
  const link = document.createElement("a")
  link.href = url
  link.download = `${societyName.replace(/[^a-z0-9]+/gi, "-").toLowerCase()}-inventory.xlsx`
  link.click()
  URL.revokeObjectURL(url)
}
