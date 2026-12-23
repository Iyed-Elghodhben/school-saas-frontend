<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useTimetableStore, DAY_LABELS, type TimetableSlot } from '@/stores/timetable'
import { useClassesStore } from '@/stores/classes'
import { useAcademicYearsStore } from '@/stores/academicYears'
import { useStaffStore } from '@/stores/staff'
import { useAuthStore } from '@/stores/auth'
import { useToast } from '@/composables/useToast'
import Modal  from '@/components/ui/Modal.vue'
import Button from '@/components/ui/Button.vue'
import Input  from '@/components/ui/Input.vue'
import ApiService from '@/core/services/ApiService'

const { t }   = useI18n()
const store   = useTimetableStore()
const classes = useClassesStore()
const years   = useAcademicYearsStore()
const staff   = useStaffStore()
const auth    = useAuthStore()
const toast   = useToast()

const isDirector = computed(() => auth.user?.role === 'director' || auth.user?.role === 'secretary')

// ── Subjects ──────────────────────────────────────────────────────────────────
interface Subject { id: number; name: string }
const subjects = ref<Subject[]>([])
async function fetchSubjects() {
  try {
    const { data } = await ApiService.get('/subjects')
    subjects.value = data.data ?? []
  } catch { /* ignore */ }
}

// ── Rooms ─────────────────────────────────────────────────────────────────────
interface Room { id: number; name: string; capacity?: number }
const rooms = ref<Room[]>([])
async function fetchRooms() {
  try {
    const { data } = await ApiService.get('/rooms')
    rooms.value = data.data ?? []
  } catch { /* ignore */ }
}

// ── Filters ───────────────────────────────────────────────────────────────────
const filterClassId = ref('')
const filterYearId  = ref('')

const currentYear = computed(() => years.years.find(y => y.is_current) ?? years.years[0])

async function loadSlots() {
  const filters: Record<string, string> = {}
  if (filterClassId.value) filters.class_id = filterClassId.value
  if (filterYearId.value)  filters.academic_year_id = filterYearId.value
  else if (currentYear.value) filters.academic_year_id = String(currentYear.value.id)
  // Teachers only see their own slots
  if (!isDirector.value && auth.user?.id) filters.teacher_id = String(auth.user.id)
  await store.fetchSlots(filters)
}

// ── Group by day ──────────────────────────────────────────────────────────────
const byDay = computed(() => {
  const map: Record<number, TimetableSlot[]> = {}
  for (const s of store.slots) {
    if (!map[s.day_of_week]) map[s.day_of_week] = []
    map[s.day_of_week].push(s)
  }
  return map
})

const SUBJECT_COLORS = [
  'bg-blue-100 border-blue-300 text-blue-800',
  'bg-violet-100 border-violet-300 text-violet-800',
  'bg-emerald-100 border-emerald-300 text-emerald-800',
  'bg-amber-100 border-amber-300 text-amber-800',
  'bg-rose-100 border-rose-300 text-rose-800',
  'bg-teal-100 border-teal-300 text-teal-800',
]
function slotColor(slot: TimetableSlot) {
  return SUBJECT_COLORS[(slot.subject_id ?? 0) % SUBJECT_COLORS.length]
}

// ── Create/Edit modal ─────────────────────────────────────────────────────────
const showModal  = ref(false)
const editSlot   = ref<TimetableSlot | null>(null)
const saving     = ref(false)
const conflictMsg = ref('')
const form = ref({
  academic_year_id: 0,
  school_class_id: 0,
  subject_id: 0,
  teacher_id: 0,
  room_id: 0,
  day_of_week: 1,
  start_time: '08:00',
  end_time: '10:00',
})

function openCreate() {
  editSlot.value = null
  conflictMsg.value = ''
  form.value = {
    academic_year_id: currentYear.value?.id ?? 0,
    school_class_id: 0, subject_id: 0, teacher_id: 0, room_id: 0,
    day_of_week: 1, start_time: '08:00', end_time: '10:00',
  }
  showModal.value = true
}

