"use client"

import { useAuth } from "@/context/AuthContext"
import { useRouter } from "next/navigation"
import { useEffect } from "react"

export default function SelectSocietyPage() {
  const { role } = useAuth()
  const router = useRouter()

  useEffect(() => {
    router.replace(role === "rm" ? "/rmdashboard" : "/dashboard")
  }, [role, router])

  return null
}
