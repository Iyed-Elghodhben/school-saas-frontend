<script setup lang="ts">
import { computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '@/stores/auth'

const { t } = useI18n()
const auth = useAuthStore()

const TRIAL_WARNING_DAYS = 7

const school = computed(() => auth.user?.school ?? null)

/** Whole days until the trial ends (negative if already past). */
const trialDaysLeft = computed<number | null>(() => {
  const ends = school.value?.trial_ends_at
  if (!ends) return null
  const diff = new Date(ends).getTime() - Date.now()
  return Math.ceil(diff / 86_400_000)
})

type Banner = { tone: 'danger' | 'warning'; title: string; text: string }

const banner = computed<Banner | null>(() => {
  const s = school.value
  if (!s) return null

  // Suspended — everyone on this layout is blocked; explain why.
  if (s.status === 'inactive') {
    return { tone: 'danger', title: t('Subscription.lang.suspended_title'), text: t('Subscription.lang.suspended_text') }
  }

  // Trial ending soon — only actionable by the director.
  if (s.status === 'trial' && auth.isDirector && trialDaysLeft.value !== null && trialDaysLeft.value <= TRIAL_WARNING_DAYS) {
    const days = Math.max(0, trialDaysLeft.value)
    return { tone: 'warning', title: t('Subscription.lang.trial_title', { days }), text: t('Subscription.lang.trial_text') }
  }

  return null
})
</script>

<template>
  <div
    v-if="banner"
    class="flex items-start gap-3 px-6 py-3 border-b text-sm"
    :class="banner.tone === 'danger'
      ? 'bg-red-50 border-red-200 text-red-800'
      : 'bg-amber-50 border-amber-200 text-amber-800'"
    role="alert"
  >
    <svg class="w-5 h-5 shrink-0 mt-0.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"
        d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
    </svg>
    <div>
      <p class="font-semibold">{{ banner.title }}</p>
      <p class="opacity-90">{{ banner.text }}</p>
    </div>
  </div>
</template>
