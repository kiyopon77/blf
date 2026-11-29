// app/plot/[plotId]/layout.tsx
import Navbar from "@/components/Navbar"
import { ProtectedRoute } from "@/components/ProtectedRoute"

// handles plot page functionality
export default function PlotPage({ children } : {children: React.ReactNode}) {
  return (
    <ProtectedRoute requireAdmin><div>
      <Navbar />
      {children}
    </div></ProtectedRoute>
  )
}
