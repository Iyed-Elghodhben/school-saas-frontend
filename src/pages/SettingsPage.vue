<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useSchoolStore } from '@/stores/school'
import { useAcademicYearsStore } from '@/stores/academicYears'
import { useAuthStore } from '@/stores/auth'
import { useOnboardingStore } from '@/stores/onboarding'
import { useStaffStore } from '@/stores/staff'
import { useSubjectsStore } from '@/stores/subjects'
import { useStaffLeavesStore, type LeaveType } from '@/stores/staffLeaves'
import { useToast } from '@/composables/useToast'
import Modal  from '@/components/ui/Modal.vue'
import Button from '@/components/ui/Button.vue'
import Input  from '@/components/ui/Input.vue'

const { t }      = useI18n()
const school     = useSchoolStore()
const years      = useAcademicYearsStore()
const auth       = useAuthStore()
const onboarding = useOnboardingStore()
const staffStore    = useStaffStore()
const subjectsStore = useSubjectsStore()
const leavesStore   = useStaffLeavesStore()
const toast         = useToast()

// ── School profile ────────────────────────────────────────────────────────────
const saving    = ref(false)
const saveError = ref('')
const form      = ref({ name: '', name_ar: '', email: '', phone: '', address: '', city: '' })

async function saveProfile() {
  saving.value    = true
  saveError.value = ''
  try {
    await school.update({ ...form.value })
    toast.success(t('Settings.lang.saved'))
    if (auth.user?.school_id) {
      onboarding.completeProfile(auth.user.school_id)
    }
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    saveError.value = err.response?.data?.message ?? t('shared.lang.error')
  } finally {
    saving.value = false
  }
}

// ── Academic year: add ────────────────────────────────────────────────────────
const showYearModal = ref(false)
const yearSaving    = ref(false)
const yearError     = ref('')
const yearForm      = ref({ name: '', start_date: '', end_date: '', is_current: false })

function closeYearModal() {
  showYearModal.value = false
  yearError.value     = ''
  yearForm.value      = { name: '', start_date: '', end_date: '', is_current: false }
}

async function submitYear() {
  if (!yearForm.value.name || !yearForm.value.start_date || !yearForm.value.end_date) {
    yearError.value = t('shared.lang.error')
    return
  }
  yearSaving.value = true
  yearError.value  = ''
  try {
    await years.create({ ...yearForm.value })
    closeYearModal()
    toast.success(t('Settings.lang.year_added'))
    if (auth.user?.school_id) {
      onboarding.completeYear(auth.user.school_id)
    }
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    yearError.value = err.response?.data?.message ?? t('shared.lang.error')
  } finally {
    yearSaving.value = false
  }
}

// ── Academic year: set current ────────────────────────────────────────────────
const settingCurrent = ref<number | null>(null)

async function setCurrentYear(id: number) {
  settingCurrent.value = id
  try {
    await years.setCurrent(id)
    toast.success(t('Settings.lang.year_set_current'))
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    settingCurrent.value = null
  }
}

// ── Academic year: edit/delete ────────────────────────────────────────────────
const showEditYearModal = ref(false)
const editYearId        = ref<number | null>(null)
const editYearForm      = ref({ name: '', start_date: '', end_date: '', is_current: false })
const editYearSaving    = ref(false)
const editYearError     = ref('')
const deletingYear      = ref<number | null>(null)

function openEditYear(y: { id: number; name: string; start_date: string; end_date: string; is_current: boolean }) {
  editYearId.value        = y.id
  editYearForm.value      = { name: y.name, start_date: y.start_date, end_date: y.end_date, is_current: y.is_current }
  editYearError.value     = ''
  showEditYearModal.value = true
}

function closeEditYear() {
  showEditYearModal.value = false
  editYearId.value        = null
  editYearError.value     = ''
}

async function submitEditYear() {
  if (!editYearForm.value.name || !editYearForm.value.start_date || !editYearForm.value.end_date) {
    editYearError.value = t('shared.lang.error')
    return
  }
  editYearSaving.value = true
  editYearError.value  = ''
  try {
    await years.update(editYearId.value!, { ...editYearForm.value })
    closeEditYear()
    toast.success(t('Settings.lang.year_updated'))
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    editYearError.value = err.response?.data?.message ?? t('shared.lang.error')
  } finally {
    editYearSaving.value = false
  }
}

