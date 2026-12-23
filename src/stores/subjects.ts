import { defineStore } from 'pinia'
import { ref } from 'vue'
import ApiService from '@/core/services/ApiService'

export interface Subject {
  id: number
  name: string
  name_ar: string | null
  code: string | null
}

export const useSubjectsStore = defineStore('subjects', () => {
  const subjects = ref<Subject[]>([])
  const loading  = ref(false)

  async function fetchAll(): Promise<void> {
    loading.value = true
    try {
      const { data } = await ApiService.get('/subjects')
      subjects.value = data.data ?? []
    } finally {
      loading.value = false
    }
  }

  async function create(payload: { name: string; name_ar?: string; code?: string }): Promise<Subject> {
    const { data } = await ApiService.post('/subjects', payload)
    const subject  = data.data as Subject
    subjects.value.push(subject)
    subjects.value.sort((a, b) => a.name.localeCompare(b.name))
    return subject
  }

  async function update(id: number, payload: { name?: string; name_ar?: string; code?: string }): Promise<Subject> {
    const { data } = await ApiService.put(`/subjects/${id}`, payload)
    const updated: Subject = data.data
    const idx = subjects.value.findIndex(s => s.id === id)
    if (idx !== -1) subjects.value[idx] = updated
    return updated
  }

  async function remove(id: number): Promise<void> {
    await ApiService.delete(`/subjects/${id}`)
    subjects.value = subjects.value.filter(s => s.id !== id)
  }

  return { subjects, loading, fetchAll, create, update, remove }
})
