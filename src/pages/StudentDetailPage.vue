<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useStudentsStore, type StudentDetail } from '@/stores/students'
import { useAcademicYearsStore } from '@/stores/academicYears'
import { usePaymentsStore, type Payment } from '@/stores/payments'
import { useFeeStructuresStore } from '@/stores/feeStructures'
import { useToast } from '@/composables/useToast'
import ApiService from '@/core/services/ApiService'
import Modal  from '@/components/ui/Modal.vue'
import Button from '@/components/ui/Button.vue'
import Input  from '@/components/ui/Input.vue'
import Badge  from '@/components/ui/Badge.vue'
import { formatTND, formatDate } from '@/lib/utils'

const props = defineProps<{ id: string }>()

const { t }     = useI18n()
const router    = useRouter()
const store     = useStudentsStore()
const yearsStore = useAcademicYearsStore()
const feesStore  = useFeeStructuresStore()
const paymentsStore = usePaymentsStore()
const toast     = useToast()

// ── Student data ─────────────────────────────────────────────────────────────
const student = ref<StudentDetail | null>(null)
const pageError = ref('')

const initials = computed(() => {
  if (!student.value) return '?'
  return (student.value.first_name[0] + student.value.last_name[0]).toUpperCase()
})

const fullName = computed(() =>
  student.value ? `${student.value.first_name} ${student.value.last_name}` : ''
)

// ── Local payments (filtered by student) ─────────────────────────────────────
const payments         = ref<Payment[]>([])
const paymentsLoading  = ref(false)
const paymentsPage     = ref(1)
const paymentsLastPage = ref(1)
const paymentsTotal    = ref(0)

async function loadPayments(page = 1) {
  paymentsLoading.value = true
  try {
    const { data } = await ApiService.get('/payments', {
      student_id: props.id,
      page: String(page),
    })
    const pg = data.data
    payments.value     = pg?.data ?? []
    paymentsPage.value     = pg?.current_page ?? 1
    paymentsLastPage.value = pg?.last_page ?? 1
    paymentsTotal.value    = pg?.total ?? payments.value.length
  } finally {
    paymentsLoading.value = false
  }
}

// ── Edit student modal ────────────────────────────────────────────────────────
const showEditModal = ref(false)
const editSaving    = ref(false)
const editError     = ref('')
const editForm      = ref({
  first_name: '', last_name: '', first_name_ar: '', last_name_ar: '',
  gender: 'male' as 'male' | 'female',
  date_of_birth: '', national_id: '', address: '', city: '',
  parent_name: '', parent_phone: '', parent_email: '', notes: '',
})

function openEdit() {
  const s = student.value!
  editForm.value = {
    first_name:    s.first_name,
    last_name:     s.last_name,
    first_name_ar: s.first_name_ar ?? '',
    last_name_ar:  s.last_name_ar  ?? '',
    gender:        s.gender,
    date_of_birth: s.date_of_birth ?? '',
    national_id:   s.national_id   ?? '',
    address:       s.address       ?? '',
    city:          s.city          ?? '',
    parent_name:   s.parent_name   ?? '',
    parent_phone:  s.parent_phone  ?? '',
    parent_email:  s.parent_email  ?? '',
    notes:         s.notes         ?? '',
  }
  editError.value     = ''
  showEditModal.value = true
}

async function submitEdit() {
  editSaving.value = true
  editError.value  = ''
  try {
    const payload: Record<string, unknown> = {
      first_name: editForm.value.first_name,
      last_name:  editForm.value.last_name,
      gender:     editForm.value.gender,
    }
    if (editForm.value.first_name_ar) payload.first_name_ar = editForm.value.first_name_ar
    if (editForm.value.last_name_ar)  payload.last_name_ar  = editForm.value.last_name_ar
    if (editForm.value.date_of_birth) payload.date_of_birth = editForm.value.date_of_birth
    if (editForm.value.national_id)   payload.national_id   = editForm.value.national_id
    if (editForm.value.address)       payload.address        = editForm.value.address
    if (editForm.value.city)          payload.city           = editForm.value.city
    if (editForm.value.parent_name)   payload.parent_name   = editForm.value.parent_name
    if (editForm.value.parent_phone)  payload.parent_phone  = editForm.value.parent_phone
    if (editForm.value.parent_email)  payload.parent_email  = editForm.value.parent_email
    if (editForm.value.notes)         payload.notes          = editForm.value.notes

    const updated = await store.update(Number(props.id), payload)
    student.value = { ...student.value!, ...updated }
    showEditModal.value = false
    toast.success(t('Student.lang.student_updated'))
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    editError.value = err.response?.data?.message ?? t('shared.lang.error')
  } finally {
    editSaving.value = false
  }
}

