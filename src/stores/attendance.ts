import { defineStore } from 'pinia'
import { ref } from 'vue'
import ApiService from '@/core/services/ApiService'

export interface AttendanceRecord {
  id: number
  timetable_slot_id: number
  student_id: number
  date: string
  status: 'present' | 'absent' | 'late' | 'early_departure'
  justified: boolean
  reason: string | null
  student?: { id: number; first_name: string; last_name: string }
  timetable_slot?: { id: number; subject?: { name: string }; school_class?: { name: string } }
}

export interface AttendanceReport {
  student_id: number
  total: number
  present_count: number
  absent_count: number
  late_count: number
  early_departure_count: number
  justified_count: number
  absence_rate: number
  student?: { id: number; first_name: string; last_name: string }
}

export const useAttendanceStore = defineStore('attendance', () => {
  const slotRecords    = ref<AttendanceRecord[]>([])
  const studentRecords = ref<AttendanceRecord[]>([])
  const report         = ref<AttendanceReport[]>([])
  const atRisk         = ref<AttendanceReport[]>([])
  const loading        = ref(false)

  async function rollCall(slotId: number, date: string, records: { student_id: number; status: string }[]): Promise<void> {
    await ApiService.post(`/attendance/slots/${slotId}/roll-call`, { date, records })
  }

  async function fetchSlotAttendance(slotId: number, date: string) {
    loading.value = true
    try {
      const { data } = await ApiService.get(`/attendance/slots/${slotId}`, { date })
      slotRecords.value = data.data ?? []
    } finally {
      loading.value = false
    }
  }

  async function fetchStudentAttendance(studentId: number, filters: Record<string, string> = {}) {
    loading.value = true
    try {
      const { data } = await ApiService.get(`/attendance/students/${studentId}`, filters)
      studentRecords.value = data.data ?? []
    } finally {
      loading.value = false
    }
  }

  async function justify(id: number, reason: string): Promise<AttendanceRecord> {
    const { data } = await ApiService.patch(`/attendance/${id}/justify`, { reason })
    const updated: AttendanceRecord = data.data
    const idx = slotRecords.value.findIndex(r => r.id === id)
    if (idx !== -1) slotRecords.value[idx] = updated
    return updated
  }

  async function fetchReport(filters: Record<string, string> = {}) {
    loading.value = true
    try {
      const { data } = await ApiService.get('/attendance/reports', filters)
      report.value = data.data ?? []
    } finally {
      loading.value = false
    }
  }

  async function fetchAtRisk(filters: Record<string, string> = {}) {
    loading.value = true
    try {
      const { data } = await ApiService.get('/attendance/at-risk', filters)
      atRisk.value = data.data ?? []
    } finally {
      loading.value = false
    }
  }

  return { slotRecords, studentRecords, report, atRisk, loading, rollCall, fetchSlotAttendance, fetchStudentAttendance, justify, fetchReport, fetchAtRisk }
})
