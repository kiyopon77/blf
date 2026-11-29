// lib/api.ts
import axios, { type AxiosAdapter, type AxiosResponse, type InternalAxiosRequestConfig } from "axios"

let accessToken: string | null = null
let passwordConfirmationPromise: Promise<string> | null = null
let refreshPromise: Promise<string> | null = null
type CacheEntry = { expiresAt: number; response: AxiosResponse }
const responseCache = new Map<string, CacheEntry>()
const requestsInFlight = new Map<string, Promise<AxiosResponse>>()

const stableValue = (value: unknown): string => {
  if (value == null || typeof value !== "object") return JSON.stringify(value)
  if (Array.isArray(value)) return `[${value.map(stableValue).join(",")}]`
  return `{${Object.entries(value as Record<string, unknown>).sort(([a], [b]) => a.localeCompare(b)).map(([key, item]) => `${JSON.stringify(key)}:${stableValue(item)}`).join(",")}}`
}

const cacheKey = (config: InternalAxiosRequestConfig) => `${config.url || ""}?${stableValue(config.params || {})}`
const shouldCache = (config: InternalAxiosRequestConfig) => {
  const url = config.url || ""
  return config.method?.toLowerCase() === "get" && config.responseType !== "blob" && !url.includes("/sensitive") && !url.includes("/download") && !url.includes("/auth/")
}
const cacheTtl = (url = "") => /matrix|dashboard|\/hold|\/history|\/logs/.test(url) ? 3_000 : 30_000
export const invalidateApiCache = () => { responseCache.clear() }

const requestPasswordConfirmation = (): Promise<string> => {
  if (passwordConfirmationPromise) return passwordConfirmationPromise
  passwordConfirmationPromise = new Promise<string>((resolve, reject) => {
    window.dispatchEvent(new CustomEvent("password-confirmation-required", {
      detail: {
        resolve: (token: string) => { passwordConfirmationPromise = null; resolve(token) },
        reject: () => { passwordConfirmationPromise = null; reject(new Error("Password confirmation cancelled")) },
      },
    }))
  })
  return passwordConfirmationPromise
}

// handles set access token functionality
export const setAccessToken = (token: string | null) => {
  if (token !== accessToken) invalidateApiCache()
  accessToken = token
}

const baseURL = process.env.NEXT_PUBLIC_API_URL

const api = axios.create({
  baseURL: `${baseURL}/api`,
  withCredentials: true,
})

api.interceptors.request.use((config) => {
  if (accessToken) {
    config.headers.Authorization = `Bearer ${accessToken}`
  }
  const reauthToken = typeof window !== "undefined" ? sessionStorage.getItem("reauth_token") : null
  if (reauthToken) config.headers["X-Reauth-Token"] = reauthToken
  const cacheConfig = config as InternalAxiosRequestConfig & { _cacheWrapped?: boolean }
  if (shouldCache(cacheConfig) && !cacheConfig._cacheWrapped) {
    cacheConfig._cacheWrapped = true
    const key = cacheKey(cacheConfig)
    const originalAdapter = axios.getAdapter(cacheConfig.adapter || api.defaults.adapter) as AxiosAdapter
    cacheConfig.adapter = async (requestConfig) => {
      const cached = responseCache.get(key)
      if (cached && cached.expiresAt > Date.now()) return { ...cached.response, config: requestConfig }
      if (cached) responseCache.delete(key)
      const existing = requestsInFlight.get(key)
      if (existing) return existing
      const request = originalAdapter(requestConfig).then((response) => {
        responseCache.set(key, { expiresAt: Date.now() + cacheTtl(requestConfig.url), response })
        return response
      }).finally(() => requestsInFlight.delete(key))
      requestsInFlight.set(key, request)
      return request
    }
  }
  return config
})

api.interceptors.response.use(
  (res) => {
    if (res.config.method && res.config.method.toLowerCase() !== "get") invalidateApiCache()
    return res
  },
  async (error) => {
    const isRefreshCall = error.config?.url?.includes("/auth/refresh")
    const isPasswordConfirmationCall = error.config?.url?.includes("/auth/confirm-password")
    if (error.response?.status === 428 && typeof window !== "undefined" && !error.config._reauthRetry) {
      error.config._reauthRetry = true
      try {
        const token = await requestPasswordConfirmation()
        sessionStorage.setItem("reauth_token", token)
        error.config.headers["X-Reauth-Token"] = token
        return api(error.config)
      } catch {
        return Promise.reject(error)
      }
    }
    if (error.response?.status === 401 && !error.config._retry && !isRefreshCall && !isPasswordConfirmationCall) {
      error.config._retry = true
      try {
        refreshPromise ??= axios.post(`${baseURL}/api/auth/refresh`, {}, { withCredentials: true })
          .then(({ data }) => data.access_token as string)
          .finally(() => { refreshPromise = null })
        const token = await refreshPromise
        setAccessToken(token)
        error.config.headers.Authorization = `Bearer ${token}`
        return api(error.config)
      } catch {
        if (window.location.pathname !== "/login") {
          window.location.href = "/login"
        }
      }
    }
    return Promise.reject(error)
  }
)

export default api
