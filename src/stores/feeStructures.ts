import { defineStore } from 'pinia'
import { ref } from 'vue'
import ApiService from '@/core/services/ApiService'

export interface FeeStructure {
  id: number
  name: string
  name_ar: string | null
  amount: number
  frequency: 'monthly' | 'quarterly' | 'yearly' | 'one_time'
  due_day: number | null
  is_active: boolean
  academic_year_id: number
  academic_year?: { id: number; name: string }
}

export const useFeeStructuresStore = defineStore('feeStructures', () => {
  const structures  = ref<FeeStructure[]>([])
  const loading     = ref(false)
  const error       = ref('')
  const currentPage = ref(1)
  const lastPage    = ref(1)
  const total       = ref(0)

  async function fetchAll(page = 1) {
    loading.value = true
    error.value   = ''
    try {
      const { data } = await ApiService.get('/fee-structures', { page: String(page) })
      const paginator   = data.data
      structures.value  = paginator?.data ?? []
      currentPage.value = paginator?.current_page ?? 1
      lastPage.value    = paginator?.last_page ?? 1
      total.value       = paginator?.total ?? structures.value.length
    } catch {
      error.value = 'error'
    } finally {
      loading.value = false
    }
  }

  async function create(payload: Record<string, unknown>): Promise<FeeStructure> {
    const { data } = await ApiService.post('/fee-structures', payload)
    const item: FeeStructure = data.data
    structures.value.unshift(item)
    return item
  }

  async function update(id: number, payload: Record<string, unknown>): Promise<FeeStructure> {
    const { data } = await ApiService.put(`/fee-structures/${id}`, payload)
    const updated: FeeStructure = data.data
    const idx = structures.value.findIndex(s => s.id === id)
    if (idx !== -1) structures.value[idx] = updated
    return updated
  }

  async function remove(id: number): Promise<void> {
    await ApiService.delete(`/fee-structures/${id}`)
    structures.value = structures.value.filter(s => s.id !== id)
  }

  return { structures, loading, error, currentPage, lastPage, total, fetchAll, create, update, remove }
})