function openEdit(slot: TimetableSlot) {
  editSlot.value    = slot
  conflictMsg.value = ''
  form.value = {
    academic_year_id: slot.academic_year_id,
    school_class_id: slot.school_class_id,
    subject_id: slot.subject_id,
    teacher_id: slot.teacher_id,
    room_id: slot.room_id ?? 0,
    day_of_week: slot.day_of_week,
    start_time: slot.start_time.slice(0, 5),
    end_time: slot.end_time.slice(0, 5),
  }
  showModal.value = true
}

async function submitSlot() {
  saving.value      = true
  conflictMsg.value = ''
  const payload: Record<string, unknown> = { ...form.value }
  if (!payload.room_id) delete payload.room_id
  try {
    if (editSlot.value) {
      await store.updateSlot(editSlot.value.id, payload)
    } else {
      await store.createSlot(payload)
    }
    showModal.value = false
    toast.success(editSlot.value ? t('Timetable.lang.updated') : t('Timetable.lang.created'))
    await loadSlots()
  } catch (e: unknown) {
    const err = e as { response?: { data?: { errors?: { conflicts?: { message: string }[] } } } }
    const conflicts = err.response?.data?.errors?.conflicts
    conflictMsg.value = conflicts?.map(c => c.message).join(' — ') ?? t('shared.lang.error')
  } finally {
    saving.value = false
  }
}

async function deleteSlot(id: number) {
  if (!confirm(t('Timetable.lang.confirm_delete'))) return
  await store.deleteSlot(id)
  toast.success(t('Timetable.lang.deleted'))
}

async function exportPdf() {
  const blob = await store.exportPdf(filterClassId.value ? { class_id: filterClassId.value } : {})
  const url  = URL.createObjectURL(blob)
  const a    = document.createElement('a')
  a.href = url; a.download = 'timetable.pdf'; a.click()
  URL.revokeObjectURL(url)
}

onMounted(async () => {
  await Promise.allSettled([years.fetchAll(), classes.fetchAll(), staff.fetchAll(), fetchSubjects(), fetchRooms()])
  if (currentYear.value) filterYearId.value = String(currentYear.value.id)
  await loadSlots()
})
</script>