// ── Enrollment modal ─────────────────────────────────────────────────────────
const showEnrollModal  = ref(false)
const enrolling        = ref(false)
const enrollError      = ref('')
const selectedYearId   = ref<number | ''>('')

function openEnroll() {
  selectedYearId.value  = yearsStore.years.find(y => y.is_current)?.id ?? (yearsStore.years[0]?.id ?? '')
  enrollError.value     = ''
  showEnrollModal.value = true
}

async function submitEnroll() {
  if (!selectedYearId.value) { enrollError.value = t('shared.lang.error'); return }
  enrolling.value   = true
  enrollError.value = ''
  try {
    await store.enroll(Number(props.id), Number(selectedYearId.value))
    // refresh student to get updated enrollments
    student.value = await store.fetchOne(Number(props.id))
    showEnrollModal.value = false
    toast.success(t('Student.lang.enroll') + ' ✓')
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    const msg = err.response?.data?.message ?? ''
    enrollError.value = msg.includes('already_enrolled') || msg.includes('already enrolled')
      ? t('Student.lang.already_enrolled')
      : msg || t('shared.lang.error')
  } finally {
    enrolling.value = false
  }
}

// ── Create payment modal ──────────────────────────────────────────────────────
const showCreatePayment = ref(false)
const creatingPayment   = ref(false)
const createPayError    = ref('')
const createPayForm     = ref({
  fee_structure_id: '' as number | '',
  label:            '',
  amount_due:       '',
  due_date:         '',
  amount_paid:      '',
  payment_method:   'cash',
})

function onFeeStructureChange() {
  const id = createPayForm.value.fee_structure_id
  if (!id) return
  const fs = feesStore.structures.find(s => s.id === id)
  if (!fs) return
  createPayForm.value.label      = fs.name
  createPayForm.value.amount_due = String(fs.amount)
}

function closeCreatePayment() {
  showCreatePayment.value = false
  createPayError.value    = ''
  createPayForm.value = {
    fee_structure_id: '', label: '', amount_due: '',
    due_date: '', amount_paid: '', payment_method: 'cash',
  }
}

async function submitCreatePayment() {
  if (!createPayForm.value.label)      { createPayError.value = t('shared.lang.error'); return }
  if (!createPayForm.value.amount_due) { createPayError.value = t('shared.lang.error'); return }
  if (!createPayForm.value.due_date)   { createPayError.value = t('shared.lang.error'); return }
  creatingPayment.value = true
  createPayError.value  = ''
  try {
    const payload: Record<string, unknown> = {
      student_id: Number(props.id),
      label:      createPayForm.value.label,
      amount_due: Number(createPayForm.value.amount_due),
      due_date:   createPayForm.value.due_date,
    }
    if (createPayForm.value.fee_structure_id) payload.fee_structure_id = createPayForm.value.fee_structure_id
    if (createPayForm.value.amount_paid)      payload.amount_paid      = Number(createPayForm.value.amount_paid)
    if (createPayForm.value.amount_paid && createPayForm.value.payment_method) {
      payload.payment_method = createPayForm.value.payment_method
    }
    await paymentsStore.create(payload)
    await loadPayments(1)
    closeCreatePayment()
    toast.success(t('Payment.lang.payment_created'))
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    createPayError.value = err.response?.data?.message ?? t('shared.lang.error')
  } finally {
    creatingPayment.value = false
  }
}

// ── Record payment modal ──────────────────────────────────────────────────────
const showRecordModal  = ref(false)
const selectedPayment  = ref<Payment | null>(null)
const recordSaving     = ref(false)
const recordError      = ref('')
const recordForm       = ref({ amount_paid: '', payment_method: 'cash' })

function openRecord(p: Payment) {
  selectedPayment.value = p
  const remaining = p.amount_due - p.amount_paid
  recordForm.value = { amount_paid: remaining > 0 ? String(remaining) : '', payment_method: 'cash' }
  recordError.value     = ''
  showRecordModal.value = true
}

