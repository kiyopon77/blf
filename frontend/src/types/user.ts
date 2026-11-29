// types/user.ts
export interface User {
  user_id: number
  society_id: number | null
  society_ids?: number[]
  full_name: string
  email: string
  role: "super_admin" | "admin" | "rm"
  is_active: boolean
  created_at: string
}

export interface UserCreate {
  full_name: string
  email: string
  password: string
  role: "super_admin" | "admin" | "rm"
  society_id: number | null
  society_ids: number[]
}

export interface UpdateUser {
  full_name?: string
  email?: string
  password?: string
  role?: "super_admin" | "admin" | "rm"
  is_active?: boolean
  society_id?: number | null
  society_ids?: number[]
}
