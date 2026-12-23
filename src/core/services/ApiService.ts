import axios from 'axios'
import type { AxiosInstance, AxiosRequestConfig, AxiosResponse, InternalAxiosRequestConfig } from 'axios'
import axiosRetry from 'axios-retry'
import JwtService from '@/core/services/JwtService'
import router from '@/router'

const BASE_URL = import.meta.env.VITE_API_BASE_URL as string

/**
 * Centralized HTTP service — mirrors Iberis ApiService pattern.
 *
 * Features:
 *  - JWT token injection on every request
 *  - Automatic token refresh on 401 (POST /auth/refresh)
 *  - GET request deduplication (same URL = shared promise)
 *  - AbortController — cancel all in-flight GETs on route change
 *  - Exponential retry on 5xx errors (3 attempts, 1s / 2s / 4s)
 */
class ApiService {
  public static instance: AxiosInstance
  private static abortController: AbortController | null = null
  private static ongoingRequests: Map<string, Promise<AxiosResponse>> = new Map()
  private static isRefreshing = false
  private static refreshQueue: Array<{ resolve: (token: string) => void; reject: (err: unknown) => void }> = []

  // ── Boot ────────────────────────────────────────────────────────────────────

  public static init(): void {
    ApiService.instance = axios.create({
      baseURL: BASE_URL,
      timeout: 30000,
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
    })

    ApiService.abortController = new AbortController()

    axiosRetry(ApiService.instance, {
      retries: 3,
      retryDelay: axiosRetry.exponentialDelay,  // 1s → 2s → 4s
      retryCondition: (error) => {
        if (!error.response) return false  // never retry network/CORS errors
        if (error.response.status === 401 || error.response.status === 403) return false
        return error.response.status >= 500
      },
      shouldResetTimeout: true,
    })

    ApiService.setHeader()
    ApiService.setInterceptors()
  }

  // ── Token management ────────────────────────────────────────────────────────

  public static setHeader(): void {
    const token = JwtService.getToken()
    if (token) {
      ApiService.instance.defaults.headers.common['Authorization'] = `Bearer ${token}`
    } else {
      delete ApiService.instance.defaults.headers.common['Authorization']
    }
  }

  // ── Interceptors ────────────────────────────────────────────────────────────

  private static setInterceptors(): void {

    // REQUEST — attach fresh token + abort signal for GET
    ApiService.instance.interceptors.request.use((config: InternalAxiosRequestConfig) => {
      const token = JwtService.getToken()
      if (token) config.headers['Authorization'] = `Bearer ${token}`

      if (ApiService.abortController && config.method === 'get') {
        config.signal = ApiService.abortController.signal
      }
      return config
    })

    // RESPONSE — refresh on 401, resolve cancellations gracefully
    ApiService.instance.interceptors.response.use(
      (response: AxiosResponse) => response,
      async (error) => {
        // Cancelled request — resolve silently instead of throwing
        if (axios.isCancel(error)) {
          return Promise.resolve({ data: { status: { code: 499 } } } as AxiosResponse)
        }

        const originalRequest = error.config as InternalAxiosRequestConfig & { _retry?: boolean }

        // ── JWT Refresh ──────────────────────────────────────────────────────
        if (error.response?.status === 401 && !originalRequest._retry && originalRequest.url !== '/auth/refresh') {
          originalRequest._retry = true

          if (ApiService.isRefreshing) {
            // Queue this request until refresh completes
            return new Promise((resolve, reject) => {
              ApiService.refreshQueue.push({
                resolve: (newToken) => {
                  originalRequest.headers['Authorization'] = `Bearer ${newToken}`
                  resolve(ApiService.instance(originalRequest))
                },
                reject,
              })
            })
          }

          ApiService.isRefreshing = true

          try {
            const { data } = await ApiService.instance.post('/auth/refresh')
            const newToken: string = data.data.access_token

            JwtService.saveToken(newToken)
            ApiService.instance.defaults.headers.common['Authorization'] = `Bearer ${newToken}`

            // Flush queue
            ApiService.refreshQueue.forEach(({ resolve }) => resolve(newToken))
            ApiService.refreshQueue = []

            // Retry original request with new token
            originalRequest.headers['Authorization'] = `Bearer ${newToken}`
            return ApiService.instance(originalRequest)

          } catch (refreshError) {
            ApiService.refreshQueue.forEach(({ reject }) => reject(refreshError))
            ApiService.refreshQueue = []
            JwtService.destroyToken()
            router.push({ name: 'login' })
            return Promise.reject(refreshError)

          } finally {
            ApiService.isRefreshing = false
          }
        }

        return Promise.reject(error)
      }
    )
  }

  // ── Request deduplication ───────────────────────────────────────────────────

  private static requestKey(config: AxiosRequestConfig): string {
    const params = config.params ? JSON.stringify(config.params) : ''
    return `${config.method}:${config.url}:${params}`
  }

  private static deduplicated(
    config: AxiosRequestConfig,
    fn: () => Promise<AxiosResponse>
  ): Promise<AxiosResponse> {
    if (config.method !== 'get') return fn()

    const key = ApiService.requestKey(config)
    if (ApiService.ongoingRequests.has(key)) {
      return ApiService.ongoingRequests.get(key) as Promise<AxiosResponse>
    }

    const promise = fn().finally(() => {
      if (ApiService.ongoingRequests.get(key) === promise) ApiService.ongoingRequests.delete(key)
    })
    ApiService.ongoingRequests.set(key, promise)
    return promise
  }

  // ── Cancel all in-flight GETs (call on route change) ───────────────────────

  public static cancelRequests(): void {
    ApiService.abortController?.abort()
    ApiService.abortController = new AbortController()
    ApiService.ongoingRequests.clear()
  }

  // ── HTTP methods ────────────────────────────────────────────────────────────

  public static get(resource: string, params: Record<string, unknown> = {}): Promise<AxiosResponse> {
    return ApiService.deduplicated(
      { method: 'get', url: resource, params },
      () => ApiService.instance.get(resource, { params })
    )
  }

  public static post(resource: string, data: unknown = {}): Promise<AxiosResponse> {
    return ApiService.instance.post(resource, data)
  }

  public static put(resource: string, data: unknown = {}): Promise<AxiosResponse> {
    return ApiService.instance.put(resource, data)
  }

  public static patch(resource: string, data: unknown = {}): Promise<AxiosResponse> {
    return ApiService.instance.patch(resource, data)
  }

  public static delete(resource: string): Promise<AxiosResponse> {
    return ApiService.instance.delete(resource)
  }
}

export default ApiService
