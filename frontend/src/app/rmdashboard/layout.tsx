// app/rmdashboard/layout.tsx
import Navbar from "@/components/Navbar"
import { ProtectedRoute } from "@/components/ProtectedRoute"

// handles r m dashboard functionality
export default function RMDashboard({ children } : {children: React.ReactNode}) {
  return (
    <ProtectedRoute><div>
      <Navbar />
      {children}
    </div></ProtectedRoute>
  )
}
