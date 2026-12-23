import { defineStore } from 'pinia'
import { ref } from 'vue'
import ApiService from '@/core/services/ApiService'

export interface ExamType {
  id: number
  name: string
  name_ar?: string
  default_coefficient: number
  max_score: number
}

export interface Exam {
  id: number
  name: string
  date: string
  trimester: number
  coefficient: number
  max_score: number
  academic_year_id: number
  school_class_id: number
  subject_id: number
  exam_type_id: number
  teacher_id: number
  academic_year?: { id: number; name: string }
  school_class?: { id: number; name: string }
  subject?: { id: number; name: string }
  exam_type?: { id: number; name: string }
  teacher?: { id: number; name: string }
}

export interface GradeEntry {
  student_id: number
  score: number
  comment?: string
}

export interface ReportCard {
  id: number
  student_id: number
  academic_year_id: number
  trimester: number
  grade_data: Record<string, unknown>
  generated_at: string | null
  published_at: string | null
  student?: { id: number; first_name: string; last_name: string }
  academic_year?: { id: number; name: string }
}

export const useGradesStore = defineStore('grades', () => {
  const examTypes   = ref<ExamType[]>([])
  const exams       = ref<Exam[]>([])
  const reportCards = ref<ReportCard[]>([])
  const loading     = ref(false)

  // ── Exam Types ─────────────────────────────────────────────────────────────
  async function fetchExamTypes() {
    const { data } = await ApiService.get('/exam-types')
    examTypes.value = data.data ?? []
  }

  async function createExamType(payload: { name: string; name_ar?: string; default_coefficient?: number; max_score?: number }): Promise<ExamType> {
    const { data } = await ApiService.post('/exam-types', payload)
    const type: ExamType = data.data
    examTypes.value.push(type)
    return type
  }

  async function updateExamType(id: number, payload: Partial<ExamType>): Promise<ExamType> {
    const { data } = await ApiService.put(`/exam-types/${id}`, payload)
    const updated: ExamType = data.data
    const idx = examTypes.value.findIndex(t => t.id === id)
    if (idx !== -1) examTypes.value[idx] = updated
    return updated
  }

  async function deleteExamType(id: number): Promise<void> {
    await ApiService.delete(`/exam-types/${id}`)
    examTypes.value = examTypes.value.filter(t => t.id !== id)
  }

  // ── Exams ──────────────────────────────────────────────────────────────────
  async function fetchExams(filters: Record<string, string> = {}) {
    loading.value = true
    try {
      const { data } = await ApiService.get('/exams', filters)
      exams.value = data.data ?? []
    } finally {
      loading.value = false
    }
  }

  async function createExam(payload: Record<string, unknown>): Promise<Exam> {
    const { data } = await ApiService.post('/exams', payload)
    const exam: Exam = data.data
    exams.value.unshift(exam)
    return exam
  }

  async function updateExam(id: number, payload: Record<string, unknown>): Promise<Exam> {
    const { data } = await ApiService.put(`/exams/${id}`, payload)
    const updated: Exam = data.data
    const idx = exams.value.findIndex(e => e.id === id)
    if (idx !== -1) exams.value[idx] = updated
    return updated
  }

  async function deleteExam(id: number): Promise<void> {
    await ApiService.delete(`/exams/${id}`)
    exams.value = exams.value.filter(e => e.id !== id)
  }

  // ── Grades ─────────────────────────────────────────────────────────────────
  async function batchGrade(examId: number, grades: GradeEntry[]): Promise<void> {
    await ApiService.post(`/exams/${examId}/grades`, { grades })
  }

  async function fetchStudentGrades(studentId: number, academicYearId: number) {
    const { data } = await ApiService.get(`/grades/students/${studentId}`, { academic_year_id: String(academicYearId) })
    return data.data as Record<string, unknown>
  }

  async function importGrades(examId: number, file: File): Promise<{ imported: number; errors: string[] }> {
    const formData = new FormData()
    formData.append('file', file)
    const { data } = await ApiService.instance.post(`/exams/${examId}/grades/import`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    })
    return data.data as { imported: number; errors: string[] }
  }

  // ── Report Cards ───────────────────────────────────────────────────────────
  async function generateReportCard(studentId: number, academicYearId: number, trimester: number): Promise<ReportCard> {
    const { data } = await ApiService.post('/report-cards/generate', {
      student_id: studentId,
      academic_year_id: academicYearId,
      trimester,
    })
    return data.data as ReportCard
  }

  async function publishReportCard(id: number): Promise<ReportCard> {
    const { data } = await ApiService.patch(`/report-cards/${id}/publish`, {})
    const updated: ReportCard = data.data
    const idx = reportCards.value.findIndex(r => r.id === id)
    if (idx !== -1) reportCards.value[idx] = updated
    return updated
  }

  async function downloadReportCardPdf(id: number): Promise<Blob> {
    const response = await ApiService.instance.get(`/report-cards/${id}/pdf`, { responseType: 'blob' })
    return response.data as Blob
  }

  async function sendEmail(id: number): Promise<void> {
    await ApiService.post(`/report-cards/${id}/send-email`, {})
  }

  return {
    examTypes, exams, reportCards, loading,
    fetchExamTypes, createExamType, updateExamType, deleteExamType,
    fetchExams, createExam, updateExam, deleteExam,
    batchGrade, fetchStudentGrades, importGrades,
    generateReportCard, publishReportCard, downloadReportCardPdf, sendEmail,
  }
})
