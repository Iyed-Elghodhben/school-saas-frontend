import { defineStore } from 'pinia'
import { ref, computed } from 'vue'

export const useOnboardingStore = defineStore('onboarding', () => {
  const profileDone = ref(false)
  const yearDone    = ref(false)

  const done = computed(() => profileDone.value && yearDone.value)

  function init(schoolId: number) {
    profileDone.value = localStorage.getItem(`onboarding_profile_${schoolId}`) === 'true'
    yearDone.value    = localStorage.getItem(`onboarding_year_${schoolId}`) === 'true'
  }

  function completeProfile(schoolId: number) {
    profileDone.value = true
    localStorage.setItem(`onboarding_profile_${schoolId}`, 'true')
  }

  function completeYear(schoolId: number) {
    yearDone.value = true
    localStorage.setItem(`onboarding_year_${schoolId}`, 'true')
  }

  return { done, profileDone, yearDone, init, completeProfile, completeYear }
})
