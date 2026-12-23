import { defineStore } from 'pinia'
import { ref } from 'vue'
import ApiService from '@/core/services/ApiService'

export interface School {
  id: number
  name: string
  name_ar: string | null
  email: string | null
  phone: string | null
  address: string | null
  city: string | null
  plan: string
  status: string
}

export const useSchoolStore = defineStore('school', () => {
  const school  = ref<School | null>(null)
  const loading = ref(false)

  async function fetch() {
    loading.value = true
    try {
      const { data } = await ApiService.get('/school')
      school.value = data.data
    } finally {
      loading.value = false
    }
  }

  async function update(payload: Partial<School>): Promise<School> {
    const { data } = await ApiService.put('/school', payload)
    school.value = data.data
    return data.data
  }

  return { school, loading, fetch, update }
})
