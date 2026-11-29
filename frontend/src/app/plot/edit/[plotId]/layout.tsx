// app/plot/edit/[plotId]/layout.tsx
import Navbar from "@/components/Navbar"
import { App } from "antd"
import { ProtectedRoute } from "@/components/ProtectedRoute"

// handles edit plot page functionality
export default function EditPlotPage({ children } : {children: React.ReactNode}) {
  return (
    <ProtectedRoute requireAdmin><div>
      <Navbar />
    <App>
      {children}
    </App>
    </div></ProtectedRoute>
  )
}