async function deleteYear(id: number) {
  if (!confirm(t('Settings.lang.year_deleted'))) return
  deletingYear.value = id
  try {
    await years.remove(id)
    toast.success(t('Settings.lang.year_deleted'))
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    deletingYear.value = null
  }
}

// ── Staff: add ────────────────────────────────────────────────────────────────
const showStaffModal = ref(false)
const staffSaving    = ref(false)
const staffError     = ref('')
const staffForm      = ref({ name: '', email: '', role: 'cashier', password: '' })
const deletingStaff  = ref<number | null>(null)

function closeStaffModal() {
  showStaffModal.value = false
  staffError.value     = ''
  staffForm.value      = { name: '', email: '', role: 'cashier', password: '' }
}

async function submitStaff() {
  if (!staffForm.value.name || !staffForm.value.email || !staffForm.value.password) {
    staffError.value = t('shared.lang.error')
    return
  }
  staffSaving.value = true
  staffError.value  = ''
  try {
    await staffStore.create({ ...staffForm.value })
    closeStaffModal()
    toast.success(t('Staff.lang.added'))
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }
    const first = err.response?.data?.errors ? Object.values(err.response.data.errors)[0]?.[0] : null
    staffError.value = first ?? err.response?.data?.message ?? t('shared.lang.error')
  } finally {
    staffSaving.value = false
  }
}

// ── Staff: edit ───────────────────────────────────────────────────────────────
const showEditStaffModal = ref(false)
const editStaffId        = ref<number | null>(null)
const editStaffForm      = ref({ name: '', email: '', role: 'cashier', password: '' })
const editStaffSaving    = ref(false)
const editStaffError     = ref('')

function openEditStaff(m: { id: number; name: string; email: string; role: string }) {
  editStaffId.value        = m.id
  editStaffForm.value      = { name: m.name, email: m.email, role: m.role, password: '' }
  editStaffError.value     = ''
  showEditStaffModal.value = true
}

function closeEditStaff() {
  showEditStaffModal.value = false
  editStaffId.value        = null
  editStaffError.value     = ''
}

async function submitEditStaff() {
  if (!editStaffForm.value.name || !editStaffForm.value.email) {
    editStaffError.value = t('shared.lang.error')
    return
  }
  editStaffSaving.value = true
  editStaffError.value  = ''
  const payload: Record<string, string> = {
    name:  editStaffForm.value.name,
    email: editStaffForm.value.email,
    role:  editStaffForm.value.role,
  }
  if (editStaffForm.value.password) payload.password = editStaffForm.value.password
  try {
    await staffStore.updateMember(editStaffId.value!, payload)
    closeEditStaff()
    toast.success(t('Staff.lang.updated'))
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }
    const first = err.response?.data?.errors ? Object.values(err.response.data.errors)[0]?.[0] : null
    editStaffError.value = first ?? err.response?.data?.message ?? t('shared.lang.error')
  } finally {
    editStaffSaving.value = false
  }
}

async function deleteStaff(id: number) {
  if (!confirm(t('Staff.lang.confirm_delete'))) return
  deletingStaff.value = id
  try {
    await staffStore.remove(id)
    toast.success(t('Staff.lang.deleted'))
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    deletingStaff.value = null
  }
}

// ── Subjects: add ─────────────────────────────────────────────────────────────
const showSubjectModal = ref(false)
const subjectSaving    = ref(false)
const subjectError     = ref('')
const subjectForm      = ref({ name: '', name_ar: '', code: '' })
const deletingSubject  = ref<number | null>(null)

function closeSubjectModal() {
  showSubjectModal.value = false
  subjectError.value     = ''
  subjectForm.value      = { name: '', name_ar: '', code: '' }
}

