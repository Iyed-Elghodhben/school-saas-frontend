<script setup lang="ts">
import { computed, onMounted, watch, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useParentStore } from '@/stores/parent'
import { formatDate } from '@/lib/utils'

const { t } = useI18n()
const store = useParentStore()

const filterFrom = ref('')
const filterTo   = ref('')

function load() {
  if (!store.selectedChild) return
  const params: Record<string, string> = {}
  if (filterFrom.value) params.from = filterFrom.value
  if (filterTo.value) params.to = filterTo.value
  store.fetchAttendance(store.selectedChild.id, params)
}

onMounted(() => { if (store.selectedChild) load() })
watch(() => store.selectedChild, () => load())

const statusColor = (status: string) => ({
  present:         'bg-green-100 text-green-700',
  absent:          'bg-red-100 text-red-700',
  late:            'bg-yellow-100 text-yellow-700',
  early_departure: 'bg-orange-100 text-orange-700',
}[status] ?? 'bg-gray-100 text-gray-600')

const summary = computed(() => {
  const total    = store.attendance.length
  const present  = store.attendance.filter(a => a.status === 'present').length
  const absent   = store.attendance.filter(a => a.status === 'absent').length
  const late     = store.attendance.filter(a => a.status === 'late').length
  const justified = store.attendance.filter(a => a.justified).length
  return { total, present, absent, late, justified }
})
</script>

<template>
  <div class="space-y-6">
    <h1 class="text-xl font-bold text-foreground">{{ t('Parent.lang.attendance') }}</h1>

    <div v-if="!store.selectedChild" class="text-center py-12 text-muted-foreground">
      {{ t('Parent.lang.select_child') }}
    </div>

    <template v-else>
      <!-- Filters -->
      <div class="bg-white rounded-xl border border-border p-4 flex flex-wrap gap-3 items-end">
        <div>
          <label class="text-xs font-medium text-muted-foreground block mb-1">{{ t('shared.lang.from') }}</label>
          <input v-model="filterFrom" type="date" class="border border-border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
        </div>
        <div>
          <label class="text-xs font-medium text-muted-foreground block mb-1">{{ t('shared.lang.to') }}</label>
          <input v-model="filterTo" type="date" class="border border-border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary" />
        </div>
        <button @click="load" class="px-4 py-1.5 text-sm bg-primary text-white rounded-lg hover:bg-primary/90">
          {{ t('shared.lang.filter') }}
        </button>
      </div>

      <!-- Summary -->
      <div class="grid grid-cols-4 gap-3">
        <div class="bg-white rounded-xl border border-border p-4 text-center">
          <p class="text-2xl font-bold text-primary">{{ summary.total }}</p>
          <p class="text-xs text-muted-foreground mt-1">{{ t('Parent.lang.total_sessions') }}</p>
        </div>
        <div class="bg-white rounded-xl border border-border p-4 text-center">
          <p class="text-2xl font-bold text-green-600">{{ summary.present }}</p>
          <p class="text-xs text-muted-foreground mt-1">{{ t('Parent.lang.status_present') }}</p>
        </div>
        <div class="bg-white rounded-xl border border-border p-4 text-center">
          <p class="text-2xl font-bold text-red-600">{{ summary.absent }}</p>
          <p class="text-xs text-muted-foreground mt-1">{{ t('Parent.lang.status_absent') }}</p>
        </div>
        <div class="bg-white rounded-xl border border-border p-4 text-center">
          <p class="text-2xl font-bold text-yellow-600">{{ summary.late }}</p>
          <p class="text-xs text-muted-foreground mt-1">{{ t('Parent.lang.status_late') }}</p>
        </div>
      </div>

      <!-- Table -->
      <div class="bg-white rounded-xl border border-border overflow-hidden">
        <div v-if="store.loading" class="py-10 text-center text-sm text-muted-foreground">
          {{ t('shared.lang.loading') }}
        </div>
        <div v-else-if="!store.attendance.length" class="py-10 text-center text-sm text-muted-foreground">
          {{ t('Parent.lang.no_attendance') }}
        </div>
        <table v-else class="w-full text-sm">
          <thead class="bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th class="text-left px-4 py-3">{{ t('shared.lang.date') }}</th>
              <th class="text-left px-4 py-3">{{ t('Parent.lang.subject') }}</th>
              <th class="text-left px-4 py-3">{{ t('shared.lang.status') }}</th>
              <th class="text-left px-4 py-3">{{ t('Parent.lang.justified') }}</th>
              <th class="text-left px-4 py-3">{{ t('Parent.lang.reason') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border">
            <tr v-for="rec in store.attendance" :key="rec.id" class="hover:bg-muted/20">
              <td class="px-4 py-3 text-foreground font-medium">{{ formatDate(rec.date) }}</td>
              <td class="px-4 py-3 text-muted-foreground">{{ rec.timetable_slot?.subject?.name ?? '—' }}</td>
              <td class="px-4 py-3">
                <span class="text-xs font-medium px-2 py-0.5 rounded-full" :class="statusColor(rec.status)">
                  {{ t(`Parent.lang.status_${rec.status}`) }}
                </span>
              </td>
              <td class="px-4 py-3">
                <svg v-if="rec.justified" class="w-4 h-4 text-green-500" fill="currentColor" viewBox="0 0 20 20">
                  <path fill-rule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z"/>
                </svg>
                <span v-else class="text-muted-foreground">—</span>
              </td>
              <td class="px-4 py-3 text-muted-foreground">{{ rec.reason ?? '—' }}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>