async function submitRecord() {
  const amount = parseFloat(recordForm.value.amount_paid)
  if (!amount || amount <= 0) { recordError.value = t('shared.lang.error'); return }
  recordSaving.value = true
  recordError.value  = ''
  try {
    const updated = await paymentsStore.record(selectedPayment.value!.id, {
      amount_paid:    amount,
      payment_method: recordForm.value.payment_method,
    })
    // update in local list
    const idx = payments.value.findIndex(p => p.id === updated.id)
    if (idx !== -1) payments.value[idx] = updated
    showRecordModal.value = false
    toast.success(t('Payment.lang.payment_recorded'))
  } catch {
    recordError.value = t('shared.lang.error')
  } finally {
    recordSaving.value = false
  }
}

// ── Enrollment status change ──────────────────────────────────────────────────
const updatingEnrollment = ref<number | null>(null)

async function updateEnrollmentStatus(enrollmentId: number, status: string) {
  updatingEnrollment.value = enrollmentId
  try {
    const { data } = await ApiService.patch(`/enrollments/${enrollmentId}/status`, { status })
    if (student.value) {
      const idx = student.value.enrollments.findIndex(e => e.id === enrollmentId)
      if (idx !== -1) student.value.enrollments[idx] = { ...student.value.enrollments[idx], status: data.data.status }
    }
    toast.success(t('Enrollment.lang.status_updated'))
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    updatingEnrollment.value = null
  }
}

// ── Receipt PDF ───────────────────────────────────────────────────────────────
const downloadingReceipt = ref<number | null>(null)
async function downloadReceipt(p: Payment) {
  downloadingReceipt.value = p.id
  try {
    const resp = await ApiService.instance.get(`/payments/${p.id}/receipt`, { responseType: 'blob' })
    const url  = URL.createObjectURL(new Blob([resp.data], { type: 'application/pdf' }))
    const a    = document.createElement('a')
    a.href     = url
    a.download = `recu-${String(p.id).padStart(6, '0')}.pdf`
    a.click()
    URL.revokeObjectURL(url)
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    downloadingReceipt.value = null
  }
}

// ── Badge color for enrollment status ────────────────────────────────────────
const enrollmentStatusClass: Record<string, string> = {
  active:      'bg-green-50 text-green-700',
  pending:     'bg-yellow-50 text-yellow-700',
  rejected:    'bg-red-50 text-red-700',
  transferred: 'bg-blue-50 text-blue-700',
}

// ── Parent management ─────────────────────────────────────────────────────────
interface LinkedParent { id: number; name: string; email: string; relationship: string }
interface ParentUser   { id: number; name: string; email: string }

const studentParents  = ref<LinkedParent[]>([])
const availableParents = ref<ParentUser[]>([])
const parentsLoading  = ref(false)
const unlinkingId     = ref<number | null>(null)

const showLinkModal = ref(false)
const linking       = ref(false)
const linkError     = ref('')
const linkForm      = ref({ user_id: '' as number | '', relationship: 'père' })

async function loadStudentParents() {
  parentsLoading.value = true
  try {
    const { data } = await ApiService.get(`/students/${props.id}/parents`)
    studentParents.value = data.data ?? []
  } finally {
    parentsLoading.value = false
  }
}

async function openLinkModal() {
  linkForm.value  = { user_id: '', relationship: 'père' }
  linkError.value = ''
  if (!availableParents.value.length) {
    const { data } = await ApiService.get('/parents')
    availableParents.value = data.data ?? []
  }
  showLinkModal.value = true
}

async function submitLink() {
  if (!linkForm.value.user_id) { linkError.value = t('shared.lang.error'); return }
  linking.value   = true
  linkError.value = ''
  try {
    await ApiService.post(`/students/${props.id}/parents`, {
      user_id:      linkForm.value.user_id,
      relationship: linkForm.value.relationship,
    })
    await loadStudentParents()
    showLinkModal.value = false
    toast.success(t('Parent.lang.parent_linked'))
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    linkError.value = err.response?.data?.message ?? t('shared.lang.error')
  } finally {
    linking.value = false
  }
}

