import { defineStore } from 'pinia'
import { ref } from 'vue'
import ApiService from '@/core/services/ApiService'

export interface Student {
  id: number
  first_name: string
  last_name: string
  first_name_ar: string | null
  last_name_ar: string | null
  gender: 'male' | 'female'
  date_of_birth: string | null
  national_id: string | null
  address: string | null
  city: string | null
  parent_name: string | null
  parent_phone: string | null
  parent_email: string | null
  notes: string | null
}

export interface Enrollment {
  id: number
  academic_year_id: number
  status: 'pending' | 'active' | 'rejected' | 'transferred'
  academic_year: { id: number; name: string; is_current: boolean }
}

export interface StudentDetail extends Student {
  enrollments: Enrollment[]
}

export const useStudentsStore = defineStore('students', () => {
  const students      = ref<Student[]>([])
  const currentStudent = ref<StudentDetail | null>(null)
  const loading       = ref(false)
  const detailLoading = ref(false)
  const error         = ref('')
  const currentPage   = ref(1)
  const lastPage      = ref(1)
  const total         = ref(0)

  async function fetchAll(params: Record<string, string> = {}, page = 1) {
    loading.value = true
    error.value   = ''
    try {
      const { data } = await ApiService.get('/students', { ...params, page: String(page) })
      const paginator   = data.data
      students.value    = paginator?.data ?? []
      currentPage.value = paginator?.current_page ?? 1
      lastPage.value    = paginator?.last_page ?? 1
      total.value       = paginator?.total ?? students.value.length
    } catch {
      error.value = 'error'
    } finally {
      loading.value = false
    }
  }

  async function fetchOne(id: number): Promise<StudentDetail> {
    detailLoading.value = true
    try {
      const { data } = await ApiService.get(`/students/${id}`)
      currentStudent.value = data.data
      return data.data
    } finally {
      detailLoading.value = false
    }
  }

  async function create(payload: Record<string, unknown>): Promise<Student> {
    const { data } = await ApiService.post('/students', payload)
    const student: Student = data.data
    students.value.unshift(student)
    return student
  }

  async function update(id: number, payload: Record<string, unknown>): Promise<Student> {
    const { data } = await ApiService.put(`/students/${id}`, payload)
    const student: Student = data.data
    // update in list if present
    const idx = students.value.findIndex(s => s.id === id)
    if (idx !== -1) students.value[idx] = student
    if (currentStudent.value?.id === id) {
      currentStudent.value = { ...currentStudent.value, ...student }
    }
    return student
  }

  async function enroll(studentId: number, academicYearId: number): Promise<Enrollment> {
    const { data } = await ApiService.post('/enrollments', {
      student_id: studentId,
      academic_year_id: academicYearId,
    })
    // push into currentStudent.enrollments if loaded
    if (currentStudent.value?.id === studentId) {
      currentStudent.value.enrollments.push(data.data)
    }
    return data.data
  }

  async function remove(id: number): Promise<void> {
    await ApiService.delete(`/students/${id}`)
    students.value = students.value.filter(s => s.id !== id)
    if (currentStudent.value?.id === id) currentStudent.value = null
  }

  return {
    students, currentStudent, loading, detailLoading, error,
    currentPage, lastPage, total,
    fetchAll, fetchOne, create, update, enroll, remove,
  }
})
