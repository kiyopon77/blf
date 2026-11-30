// app/dashboard/PlotMatrix.tsx
"use client"

import { useEffect, useRef, useState } from "react"
import { useRouter } from "next/navigation"
import { getPlotMatrix } from "@/services/plotMatrix"
import { ThreeDot } from "react-loading-indicators"
import PlotTooltip, { TooltipState, FloorItem } from "./components/Tooltip"
import { useAuth } from "@/context/AuthContext"
import { Search } from "lucide-react"

type Plot = {
  plot: string
  plot_id: number
  area_sqyd?: number
  area_sqft?: number
  floors: FloorItem[]
}

const statusConfig: Record<
  FloorItem["status"],
  { bg: string; text: string; dot: string; label: string }
> = {
  available: { bg: "bg-white", text: "text-black", dot: "bg-white border", label: "Available" },
  sold: { bg: "bg-green-200", text: "text-green-900", dot: "bg-green-500", label: "Sold" },
  hold: { bg: "bg-yellow-200", text: "text-yellow-900", dot: "bg-yellow-400", label: "Hold" },
  cancelled: { bg: "bg-gray-300", text: "text-gray-800", dot: "bg-gray-500", label: "Cancelled" },
  investor_unit: { bg: "bg-blue-200", text: "text-blue-900", dot: "bg-[#213B8D]", label: "Investor Unit" },
}

const parsePlotLabel = (label: string) => {
  const match = label.match(/^([A-Za-z]*)(\d*)$/)
  return {
    alpha: match?.[1] ?? "",
    num: match?.[2] ? parseInt(match[2], 10) : -1,
  }
}

const sortPlots = (plots: Plot[]): Plot[] =>
  [...plots].sort((a, b) => {
    const aP = parsePlotLabel(a.plot)
    const bP = parsePlotLabel(b.plot)

    const aIsNumOnly = aP.alpha === ""
    const bIsNumOnly = bP.alpha === ""

    if (aIsNumOnly !== bIsNumOnly) return aIsNumOnly ? 1 : -1
    if (aP.alpha !== bP.alpha) return aP.alpha.localeCompare(bP.alpha)

    return aP.num - bP.num
  })