async function submitSubject() {
  if (!subjectForm.value.name) {
    subjectError.value = t('shared.lang.error')
    return
  }
  subjectSaving.value = true
  subjectError.value  = ''
  try {
    await subjectsStore.create({ ...subjectForm.value })
    closeSubjectModal()
    toast.success(t('Subjects.lang.added'))
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }
    const first = err.response?.data?.errors ? Object.values(err.response.data.errors)[0]?.[0] : null
    subjectError.value = first ?? err.response?.data?.message ?? t('shared.lang.error')
  } finally {
    subjectSaving.value = false
  }
}

// ── Subjects: edit ────────────────────────────────────────────────────────────
const showEditSubjectModal = ref(false)
const editSubjectId        = ref<number | null>(null)
const editSubjectForm      = ref({ name: '', name_ar: '', code: '' })
const editSubjectSaving    = ref(false)
const editSubjectError     = ref('')

function openEditSubject(s: { id: number; name: string; name_ar: string | null; code: string | null }) {
  editSubjectId.value        = s.id
  editSubjectForm.value      = { name: s.name, name_ar: s.name_ar ?? '', code: s.code ?? '' }
  editSubjectError.value     = ''
  showEditSubjectModal.value = true
}

function closeEditSubject() {
  showEditSubjectModal.value = false
  editSubjectId.value        = null
  editSubjectError.value     = ''
}

async function submitEditSubject() {
  if (!editSubjectForm.value.name) {
    editSubjectError.value = t('shared.lang.error')
    return
  }
  editSubjectSaving.value = true
  editSubjectError.value  = ''
  try {
    await subjectsStore.update(editSubjectId.value!, { ...editSubjectForm.value })
    closeEditSubject()
    toast.success(t('Subjects.lang.updated'))
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }
    const first = err.response?.data?.errors ? Object.values(err.response.data.errors)[0]?.[0] : null
    editSubjectError.value = first ?? err.response?.data?.message ?? t('shared.lang.error')
  } finally {
    editSubjectSaving.value = false
  }
}

async function deleteSubject(id: number) {
  if (!confirm(t('Subjects.lang.confirm_delete'))) return
  deletingSubject.value = id
  try {
    await subjectsStore.remove(id)
    toast.success(t('Subjects.lang.deleted'))
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    toast.error(err.response?.data?.message ?? t('shared.lang.error'))
  } finally {
    deletingSubject.value = null
  }
}

// ── Staff leaves ──────────────────────────────────────────────────────────────
const showLeavesModal = ref(false)
const leavesStaff     = ref<{ id: number; name: string } | null>(null)
const showAddLeave    = ref(false)
const leaveSaving     = ref(false)
const leaveError      = ref('')
const leaveForm       = ref<{ type: LeaveType; start_date: string; end_date: string; reason: string }>({ type: 'annual', start_date: '', end_date: '', reason: '' })
const reviewingLeave  = ref<number | null>(null)
const deletingLeave   = ref<number | null>(null)

async function openLeaves(member: { id: number; name: string }) {
  leavesStaff.value     = member
  showLeavesModal.value = true
  showAddLeave.value    = false
  await leavesStore.fetchAll(member.id)
}

function closeLeaves() {
  showLeavesModal.value = false
  leavesStaff.value     = null
  leavesStore.reset()
}

function openAddLeave() {
  leaveForm.value    = { type: 'annual', start_date: '', end_date: '', reason: '' }
  leaveError.value   = ''
  showAddLeave.value = true
}

async function submitLeave() {
  if (!leavesStaff.value || !leaveForm.value.start_date || !leaveForm.value.end_date) {
    leaveError.value = t('shared.lang.error')
    return
  }
  leaveSaving.value = true
  leaveError.value  = ''
  try {
    await leavesStore.create(leavesStaff.value.id, { ...leaveForm.value })
    showAddLeave.value = false
    toast.success(t('Leave.lang.added'))
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }
    const first = err.response?.data?.errors ? Object.values(err.response.data.errors)[0]?.[0] : null
    leaveError.value = first ?? err.response?.data?.message ?? t('shared.lang.error')
  } finally {
    leaveSaving.value = false
  }
}

