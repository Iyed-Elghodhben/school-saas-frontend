import { defineStore } from 'pinia'
import { ref } from 'vue'
import ApiService from '@/core/services/ApiService'

export type LeaveType   = 'annual' | 'sick' | 'unpaid' | 'other'
export type LeaveStatus = 'pending' | 'approved' | 'rejected'

export interface StaffLeave {
  id: number
  user_id: number
  type: LeaveType
  start_date: string
  end_date: string
  status: LeaveStatus
  reason: string | null
  reviewed_by: number | null
  reviewed_at: string | null
}

export const useStaffLeavesStore = defineStore('staffLeaves', () => {
  const leaves  = ref<StaffLeave[]>([])
  const loading = ref(false)

  async function fetchAll(staffId: number): Promise<void> {
    loading.value = true
    try {
      const { data } = await ApiService.get(`/staff/${staffId}/leaves`)
      leaves.value = data.data ?? []
    } finally {
      loading.value = false
    }
  }

  async function create(staffId: number, payload: { type: LeaveType; start_date: string; end_date: string; reason?: string }): Promise<StaffLeave> {
    const { data } = await ApiService.post(`/staff/${staffId}/leaves`, payload)
    const leave    = data.data as StaffLeave
    leaves.value.unshift(leave)
    return leave
  }

  async function review(staffId: number, leaveId: number, status: 'approved' | 'rejected'): Promise<StaffLeave> {
    const { data } = await ApiService.patch(`/staff/${staffId}/leaves/${leaveId}/review`, { status })
    const updated: StaffLeave = data.data
    const idx = leaves.value.findIndex(l => l.id === leaveId)
    if (idx !== -1) leaves.value[idx] = updated
    return updated
  }

  async function remove(staffId: number, leaveId: number): Promise<void> {
    await ApiService.delete(`/staff/${staffId}/leaves/${leaveId}`)
    leaves.value = leaves.value.filter(l => l.id !== leaveId)
  }

  function reset(): void {
    leaves.value = []
  }

  return { leaves, loading, fetchAll, create, review, remove, reset }
})
