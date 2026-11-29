"use client"

import { useEffect } from "react"
import { useParams, useRouter } from "next/navigation"

// Preserve old bookmarks while keeping one view/edit surface.
export default function LegacyEditPlotRedirect() {
  const router = useRouter()
  const { plotId } = useParams() as { plotId: string }

  useEffect(() => {
    router.replace(`/plot/${plotId}`)
  }, [plotId, router])

  return <div className="p-8 text-center text-sm text-gray-500">Opening inline editor…</div>
}
