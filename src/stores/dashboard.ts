import { defineStore } from 'pinia'
import { ref } from 'vue'
import ApiService from '@/core/services/ApiService'

interface Stats {
  total_payments: number
  total_due: number
  total_collected: number
  total_outstanding: number
  paid_count: number
  overdue_count: number
  pending_count: number
}

interface OverduePayment {
  id: number
  label: string
  amount_due: number
  amount_paid: number
  due_date: string
  status: string
  student: { id: number; first_name: string; last_name: string } | null
}

export const useDashboardStore = defineStore('dashboard', () => {
  const stats           = ref<Stats | null>(null)
  const overduePayments = ref<OverduePayment[]>([])
  const loading         = ref(false)
  const error           = ref('')

  async function fetch() {
    loading.value = true
    error.value   = ''
    try {
      const [statsRes, overdueRes] = await Promise.all([
        ApiService.get('/payments/stats'),
        ApiService.get('/payments/overdue'),
      ])
      stats.value           = statsRes.data.data
      overduePayments.value = overdueRes.data.data?.data ?? overdueRes.data.data ?? []
    } catch {
      error.value = 'error'
    } finally {
      loading.value = false
    }
  }

  return { stats, overduePayments, loading, error, fetch }
})
