<script setup lang="ts">
import { computed, onMounted, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useParentStore } from '@/stores/parent'

const { t } = useI18n()
const store = useParentStore()

const DAYS = [
  { num: 1, label: 'Lundi' },
  { num: 2, label: 'Mardi' },
  { num: 3, label: 'Mercredi' },
  { num: 4, label: 'Jeudi' },
  { num: 5, label: 'Vendredi' },
  { num: 6, label: 'Samedi' },
]

const currentYearId = computed(() =>
  store.selectedChild?.enrollments?.find(e => e.academic_year?.is_current)?.academic_year?.id ?? null
)

function load() {
  if (!store.selectedChild || !currentYearId.value) return
  store.fetchTimetable(store.selectedChild.id, currentYearId.value)
}

onMounted(() => { if (store.selectedChild) load() })
watch(() => store.selectedChild, () => load())

const byDay = computed(() => {
  const map: Record<number, typeof store.timetable> = {}
  for (const slot of store.timetable) {
    if (!map[slot.day_of_week]) map[slot.day_of_week] = []
    map[slot.day_of_week].push(slot)
  }
  return map
})

const activeDays = computed(() => DAYS.filter(d => byDay.value[d.num]?.length))

const formatTime = (t: string) => t.slice(0, 5)

const COLORS = [
  'bg-blue-50 border-blue-200 text-blue-800',
  'bg-emerald-50 border-emerald-200 text-emerald-800',
  'bg-purple-50 border-purple-200 text-purple-800',
  'bg-orange-50 border-orange-200 text-orange-800',
  'bg-pink-50 border-pink-200 text-pink-800',
  'bg-cyan-50 border-cyan-200 text-cyan-800',
]

const subjectColorMap = computed(() => {
  const map: Record<string, string> = {}
  let i = 0
  for (const slot of store.timetable) {
    const name = slot.subject?.name
    if (name && !map[name]) map[name] = COLORS[i++ % COLORS.length]
  }
  return map
})
</script>

<template>
  <div class="space-y-6">
    <h1 class="text-xl font-bold text-foreground">{{ t('Parent.lang.timetable') }}</h1>

    <div v-if="!store.selectedChild" class="text-center py-12 text-muted-foreground">
      {{ t('Parent.lang.select_child') }}
    </div>

    <div v-else-if="!currentYearId" class="text-center py-12 text-muted-foreground">
      {{ t('Parent.lang.no_enrollment') }}
    </div>

    <div v-else-if="store.loading" class="text-center py-12 text-muted-foreground">
      {{ t('shared.lang.loading') }}
    </div>

    <div v-else-if="!store.timetable.length" class="text-center py-12 text-muted-foreground">
      {{ t('Parent.lang.no_timetable') }}
    </div>

    <div v-else class="space-y-4">
      <div v-for="day in activeDays" :key="day.num">
        <h2 class="text-sm font-semibold text-muted-foreground mb-2">{{ day.label }}</h2>
        <div class="space-y-2">
          <div
            v-for="slot in byDay[day.num]"
            :key="slot.id"
            class="flex items-start gap-4 p-3 rounded-xl border"
            :class="subjectColorMap[slot.subject?.name] ?? 'bg-gray-50 border-gray-200'"
          >
            <div class="text-xs font-mono font-medium shrink-0 pt-0.5">
              {{ formatTime(slot.start_time) }}<br/>{{ formatTime(slot.end_time) }}
            </div>
            <div class="flex-1 min-w-0">
              <p class="font-semibold text-sm">{{ slot.subject?.name }}</p>
              <p class="text-xs mt-0.5 opacity-80">{{ slot.teacher?.name }}</p>
              <p v-if="slot.room" class="text-xs mt-0.5 opacity-70">{{ slot.room.name }}</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
