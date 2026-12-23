<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAttendanceStore } from '@/stores/attendance'
import { useTimetableStore, DAY_LABELS } from '@/stores/timetable'
import { useClassesStore } from '@/stores/classes'
import { useAcademicYearsStore } from '@/stores/academicYears'
import { useAuthStore } from '@/stores/auth'
import { useToast } from '@/composables/useToast'
import Button from '@/components/ui/Button.vue'
import Modal  from '@/components/ui/Modal.vue'

const { t }    = useI18n()
const store    = useAttendanceStore()
const ttStore  = useTimetableStore()
const classes  = useClassesStore()
const years    = useAcademicYearsStore()
const auth     = useAuthStore()
const toast    = useToast()

const isTeacher  = computed(() => auth.user?.role === 'teacher')
const isDirector = computed(() => auth.user?.role === 'director' || auth.user?.role === 'secretary')

// ── Active tab ────────────────────────────────────────────────────────────────
const tab = ref<'rollcall' | 'report'>(isTeacher.value ? 'rollcall' : 'report')

// ── Roll call ─────────────────────────────────────────────────────────────────
const selectedSlotId = ref(0)
const selectedDate   = ref(new Date().toISOString().slice(0, 10))
const rollRecords    = ref<{ id?: number; student_id: number; first_name: string; last_name: string; status: string; justified?: boolean }[]>([])
const loadingStudents = ref(false)
const submitting = ref(false)

const STATUS_OPTIONS = ['present', 'absent', 'late', 'early_departure']

async function loadSlotStudents() {
  if (!selectedSlotId.value) return
  loadingStudents.value = true
  try {
    // Load existing attendance first
    await store.fetchSlotAttendance(selectedSlotId.value, selectedDate.value)

    // Load class students for the slot
    const slot = ttStore.slots.find(s => s.id === selectedSlotId.value)
    if (slot?.school_class_id) {
      await classes.fetchStudents(slot.school_class_id)
    }

    rollRecords.value = classes.students.map(s => {
      const existing = store.slotRecords.find(r => r.student_id === s.id)
      return {
        id:         existing?.id,
        student_id: s.id,
        first_name: s.first_name,
        last_name:  s.last_name,
        status:     existing?.status ?? 'present',
        justified:  existing?.justified,
      }
    })
  } finally {
    loadingStudents.value = false
  }
}

async function submitRollCall() {
  if (!selectedSlotId.value || !rollRecords.value.length) return
  submitting.value = true
  try {
    await store.rollCall(
      selectedSlotId.value,
      selectedDate.value,
      rollRecords.value.map(r => ({ student_id: r.student_id, status: r.status }))
    )
    toast.success(t('Attendance.lang.roll_call_saved'))
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    submitting.value = false
  }
}

// ── Justify modal ─────────────────────────────────────────────────────────────
const showJustify   = ref(false)
const justifyId     = ref(0)
const justifyReason = ref('')
const justifying    = ref(false)

function openJustify(id: number) {
  justifyId.value     = id
  justifyReason.value = ''
  showJustify.value   = true
}

async function submitJustify() {
  justifying.value = true
  try {
    await store.justify(justifyId.value, justifyReason.value)
    showJustify.value = false
    toast.success(t('Attendance.lang.justified'))
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    justifying.value = false
  }
}

// ── Report ────────────────────────────────────────────────────────────────────
const reportFilters = ref({ from: '', to: '', school_class_id: '' })
const threshold     = ref(20)

async function loadReport() {
  const f: Record<string, string> = {}
  if (reportFilters.value.from)           f.from = reportFilters.value.from
  if (reportFilters.value.to)             f.to   = reportFilters.value.to
  if (reportFilters.value.school_class_id) f.school_class_id = reportFilters.value.school_class_id
  await store.fetchReport(f)
}

async function loadAtRisk() {
  await store.fetchAtRisk({ threshold: String(threshold.value) })
}

