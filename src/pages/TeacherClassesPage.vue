<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useTimetableStore, DAY_LABELS, type TimetableSlot } from '@/stores/timetable'
import { useAcademicYearsStore } from '@/stores/academicYears'
import { useAuthStore } from '@/stores/auth'
import { useToast } from '@/composables/useToast'
import Modal  from '@/components/ui/Modal.vue'
import ApiService from '@/core/services/ApiService'

const { t }    = useI18n()
const ttStore  = useTimetableStore()
const years    = useAcademicYearsStore()
const auth     = useAuthStore()
const toast    = useToast()

// ── Today's day (1=Mon … 6=Sat) ──────────────────────────────────────────────
function jsToDayOfWeek(jsDay: number): number {
  // JS: 0=Sun,1=Mon...6=Sat → our: 1=Mon...6=Sat
  return jsDay === 0 ? 7 : jsDay
}
const todayDow = jsToDayOfWeek(new Date().getDay())

// ── Current year ──────────────────────────────────────────────────────────────
const currentYear = computed(() => years.years.find(y => y.is_current) ?? years.years[0])

// ── My slots ──────────────────────────────────────────────────────────────────
const mySlots = computed<TimetableSlot[]>(() => ttStore.slots)

// ── Today's schedule ─────────────────────────────────────────────────────────
const todaySlots = computed(() =>
  mySlots.value
    .filter(s => s.day_of_week === todayDow)
    .sort((a, b) => a.start_time.localeCompare(b.start_time))
)

// ── Classes grouped ───────────────────────────────────────────────────────────
interface TeacherClassGroup {
  classId: number
  className: string
  slots: TimetableSlot[]
  subjects: string[]
}

const classGroups = computed<TeacherClassGroup[]>(() => {
  const map = new Map<number, TeacherClassGroup>()
  for (const s of mySlots.value) {
    if (!s.school_class_id) continue
    if (!map.has(s.school_class_id)) {
      map.set(s.school_class_id, {
        classId:   s.school_class_id,
        className: s.school_class?.name ?? `Classe #${s.school_class_id}`,
        slots:     [],
        subjects:  [],
      })
    }
    const grp = map.get(s.school_class_id)!
    grp.slots.push(s)
    const subName = s.subject?.name ?? ''
    if (subName && !grp.subjects.includes(subName)) grp.subjects.push(subName)
  }
  return [...map.values()]
})

// ── Stats ─────────────────────────────────────────────────────────────────────
const totalHoursPerWeek = computed(() => {
  let mins = 0
  for (const s of mySlots.value) {
    const [sh, sm] = s.start_time.split(':').map(Number)
    const [eh, em] = s.end_time.split(':').map(Number)
    mins += (eh * 60 + em) - (sh * 60 + sm)
  }
  return Math.round(mins / 60 * 10) / 10
})

// ── Student modal ─────────────────────────────────────────────────────────────
interface StudentRow { id: number; first_name: string; last_name: string; gender?: string }

const showStudents  = ref(false)
const activeClass   = ref<TeacherClassGroup | null>(null)
const studentList   = ref<StudentRow[]>([])
const loadingStudents = ref(false)

async function openStudents(grp: TeacherClassGroup) {
  activeClass.value   = grp
  showStudents.value  = true
  studentList.value   = []
  loadingStudents.value = true
  try {
    const { data } = await ApiService.get(`/classes/${grp.classId}/students`)
    studentList.value = data.data ?? []
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    loadingStudents.value = false
  }
}

// ── Slot schedule format ──────────────────────────────────────────────────────
function fmt(time: string) { return time.slice(0, 5) }

function groupSlotsBySubjectRoom(slots: TimetableSlot[]) {
  const map = new Map<string, { subject: string; room?: string; days: { day: number; start: string; end: string }[] }>()
  for (const s of slots) {
    const key = `${s.subject_id}-${s.room_id ?? 0}`
    if (!map.has(key)) {
      map.set(key, {
        subject: s.subject?.name ?? '—',
        room:    s.room?.name,
        days:    [],
      })
    }
    map.get(key)!.days.push({ day: s.day_of_week, start: s.start_time, end: s.end_time })
  }
  for (const v of map.values()) {
    v.days.sort((a, b) => a.day - b.day || a.start.localeCompare(b.start))
  }
  return [...map.values()]
}

