<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useEnrollmentsStore } from '@/stores/enrollments'
import { useAcademicYearsStore } from '@/stores/academicYears'
import { useToast } from '@/composables/useToast'
import Pagination from '@/components/ui/Pagination.vue'
import { formatDate } from '@/lib/utils'

const { t } = useI18n()
const store      = useEnrollmentsStore()
const yearsStore = useAcademicYearsStore()
const toast      = useToast()

const enrollmentStatusClass: Record<string, string> = {
  active:      'bg-green-50 text-green-700',
  pending:     'bg-yellow-50 text-yellow-700',
  rejected:    'bg-red-50 text-red-700',
  transferred: 'bg-blue-50 text-blue-700',
}

// ── Filters ───────────────────────────────────────────────────────────────────
const activeStatus = ref('')
const activeYear   = ref<number | ''>('')
const statuses = ['', 'pending', 'active', 'rejected', 'transferred'] as const

function buildParams() {
  const p: Record<string, string> = {}
  if (activeStatus.value) p.status = activeStatus.value
  if (activeYear.value)   p.academic_year_id = String(activeYear.value)
  return p
}

function setStatus(s: string) {
  activeStatus.value = s
  store.fetchAll(buildParams(), 1)
}

function onYearChange() {
  store.fetchAll(buildParams(), 1)
}

function onPage(page: number) {
  store.fetchAll(buildParams(), page)
}

// ── Status update ─────────────────────────────────────────────────────────────
const updatingId = ref<number | null>(null)

async function setEnrollmentStatus(id: number, status: string) {
  updatingId.value = id
  try {
    await store.updateStatus(id, status)
    toast.success(t('Enrollment.lang.status_updated'))
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    updatingId.value = null
  }
}

onMounted(async () => {
  await Promise.allSettled([store.fetchAll(), yearsStore.fetchAll()])
})
</script>

<template>
  <div class="space-y-4">

    <!-- Header -->
    <div>
      <h2 class="text-xl font-bold text-foreground">{{ t('Enrollment.lang.title') }}</h2>
      <p class="text-sm text-muted-foreground mt-0.5">{{ t('Enrollment.lang.subtitle') }}</p>
    </div>

    <!-- Toolbar -->
    <div class="flex items-center gap-2 flex-wrap">
      <!-- Status filters -->
      <div class="flex gap-1 bg-muted rounded-lg p-1">
        <button
          v-for="s in statuses"
          :key="s"
          class="px-3 py-1.5 rounded-md text-sm font-medium transition-colors"
          :class="activeStatus === s
            ? 'bg-white text-foreground shadow-sm'
            : 'text-muted-foreground hover:text-foreground'"
          @click="setStatus(s)"
        >
          {{ s ? t(`Enrollment.lang.${s}`) : t('Enrollment.lang.filter_all') }}
        </button>
      </div>

      <!-- Year filter -->
      <select
        v-model="activeYear"
        class="rounded-lg border border-input bg-background px-3 py-2 text-sm"
        @change="onYearChange"
      >
        <option value="">{{ t('Enrollment.lang.all_years') }}</option>
        <option v-for="y in yearsStore.years" :key="y.id" :value="y.id">{{ y.name }}</option>
      </select>
    </div>

    <!-- Table -->
    <div class="bg-white rounded-xl border border-border overflow-hidden">

      <div v-if="store.loading" class="flex items-center justify-center h-40 text-muted-foreground text-sm">
        <svg class="animate-spin w-5 h-5 mr-2" fill="none" viewBox="0 0 24 24">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"/>
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
        </svg>
        {{ t('shared.lang.loading') }}
      </div>

      <div v-else-if="store.enrollments.length === 0" class="text-center py-12 text-muted-foreground text-sm">
        {{ t('Enrollment.lang.no_enrollments') }}
      </div>

      <div v-else class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-border bg-muted/30">
              <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Enrollment.lang.student') }}</th>
              <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Enrollment.lang.year') }}</th>
              <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Enrollment.lang.enrollment_date') }}</th>
              <th class="px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Enrollment.lang.status') }}</th>
              <th class="px-6 py-3"></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="e in store.enrollments"
              :key="e.id"
              class="border-b border-border last:border-0 hover:bg-muted/20 transition-colors"
            >
              <td class="px-6 py-3 font-medium text-foreground whitespace-nowrap">
                {{ e.student ? `${e.student.first_name} ${e.student.last_name}` : '—' }}
              </td>
              <td class="px-6 py-3 text-muted-foreground whitespace-nowrap">{{ e.academic_year?.name ?? '—' }}</td>
              <td class="px-6 py-3 text-muted-foreground whitespace-nowrap">{{ formatDate(e.enrollment_date) }}</td>
              <td class="px-6 py-3 text-center">
                <span
                  class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium"
                  :class="enrollmentStatusClass[e.status] ?? 'bg-gray-100 text-gray-600'"
                >
                  {{ t(`Enrollment.lang.${e.status}`) }}
                </span>
              </td>
              <td class="px-6 py-3 text-right">
                <div class="flex items-center justify-end gap-3">
                  <button
                    v-if="e.status !== 'active'"
                    class="text-xs font-medium text-green-600 hover:underline whitespace-nowrap disabled:opacity-40"
                    :disabled="updatingId === e.id"
                    @click="setEnrollmentStatus(e.id, 'active')"
                  >{{ t('Enrollment.lang.activate') }}</button>
                  <button
                    v-if="e.status !== 'rejected'"
                    class="text-xs font-medium text-red-500 hover:underline whitespace-nowrap disabled:opacity-40"
                    :disabled="updatingId === e.id"
                    @click="setEnrollmentStatus(e.id, 'rejected')"
                  >{{ t('Enrollment.lang.reject') }}</button>
                  <button
                    v-if="e.status !== 'transferred'"
                    class="text-xs font-medium text-blue-500 hover:underline whitespace-nowrap disabled:opacity-40"
                    :disabled="updatingId === e.id"
                    @click="setEnrollmentStatus(e.id, 'transferred')"
                  >{{ t('Enrollment.lang.transfer') }}</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
      <Pagination
        v-if="!store.loading"
        :current-page="store.currentPage"
        :last-page="store.lastPage"
        :total="store.total"
        @change="onPage"
      />
    </div>
  </div>
</template>