function statusLabel(status: string): string {
  const map: Record<string, string> = {
    present: t('Attendance.lang.present'),
    absent:  t('Attendance.lang.absent'),
    late:    t('Attendance.lang.late'),
    early_departure: t('Attendance.lang.early_departure'),
  }
  return map[status] ?? status
}

function statusClass(status: string): string {
  const map: Record<string, string> = {
    present: 'bg-emerald-50 text-emerald-700',
    absent:  'bg-red-50 text-red-700',
    late:    'bg-amber-50 text-amber-700',
    early_departure: 'bg-orange-50 text-orange-700',
  }
  return map[status] ?? 'bg-muted text-foreground'
}

const mySlots = computed(() => {
  if (!isTeacher.value) return ttStore.slots
  return ttStore.slots.filter(s => s.teacher_id === auth.user?.id)
})

onMounted(async () => {
  await Promise.allSettled([years.fetchAll(), classes.fetchAll()])
  const currentYear = years.years.find(y => y.is_current)
  if (currentYear) {
    await ttStore.fetchSlots({ academic_year_id: String(currentYear.id) })
  }
  if (isDirector.value) loadReport()
})
</script>

<template>
  <div>
    <!-- Header -->
    <div class="flex items-center justify-between mb-6">
      <div>
        <h2 class="text-xl font-bold text-foreground">{{ t('Attendance.lang.title') }}</h2>
        <p class="text-sm text-muted-foreground mt-0.5">{{ t('Attendance.lang.subtitle') }}</p>
      </div>
    </div>

    <!-- Tabs -->
    <div class="flex gap-1 mb-5 bg-muted/40 rounded-lg p-1 w-fit">
      <button
        v-if="isTeacher || isDirector"
        :class="['px-4 py-1.5 rounded-md text-sm font-medium transition-colors', tab === 'rollcall' ? 'bg-white shadow text-foreground' : 'text-muted-foreground']"
        @click="tab = 'rollcall'"
      >{{ t('Attendance.lang.roll_call') }}</button>
      <button
        v-if="isDirector"
        :class="['px-4 py-1.5 rounded-md text-sm font-medium transition-colors', tab === 'report' ? 'bg-white shadow text-foreground' : 'text-muted-foreground']"
        @click="tab = 'report'"
      >{{ t('Attendance.lang.report') }}</button>
    </div>

    <!-- Roll call tab -->
    <div v-if="tab === 'rollcall'" class="space-y-4">
      <!-- Slot + date selectors -->
      <div class="bg-white rounded-xl border border-border p-4 flex flex-wrap gap-3">
        <div class="flex-1 min-w-[200px]">
          <label class="block text-xs font-medium text-foreground mb-1">{{ t('Attendance.lang.slot') }}</label>
          <select
            v-model="selectedSlotId"
            class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            @change="loadSlotStudents"
          >
            <option value="0" disabled>{{ t('shared.lang.select') }}</option>
            <option v-for="slot in mySlots" :key="slot.id" :value="slot.id">
              {{ DAY_LABELS[slot.day_of_week] }} {{ slot.start_time?.slice(0,5) }}–{{ slot.end_time?.slice(0,5) }} — {{ slot.subject?.name }} ({{ slot.school_class?.name }})
            </option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-medium text-foreground mb-1">{{ t('Attendance.lang.date') }}</label>
          <input
            v-model="selectedDate"
            type="date"
            class="rounded-lg border border-input bg-background px-3 py-2 text-sm"
            @change="loadSlotStudents"
          />
        </div>
      </div>

      <!-- Students roll call -->
      <div v-if="loadingStudents" class="flex justify-center py-8 text-sm text-muted-foreground">{{ t('shared.lang.loading') }}</div>

      <div v-else-if="rollRecords.length" class="bg-white rounded-xl border border-border overflow-hidden">
        <table class="w-full text-sm">
          <thead class="bg-muted/30 border-b border-border">
            <tr>
              <th class="text-left px-4 py-2.5 font-medium text-foreground">{{ t('Attendance.lang.student') }}</th>
              <th class="text-left px-4 py-2.5 font-medium text-foreground">{{ t('Attendance.lang.status') }}</th>
              <th class="px-4 py-2.5" />
            </tr>
          </thead>
          <tbody class="divide-y divide-border">
            <tr v-for="r in rollRecords" :key="r.student_id">
              <td class="px-4 py-3">{{ r.first_name }} {{ r.last_name }}</td>
              <td class="px-4 py-3">
                <div class="flex gap-2 flex-wrap">
                  <label
                    v-for="s in STATUS_OPTIONS"
                    :key="s"
                    :class="['flex items-center gap-1.5 cursor-pointer px-2.5 py-1 rounded-full text-xs font-medium border transition-colors',
                      r.status === s ? statusClass(s) + ' border-current' : 'border-border text-muted-foreground hover:border-muted-foreground']"
                  >
                    <input type="radio" :name="'status-' + r.student_id" :value="s" v-model="r.status" class="sr-only" />
                    {{ statusLabel(s) }}
                  </label>
                </div>
              </td>
              <td class="px-4 py-3 text-right">
                <button
                  v-if="r.id && r.status === 'absent' && !r.justified"
                  class="text-xs text-amber-600 hover:underline font-medium"
                  @click="openJustify(r.id)"
                >{{ t('Attendance.lang.justify') }}</button>
                <span v-else-if="r.justified" class="text-xs text-emerald-600">✓ {{ t('Attendance.lang.justified') }}</span>
              </td>
            </tr>
          </tbody>
        </table>
        <div class="px-4 py-3 border-t border-border flex justify-end">
          <Button :loading="submitting" @click="submitRollCall">{{ t('Attendance.lang.save_roll_call') }}</Button>
        </div>
      </div>

      <div v-else-if="selectedSlotId" class="bg-white rounded-xl border border-border p-8 text-center text-muted-foreground text-sm">
        {{ t('Attendance.lang.no_students') }}
      </div>
    </div>

    <!-- Report tab -->
    <div v-if="tab === 'report'" class="space-y-4">
      <!-- Filters -->
      <div class="bg-white rounded-xl border border-border p-4 flex flex-wrap gap-3 items-end">
        <div>
          <label class="block text-xs font-medium text-foreground mb-1">{{ t('shared.lang.from') }}</label>
          <input v-model="reportFilters.from" type="date" class="rounded-lg border border-input px-3 py-2 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-medium text-foreground mb-1">{{ t('shared.lang.to') }}</label>
          <input v-model="reportFilters.to" type="date" class="rounded-lg border border-input px-3 py-2 text-sm" />
        </div>
        <div>
          <label class="block text-xs font-medium text-foreground mb-1">{{ t('Classes.lang.title') }}</label>
          <select v-model="reportFilters.school_class_id" class="rounded-lg border border-input px-3 py-2 text-sm">
            <option value="">{{ t('Attendance.lang.all_classes') }}</option>
            <option v-for="c in classes.classes" :key="c.id" :value="String(c.id)">{{ c.name }}</option>
          </select>
        </div>
        <Button @click="loadReport">{{ t('Attendance.lang.apply') }}</Button>
      </div>

      <!-- At-risk section -->
      <div class="bg-white rounded-xl border border-border overflow-hidden">
        <div class="px-4 py-3 border-b border-border flex items-center justify-between">
          <p class="text-sm font-semibold text-foreground">{{ t('Attendance.lang.at_risk') }}</p>
          <div class="flex items-center gap-2">
            <label class="text-xs text-muted-foreground">{{ t('Attendance.lang.threshold') }}:</label>
            <input v-model="threshold" type="number" min="0" max="100" class="w-16 rounded border border-input px-2 py-1 text-xs" />
            <span class="text-xs text-muted-foreground">%</span>
            <Button size="sm" variant="ghost" @click="loadAtRisk">{{ t('Attendance.lang.apply') }}</Button>
          </div>
        </div>
        <div v-if="store.loading" class="p-8 text-center text-sm text-muted-foreground">{{ t('shared.lang.loading') }}</div>
        <div v-else-if="!store.atRisk.length" class="p-8 text-center text-sm text-muted-foreground">{{ t('Attendance.lang.no_at_risk') }}</div>
        <ul v-else class="divide-y divide-border">
          <li v-for="r in store.atRisk" :key="r.student_id" class="flex items-center justify-between px-4 py-3">
            <span class="text-sm font-medium">{{ r.student?.first_name }} {{ r.student?.last_name }}</span>
            <div class="flex items-center gap-4 text-xs text-muted-foreground">
              <span>{{ r.absent_count }} {{ t('Attendance.lang.absences') }}</span>
              <span class="text-red-600 font-semibold">{{ r.absence_rate }}%</span>
            </div>
          </li>
        </ul>
      </div>

      <!-- Full report table -->
      <div class="bg-white rounded-xl border border-border overflow-hidden">
        <div class="px-4 py-3 border-b border-border">
          <p class="text-sm font-semibold text-foreground">{{ t('Attendance.lang.full_report') }}</p>
        </div>
        <div v-if="store.loading" class="p-8 text-center text-sm text-muted-foreground">{{ t('shared.lang.loading') }}</div>
        <div v-else-if="!store.report.length" class="p-8 text-center text-sm text-muted-foreground">{{ t('Attendance.lang.no_data') }}</div>
        <table v-else class="w-full text-sm">
          <thead class="bg-muted/30 border-b border-border text-xs font-medium text-foreground">
            <tr>
              <th class="text-left px-4 py-2.5">{{ t('Attendance.lang.student') }}</th>
              <th class="text-right px-4 py-2.5">{{ t('Attendance.lang.total') }}</th>
              <th class="text-right px-4 py-2.5">{{ t('Attendance.lang.present') }}</th>
              <th class="text-right px-4 py-2.5">{{ t('Attendance.lang.absent') }}</th>
              <th class="text-right px-4 py-2.5">{{ t('Attendance.lang.late') }}</th>
              <th class="text-right px-4 py-2.5">{{ t('Attendance.lang.rate') }}</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border">
            <tr v-for="r in store.report" :key="r.student_id">
              <td class="px-4 py-3 font-medium">{{ r.student?.first_name }} {{ r.student?.last_name }}</td>
              <td class="px-4 py-3 text-right">{{ r.total }}</td>
              <td class="px-4 py-3 text-right text-emerald-600">{{ r.present_count }}</td>
              <td class="px-4 py-3 text-right text-red-600">{{ r.absent_count }}</td>
              <td class="px-4 py-3 text-right text-amber-600">{{ r.late_count }}</td>
              <td class="px-4 py-3 text-right">
                <span :class="['font-semibold', r.absence_rate >= 20 ? 'text-red-600' : 'text-foreground']">
                  {{ r.absence_rate }}%
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- Justify modal -->
    <Modal :show="showJustify" :title="t('Attendance.lang.justify')" @close="showJustify = false">
      <div>
        <label class="block text-sm font-medium text-foreground mb-1.5">{{ t('Attendance.lang.reason') }}</label>
        <input
          v-model="justifyReason"
          type="text"
          class="w-full rounded-lg border border-input px-3 py-2 text-sm"
          :placeholder="t('Attendance.lang.reason_placeholder')"
        />
      </div>
      <template #footer>
        <div class="flex justify-end gap-2">
          <Button variant="ghost" @click="showJustify = false">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="justifying" @click="submitJustify">{{ t('shared.lang.save') }}</Button>
        </div>
      </template>
    </Modal>
  </div>
</template>
