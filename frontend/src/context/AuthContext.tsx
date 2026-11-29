"use client"
import { createContext, useContext, useEffect, useState } from "react"
import axios from "axios"
import api, { setAccessToken } from "@/lib/api"
import PasswordConfirmationModal from "@/components/PasswordConfirmationModal"

interface AuthContextType {
  accessToken: string | null
  role: "super_admin" | "admin" | "rm" | null
  user: any | null
  society: number | null
  user_society_id: number | null
  societies: any[]
  setSociety: (id: number) => void
  setSocieties: React.Dispatch<React.SetStateAction<any[]>>
  sidebarOpen: boolean
  setSidebarOpen: (value: boolean) => void
  loading: boolean
  login: (email: string, password: string) => Promise<string>
  logout: () => Promise<void>
}

const AuthContext = createContext<AuthContextType | null>(null)
const baseURL = process.env.NEXT_PUBLIC_API_URL

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [accessTokenState, setAccessTokenState] = useState<string | null>(null)
  const [role, setRole] = useState<AuthContextType["role"]>(null)
  const [loading, setLoading] = useState(true)
  const [user, setUser] = useState<any>(null)
  const [society, setSocietyState] = useState<number | null>(null)
  const [societies, setSocieties] = useState<any[]>([])
  const [sidebarOpen, setSidebarOpen] = useState(false)

  const chooseSociety = (rows: any[]) => {
    const ids = rows.map(row => row.society_id)
    const saved = Number(localStorage.getItem("society_id")) || null
    const next = saved && ids.includes(saved) ? saved : (ids.length === 1 ? ids[0] : null)
    setSocietyState(next)
  }

  useEffect(() => {
    const init = async () => {
      try {
        const { data } = await axios.post(`${baseURL}/api/auth/refresh`, {}, { withCredentials: true })
        setAccessToken(data.access_token); setAccessTokenState(data.access_token); setRole(data.role)
        const me = await api.get("/auth/me"); setUser(me.data)
        const societyResult = await api.get("/societies"); setSocieties(societyResult.data); chooseSociety(societyResult.data)
      } catch {
        setAccessToken(null); setAccessTokenState(null); setRole(null); setUser(null); setSocieties([]); setSocietyState(null)
      } finally { setLoading(false) }
    }
    void init()
  }, [])

  const setSociety = (id: number) => {
    if (!societies.some(item => item.society_id === id)) return
    setSocietyState(id); localStorage.setItem("society_id", String(id))
  }

  const login = async (email: string, password: string) => {
    const { data } = await api.post("/auth/login", { email, password })
    setAccessToken(data.access_token); setAccessTokenState(data.access_token)
    const me = await api.get("/auth/me"); setUser(me.data); setRole(me.data.role)
    const societyResult = await api.get("/societies"); setSocieties(societyResult.data); chooseSociety(societyResult.data)
    return me.data.role as string
  }

  const logout = async () => {
    await api.post("/auth/logout")
    setAccessToken(null); setAccessTokenState(null); setRole(null); setUser(null); setSocietyState(null); setSocieties([])
    localStorage.removeItem("society_id"); sessionStorage.removeItem("reauth_token")
  }

  return <AuthContext.Provider value={{ accessToken: accessTokenState, role, user, society, user_society_id: society, societies, setSociety, setSocieties, sidebarOpen, setSidebarOpen, loading, login, logout }}>{children}<PasswordConfirmationModal /></AuthContext.Provider>
}

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) throw new Error("useAuth must be used inside AuthProvider")
  return context
}