async function reviewLeave(leaveId: number, status: 'approved' | 'rejected') {
  if (!leavesStaff.value) return
  reviewingLeave.value = leaveId
  try {
    await leavesStore.review(leavesStaff.value.id, leaveId, status)
    toast.success(status === 'approved' ? t('Leave.lang.approved') : t('Leave.lang.rejected'))
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    reviewingLeave.value = null
  }
}

async function deleteLeave(leaveId: number) {
  if (!leavesStaff.value) return
  if (!confirm(t('Leave.lang.confirm_delete'))) return
  deletingLeave.value = leaveId
  try {
    await leavesStore.remove(leavesStaff.value.id, leaveId)
    toast.success(t('Leave.lang.deleted'))
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    toast.error(err.response?.data?.message ?? t('shared.lang.error'))
  } finally {
    deletingLeave.value = null
  }
}

onMounted(async () => {
  const tasks: Promise<unknown>[] = [school.fetch(), years.fetchAll(true)]
  if (auth.isDirector) {
    tasks.push(staffStore.fetchAll())
    tasks.push(subjectsStore.fetchAll())
  }
  await Promise.all(tasks)
  if (school.school) {
    form.value = {
      name:    school.school.name    ?? '',
      name_ar: school.school.name_ar ?? '',
      email:   school.school.email   ?? '',
      phone:   school.school.phone   ?? '',
      address: school.school.address ?? '',
      city:    school.school.city    ?? '',
    }
  }
  // Auto-complete year step if years already exist in DB
  if (years.years.length > 0 && auth.user?.school_id) {
    onboarding.completeYear(auth.user.school_id)
  }
})
</script>

