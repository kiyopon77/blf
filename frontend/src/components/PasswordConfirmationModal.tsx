"use client"

import { FormEvent, useEffect, useState } from "react"
import { X } from "lucide-react"
import api from "@/lib/api"

type PromptDetail = {
  resolve: (token: string) => void
  reject: () => void
}

export default function PasswordConfirmationModal() {
  const [prompt, setPrompt] = useState<PromptDetail | null>(null)
  const [password, setPassword] = useState("")
  const [error, setError] = useState("")
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const open = (event: Event) => {
      setPrompt((event as CustomEvent<PromptDetail>).detail)
      setPassword("")
      setError("")
    }
    window.addEventListener("password-confirmation-required", open)
    return () => window.removeEventListener("password-confirmation-required", open)
  }, [])

  const close = () => {
    prompt?.reject()
    setPrompt(null)
    setPassword("")
    setError("")
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!password) return
    setLoading(true)
    setError("")
    try {
      const { data } = await api.post("/auth/confirm-password", { password })
      sessionStorage.setItem("reauth_token", data.reauth_token)
      prompt?.resolve(data.reauth_token)
      setPrompt(null)
      setPassword("")
    } catch {
      setError("That is not your account password. Please try again.")
    } finally {
      setLoading(false)
    }
  }

  if (!prompt) return null

  return <div className="fixed inset-0 z-[200] flex items-center justify-center bg-black/35 p-4 backdrop-blur-[1px]">
    <form onSubmit={submit} className="w-full max-w-md rounded-2xl border border-white/70 bg-white p-6 shadow-2xl">
      <div className="flex items-start justify-between gap-4">
        <div><p className="text-xs font-bold uppercase tracking-wide text-amber-700">Security check</p><h2 className="mt-1 text-xl font-extrabold text-gray-950">Confirm it’s really you</h2></div>
        <button type="button" onClick={close} aria-label="Cancel password confirmation" className="rounded-lg p-2 text-gray-500 hover:bg-gray-100"><X size={20} /></button>
      </div>
      <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
        Enter <b>your own account password</b>—the password you use to sign in. Do not enter the password you are assigning to the new user.
      </div>
      <label className="mt-5 block text-sm font-bold text-gray-800">Your account password
        <input autoFocus type="password" autoComplete="current-password" value={password} onChange={(event) => setPassword(event.target.value)} placeholder="Enter your sign-in password" className="mt-1 h-12 w-full rounded-lg border border-gray-300 px-3 font-normal outline-none focus:border-black focus:ring-2 focus:ring-black/10" required />
      </label>
      {error && <p role="alert" className="mt-2 text-sm font-medium text-red-600">{error}</p>}
      <p className="mt-3 text-xs text-gray-500">After confirmation, the action you just requested will continue automatically.</p>
      <div className="mt-5 flex justify-end gap-2"><button type="button" onClick={close} className="rounded-lg border px-4 py-2 font-semibold text-gray-700">Cancel</button><button disabled={loading} className="rounded-lg bg-black px-5 py-2 font-semibold text-white disabled:opacity-50">{loading ? "Checking..." : "Confirm and continue"}</button></div>
    </form>
  </div>
}