<template>
  <div>
    <!-- Header -->
    <div class="flex items-center justify-between mb-6">
      <div>
        <h2 class="text-xl font-bold text-foreground">{{ t('Timetable.lang.title') }}</h2>
        <p class="text-sm text-muted-foreground mt-0.5">{{ t('Timetable.lang.subtitle') }}</p>
      </div>
      <div class="flex gap-2">
        <Button variant="ghost" @click="exportPdf">
          <svg class="w-4 h-4 mr-1" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/>
          </svg>
          PDF
        </Button>
        <Button v-if="isDirector" @click="openCreate">{{ t('Timetable.lang.add_slot') }}</Button>
      </div>
    </div>

    <!-- Filters -->
    <div class="flex gap-3 mb-5">
      <select
        v-model="filterYearId"
        class="rounded-lg border border-input bg-white px-3 py-2 text-sm"
        @change="loadSlots"
      >
        <option v-for="y in years.years" :key="y.id" :value="String(y.id)">{{ y.name }}</option>
      </select>
      <select
        v-model="filterClassId"
        class="rounded-lg border border-input bg-white px-3 py-2 text-sm"
        @change="loadSlots"
      >
        <option value="">{{ t('Timetable.lang.all_classes') }}</option>
        <option v-for="c in classes.classes" :key="c.id" :value="String(c.id)">{{ c.name }}</option>
      </select>
    </div>

    <!-- Loading -->
    <div v-if="store.loading" class="flex justify-center py-16 text-muted-foreground text-sm">
      {{ t('shared.lang.loading') }}
    </div>

    <!-- Weekly grid -->
    <div v-else class="space-y-4">
      <div v-if="!store.slots.length" class="bg-white rounded-xl border border-border p-12 text-center text-muted-foreground">
        {{ t('Timetable.lang.empty') }}
      </div>
      <template v-for="day in [1,2,3,4,5,6]" :key="day">
        <div v-if="byDay[day]" class="bg-white rounded-xl border border-border overflow-hidden">
          <div class="px-4 py-2.5 bg-muted/30 border-b border-border">
            <p class="text-sm font-semibold text-foreground">{{ DAY_LABELS[day] }}</p>
          </div>
          <div class="divide-y divide-border">
            <div
              v-for="slot in byDay[day]"
              :key="slot.id"
              class="flex items-center gap-3 px-4 py-3"
            >
              <div class="w-24 shrink-0 text-xs font-mono text-muted-foreground">
                {{ slot.start_time.slice(0,5) }} – {{ slot.end_time.slice(0,5) }}
              </div>
              <div :class="['flex-1 px-3 py-1.5 rounded-lg border text-xs font-medium', slotColor(slot)]">
                {{ slot.subject?.name }}
                <span class="ml-1 opacity-70">— {{ slot.school_class?.name }}</span>
              </div>
              <div class="text-xs text-muted-foreground shrink-0">{{ slot.teacher?.name }}</div>
              <div v-if="slot.room" class="text-xs text-muted-foreground shrink-0">{{ slot.room?.name }}</div>
              <div v-if="isDirector" class="flex gap-1 shrink-0">
                <button class="p-1 rounded hover:bg-muted text-muted-foreground" @click="openEdit(slot)">
                  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
                  </svg>
                </button>
                <button class="p-1 rounded hover:bg-red-50 text-muted-foreground hover:text-red-500" @click="deleteSlot(slot.id)">
                  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
                  </svg>
                </button>
              </div>
            </div>
          </div>
        </div>
      </template>
    </div>

    <!-- Add/Edit slot modal -->
    <Modal :show="showModal" :title="editSlot ? t('Timetable.lang.edit_slot') : t('Timetable.lang.add_slot')" @close="showModal = false">
      <div class="space-y-3">
        <div>
          <label class="block text-xs font-medium text-foreground mb-1">{{ t('Classes.lang.academic_year') }}</label>
          <select v-model="form.academic_year_id" class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm">
            <option v-for="y in years.years" :key="y.id" :value="y.id">{{ y.name }}</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-medium text-foreground mb-1">{{ t('Classes.lang.title') }}</label>
          <select v-model="form.school_class_id" class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm">
            <option value="0" disabled>{{ t('shared.lang.select') }}</option>
            <option v-for="c in classes.classes" :key="c.id" :value="c.id">{{ c.name }}</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-medium text-foreground mb-1">{{ t('Timetable.lang.subject') }}</label>
          <select v-model="form.subject_id" class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm">
            <option value="0" disabled>{{ t('shared.lang.select') }}</option>
            <option v-for="s in subjects" :key="s.id" :value="s.id">{{ s.name }}</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-medium text-foreground mb-1">{{ t('Timetable.lang.teacher') }}</label>
          <select v-model="form.teacher_id" class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm">
            <option value="0" disabled>{{ t('shared.lang.select') }}</option>
            <option v-for="s in staff.staff" :key="s.id" :value="s.id">{{ s.name }}</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-medium text-foreground mb-1">{{ t('Timetable.lang.room') }}</label>
          <select v-model="form.room_id" class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm">
            <option value="0">{{ t('Timetable.lang.no_room') }}</option>
            <option v-for="r in rooms" :key="r.id" :value="r.id">{{ r.name }}</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-medium text-foreground mb-1">{{ t('Timetable.lang.day') }}</label>
          <select v-model="form.day_of_week" class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm">
            <option v-for="(label, num) in DAY_LABELS" :key="num" :value="Number(num)">{{ label }}</option>
          </select>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <Input v-model="form.start_time" :label="t('Timetable.lang.start')" type="time" />
          <Input v-model="form.end_time"   :label="t('Timetable.lang.end')"   type="time" />
        </div>
        <p v-if="conflictMsg" class="text-xs text-red-600 bg-red-50 px-3 py-2 rounded-lg">{{ conflictMsg }}</p>
      </div>
      <template #footer>
        <div class="flex justify-end gap-2">
          <Button variant="ghost" @click="showModal = false">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="saving" @click="submitSlot">{{ t('shared.lang.save') }}</Button>
        </div>
      </template>
    </Modal>
  </div>
</template>
