import { defineStore } from 'pinia'
import { ref } from 'vue'
import ApiService from '@/core/services/ApiService'

export interface SchoolClass {
  id: number
  name: string
  name_ar?: string
  level: string
  section: string
  max_capacity?: number
  school_id: number
  academic_year_id: number
  academic_year?: { id: number; name: string }
}

export const CLASS_LEVELS = ['1P', '2P', '3P', '4P', '5P', '6P', '7', '8', '9', '1S', '2S', '3S', '4S'] as const

export interface ClassStudent {
  id: number
  first_name: string
  last_name: string
  gender: 'male' | 'female'
}

export const useClassesStore = defineStore('classes', () => {
  const classes   = ref<SchoolClass[]>([])
  const students  = ref<ClassStudent[]>([])
  const unassigned = ref<ClassStudent[]>([])
  const loading   = ref(false)

  async function fetchAll(filters: Record<string, string> = {}) {
    loading.value = true
    try {
      const { data } = await ApiService.get('/classes', filters)
      classes.value = data.data?.data ?? data.data ?? []
    } finally {
      loading.value = false
    }
  }

  async function create(payload: { name: string; level: string; section: string; academic_year_id: number; name_ar?: string; max_capacity?: number }): Promise<SchoolClass> {
    const { data } = await ApiService.post('/classes', payload)
    const cls: SchoolClass = data.data
    classes.value.unshift(cls)
    return cls
  }

  async function update(id: number, payload: { name?: string; level?: string; section?: string; name_ar?: string; max_capacity?: number }): Promise<SchoolClass> {
    const { data } = await ApiService.put(`/classes/${id}`, payload)
    const updated: SchoolClass = data.data
    const idx = classes.value.findIndex(c => c.id === id)
    if (idx !== -1) classes.value[idx] = updated
    return updated
  }

  async function destroy(id: number): Promise<void> {
    await ApiService.delete(`/classes/${id}`)
    classes.value = classes.value.filter(c => c.id !== id)
  }

  async function fetchStudents(classId: number) {
    const { data } = await ApiService.get(`/classes/${classId}/students`)
    students.value = data.data ?? []
  }

  async function fetchUnassigned(academicYearId: number) {
    const { data } = await ApiService.get('/students/unassigned', { academic_year_id: String(academicYearId) })
    unassigned.value = data.data ?? []
  }

  async function assignStudents(classId: number, studentIds: number[]): Promise<void> {
    await ApiService.post(`/classes/${classId}/students`, { student_ids: studentIds })
  }

  async function removeStudent(classId: number, studentId: number): Promise<void> {
    await ApiService.delete(`/classes/${classId}/students/${studentId}`)
    students.value = students.value.filter(s => s.id !== studentId)
  }

  return { classes, students, unassigned, loading, fetchAll, create, update, destroy, fetchStudents, fetchUnassigned, assignStudents, removeStudent }
})
