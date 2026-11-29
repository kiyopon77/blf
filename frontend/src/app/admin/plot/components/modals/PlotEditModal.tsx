// app/admin/plot/components/modals/PlotEditModal.tsx
"use client"

import { useState } from "react"
import { updatePlot } from "@/services/admin/plot"
import { Plot, UpdatePlotPayload } from "@/types/plot"
import AdminButton from "@/components/ui/AdminButton"
import DeleteButton from "@/components/ui/DeleteButton"
import { X, Check } from "lucide-react"
import { sqftToSqyd, sqydToSqft } from "@/lib/area"

// handles plot edit modal functionality
const PlotEditModal = ({
  open,
  setOpen,
  plot,
  setPlots,
}: {
  open: boolean
  setOpen: (v: boolean) => void
  plot: Plot
  setPlots: React.Dispatch<React.SetStateAction<Plot[]>>
}) => {
  const [form, setForm] = useState<UpdatePlotPayload>({
    area_sqyd: plot.area_sqyd ?? null,
    area_sqft: plot.area_sqft ?? null,
    type: plot.type ?? "",
  })

  const [loading, setLoading] = useState(false)
  const [error, setError] = useState("")

  const handleChange = (key: keyof UpdatePlotPayload, value: string) => {
    if (key === "area_sqyd") {
      const sqyd = value === "" ? null : Number(value)
      setForm((prev) => ({
        ...prev,
        area_sqyd: sqyd,
        area_sqft: sqyd !== null ? sqydToSqft(sqyd) : null
      }))
    }

    else if (key === "area_sqft") {
      const sqft = value === "" ? null : Number(value)
      setForm((prev) => ({
        ...prev,
        area_sqft: sqft,
        area_sqyd: sqft !== null ? sqftToSqyd(sqft) : null
      }))
    }

    else {
      setForm((prev) => ({
        ...prev,
        [key]: value,
      }))
    }
  }

  const handleSubmit = async (e: React.SubmitEvent) => {
    e.preventDefault()
    setError("")
    setLoading(true)

    try {
      const updated = await updatePlot(plot.plot_id, form)

      setPlots((prev) =>
        prev.map((p) =>
          p.plot_id === plot.plot_id ? updated : p
        )
      )

      setOpen(false)
    } catch {
      setError("Failed to update plot.")
    } finally {
      setLoading(false)
    }
  }

  if (!open) return null

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl p-6 w-full max-w-md shadow-xl">

        {/* Header */}
        <div className="flex justify-between items-center mb-4">
          <h2 className="text-xl font-bold">
            Edit Plot - #{plot.plot_id}
          </h2>
          <button
            onClick={() => setOpen(false)}
            className="text-gray-400 hover:text-gray-600 text-xl"
          >
            ✕
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} className="flex flex-col gap-4">

          {/* Area sqyd */}
          <div className="flex flex-col gap-1">
            <label className="text-sm text-gray-600">Area (sqyd)</label>
            <input
              type="number"
              value={form.area_sqyd ?? ""}
              onChange={(e) =>
                handleChange("area_sqyd", e.target.value)
              }
              className="border border-gray-300 rounded-md p-2 text-sm"
            />
          </div>

          {/* Area sqft */}
          <div className="flex flex-col gap-1">
            <label className="text-sm text-gray-600">Area (sqft)</label>
            <input
              type="number"
              value={form.area_sqft ?? ""}
              onChange={(e) =>
                handleChange("area_sqft", e.target.value)
              }
              className="border border-gray-300 rounded-md p-2 text-sm"
            />
          </div>

          {/* Type */}
          <div className="flex flex-col gap-1">
            <label className="text-sm text-gray-600">Type</label>
            <input
              value={form.type ?? ""}
              onChange={(e) =>
                handleChange("type", e.target.value)
              }
              className="border border-gray-300 rounded-md p-2 text-sm"
            />
          </div>

          {/* Error */}
          {error && <p className="text-red-500 text-sm">{error}</p>}

          {/* Actions */}
          <div className="flex justify-end gap-2 mt-2">
            <DeleteButton onClick={() => setOpen(false)} icon={<X size={16} />}>
              Cancel
            </DeleteButton>

            <AdminButton
              type="submit"
              disabled={loading}
              icon={<Check size={16} />}
            >
              {loading ? "Saving..." : "Save Changes"}
            </AdminButton>
          </div>
        </form>

      </div>
    </div>
  )
}

export default PlotEditModal
