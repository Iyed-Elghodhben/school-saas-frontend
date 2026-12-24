import { defineStore } from 'pinia'
import { ref, computed } from 'vue'
import ApiService from '@/core/services/ApiService'
import JwtService from '@/core/services/JwtService'

export interface UserSchool {
  id: number
  name: string
  plan: string
  status: 'active' | 'trial' | 'inactive'
  trial_ends_at: string | null
}

interface User {
  id: number
  name: string
  email: string
  role: string
  school_id: number | null
  school?: UserSchool | null
}

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(JwtService.getToken())
  const user  = ref<User | null>(null)

  const isAuthenticated = computed(() => !!token.value && !!user.value)
  const isDirector      = computed(() => user.value?.role === 'director')
  const isParent        = computed(() => user.value?.role === 'parent')
  const isSuperAdmin    = computed(() => user.value?.role === 'super_admin')

  async function login(email: string, password: string): Promise<void> {
    const { data } = await ApiService.post('/auth/login', { email, password })
    token.value = data.data.access_token
    JwtService.saveToken(data.data.access_token)
    ApiService.setHeader()
    user.value = data.data.user ?? null
  }

  async function fetchMe(): Promise<void> {
    try {
      const { data } = await ApiService.get('/auth/me')
      user.value = data.data ?? data
    } catch {
      logout()
    }
  }

  async function logout(): Promise<void> {
    try { await ApiService.post('/auth/logout') } catch { /* ignore */ }
    token.value = null
    user.value  = null
    JwtService.destroyToken()
    ApiService.setHeader()
  }

  async function updateProfile(name: string, email: string): Promise<void> {
    const { data } = await ApiService.put('/auth/profile', { name, email })
    if (user.value) user.value = { ...user.value, name: data.data.name, email: data.data.email }
  }

  async function init(): Promise<void> {
    if (token.value && !user.value) {
      await fetchMe()
    }
  }

  function setSchoolId(schoolId: number): void {
    if (user.value) user.value = { ...user.value, school_id: schoolId }
  }

  return { token, user, isAuthenticated, isDirector, isParent, isSuperAdmin, login, logout, init, fetchMe, updateProfile, setSchoolId }
})
