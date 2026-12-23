import { defineStore } from 'pinia'
import { ref } from 'vue'
import ApiService from '@/core/services/ApiService'

export interface ChildStudent {
  id: number
  first_name: string
  last_name: string
  first_name_ar: string | null
  last_name_ar: string | null
  gender: 'male' | 'female'
  date_of_birth: string | null
  school_id: number
  enrollments: Array<{
    id: number
    status: string
    academic_year: { id: number; name: string; is_current: boolean }
  }>
  pivot?: { relationship: string }
}

export interface ChildAttendance {
  id: number
  date: string
  status: 'present' | 'absent' | 'late' | 'early_departure'
  justified: boolean
  reason: string | null
  timetable_slot: {
    subject: { name: string }
    school_class: { name: string }
  } | null
}

export interface ChildPayment {
  id: number
  label: string
  amount_due: number
  amount_paid: number
  due_date: string
  status: 'pending' | 'paid' | 'overdue' | 'partial'
  paid_at: string | null
}

export interface ReportCard {
  id: number
  trimester: number
  academic_year_id: number
  published_at: string
  grade_data: {
    subjects: Array<{
      subject: string
      average: number
      grades: Array<{ exam_name: string; score: number; max_score: number }>
    }>
    general_average: number | null
    mention: string | null
  }
}

export interface TimetableSlot {
  id: number
  day_of_week: number
  start_time: string
  end_time: string
  subject: { name: string }
  teacher: { name: string }
  room: { name: string } | null
}

export const useParentStore = defineStore('parent', () => {
  const children        = ref<ChildStudent[]>([])
  const selectedChild   = ref<ChildStudent | null>(null)
  const attendance      = ref<ChildAttendance[]>([])
  const payments        = ref<ChildPayment[]>([])
  const reportCards     = ref<ReportCard[]>([])
  const timetable       = ref<TimetableSlot[]>([])
  const grades          = ref<Record<number, { trimester: number; subjects: Array<{ subject_id: number; subject: string; average: number; grades: unknown[] }>; general_average: number | null; mention: string | null }>>({})
  const loading         = ref(false)
  const error           = ref('')

  async function fetchChildren(): Promise<void> {
    loading.value = true
    try {
      const { data } = await ApiService.get('/parent/children')
      children.value = data.data ?? []
      if (children.value.length && !selectedChild.value) {
        selectedChild.value = children.value[0]
      }
    } catch {
      error.value = 'error'
    } finally {
      loading.value = false
    }
  }

  function selectChild(child: ChildStudent): void {
    selectedChild.value = child
    attendance.value    = []
    payments.value      = []
    reportCards.value   = []
    timetable.value     = []
    grades.value        = {}
  }

  async function fetchAttendance(childId: number, filters: Record<string, string> = {}): Promise<void> {
    loading.value = true
    try {
      const { data } = await ApiService.get(`/parent/children/${childId}/attendance`, filters)
      attendance.value = data.data ?? []
    } finally {
      loading.value = false
    }
  }

  async function fetchPayments(childId: number): Promise<void> {
    loading.value = true
    try {
      const { data } = await ApiService.get(`/parent/children/${childId}/payments`)
      payments.value = data.data ?? []
    } finally {
      loading.value = false
    }
  }

  async function fetchReportCards(childId: number, academicYearId?: number): Promise<void> {
    loading.value = true
    try {
      const params = academicYearId ? { academic_year_id: String(academicYearId) } : {}
      const { data } = await ApiService.get(`/parent/children/${childId}/report-cards`, params)
      reportCards.value = data.data ?? []
    } finally {
      loading.value = false
    }
  }

  async function fetchTimetable(childId: number, academicYearId: number): Promise<void> {
    loading.value = true
    try {
      const { data } = await ApiService.get(`/parent/children/${childId}/timetable`, {
        academic_year_id: String(academicYearId),
      })
      timetable.value = data.data ?? []
    } finally {
      loading.value = false
    }
  }

  async function fetchGrades(childId: number, academicYearId: number): Promise<void> {
    loading.value = true
    try {
      const { data } = await ApiService.get(`/parent/children/${childId}/grades`, {
        academic_year_id: String(academicYearId),
      })
      grades.value = data.data ?? {}
    } finally {
      loading.value = false
    }
  }

  async function downloadReportCardPdf(childId: number, cardId: number, trimester: number): Promise<void> {
    const url  = `${import.meta.env.VITE_API_BASE_URL}/parent/children/${childId}/report-cards/${cardId}/pdf`
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${localStorage.getItem('id_token')}` },
    })
    const blob = await resp.blob()
    const a    = document.createElement('a')
    a.href     = URL.createObjectURL(blob)
    a.download = `bulletin_t${trimester}.pdf`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  async function downloadPaymentReceipt(paymentId: number, _label: string): Promise<void> {
    const url  = `${import.meta.env.VITE_API_BASE_URL}/payments/${paymentId}/receipt`
    const resp = await fetch(url, {
      headers: { Authorization: `Bearer ${localStorage.getItem('id_token')}` },
    })
    const blob = await resp.blob()
    const a    = document.createElement('a')
    a.href     = URL.createObjectURL(blob)
    a.download = `recu-${paymentId}.pdf`
    a.click()
    URL.revokeObjectURL(a.href)
  }

  return {
    children, selectedChild, attendance, payments, reportCards, timetable, grades, loading, error,
    fetchChildren, selectChild, fetchAttendance, fetchPayments,
    fetchReportCards, fetchTimetable, fetchGrades,
    downloadReportCardPdf, downloadPaymentReceipt,
  }
})
