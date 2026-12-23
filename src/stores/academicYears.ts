import { defineStore } from 'pinia'
import { ref } from 'vue'
import ApiService from '@/core/services/ApiService'

export interface AcademicYear {
  id: number
  name: string
  start_date: string
  end_date: string
  is_current: boolean
}

export const useAcademicYearsStore = defineStore('academicYears', () => {
  const years   = ref<AcademicYear[]>([])
  const loading = ref(false)

  async function fetchAll(force = false) {
    if (years.value.length && !force) return
    loading.value = true
    try {
      const { data } = await ApiService.get('/academic-years')
      years.value = data.data?.data ?? data.data ?? []
    } finally {
      loading.value = false
    }
  }

  async function create(payload: { name: string; start_date: string; end_date: string; is_current?: boolean }): Promise<AcademicYear> {
    const { data } = await ApiService.post('/academic-years', payload)
    const year: AcademicYear = data.data
    if (year.is_current) {
      years.value = years.value.map(y => ({ ...y, is_current: false }))
    }
    years.value.unshift(year)
    return year
  }

  async function setCurrent(id: number): Promise<AcademicYear> {
    const { data } = await ApiService.patch(`/academic-years/${id}/set-current`, {})
    years.value = years.value.map(y => ({ ...y, is_current: y.id === id }))
    return data.data
  }

  async function update(id: number, payload: { name?: string; start_date?: string; end_date?: string }): Promise<AcademicYear> {
    const { data } = await ApiService.put(`/academic-years/${id}`, payload)
    const updated: AcademicYear = data.data
    const idx = years.value.findIndex(y => y.id === id)
    if (idx !== -1) years.value[idx] = updated
    return updated
  }

  async function remove(id: number): Promise<void> {
    await ApiService.delete(`/academic-years/${id}`)
    years.value = years.value.filter(y => y.id !== id)
  }

  return { years, loading, fetchAll, create, setCurrent, update, remove }
})
