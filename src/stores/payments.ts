import { defineStore } from 'pinia'
import { ref } from 'vue'
import ApiService from '@/core/services/ApiService'
import JwtService from '@/core/services/JwtService'

export interface Payment {
  id: number
  label: string
  amount_due: number
  amount_paid: number
  due_date: string
  status: 'pending' | 'partial' | 'paid' | 'overdue'
  payment_method: string | null
  reference: string | null
  student: { first_name: string; last_name: string } | null
  fee_structure: { name: string } | null
}

export const usePaymentsStore = defineStore('payments', () => {
  const payments    = ref<Payment[]>([])
  const loading     = ref(false)
  const error       = ref('')
  const currentPage = ref(1)
  const lastPage    = ref(1)
  const total       = ref(0)

  async function fetchAll(params: Record<string, string> = {}, page = 1) {
    loading.value = true
    error.value   = ''
    try {
      const { data } = await ApiService.get('/payments', { ...params, page: String(page) })
      const paginator   = data.data
      payments.value    = paginator?.data ?? []
      currentPage.value = paginator?.current_page ?? 1
      lastPage.value    = paginator?.last_page ?? 1
      total.value       = paginator?.total ?? payments.value.length
    } catch {
      error.value = 'error'
    } finally {
      loading.value = false
    }
  }

  async function create(payload: Record<string, unknown>): Promise<Payment> {
    const { data } = await ApiService.post('/payments', payload)
    const payment: Payment = data.data
    payments.value.unshift(payment)
    return payment
  }

  async function record(id: number, payload: { amount_paid: number; payment_method: string }): Promise<Payment> {
    const { data } = await ApiService.patch(`/payments/${id}/record`, payload)
    const updated: Payment = data.data
    const idx = payments.value.findIndex(p => p.id === id)
    if (idx !== -1) payments.value[idx] = updated
    return updated
  }

  async function exportXlsx(params: Record<string, string> = {}) {
    const response = await ApiService.instance.get('/payments/export', {
      params,
      responseType: 'blob',
      headers: { Authorization: `Bearer ${JwtService.getToken()}` },
    })
    const blob = new Blob([response.data])
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    a.href     = url
    a.download = `paiements-${new Date().toISOString().split('T')[0]}.xlsx`
    a.click()
    URL.revokeObjectURL(url)
  }

  async function remove(id: number): Promise<void> {
    await ApiService.delete(`/payments/${id}`)
    payments.value = payments.value.filter(p => p.id !== id)
    total.value    = Math.max(0, total.value - 1)
  }

  return { payments, loading, error, currentPage, lastPage, total, fetchAll, create, record, exportXlsx, remove }
})
