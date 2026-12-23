import { defineStore } from 'pinia'
import { ref } from 'vue'
import ApiService from '@/core/services/ApiService'

export interface Staff {
  id: number
  name: string
  email: string
  role: 'cashier' | 'secretary'
  status: 'active' | 'inactive'
  created_at: string
}

export const useStaffStore = defineStore('staff', () => {
  const staff   = ref<Staff[]>([])
  const loading = ref(false)

  async function fetchAll() {
    loading.value = true
    try {
      const { data } = await ApiService.get('/staff')
      staff.value = data.data ?? []
    } finally {
      loading.value = false
    }
  }

  async function create(payload: { name: string; email: string; role: string; password: string }): Promise<Staff> {
    const { data } = await ApiService.post('/staff', payload)
    const member   = data.data as Staff
    staff.value.unshift(member)
    return member
  }

  async function updateMember(id: number, payload: { name?: string; email?: string; role?: string; password?: string }): Promise<Staff> {
    const { data } = await ApiService.put(`/staff/${id}`, payload)
    const updated: Staff = data.data
    const idx = staff.value.findIndex(s => s.id === id)
    if (idx !== -1) staff.value[idx] = updated
    return updated
  }

  async function remove(id: number): Promise<void> {
    await ApiService.delete(`/staff/${id}`)
    staff.value = staff.value.filter(s => s.id !== id)
  }

  return { staff, loading, fetchAll, create, updateMember, remove }
})
