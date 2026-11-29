"use client"

import { FormEvent, useState } from "react"
import { useRouter } from "next/navigation"
import api from "@/lib/api"

export default function ConfirmPasswordPage() {
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)
  const router = useRouter()

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setLoading(true); setError("")
    try {
      const { data } = await api.post("/auth/confirm-password", { password })
      sessionStorage.setItem("reauth_token", data.reauth_token)
      const params = new URLSearchParams(window.location.search)
      router.replace(params.get("next") || "/dashboard")
    } catch { setError("Password is incorrect") } finally { setLoading(false) }
  }

  return <div className="flex min-h-screen items-center justify-center bg-gray-100 p-4"><form onSubmit={submit} className="w-full max-w-sm rounded-xl bg-white p-6 shadow"><h1 className="text-xl font-bold">Confirm your password</h1><p className="mt-1 text-sm text-gray-500">This action changes sensitive information.</p><input autoFocus type="password" value={password} onChange={e => setPassword(e.target.value)} className="mt-5 w-full rounded-lg border p-3" placeholder="Password" required />{error && <p className="mt-2 text-sm text-red-600">{error}</p>}<button disabled={loading} className="mt-4 w-full rounded-lg bg-black p-3 font-semibold text-white disabled:opacity-50">{loading ? "Checking..." : "Continue"}</button></form></div>
}
