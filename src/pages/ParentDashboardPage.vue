<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useParentStore } from '@/stores/parent'
import { formatTND, formatDate } from '@/lib/utils'
import Badge from '@/components/ui/Badge.vue'

const { t } = useI18n()
const store = useParentStore()

const child = computed(() => store.selectedChild)

const currentYearId = computed(() => {
  const current = child.value?.enrollments?.find(e => e.academic_year?.is_current)
  return current?.academic_year?.id ?? null
})

function loadData() {
  if (!child.value) return
  store.fetchPayments(child.value.id)
  store.fetchAttendance(child.value.id)
  if (currentYearId.value) {
    store.fetchReportCards(child.value.id, currentYearId.value)
  }
}

onMounted(() => {
  if (store.children.length) loadData()
})

watch(() => store.selectedChild, () => loadData())

const pendingPayments = computed(() =>
  store.payments.filter(p => p.status === 'pending' || p.status === 'overdue')
)

const recentAbsences = computed(() =>
  store.attendance.filter(a => a.status === 'absent' || a.status === 'late').slice(0, 5)
)

const attendanceRate = computed(() => {
  if (!store.attendance.length) return null
  const present = store.attendance.filter(a => a.status === 'present').length
  return Math.round((present / store.attendance.length) * 100)
})

</script>

<template>
  <div class="space-y-6">
    <!-- No child selected -->
    <div v-if="!child" class="text-center py-16 text-muted-foreground">
      <svg class="w-12 h-12 mx-auto mb-3 opacity-30" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"/>
      </svg>
      <p>{{ t('Parent.lang.no_children') }}</p>
    </div>

    <template v-else>
      <!-- Child header -->
      <div class="flex items-center gap-4">
        <div class="w-14 h-14 rounded-full bg-emerald-100 flex items-center justify-center text-xl font-bold text-emerald-700">
          {{ (child.first_name[0] + child.last_name[0]).toUpperCase() }}
        </div>
        <div>
          <h1 class="text-2xl font-bold text-foreground">{{ child.first_name }} {{ child.last_name }}</h1>
          <p class="text-sm text-muted-foreground">
            {{ child.enrollments?.find(e => e.academic_year?.is_current)?.academic_year?.name ?? t('Parent.lang.no_enrollment') }}
          </p>
        </div>
      </div>

      <!-- KPI cards -->
      <div class="grid grid-cols-2 lg:grid-cols-3 gap-4">
        <!-- Attendance rate -->
        <div class="bg-white rounded-xl border border-border p-5">
          <p class="text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Parent.lang.attendance_rate') }}</p>
          <p class="mt-2 text-2xl font-bold" :class="attendanceRate !== null && attendanceRate < 80 ? 'text-destructive' : 'text-primary'">
            {{ attendanceRate !== null ? `${attendanceRate}%` : '—' }}
          </p>
          <p class="mt-1 text-xs text-muted-foreground">{{ store.attendance.length }} {{ t('Parent.lang.sessions') }}</p>
        </div>

        <!-- Pending payments -->
        <div class="bg-white rounded-xl border border-border p-5">
          <p class="text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Parent.lang.pending_payments') }}</p>
          <p class="mt-2 text-2xl font-bold" :class="pendingPayments.length > 0 ? 'text-orange-600' : 'text-primary'">
            {{ pendingPayments.length }}
          </p>
          <p class="mt-1 text-xs text-muted-foreground">
            {{ formatTND(pendingPayments.reduce((s, p) => s + Number(p.amount_due) - Number(p.amount_paid), 0)) }}
          </p>
        </div>

        <!-- Published bulletins -->
        <div class="bg-white rounded-xl border border-border p-5">
          <p class="text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Parent.lang.report_cards') }}</p>
          <p class="mt-2 text-2xl font-bold text-primary">{{ store.reportCards.length }}</p>
          <p class="mt-1 text-xs text-muted-foreground">{{ t('Parent.lang.published') }}</p>
        </div>
      </div>

      <!-- Recent absences -->
      <div class="bg-white rounded-xl border border-border">
        <div class="px-5 py-4 border-b border-border">
          <h2 class="text-sm font-semibold text-foreground">{{ t('Parent.lang.recent_absences') }}</h2>
        </div>
        <div v-if="!recentAbsences.length" class="px-5 py-6 text-center text-sm text-muted-foreground">
          {{ t('Parent.lang.no_absences') }}
        </div>
        <ul v-else class="divide-y divide-border">
          <li v-for="rec in recentAbsences" :key="rec.id" class="flex items-center justify-between px-5 py-3">
            <div>
              <p class="text-sm font-medium text-foreground">
                {{ rec.timetable_slot?.subject?.name ?? '—' }}
              </p>
              <p class="text-xs text-muted-foreground">{{ formatDate(rec.date) }}</p>
            </div>
            <Badge :value="rec.status">{{ t(`Parent.lang.status_${rec.status}`) }}</Badge>
          </li>
        </ul>
      </div>

      <!-- Upcoming payments -->
      <div v-if="pendingPayments.length" class="bg-white rounded-xl border border-border">
        <div class="px-5 py-4 border-b border-border">
          <h2 class="text-sm font-semibold text-foreground">{{ t('Parent.lang.upcoming_payments') }}</h2>
        </div>
        <ul class="divide-y divide-border">
          <li v-for="p in pendingPayments.slice(0, 5)" :key="p.id" class="flex items-center justify-between px-5 py-3">
            <div>
              <p class="text-sm font-medium text-foreground">{{ p.label }}</p>
              <p class="text-xs text-muted-foreground">{{ t('Payment.lang.due') }}: {{ formatDate(p.due_date) }}</p>
            </div>
            <div class="text-right">
              <p class="text-sm font-semibold" :class="p.status === 'overdue' ? 'text-destructive' : 'text-foreground'">
                {{ formatTND(Number(p.amount_due) - Number(p.amount_paid)) }}
              </p>
              <span class="text-xs" :class="p.status === 'overdue' ? 'text-destructive' : 'text-orange-600'">
                {{ p.status === 'overdue' ? t('Payment.lang.overdue') : t('Payment.lang.pending') }}
              </span>
            </div>
          </li>
        </ul>
      </div>
    </template>
  </div>
</template>