const SUBJECT_COLORS = [
  'bg-blue-100 border-blue-300 text-blue-800',
  'bg-violet-100 border-violet-300 text-violet-800',
  'bg-emerald-100 border-emerald-300 text-emerald-800',
  'bg-amber-100 border-amber-300 text-amber-800',
  'bg-rose-100 border-rose-300 text-rose-800',
  'bg-teal-100 border-teal-300 text-teal-800',
  'bg-indigo-100 border-indigo-300 text-indigo-800',
]
function slotColor(subjectId?: number) {
  return SUBJECT_COLORS[(subjectId ?? 0) % SUBJECT_COLORS.length]
}

onMounted(async () => {
  await years.fetchAll()
  const yr = currentYear.value
  if (!auth.user?.id) return
  await ttStore.fetchSlots({
    teacher_id:       String(auth.user.id),
    ...(yr ? { academic_year_id: String(yr.id) } : {}),
  })
})
</script>

<template>
  <div class="space-y-6">

    <!-- Header -->
    <div class="flex items-center justify-between">
      <div>
        <h2 class="text-xl font-bold text-foreground">{{ t('TeacherClasses.lang.title') }}</h2>
        <p class="text-sm text-muted-foreground mt-0.5">
          {{ currentYear?.name ?? '' }} — {{ t('TeacherClasses.lang.subtitle') }}
        </p>
      </div>
    </div>

    <!-- Loading -->
    <div v-if="ttStore.loading" class="flex items-center justify-center py-16 text-muted-foreground text-sm">
      {{ t('shared.lang.loading') }}
    </div>

    <template v-else>

      <!-- Stats row -->
      <div class="grid grid-cols-3 gap-4">
        <div class="bg-white rounded-xl border border-border p-4">
          <p class="text-xs text-muted-foreground mb-1">{{ t('TeacherClasses.lang.stat_classes') }}</p>
          <p class="text-2xl font-bold text-foreground">{{ classGroups.length }}</p>
        </div>
        <div class="bg-white rounded-xl border border-border p-4">
          <p class="text-xs text-muted-foreground mb-1">{{ t('TeacherClasses.lang.stat_slots') }}</p>
          <p class="text-2xl font-bold text-foreground">{{ mySlots.length }}</p>
          <p class="text-xs text-muted-foreground mt-0.5">{{ t('TeacherClasses.lang.slots_per_week') }}</p>
        </div>
        <div class="bg-white rounded-xl border border-border p-4">
          <p class="text-xs text-muted-foreground mb-1">{{ t('TeacherClasses.lang.stat_hours') }}</p>
          <p class="text-2xl font-bold text-primary">{{ totalHoursPerWeek }}h</p>
          <p class="text-xs text-muted-foreground mt-0.5">{{ t('TeacherClasses.lang.per_week') }}</p>
        </div>
      </div>

      <!-- Today's schedule ──────────────────────────────────────────────────── -->
      <div class="bg-white rounded-xl border border-border overflow-hidden">
        <div class="px-5 py-3 border-b border-border flex items-center gap-2">
          <svg class="w-4 h-4 text-primary shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"/>
          </svg>
          <p class="text-sm font-semibold text-foreground">
            {{ t('TeacherClasses.lang.today') }} — {{ DAY_LABELS[todayDow] }}
          </p>
        </div>

        <div v-if="!todaySlots.length" class="px-5 py-4 text-sm text-muted-foreground">
          {{ t('TeacherClasses.lang.no_class_today') }}
        </div>

        <div v-else class="divide-y divide-border">
          <div
            v-for="s in todaySlots"
            :key="s.id"
            class="flex items-center gap-4 px-5 py-3"
          >
            <!-- Time -->
            <div class="w-28 shrink-0 text-sm font-mono font-medium text-foreground">
              {{ fmt(s.start_time) }} – {{ fmt(s.end_time) }}
            </div>
            <!-- Subject + Class chip -->
            <div :class="['flex items-center gap-2 flex-1 px-3 py-1.5 rounded-lg border text-xs font-semibold', slotColor(s.subject_id)]">
              <span>{{ s.subject?.name }}</span>
              <span class="opacity-60">—</span>
              <span>{{ s.school_class?.name }}</span>
            </div>
            <!-- Room -->
            <div v-if="s.room" class="flex items-center gap-1 shrink-0 text-xs text-muted-foreground">
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-2 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/>
              </svg>
              {{ s.room.name }}
            </div>
            <div v-else class="text-xs text-muted-foreground shrink-0">—</div>
          </div>
        </div>
      </div>

      <!-- No classes yet -->
      <div v-if="!classGroups.length" class="bg-white rounded-xl border border-border p-12 text-center">
        <svg class="w-12 h-12 mx-auto text-muted-foreground/30 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10"/>
        </svg>
        <p class="text-muted-foreground text-sm">{{ t('TeacherClasses.lang.no_classes') }}</p>
      </div>

      <!-- Semester class cards ─────────────────────────────────────────────── -->
      <div v-else class="space-y-4">
        <h3 class="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
          {{ t('TeacherClasses.lang.my_classes') }}
        </h3>

        <div
          v-for="grp in classGroups"
          :key="grp.classId"
          class="bg-white rounded-xl border border-border overflow-hidden"
        >
          <!-- Class header -->
          <div class="flex items-center justify-between px-5 py-4 border-b border-border">
            <div>
              <p class="font-semibold text-foreground">{{ grp.className }}</p>
              <p class="text-xs text-muted-foreground mt-0.5">
                {{ grp.subjects.join(' · ') }}
              </p>
            </div>
            <button
              class="flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-primary/30 text-primary text-xs font-medium hover:bg-primary/5 transition-colors"
              @click="openStudents(grp)"
            >
              <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z"/>
              </svg>
              {{ t('TeacherClasses.lang.view_students') }}
            </button>
          </div>

          <!-- Schedule per subject/room -->
          <div class="divide-y divide-border">
            <div
              v-for="(sr, idx) in groupSlotsBySubjectRoom(grp.slots)"
              :key="idx"
              class="flex items-start gap-4 px-5 py-3"
            >
              <!-- Subject chip -->
              <div :class="['shrink-0 px-2.5 py-1 rounded-md border text-xs font-semibold min-w-[120px] text-center', slotColor(grp.slots.find(s => s.subject?.name === sr.subject)?.subject_id)]">
                {{ sr.subject }}
              </div>

              <!-- Room -->
              <div class="flex items-center gap-1 shrink-0 min-w-[80px]">
                <svg class="w-3.5 h-3.5 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-2 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"/>
                </svg>
                <span class="text-xs font-medium text-foreground">
                  {{ sr.room ?? t('TeacherClasses.lang.no_room') }}
                </span>
              </div>

              <!-- Days + times -->
              <div class="flex flex-wrap gap-2 flex-1">
                <span
                  v-for="d in sr.days"
                  :key="d.day + d.start"
                  class="inline-flex items-center gap-1 bg-muted/60 rounded-md px-2 py-0.5 text-xs text-foreground"
                >
                  <span class="font-medium">{{ DAY_LABELS[d.day] }}</span>
                  <span class="text-muted-foreground">{{ fmt(d.start) }}–{{ fmt(d.end) }}</span>
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

    </template>

    <!-- Students modal -->
    <Modal :show="showStudents" :title="activeClass?.className ?? ''" @close="showStudents = false">
      <div>
        <div v-if="loadingStudents" class="py-8 text-center text-sm text-muted-foreground">
          {{ t('shared.lang.loading') }}
        </div>
        <div v-else-if="!studentList.length" class="py-8 text-center text-sm text-muted-foreground">
          {{ t('TeacherClasses.lang.no_students') }}
        </div>
        <ul v-else class="divide-y divide-border max-h-80 overflow-y-auto">
          <li
            v-for="(s, i) in studentList"
            :key="s.id"
            class="flex items-center gap-3 px-1 py-2.5"
          >
            <span class="w-6 text-xs text-muted-foreground text-right shrink-0">{{ i + 1 }}</span>
            <div
              class="w-7 h-7 rounded-full flex items-center justify-center text-xs font-bold shrink-0"
              :class="s.gender === 'female' ? 'bg-pink-100 text-pink-700' : 'bg-blue-100 text-blue-700'"
            >
              {{ (s.first_name[0] ?? '') + (s.last_name[0] ?? '') }}
            </div>
            <span class="text-sm font-medium text-foreground">{{ s.first_name }} {{ s.last_name }}</span>
            <span
              v-if="s.gender"
              class="ml-auto text-xs text-muted-foreground"
            >{{ s.gender === 'female' ? '♀' : '♂' }}</span>
          </li>
        </ul>
        <p class="mt-3 text-xs text-muted-foreground text-right" v-if="studentList.length">
          {{ studentList.length }} {{ t('TeacherClasses.lang.students_count') }}
        </p>
      </div>
    </Modal>

  </div>
</template>