<template>
  <div class="space-y-8 max-w-2xl">

    <!-- School profile -->
    <div class="bg-white rounded-xl border border-border p-6 space-y-5">
      <h2 class="font-semibold text-foreground">{{ t('Settings.lang.school_profile') }}</h2>

      <div v-if="school.loading" class="text-sm text-muted-foreground">{{ t('shared.lang.loading') }}</div>

      <template v-else>
        <div class="grid grid-cols-2 gap-4">
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Settings.lang.name') }}</label>
            <Input v-model="form.name" />
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Settings.lang.name_ar') }}</label>
            <Input v-model="form.name_ar" dir="rtl" />
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Settings.lang.email') }}</label>
            <Input v-model="form.email" type="email" />
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Settings.lang.phone') }}</label>
            <Input v-model="form.phone" />
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Settings.lang.city') }}</label>
            <Input v-model="form.city" />
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Settings.lang.address') }}</label>
            <Input v-model="form.address" />
          </div>
        </div>

        <div class="flex items-center gap-3">
          <div v-if="school.school" class="flex gap-4 text-xs text-muted-foreground">
            <span>{{ t('Settings.lang.plan') }}: <strong>{{ school.school.plan }}</strong></span>
            <span>{{ t('Settings.lang.status') }}: <strong>{{ school.school.status }}</strong></span>
          </div>
          <div class="flex-1" />
          <p v-if="saveError" class="text-sm text-destructive">{{ saveError }}</p>
          <Button :loading="saving" @click="saveProfile">{{ t('shared.lang.save') }}</Button>
        </div>
      </template>
    </div>

    <!-- Academic years -->
    <div class="bg-white rounded-xl border border-border overflow-hidden">
      <div class="flex items-center justify-between px-6 py-4 border-b border-border">
        <h2 class="font-semibold text-foreground">{{ t('Settings.lang.academic_years') }}</h2>
        <Button variant="outline" size="sm" @click="showYearModal = true">
          <svg class="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
          </svg>
          {{ t('Settings.lang.add_year') }}
        </Button>
      </div>

      <table class="w-full text-sm">
        <thead>
          <tr class="bg-muted/30 border-b border-border">
            <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('FeeStructure.lang.academic_year') }}</th>
            <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Settings.lang.start_date') }}</th>
            <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Settings.lang.end_date') }}</th>
            <th class="px-6 py-3"></th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="y in years.years" :key="y.id" class="border-b border-border last:border-0">
            <td class="px-6 py-3 font-medium text-foreground">
              {{ y.name }}
              <span v-if="y.is_current" class="ml-2 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium bg-green-50 text-green-700">
                {{ t('Settings.lang.current') }}
              </span>
            </td>
            <td class="px-6 py-3 text-muted-foreground">{{ y.start_date }}</td>
            <td class="px-6 py-3 text-muted-foreground">{{ y.end_date }}</td>
            <td class="px-6 py-3 text-right">
              <div class="flex items-center justify-end gap-3">
                <button
                  v-if="!y.is_current"
                  class="text-xs font-medium text-primary hover:underline whitespace-nowrap disabled:opacity-40"
                  :disabled="settingCurrent === y.id"
                  @click="setCurrentYear(y.id)"
                >
                  {{ settingCurrent === y.id ? '…' : t('Settings.lang.set_current') }}
                </button>
                <button class="text-xs font-medium text-blue-600 hover:underline whitespace-nowrap" @click="openEditYear(y)">
                  {{ t('shared.lang.edit') }}
                </button>
                <button
                  class="text-xs font-medium text-destructive hover:underline whitespace-nowrap disabled:opacity-40"
                  :disabled="deletingYear === y.id"
                  @click="deleteYear(y.id)"
                >
                  {{ deletingYear === y.id ? '…' : t('shared.lang.delete') }}
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Staff management (directors only) -->
    <div v-if="auth.isDirector" class="bg-white rounded-xl border border-border overflow-hidden">
      <div class="flex items-center justify-between px-6 py-4 border-b border-border">
        <h2 class="font-semibold text-foreground">{{ t('Staff.lang.title') }}</h2>
        <Button variant="outline" size="sm" @click="showStaffModal = true">
          <svg class="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
          </svg>
          {{ t('Staff.lang.add') }}
        </Button>
      </div>

      <div v-if="staffStore.loading" class="px-6 py-8 text-center text-sm text-muted-foreground">{{ t('shared.lang.loading') }}</div>
      <div v-else-if="staffStore.staff.length === 0" class="px-6 py-8 text-center text-sm text-muted-foreground">{{ t('Staff.lang.no_staff') }}</div>

      <table v-else class="w-full text-sm">
        <thead>
          <tr class="bg-muted/30 border-b border-border">
            <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Staff.lang.name') }}</th>
            <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Staff.lang.email') }}</th>
            <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Staff.lang.role') }}</th>
            <th class="px-6 py-3"></th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="member in staffStore.staff"
            :key="member.id"
            class="border-b border-border last:border-0 hover:bg-muted/20 transition-colors"
          >
            <td class="px-6 py-3 font-medium text-foreground">{{ member.name }}</td>
            <td class="px-6 py-3 text-muted-foreground">{{ member.email }}</td>
            <td class="px-6 py-3">
              <span
                class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium"
                :class="member.role === 'cashier' ? 'bg-purple-50 text-purple-700' : 'bg-teal-50 text-teal-700'"
              >
                {{ member.role === 'cashier' ? t('Staff.lang.role_cashier') : t('Staff.lang.role_secretary') }}
              </span>
            </td>
            <td class="px-6 py-3 text-right">
              <div class="flex items-center justify-end gap-3">
                <button class="text-xs font-medium text-foreground/70 hover:underline whitespace-nowrap" @click="openLeaves(member)">
                  {{ t('Leave.lang.title') }}
                </button>
                <button class="text-xs font-medium text-blue-600 hover:underline whitespace-nowrap" @click="openEditStaff(member)">
                  {{ t('shared.lang.edit') }}
                </button>
                <button
                  class="text-xs font-medium text-destructive hover:underline disabled:opacity-40"
                  :disabled="deletingStaff === member.id"
                  @click="deleteStaff(member.id)"
                >
                  {{ deletingStaff === member.id ? '…' : t('shared.lang.delete') }}
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Subjects management (directors only) -->
    <div v-if="auth.isDirector" class="bg-white rounded-xl border border-border overflow-hidden">
      <div class="flex items-center justify-between px-6 py-4 border-b border-border">
        <h2 class="font-semibold text-foreground">{{ t('Subjects.lang.title') }}</h2>
        <Button variant="outline" size="sm" @click="showSubjectModal = true">
          <svg class="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
          </svg>
          {{ t('Subjects.lang.add') }}
        </Button>
      </div>

      <div v-if="subjectsStore.loading" class="px-6 py-8 text-center text-sm text-muted-foreground">{{ t('shared.lang.loading') }}</div>
      <div v-else-if="subjectsStore.subjects.length === 0" class="px-6 py-8 text-center text-sm text-muted-foreground">{{ t('Subjects.lang.no_subjects') }}</div>

      <table v-else class="w-full text-sm">
        <thead>
          <tr class="bg-muted/30 border-b border-border">
            <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Subjects.lang.name') }}</th>
            <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Subjects.lang.name_ar') }}</th>
            <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Subjects.lang.code') }}</th>
            <th class="px-6 py-3"></th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="s in subjectsStore.subjects"
            :key="s.id"
            class="border-b border-border last:border-0 hover:bg-muted/20 transition-colors"
          >
            <td class="px-6 py-3 font-medium text-foreground">{{ s.name }}</td>
            <td class="px-6 py-3 text-muted-foreground" dir="rtl">{{ s.name_ar || '—' }}</td>
            <td class="px-6 py-3 text-muted-foreground">{{ s.code || '—' }}</td>
            <td class="px-6 py-3 text-right">
              <div class="flex items-center justify-end gap-3">
                <button class="text-xs font-medium text-blue-600 hover:underline whitespace-nowrap" @click="openEditSubject(s)">
                  {{ t('shared.lang.edit') }}
                </button>
                <button
                  class="text-xs font-medium text-destructive hover:underline disabled:opacity-40"
                  :disabled="deletingSubject === s.id"
                  @click="deleteSubject(s.id)"
                >
                  {{ deletingSubject === s.id ? '…' : t('shared.lang.delete') }}
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Modals -->
    <Modal :show="showYearModal" :title="t('Settings.lang.add_year')" @close="closeYearModal">
      <div class="space-y-4">
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('FeeStructure.lang.name') }} *</label>
          <Input v-model="yearForm.name" placeholder="2026-2027" />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Settings.lang.start_date') }} *</label>
            <Input v-model="yearForm.start_date" type="date" />
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Settings.lang.end_date') }} *</label>
            <Input v-model="yearForm.end_date" type="date" />
          </div>
        </div>
        <div class="flex items-center gap-2">
          <input id="is_current_year" v-model="yearForm.is_current" type="checkbox" class="rounded border-gray-300 text-primary" />
          <label for="is_current_year" class="text-sm font-medium text-foreground">{{ t('Settings.lang.set_current') }}</label>
        </div>
        <div v-if="yearError" class="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{{ yearError }}</div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-3">
          <Button variant="outline" @click="closeYearModal">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="yearSaving" @click="submitYear">{{ t('shared.lang.save') }}</Button>
        </div>
      </template>
    </Modal>

    <Modal :show="showEditYearModal" :title="t('Settings.lang.edit_year')" @close="closeEditYear">
      <div class="space-y-4">
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('FeeStructure.lang.name') }} *</label>
          <Input v-model="editYearForm.name" placeholder="2026-2027" />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Settings.lang.start_date') }} *</label>
            <Input v-model="editYearForm.start_date" type="date" />
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Settings.lang.end_date') }} *</label>
            <Input v-model="editYearForm.end_date" type="date" />
          </div>
        </div>
        <div class="flex items-center gap-2">
          <input id="edit_is_current_year" v-model="editYearForm.is_current" type="checkbox" class="rounded border-gray-300 text-primary" />
          <label for="edit_is_current_year" class="text-sm font-medium text-foreground">{{ t('Settings.lang.set_current') }}</label>
        </div>
        <div v-if="editYearError" class="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{{ editYearError }}</div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-3">
          <Button variant="outline" @click="closeEditYear">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="editYearSaving" @click="submitEditYear">{{ t('shared.lang.save') }}</Button>
        </div>
      </template>
    </Modal>

    <Modal :show="showEditStaffModal" :title="t('Staff.lang.edit')" @close="closeEditStaff">
      <div class="space-y-4">
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Staff.lang.name') }} *</label>
          <Input v-model="editStaffForm.name" :placeholder="t('Staff.lang.name')" />
        </div>
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Staff.lang.email') }} *</label>
          <Input v-model="editStaffForm.email" type="email" />
        </div>
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Staff.lang.role') }} *</label>
          <select v-model="editStaffForm.role" class="w-full rounded-md border border-input bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary">
            <option value="cashier">{{ t('Staff.lang.role_cashier') }}</option>
            <option value="secretary">{{ t('Staff.lang.role_secretary') }}</option>
          </select>
        </div>
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Staff.lang.password') }}</label>
          <Input v-model="editStaffForm.password" type="password" :placeholder="t('Staff.lang.password_hint')" />
        </div>
        <div v-if="editStaffError" class="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{{ editStaffError }}</div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-3">
          <Button variant="outline" @click="closeEditStaff">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="editStaffSaving" @click="submitEditStaff">{{ t('shared.lang.save') }}</Button>
        </div>
      </template>
    </Modal>

    <Modal :show="showStaffModal" :title="t('Staff.lang.add')" @close="closeStaffModal">
      <div class="space-y-4">
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Staff.lang.name') }} *</label>
          <Input v-model="staffForm.name" :placeholder="t('Staff.lang.name')" />
        </div>
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Staff.lang.email') }} *</label>
          <Input v-model="staffForm.email" type="email" placeholder="email@ecole.tn" />
        </div>
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Staff.lang.role') }} *</label>
          <select v-model="staffForm.role" class="w-full rounded-md border border-input bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary">
            <option value="cashier">{{ t('Staff.lang.role_cashier') }}</option>
            <option value="secretary">{{ t('Staff.lang.role_secretary') }}</option>
          </select>
        </div>
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Staff.lang.password') }} *</label>
          <Input v-model="staffForm.password" type="password" placeholder="min. 8 caractères" />
        </div>
        <div v-if="staffError" class="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{{ staffError }}</div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-3">
          <Button variant="outline" @click="closeStaffModal">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="staffSaving" @click="submitStaff">{{ t('shared.lang.save') }}</Button>
        </div>
      </template>
    </Modal>

    <Modal :show="showSubjectModal" :title="t('Subjects.lang.add')" @close="closeSubjectModal">
      <div class="space-y-4">
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Subjects.lang.name') }} *</label>
          <Input v-model="subjectForm.name" :placeholder="t('Subjects.lang.name')" />
        </div>
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Subjects.lang.name_ar') }}</label>
          <Input v-model="subjectForm.name_ar" dir="rtl" />
        </div>
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Subjects.lang.code') }}</label>
          <Input v-model="subjectForm.code" />
        </div>
        <div v-if="subjectError" class="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{{ subjectError }}</div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-3">
          <Button variant="outline" @click="closeSubjectModal">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="subjectSaving" @click="submitSubject">{{ t('shared.lang.save') }}</Button>
        </div>
      </template>
    </Modal>

    <Modal :show="showEditSubjectModal" :title="t('Subjects.lang.edit')" @close="closeEditSubject">
      <div class="space-y-4">
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Subjects.lang.name') }} *</label>
          <Input v-model="editSubjectForm.name" />
        </div>
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Subjects.lang.name_ar') }}</label>
          <Input v-model="editSubjectForm.name_ar" dir="rtl" />
        </div>
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Subjects.lang.code') }}</label>
          <Input v-model="editSubjectForm.code" />
        </div>
        <div v-if="editSubjectError" class="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{{ editSubjectError }}</div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-3">
          <Button variant="outline" @click="closeEditSubject">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="editSubjectSaving" @click="submitEditSubject">{{ t('shared.lang.save') }}</Button>
        </div>
      </template>
    </Modal>

    <!-- Staff leaves -->
    <Modal :show="showLeavesModal" :title="leavesStaff ? `${t('Leave.lang.title')} — ${leavesStaff.name}` : t('Leave.lang.title')" @close="closeLeaves">
      <div class="space-y-4">

        <div class="flex justify-end">
          <Button v-if="!showAddLeave" variant="outline" size="sm" @click="openAddLeave">
            {{ t('Leave.lang.add') }}
          </Button>
        </div>

        <!-- Add leave inline form -->
        <div v-if="showAddLeave" class="space-y-3 bg-muted/30 rounded-lg p-4">
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Leave.lang.type') }} *</label>
            <select v-model="leaveForm.type" class="w-full rounded-md border border-input bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary">
              <option value="annual">{{ t('Leave.lang.type_annual') }}</option>
              <option value="sick">{{ t('Leave.lang.type_sick') }}</option>
              <option value="unpaid">{{ t('Leave.lang.type_unpaid') }}</option>
              <option value="other">{{ t('Leave.lang.type_other') }}</option>
            </select>
          </div>
          <div class="grid grid-cols-2 gap-3">
            <div class="space-y-1.5">
              <label class="text-sm font-medium text-foreground">{{ t('Settings.lang.start_date') }} *</label>
              <Input v-model="leaveForm.start_date" type="date" />
            </div>
            <div class="space-y-1.5">
              <label class="text-sm font-medium text-foreground">{{ t('Settings.lang.end_date') }} *</label>
              <Input v-model="leaveForm.end_date" type="date" />
            </div>
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Leave.lang.reason') }}</label>
            <Input v-model="leaveForm.reason" />
          </div>
          <div v-if="leaveError" class="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{{ leaveError }}</div>
          <div class="flex justify-end gap-2">
            <Button variant="ghost" size="sm" @click="showAddLeave = false">{{ t('shared.lang.cancel') }}</Button>
            <Button size="sm" :loading="leaveSaving" @click="submitLeave">{{ t('shared.lang.save') }}</Button>
          </div>
        </div>

        <!-- Leave list -->
        <div v-if="leavesStore.loading" class="text-center text-sm text-muted-foreground py-6">{{ t('shared.lang.loading') }}</div>
        <div v-else-if="leavesStore.leaves.length === 0" class="text-center text-sm text-muted-foreground py-6">{{ t('Leave.lang.no_leaves') }}</div>
        <div v-else class="space-y-2 max-h-80 overflow-y-auto">
          <div
            v-for="l in leavesStore.leaves"
            :key="l.id"
            class="flex items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5"
          >
            <div class="min-w-0">
              <div class="flex items-center gap-2">
                <span class="text-sm font-medium text-foreground">{{ t(`Leave.lang.type_${l.type}`) }}</span>
                <span
                  class="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium"
                  :class="{
                    'bg-amber-50 text-amber-700': l.status === 'pending',
                    'bg-green-50 text-green-700': l.status === 'approved',
                    'bg-red-50 text-red-700': l.status === 'rejected',
                  }"
                >{{ t(`Leave.lang.status_${l.status}`) }}</span>
              </div>
              <p class="text-xs text-muted-foreground mt-0.5">{{ l.start_date }} → {{ l.end_date }}</p>
              <p v-if="l.reason" class="text-xs text-muted-foreground mt-0.5 truncate">{{ l.reason }}</p>
            </div>
            <div class="flex items-center gap-2 shrink-0">
              <template v-if="l.status === 'pending'">
                <button
                  class="text-xs font-medium text-green-600 hover:underline disabled:opacity-40"
                  :disabled="reviewingLeave === l.id"
                  @click="reviewLeave(l.id, 'approved')"
                >{{ t('Leave.lang.approve') }}</button>
                <button
                  class="text-xs font-medium text-red-600 hover:underline disabled:opacity-40"
                  :disabled="reviewingLeave === l.id"
                  @click="reviewLeave(l.id, 'rejected')"
                >{{ t('Leave.lang.reject') }}</button>
              </template>
              <button
                v-if="l.status !== 'approved'"
                class="text-xs font-medium text-destructive hover:underline disabled:opacity-40"
                :disabled="deletingLeave === l.id"
                @click="deleteLeave(l.id)"
              >{{ deletingLeave === l.id ? '…' : t('shared.lang.delete') }}</button>
            </div>
          </div>
        </div>
      </div>
      <template #footer>
        <div class="flex justify-end">
          <Button variant="outline" @click="closeLeaves">{{ t('shared.lang.close') }}</Button>
        </div>
      </template>
    </Modal>

  </div>
</template>
