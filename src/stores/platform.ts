import { defineStore } from 'pinia'
import { ref } from 'vue'
import ApiService from '@/core/services/ApiService'

export type Plan = 'starter' | 'growth' | 'scale'
export type SchoolStatus = 'active' | 'trial' | 'inactive'

export interface AdminSchool {
  id: number
  name: string
  slug: string
  email: string | null
  plan: Plan
  status: SchoolStatus
  trial_ends_at: string | null
  users_count?: number
}

export interface PlatformMetrics {
  total_schools: number
  by_status: Record<string, number>
  by_plan: Record<string, number>
  active_schools: number
  mrr: number
}

export interface PageMeta {
  current_page: number
  last_page: number
  total: number
  per_page: number
}

const emptyMeta = (): PageMeta => ({ current_page: 1, last_page: 1, total: 0, per_page: 20 })

export const usePlatformStore = defineStore('platform', () => {
  const schools     = ref<AdminSchool[]>([])
  const schoolsMeta = ref<PageMeta>(emptyMeta())
  const metrics     = ref<PlatformMetrics | null>(null)
  const loading     = ref(false)

  async function fetchSchools(filters: Record<string, string | number> = {}) {
    loading.value = true
    try {
      const { data } = await ApiService.get('/admin/schools', filters)
      schools.value = data.data?.data ?? data.data ?? []
      if (data.data?.current_page) {
        schoolsMeta.value = {
          current_page: data.data.current_page,
          last_page:    data.data.last_page,
          total:        data.data.total,
          per_page:     data.data.per_page,
        }
      }
    } finally {
      loading.value = false
    }
  }

  async function fetchMetrics(): Promise<void> {
    const { data } = await ApiService.get('/admin/metrics')
    metrics.value = data.data
  }

  async function onboardSchool(payload: {
    name: string
    email?: string
    plan?: Plan
    director_name: string
    director_email: string
    director_password: string
  }): Promise<AdminSchool> {
    const { data } = await ApiService.post('/admin/schools', payload)
    const school: AdminSchool = data.data.school
    schools.value.unshift(school)
    schoolsMeta.value.total++
    return school
  }

  function patchLocal(id: number, changes: Partial<AdminSchool>) {
    const s = schools.value.find(x => x.id === id)
    if (s) Object.assign(s, changes)
  }

  async function suspend(id: number): Promise<void> {
    await ApiService.patch(`/admin/schools/${id}/suspend`, {})
    patchLocal(id, { status: 'inactive' })
  }

  async function activate(id: number): Promise<void> {
    await ApiService.patch(`/admin/schools/${id}/activate`, {})
    patchLocal(id, { status: 'active', trial_ends_at: null })
  }

  async function changePlan(id: number, plan: Plan): Promise<void> {
    await ApiService.patch(`/admin/schools/${id}/plan`, { plan })
    patchLocal(id, { plan })
  }

  return {
    schools, schoolsMeta, metrics, loading,
    fetchSchools, fetchMetrics, onboardSchool, suspend, activate, changePlan,
  }
})