// handles plot matrix functionality
export default function PlotMatrix({ filter }: { filter: string | null }) {
  const router = useRouter()
  const [plots, setPlots] = useState<Plot[]>([])
  const [floorList, setFloorList] = useState<number[]>([])
  const [tooltip, setTooltip] = useState<TooltipState | null>(null)
  const [loading, setLoading] = useState(true)
  const [searchQuery, setSearchQuery] = useState("")
  const [blockFilter, setBlockFilter] = useState("all")
  const [statusFilter, setStatusFilter] = useState("all")
  const tooltipTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const { society } = useAuth()

  useEffect(() => {
    const load = async () => {
      if (!society) return

      setLoading(true)

      const data = await getPlotMatrix(society)
      setPlots(data)

      const maxFloor = Math.max(
        ...data.flatMap((p: Plot) => p.floors.map((f) => f.floor))
      )

      setFloorList(
        isFinite(maxFloor) ? Array.from({ length: maxFloor }, (_, i) => i + 1) : []
      )

      setLoading(false)
    }

    load()
  }, [society])

  const handleMouseEnter = (
    e: React.MouseEvent,
    floor: FloorItem,
    plotCode: string
  ) => {
    if (tooltipTimerRef.current) clearTimeout(tooltipTimerRef.current)

    const rect = (e.currentTarget as HTMLElement).getBoundingClientRect()

    tooltipTimerRef.current = setTimeout(() => setTooltip({
      floor,
      plotCode,
      x: rect.left,
      y: rect.bottom + 8,
    }), 250)
  }

  const handleMouseLeave = () => {
    if (tooltipTimerRef.current) clearTimeout(tooltipTimerRef.current)
    tooltipTimerRef.current = setTimeout(() => setTooltip(null), 200)
  }

  const handleHoldChange = (floorId: number, newStatus: string) => {
    setPlots((current) => current.map((plot) => ({
      ...plot,
      floors: plot.floors.map((floor) => floor.floor_id === floorId
        ? { ...floor, status: newStatus.toLowerCase() as FloorItem["status"] }
        : floor),
    })))
    setTooltip(null)
  }

  const goToFloor = (floor: FloorItem, plotCode: string) => {
    router.push(`/plot/${plotCode}-${floor.floor}`)
  }


  const sortedPlots = sortPlots(plots)

  const blocks = Array.from(
    new Set(
      sortedPlots
        .map((plot) => parsePlotLabel(plot.plot).alpha.toUpperCase())
        .filter(Boolean)
    )
  )

  const selectedStatus = statusFilter === "all" ? filter : statusFilter
  const normalizedSearch = searchQuery.trim().toLowerCase()

  const filteredPlots = sortedPlots
    .map((plot) => {
      const plotBlock = parsePlotLabel(plot.plot).alpha.toUpperCase()
      if (blockFilter !== "all" && plotBlock !== blockFilter) return null

      const plotMatchesSearch = plot.plot.toLowerCase().includes(normalizedSearch)
      const filteredFloors = plot.floors.filter((floor) => {
        const unitLabel = `${plot.plot}-${floor.floor}`.toLowerCase()
        if (normalizedSearch && !plotMatchesSearch && !unitLabel.includes(normalizedSearch)) {
          return false
        }

        switch (selectedStatus) {
          case "available":
            return floor.status === "available"
          case "sold":
            return floor.status === "sold"
          case "on hold":
          case "hold":
            return floor.status === "hold"
          case "cancelled":
            return floor.status === "cancelled"
          case "investor unit":
          case "investor_unit":
            return floor.status === "investor_unit"
          case "total floors":
          case "all":
          case null:
            return true
          default:
            return true
        }
      })

      return {
        ...plot,
        floors: filteredFloors,
      }
    })
    .filter((plot): plot is Plot => Boolean(plot && plot.floors.length > 0))

  if (loading)
    return (
      <div className="h-screen w-full flex items-center justify-center">
        <ThreeDot color="#D4A22A" size="medium" text="" textColor="" />
      </div>
    )

  if (!plots.length)
    return (
      <div className="h-screen w-full flex items-center justify-center">
        <p className="text-gray-500 text-lg font-medium">
          No plots available
        </p>
      </div>
    )

  return (
    <div className="px-4 md:px-10 pb-10">
      {tooltip && (
        <PlotTooltip
          data={tooltip}
          onStatusChange={handleHoldChange}
          onMouseEnter={() => {
            if (tooltipTimerRef.current) clearTimeout(tooltipTimerRef.current)
          }}
          onMouseLeave={() => {
            tooltipTimerRef.current = setTimeout(() => setTooltip(null), 200)
          }}
        />
      )}

      {/* Matrix controls */}
      <div className="grid grid-cols-1 md:grid-cols-[minmax(240px,1.4fr)_minmax(170px,0.8fr)_minmax(170px,0.8fr)] gap-3 mb-4">
        <label className="relative block">
          <Search
            size={18}
            aria-hidden="true"
            className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-500"
          />
          <span className="sr-only">Search plot or unit</span>
          <input
            type="search"
            value={searchQuery}
            onChange={(event) => setSearchQuery(event.target.value)}
            placeholder="Search plot or unit"
            className="h-11 w-full rounded-lg border border-gray-300 bg-white pl-11 pr-4 text-sm text-gray-800 shadow-sm outline-none transition focus:border-[#D4A22A] focus:ring-2 focus:ring-[#D4A22A]/20"
          />
        </label>

        <label>
          <span className="sr-only">Filter by block</span>
          <select
            value={blockFilter}
            onChange={(event) => setBlockFilter(event.target.value)}
            className="h-11 w-full rounded-lg border border-gray-300 bg-white px-4 text-sm font-medium text-gray-800 shadow-sm outline-none transition focus:border-[#D4A22A] focus:ring-2 focus:ring-[#D4A22A]/20"
          >
            <option value="all">All Blocks</option>
            {blocks.map((block) => (
              <option key={block} value={block}>Block {block}</option>
            ))}
          </select>
        </label>

        <label>
          <span className="sr-only">Filter by status</span>
          <select
            value={statusFilter}
            onChange={(event) => setStatusFilter(event.target.value)}
            className="h-11 w-full rounded-lg border border-gray-300 bg-white px-4 text-sm font-medium text-gray-800 shadow-sm outline-none transition focus:border-[#D4A22A] focus:ring-2 focus:ring-[#D4A22A]/20"
          >
            <option value="all">All Statuses</option>
            <option value="available">Available</option>
            <option value="sold">Sold</option>
            <option value="hold">On Hold</option>
            <option value="cancelled">Cancelled</option>
            <option value="investor_unit">Investor Unit</option>
          </select>
        </label>
      </div>

      <div className="bg-white rounded-xl shadow-sm border border-gray-200 p-4 md:p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-8">
          <h2 className="text-xl font-semibold text-gray-800">
            Plot Status Matrix
          </h2>

          {/* Legend */}
          <div className="flex flex-wrap items-center gap-4 text-xs text-gray-500">
            {Object.entries(statusConfig).map(([status, cfg]) => (
              <div key={status} className="flex items-center gap-1.5">
                <span className={`w-4 h-4 rounded-full ${cfg.dot}`} />
                <span className="text-base">{cfg.label}</span>
              </div>
            ))}
          </div>
        </div>

        {/* Grid Wrapper */}
        <div className="overflow-x-auto rounded-lg border border-gray-200">
          <div
            className="grid min-w-[600px] bg-gray-200 gap-px"
            style={{
              gridTemplateColumns: `7rem repeat(${floorList.length}, minmax(80px, 1fr))`,
            }}
          >
          {/* Column headers */}
          <div className="sticky left-0 z-20 flex items-center bg-gray-50 px-3 py-3 text-xs font-bold uppercase tracking-wide text-gray-600">
            Plot
          </div>
          {floorList.map((floor) => (
            <div
              key={floor}
              className="bg-gray-50 py-3 text-center text-xs font-semibold text-gray-500 tracking-wide uppercase"
            >
              Floor {floor}
            </div>
          ))}

          {/* Rows */}
          {filteredPlots.map((plot) => (
            <div key={plot.plot_id} className="contents">
              {/* Plot label */}
              <div className="sticky left-0 z-10 flex flex-col justify-center bg-gray-50 px-3 py-2">
                <span className="text-base font-extrabold text-gray-900">
                  {plot.plot}
                </span>

                {plot.area_sqft && (
                  <span className="text-sm text-gray-600">
                    {plot.area_sqft} sqft
                  </span>
                )}

                {plot.area_sqyd && (
                  <span className="text-sm text-gray-400">
                    {plot.area_sqyd} sqyd
                  </span>
                )}
              </div>

              {/* Floor cells */}
              {floorList.map((floorNo) => {
                const floorData = plot.floors.find(
                  (f) => f.floor === floorNo
                )

                if (!floorData)
                  return <div key={`${plot.plot_id}-${floorNo}-empty`} className="min-h-16 bg-white" />

                const cfg = statusConfig[floorData.status]

                return (
                  <div key={`${plot.plot_id}-${floorNo}`} className="bg-white p-1.5">
                    <button
                      onClick={() =>
                        goToFloor(floorData, plot.plot)
                      }
                      onMouseEnter={(e) =>
                        handleMouseEnter(e, floorData, plot.plot)
                      }
                      onMouseLeave={handleMouseLeave}
                      className={`
                        w-full py-4 rounded-lg text-sm font-medium
                        transition-all duration-150
                        hover:scale-105 hover:shadow-md hover:z-10 relative
                        border border-transparent hover:border-gray-200 cursor-pointer
                        ${cfg.bg} ${cfg.text}
                      `}
                    >
                      {plot.plot}-{floorData.floor}
                      {floorData.status === "hold" && floorData.active_hold_id && !floorData.active_sale_id && <span title="HOLD recorded; full sale not created" className="absolute right-1.5 top-1.5 h-2.5 w-2.5 rounded-full bg-green-600 ring-2 ring-white" />}
                      {floorData.status === "sold" && !floorData.sale_value && <span title="Sold unit is missing sale value" className="absolute right-1 top-0.5 text-base font-black text-red-700">!</span>}
                    </button>
                  </div>
                )
              })}
            </div>
          ))}
          </div>
        </div>
      </div>
    </div>
  )
}
