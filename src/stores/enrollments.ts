import { defineStore } from 'pinia'
import { ref } from 'vue'
import ApiService from '@/core/services/ApiService'

export interface EnrollmentRecord {
  id: number
  student_id: number
  academic_year_id: number
  status: 'pending' | 'active' | 'rejected' | 'transferred'
  enrollment_date: string
  student: { id: number; first_name: string; last_name: string } | null
  academic_year: { id: number; name: string; is_current: boolean } | null
}

export const useEnrollmentsStore = defineStore('enrollments', () => {
  const enrollments  = ref<EnrollmentRecord[]>([])
  const loading      = ref(false)
  const error        = ref('')
  const currentPage  = ref(1)
  const lastPage     = ref(1)
  const total        = ref(0)

  async function fetchAll(params: Record<string, string> = {}, page = 1) {
    loading.value = true
    error.value   = ''
    try {
      const { data } = await ApiService.get('/enrollments', { ...params, page: String(page) })
      const paginator    = data.data
      enrollments.value  = paginator?.data ?? []
      currentPage.value  = paginator?.current_page ?? 1
      lastPage.value     = paginator?.last_page ?? 1
      total.value        = paginator?.total ?? enrollments.value.length
    } catch {
      error.value = 'error'
    } finally {
      loading.value = false
    }
  }

  async function updateStatus(id: number, status: string): Promise<EnrollmentRecord> {
    const { data } = await ApiService.patch(`/enrollments/${id}/status`, { status })
    const updated: EnrollmentRecord = data.data
    const idx = enrollments.value.findIndex(e => e.id === id)
    if (idx !== -1) enrollments.value[idx] = updated
    return updated
  }

  return { enrollments, loading, error, currentPage, lastPage, total, fetchAll, updateStatus }
})
