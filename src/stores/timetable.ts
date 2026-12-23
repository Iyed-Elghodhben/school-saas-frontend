import { defineStore } from 'pinia'
import { ref } from 'vue'
import ApiService from '@/core/services/ApiService'

export interface TimetableSlot {
  id: number
  school_id: number
  academic_year_id: number
  school_class_id: number
  subject_id: number
  teacher_id: number
  room_id?: number
  day_of_week: number
  start_time: string
  end_time: string
  academic_year?: { id: number; name: string }
  school_class?: { id: number; name: string }
  subject?: { id: number; name: string }
  teacher?: { id: number; name: string }
  room?: { id: number; name: string }
}

export const DAY_LABELS: Record<number, string> = {
  1: 'Lundi', 2: 'Mardi', 3: 'Mercredi', 4: 'Jeudi', 5: 'Vendredi', 6: 'Samedi',
}

export const useTimetableStore = defineStore('timetable', () => {
  const slots   = ref<TimetableSlot[]>([])
  const loading = ref(false)

  async function fetchSlots(filters: Record<string, string> = {}) {
    loading.value = true
    try {
      const { data } = await ApiService.get('/timetable', filters)
      slots.value = data.data ?? []
    } finally {
      loading.value = false
    }
  }

  async function createSlot(payload: Record<string, unknown>): Promise<TimetableSlot> {
    const { data } = await ApiService.post('/timetable', payload)
    const slot: TimetableSlot = data.data
    slots.value.push(slot)
    return slot
  }

  async function updateSlot(id: number, payload: Record<string, unknown>): Promise<TimetableSlot> {
    const { data } = await ApiService.put(`/timetable/${id}`, payload)
    const updated: TimetableSlot = data.data
    const idx = slots.value.findIndex(s => s.id === id)
    if (idx !== -1) slots.value[idx] = updated
    return updated
  }

  async function deleteSlot(id: number): Promise<void> {
    await ApiService.delete(`/timetable/${id}`)
    slots.value = slots.value.filter(s => s.id !== id)
  }

  async function checkConflicts(payload: Record<string, unknown>): Promise<{ has_conflict: boolean; conflicts: { type: string; message: string }[] }> {
    const { data } = await ApiService.post('/timetable/conflicts', payload)
    return data.data
  }

  async function exportPdf(filters: Record<string, string> = {}): Promise<Blob> {
    const response = await ApiService.instance.get('/timetable/export/pdf', {
      params: filters,
      responseType: 'blob',
    })
    return response.data as Blob
  }

  return { slots, loading, fetchSlots, createSlot, updateSlot, deleteSlot, checkConflicts, exportPdf }
})