async function unlinkParent(parentUserId: number) {
  unlinkingId.value = parentUserId
  try {
    await ApiService.delete(`/students/${props.id}/parents/${parentUserId}`)
    studentParents.value = studentParents.value.filter(p => p.id !== parentUserId)
    toast.success(t('Parent.lang.parent_unlinked'))
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    unlinkingId.value = null
  }
}

onMounted(async () => {
  try {
    student.value = await store.fetchOne(Number(props.id))
  } catch {
    pageError.value = t('shared.lang.error')
  }
  await Promise.all([
    loadPayments(),
    loadStudentParents(),
    yearsStore.fetchAll(),
    feesStore.fetchAll(1),
  ])
})
</script>

<template>
  <div class="space-y-6">

    <!-- Error state -->
    <div v-if="pageError" class="text-center py-20 text-muted-foreground">{{ pageError }}</div>

    <!-- Loading state -->
    <div v-else-if="store.detailLoading && !student" class="flex items-center justify-center h-60 text-muted-foreground text-sm">
      <svg class="animate-spin w-5 h-5 mr-2" fill="none" viewBox="0 0 24 24">
        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"/>
        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
      </svg>
      {{ t('shared.lang.loading') }}
    </div>

    <template v-else-if="student">

      <!-- Header -->
      <div class="flex items-center gap-4">
        <button
          class="flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground transition-colors"
          @click="router.push({ name: 'students' })"
        >
          <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/>
          </svg>
          {{ t('Student.lang.back') }}
        </button>
      </div>

      <!-- Profile card -->
      <div class="bg-white rounded-xl border border-border p-6">
        <div class="flex items-start gap-5">
          <!-- Avatar -->
          <div class="w-16 h-16 rounded-full bg-primary/10 flex items-center justify-center shrink-0">
            <span class="text-xl font-bold text-primary">{{ initials }}</span>
          </div>

          <!-- Name + meta -->
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-3 flex-wrap">
              <h1 class="text-xl font-bold text-foreground">{{ fullName }}</h1>
              <Badge :value="student.gender">{{ t(`Student.lang.${student.gender}`) }}</Badge>
            </div>
            <div v-if="student.first_name_ar || student.last_name_ar" class="text-sm text-muted-foreground mt-0.5 font-arabic" dir="rtl">
              {{ student.last_name_ar }} {{ student.first_name_ar }}
            </div>
            <div v-if="student.date_of_birth" class="text-sm text-muted-foreground mt-1">
              {{ formatDate(student.date_of_birth) }}
            </div>
          </div>

          <Button variant="outline" size="sm" @click="openEdit">
            <svg class="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
            </svg>
            {{ t('Student.lang.edit') }}
          </Button>
        </div>

        <!-- Info grid -->
        <div class="mt-5 grid grid-cols-2 gap-x-8 gap-y-3 text-sm border-t border-border pt-5">
          <div v-if="student.national_id" class="flex gap-2">
            <span class="text-muted-foreground w-32 shrink-0">{{ t('Student.lang.national_id') }}</span>
            <span class="font-medium text-foreground">{{ student.national_id }}</span>
          </div>
          <div v-if="student.city" class="flex gap-2">
            <span class="text-muted-foreground w-32 shrink-0">{{ t('Student.lang.city') }}</span>
            <span class="font-medium text-foreground">{{ student.city }}</span>
          </div>
          <div v-if="student.address" class="flex gap-2 col-span-2">
            <span class="text-muted-foreground w-32 shrink-0">{{ t('Student.lang.address') }}</span>
            <span class="font-medium text-foreground">{{ student.address }}</span>
          </div>
          <div v-if="student.parent_name" class="flex gap-2">
            <span class="text-muted-foreground w-32 shrink-0">{{ t('Student.lang.parent_name') }}</span>
            <span class="font-medium text-foreground">{{ student.parent_name }}</span>
          </div>
          <div v-if="student.parent_phone" class="flex gap-2">
            <span class="text-muted-foreground w-32 shrink-0">{{ t('Student.lang.parent_phone') }}</span>
            <span class="font-medium text-foreground">{{ student.parent_phone }}</span>
          </div>
          <div v-if="student.parent_email" class="flex gap-2 col-span-2">
            <span class="text-muted-foreground w-32 shrink-0">{{ t('Student.lang.parent_email') }}</span>
            <span class="font-medium text-foreground">{{ student.parent_email }}</span>
          </div>
          <div v-if="student.notes" class="flex gap-2 col-span-2">
            <span class="text-muted-foreground w-32 shrink-0">{{ t('Student.lang.notes') }}</span>
            <span class="text-foreground">{{ student.notes }}</span>
          </div>
        </div>
      </div>

      <!-- Enrollments -->
      <div class="bg-white rounded-xl border border-border overflow-hidden">
        <div class="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 class="font-semibold text-foreground">{{ t('Enrollment.lang.title') }}</h2>
          <Button variant="outline" size="sm" @click="openEnroll">
            <svg class="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
            </svg>
            {{ t('Student.lang.enroll') }}
          </Button>
        </div>

        <div v-if="student.enrollments.length === 0" class="px-6 py-8 text-center text-sm text-muted-foreground">
          {{ t('Enrollment.lang.no_enrollments') }}
        </div>

        <table v-else class="w-full text-sm">
          <thead>
            <tr class="bg-muted/30 border-b border-border">
              <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Enrollment.lang.year') }}</th>
              <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Enrollment.lang.status') }}</th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="e in student.enrollments"
              :key="e.id"
              class="border-b border-border last:border-0"
            >
              <td class="px-6 py-3 font-medium text-foreground">
                {{ e.academic_year.name }}
                <span v-if="e.academic_year.is_current" class="ml-1.5 text-xs text-primary">★</span>
              </td>
              <td class="px-6 py-3">
                <span
                  class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium"
                  :class="enrollmentStatusClass[e.status] ?? 'bg-gray-100 text-gray-600'"
                >
                  {{ t(`Enrollment.lang.${e.status}`) }}
                </span>
              </td>
              <td class="px-6 py-3 text-right">
                <div class="flex items-center justify-end gap-2">
                  <button
                    v-if="e.status !== 'active'"
                    class="text-xs font-medium text-green-600 hover:underline whitespace-nowrap disabled:opacity-40"
                    :disabled="updatingEnrollment === e.id"
                    @click="updateEnrollmentStatus(e.id, 'active')"
                  >{{ t('Enrollment.lang.activate') }}</button>
                  <button
                    v-if="e.status !== 'rejected'"
                    class="text-xs font-medium text-red-500 hover:underline whitespace-nowrap disabled:opacity-40"
                    :disabled="updatingEnrollment === e.id"
                    @click="updateEnrollmentStatus(e.id, 'rejected')"
                  >{{ t('Enrollment.lang.reject') }}</button>
                  <button
                    v-if="e.status !== 'transferred'"
                    class="text-xs font-medium text-blue-500 hover:underline whitespace-nowrap disabled:opacity-40"
                    :disabled="updatingEnrollment === e.id"
                    @click="updateEnrollmentStatus(e.id, 'transferred')"
                  >{{ t('Enrollment.lang.transfer') }}</button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>

      <!-- Payments -->
      <div class="bg-white rounded-xl border border-border overflow-hidden">
        <div class="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 class="font-semibold text-foreground">{{ t('Payment.lang.title') }}</h2>
          <Button variant="outline" size="sm" @click="showCreatePayment = true">
            <svg class="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
            </svg>
            {{ t('Payment.lang.add') }}
          </Button>
        </div>

        <div v-if="paymentsLoading" class="flex items-center justify-center h-24 text-sm text-muted-foreground">
          <svg class="animate-spin w-4 h-4 mr-2" fill="none" viewBox="0 0 24 24">
            <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"/>
            <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
          </svg>
          {{ t('shared.lang.loading') }}
        </div>

        <div v-else-if="payments.length === 0" class="px-6 py-8 text-center text-sm text-muted-foreground">
          {{ t('Payment.lang.no_payments') }}
        </div>

        <div v-else class="overflow-x-auto">
          <table class="w-full text-sm">
            <thead>
              <tr class="bg-muted/30 border-b border-border">
                <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Payment.lang.label') }}</th>
                <th class="text-right px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Payment.lang.amount_due') }}</th>
                <th class="text-right px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Payment.lang.amount_paid') }}</th>
                <th class="text-right px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Payment.lang.remaining') }}</th>
                <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Payment.lang.due_date') }}</th>
                <th class="px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Payment.lang.status') }}</th>
                <th class="px-6 py-3"></th>
              </tr>
            </thead>
            <tbody>
              <tr
                v-for="p in payments"
                :key="p.id"
                class="border-b border-border last:border-0 hover:bg-muted/20 transition-colors"
              >
                <td class="px-6 py-3 font-medium text-foreground">{{ p.label }}</td>
                <td class="px-6 py-3 text-right text-foreground">{{ formatTND(p.amount_due) }}</td>
                <td class="px-6 py-3 text-right text-primary font-medium">{{ formatTND(p.amount_paid) }}</td>
                <td class="px-6 py-3 text-right"
                  :class="p.amount_due - p.amount_paid > 0 ? 'text-red-600 font-medium' : 'text-muted-foreground'"
                >
                  {{ formatTND(p.amount_due - p.amount_paid) }}
                </td>
                <td class="px-6 py-3 text-muted-foreground whitespace-nowrap">{{ formatDate(p.due_date) }}</td>
                <td class="px-6 py-3 text-center">
                  <Badge :value="p.status">{{ t(`Payment.lang.${p.status}`) }}</Badge>
                </td>
                <td class="px-6 py-3 text-right">
                  <div class="flex items-center justify-end gap-3">
                    <button
                      v-if="p.status !== 'paid'"
                      class="text-xs font-medium text-primary hover:underline whitespace-nowrap"
                      @click="openRecord(p)"
                    >
                      {{ t('Payment.lang.record') }}
                    </button>
                    <button
                      v-if="p.amount_paid > 0"
                      class="text-xs font-medium text-muted-foreground hover:text-foreground whitespace-nowrap flex items-center gap-1 disabled:opacity-40"
                      :disabled="downloadingReceipt === p.id"
                      @click="downloadReceipt(p)"
                    >
                      <svg v-if="downloadingReceipt === p.id" class="animate-spin w-3 h-3" fill="none" viewBox="0 0 24 24">
                        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"/>
                        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
                      </svg>
                      <svg v-else class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                          d="M12 10v6m0 0l-3-3m3 3l3-3M3 17V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>
                      </svg>
                      {{ t('Payment.lang.receipt') }}
                    </button>
                  </div>
                </td>
              </tr>
            </tbody>
          </table>

          <!-- Payments pagination -->
          <div v-if="paymentsLastPage > 1" class="flex items-center justify-between px-6 py-3 border-t border-border">
            <span class="text-xs text-muted-foreground">{{ paymentsTotal }} {{ t('Payment.lang.title').toLowerCase() }}</span>
            <div class="flex gap-1">
              <button
                class="w-8 h-8 flex items-center justify-center rounded text-sm disabled:opacity-30 hover:bg-muted transition-colors"
                :disabled="paymentsPage === 1"
                @click="loadPayments(paymentsPage - 1)"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/>
                </svg>
              </button>
              <span class="w-8 h-8 flex items-center justify-center text-sm font-medium">{{ paymentsPage }}</span>
              <button
                class="w-8 h-8 flex items-center justify-center rounded text-sm disabled:opacity-30 hover:bg-muted transition-colors"
                :disabled="paymentsPage === paymentsLastPage"
                @click="loadPayments(paymentsPage + 1)"
              >
                <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/>
                </svg>
              </button>
            </div>
          </div>
        </div>
      </div>
      <!-- Parents liés -->
      <div class="bg-white rounded-xl border border-border overflow-hidden">
        <div class="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 class="font-semibold text-foreground">{{ t('Parent.lang.parent_users') }}</h2>
          <Button variant="outline" size="sm" @click="openLinkModal">
            <svg class="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
            </svg>
            {{ t('Parent.lang.link_parent') }}
          </Button>
        </div>

        <div v-if="parentsLoading" class="px-6 py-6 text-center text-sm text-muted-foreground">
          {{ t('shared.lang.loading') }}
        </div>
        <div v-else-if="!studentParents.length" class="px-6 py-8 text-center text-sm text-muted-foreground">
          {{ t('Parent.lang.no_parents') }}
        </div>
        <table v-else class="w-full text-sm">
          <thead>
            <tr class="bg-muted/30 border-b border-border">
              <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Parent.lang.parent') }}</th>
              <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Email</th>
              <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Parent.lang.relationship') }}</th>
              <th class="px-6 py-3"></th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="p in studentParents" :key="p.id" class="border-b border-border last:border-0 hover:bg-muted/20">
              <td class="px-6 py-3 font-medium text-foreground">{{ p.name }}</td>
              <td class="px-6 py-3 text-muted-foreground">{{ p.email }}</td>
              <td class="px-6 py-3 text-muted-foreground">{{ p.relationship }}</td>
              <td class="px-6 py-3 text-right">
                <button
                  class="text-xs font-medium text-red-500 hover:underline disabled:opacity-40"
                  :disabled="unlinkingId === p.id"
                  @click="unlinkParent(p.id)"
                >{{ t('Parent.lang.unlink') }}</button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>

    <!-- ── Link parent modal ──────────────────────────────────────────────── -->
    <Modal :show="showLinkModal" :title="t('Parent.lang.link_parent')" @close="showLinkModal = false">
      <div class="space-y-4">
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Parent.lang.parent') }} *</label>
          <select v-model.number="linkForm.user_id"
            class="w-full rounded-md border border-input bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary">
            <option value="">{{ t('shared.lang.select') }}</option>
            <option v-for="u in availableParents" :key="u.id" :value="u.id">
              {{ u.name }} ({{ u.email }})
            </option>
          </select>
        </div>
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Parent.lang.relationship') }}</label>
          <Input v-model="linkForm.relationship" placeholder="père / mère / tuteur…" />
        </div>
        <div v-if="linkError" class="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">
          {{ linkError }}
        </div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-3">
          <Button variant="outline" @click="showLinkModal = false">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="linking" @click="submitLink">{{ t('Parent.lang.add_parent') }}</Button>
        </div>
      </template>
    </Modal>

    <!-- ── Edit student modal ──────────────────────────────────────────────── -->
    <Modal :show="showEditModal" :title="t('Student.lang.edit')" @close="showEditModal = false">
      <form class="space-y-4" @submit.prevent="submitEdit">
        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Student.lang.first_name') }} *</label>
            <Input v-model="editForm.first_name" />
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Student.lang.last_name') }} *</label>
            <Input v-model="editForm.last_name" />
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Student.lang.first_name_ar') }}</label>
            <Input v-model="editForm.first_name_ar" dir="rtl" />
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Student.lang.last_name_ar') }}</label>
            <Input v-model="editForm.last_name_ar" dir="rtl" />
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Student.lang.gender') }} *</label>
            <select v-model="editForm.gender"
              class="w-full rounded-md border border-input bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary">
              <option value="male">{{ t('Student.lang.male') }}</option>
              <option value="female">{{ t('Student.lang.female') }}</option>
            </select>
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Student.lang.date_of_birth') }}</label>
            <Input v-model="editForm.date_of_birth" type="date" />
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Student.lang.national_id') }}</label>
            <Input v-model="editForm.national_id" />
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Student.lang.city') }}</label>
            <Input v-model="editForm.city" />
          </div>
        </div>

        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Student.lang.address') }}</label>
          <Input v-model="editForm.address" />
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Student.lang.parent_name') }}</label>
            <Input v-model="editForm.parent_name" />
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Student.lang.parent_phone') }}</label>
            <Input v-model="editForm.parent_phone" />
          </div>
        </div>

        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Student.lang.parent_email') }}</label>
          <Input v-model="editForm.parent_email" type="email" />
        </div>

        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Student.lang.notes') }}</label>
          <textarea v-model="editForm.notes" rows="2"
            class="w-full rounded-md border border-input bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary resize-none" />
        </div>

        <div v-if="editError" class="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">
          {{ editError }}
        </div>
      </form>

      <template #footer>
        <div class="flex justify-end gap-3">
          <Button variant="outline" @click="showEditModal = false">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="editSaving" @click="submitEdit">{{ t('shared.lang.save') }}</Button>
        </div>
      </template>
    </Modal>

    <!-- ── Enrollment modal ───────────────────────────────────────────────── -->
    <Modal :show="showEnrollModal" :title="t('Student.lang.enroll')" @close="showEnrollModal = false">
      <div class="space-y-4">
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('FeeStructure.lang.academic_year') }} *</label>
          <select v-model.number="selectedYearId"
            class="w-full rounded-md border border-input bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary">
            <option v-if="yearsStore.years.length === 0" disabled value="">{{ t('AcademicYear.lang.none') }}</option>
            <option v-for="y in yearsStore.years" :key="y.id" :value="y.id">
              {{ y.name }}{{ y.is_current ? ' ★' : '' }}
            </option>
          </select>
        </div>
        <div v-if="enrollError" class="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">
          {{ enrollError }}
        </div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-3">
          <Button variant="outline" @click="showEnrollModal = false">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="enrolling" @click="submitEnroll">{{ t('Student.lang.enroll') }}</Button>
        </div>
      </template>
    </Modal>

    <!-- ── Create payment modal ───────────────────────────────────────────── -->
    <Modal :show="showCreatePayment" :title="t('Payment.lang.add')" @close="closeCreatePayment">
      <div class="space-y-4">
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Payment.lang.fee_structure') }}</label>
          <select v-model.number="createPayForm.fee_structure_id" @change="onFeeStructureChange"
            class="w-full rounded-md border border-input bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary">
            <option value="">{{ t('Payment.lang.no_fee_structure') }}</option>
            <option v-for="fs in feesStore.structures" :key="fs.id" :value="fs.id">
              {{ fs.name }} — {{ formatTND(fs.amount) }}
            </option>
          </select>
        </div>
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Payment.lang.label') }} *</label>
          <Input v-model="createPayForm.label" />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Payment.lang.amount_due') }} *</label>
            <Input v-model="createPayForm.amount_due" type="number" step="0.001" min="0" />
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Payment.lang.due_date') }} *</label>
            <Input v-model="createPayForm.due_date" type="date" />
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Payment.lang.amount_paid') }}</label>
            <Input v-model="createPayForm.amount_paid" type="number" step="0.001" min="0" placeholder="0" />
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Payment.lang.method') }}</label>
            <select v-model="createPayForm.payment_method"
              class="w-full rounded-md border border-input bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary">
              <option value="cash">{{ t('Payment.lang.cash') }}</option>
              <option value="bank_transfer">{{ t('Payment.lang.bank_transfer') }}</option>
              <option value="cheque">{{ t('Payment.lang.cheque') }}</option>
              <option value="online">{{ t('Payment.lang.online') }}</option>
            </select>
          </div>
        </div>
        <div v-if="createPayError" class="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">
          {{ createPayError }}
        </div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-3">
          <Button variant="outline" @click="closeCreatePayment">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="creatingPayment" @click="submitCreatePayment">{{ t('shared.lang.save') }}</Button>
        </div>
      </template>
    </Modal>

    <!-- ── Record payment modal ───────────────────────────────────────────── -->
    <Modal :show="showRecordModal" :title="t('Payment.lang.record')" @close="showRecordModal = false">
      <div v-if="selectedPayment" class="space-y-4">
        <div class="bg-muted/40 rounded-lg p-4 space-y-1 text-sm">
          <div class="flex justify-between">
            <span class="text-muted-foreground">{{ t('Payment.lang.label') }}</span>
            <span class="font-medium">{{ selectedPayment.label }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-muted-foreground">{{ t('Payment.lang.remaining') }}</span>
            <span class="font-semibold text-destructive">
              {{ formatTND(selectedPayment.amount_due - selectedPayment.amount_paid) }}
            </span>
          </div>
        </div>
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Payment.lang.amount_paid') }} *</label>
          <Input v-model="recordForm.amount_paid" type="number" step="0.001" min="0" />
        </div>
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Payment.lang.method') }}</label>
          <select v-model="recordForm.payment_method"
            class="w-full rounded-md border border-input bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary">
            <option value="cash">{{ t('Payment.lang.cash') }}</option>
            <option value="bank_transfer">{{ t('Payment.lang.bank_transfer') }}</option>
            <option value="cheque">{{ t('Payment.lang.cheque') }}</option>
            <option value="online">{{ t('Payment.lang.online') }}</option>
          </select>
        </div>
        <div v-if="recordError" class="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">
          {{ recordError }}
        </div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-3">
          <Button variant="outline" @click="showRecordModal = false">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="recordSaving" @click="submitRecord">{{ t('shared.lang.save') }}</Button>
        </div>
      </template>
    </Modal>

  </div>
</template>
