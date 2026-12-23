<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { usePaymentsStore, type Payment } from '@/stores/payments'
import { useStudentsStore } from '@/stores/students'
import { useFeeStructuresStore } from '@/stores/feeStructures'
import { useAcademicYearsStore } from '@/stores/academicYears'
import { useToast } from '@/composables/useToast'
import ApiService from '@/core/services/ApiService'
import Modal      from '@/components/ui/Modal.vue'
import Button     from '@/components/ui/Button.vue'
import Input      from '@/components/ui/Input.vue'
import Badge      from '@/components/ui/Badge.vue'
import Pagination from '@/components/ui/Pagination.vue'
import { formatTND, formatDate } from '@/lib/utils'

const { t } = useI18n()
const store         = usePaymentsStore()
const studentsStore = useStudentsStore()
const feesStore     = useFeeStructuresStore()
const yearsStore    = useAcademicYearsStore()
const toast         = useToast()

// ── Status filter + search + pagination ──────────────────────────────────────
const activeStatus  = ref('')
const studentSearch = ref('')
const statuses = ['', 'pending', 'partial', 'paid', 'overdue'] as const

function buildParams() {
  const p: Record<string, string> = {}
  if (activeStatus.value)  p.status = activeStatus.value
  if (studentSearch.value) p.student_name = studentSearch.value
  return p
}

function setStatus(s: string) {
  activeStatus.value = s
  store.fetchAll(buildParams(), 1)
}

let searchTimer: ReturnType<typeof setTimeout>
function onSearchInput() {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => store.fetchAll(buildParams(), 1), 350)
}

function onPage(page: number) {
  store.fetchAll(buildParams(), page)
}

// ── Create payment modal ─────────────────────────────────────────────────────
const showCreateModal = ref(false)
const creating        = ref(false)
const createError     = ref('')

const createForm = ref({
  student_id:       '' as number | '',
  fee_structure_id: '' as number | '',
  label:            '',
  amount_due:       '',
  due_date:         '',
  amount_paid:      '',
  payment_method:   'cash',
})

function onFeeStructureChange() {
  const id = createForm.value.fee_structure_id
  if (!id) return
  const fs = feesStore.structures.find(s => s.id === id)
  if (!fs) return
  createForm.value.label      = fs.name
  createForm.value.amount_due = String(fs.amount)
}

function closeCreate() {
  showCreateModal.value = false
  createError.value     = ''
  createForm.value = {
    student_id: '', fee_structure_id: '', label: '',
    amount_due: '', due_date: '', amount_paid: '', payment_method: 'cash',
  }
}

async function submitCreate() {
  if (!createForm.value.student_id || !createForm.value.label || !createForm.value.amount_due || !createForm.value.due_date) {
    createError.value = t('shared.lang.error')
    return
  }

  creating.value    = true
  createError.value = ''
  try {
    const payload: Record<string, unknown> = {
      student_id: createForm.value.student_id,
      label:      createForm.value.label,
      amount_due: Number(createForm.value.amount_due),
      due_date:   createForm.value.due_date,
    }
    if (createForm.value.fee_structure_id) payload.fee_structure_id = createForm.value.fee_structure_id
    if (createForm.value.amount_paid) {
      payload.amount_paid    = Number(createForm.value.amount_paid)
      payload.payment_method = createForm.value.payment_method
    }
    await store.create(payload)
    closeCreate()
    toast.success(t('Payment.lang.payment_created'))
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    createError.value = err.response?.data?.message ?? t('shared.lang.error')
  } finally {
    creating.value = false
  }
}

// ── Record payment modal ─────────────────────────────────────────────────────
const showRecordModal    = ref(false)
const selectedPayment    = ref<Payment | null>(null)
const saving             = ref(false)
const formError          = ref('')
const recordForm = ref({ amount_paid: '', payment_method: 'cash' })

function openRecord(p: Payment) {
  selectedPayment.value = p
  const remaining = p.amount_due - p.amount_paid
  recordForm.value = { amount_paid: remaining > 0 ? String(remaining) : '', payment_method: 'cash' }
  formError.value = ''
  showRecordModal.value = true
}

async function submitRecord() {
  const amount = parseFloat(recordForm.value.amount_paid)
  if (!amount || amount <= 0) { formError.value = t('shared.lang.error'); return }
  saving.value    = true
  formError.value = ''
  try {
    await store.record(selectedPayment.value!.id, {
      amount_paid:    amount,
      payment_method: recordForm.value.payment_method,
    })
    showRecordModal.value = false
    toast.success(t('Payment.lang.payment_recorded'))
  } catch {
    formError.value = t('shared.lang.error')
  } finally {
    saving.value = false
  }
}

// ── Export ───────────────────────────────────────────────────────────────────
const exporting = ref(false)
async function handleExport() {
  exporting.value = true
  try {
    await store.exportXlsx(activeStatus.value ? { status: activeStatus.value } : {})
  } finally {
    exporting.value = false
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
    setTimeout(() => URL.revokeObjectURL(url), 100)
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    downloadingReceipt.value = null
  }
}

// ── Delete payment ────────────────────────────────────────────────────────────
const deletingPayment = ref<number | null>(null)
async function deletePayment(p: Payment) {
  if (!confirm(t('Payment.lang.confirm_delete'))) return
  deletingPayment.value = p.id
  try {
    await store.remove(p.id)
    toast.success(t('Payment.lang.payment_deleted'))
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    deletingPayment.value = null
  }
}

onMounted(async () => {
  await Promise.allSettled([
    store.fetchAll(),
    studentsStore.fetchAll(),
    feesStore.fetchAll(),
    yearsStore.fetchAll(),
  ])
})
</script>

<template>
  <div class="space-y-4">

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
          {{ s ? t(`Payment.lang.${s}`) : t('Payment.lang.filter_all') }}
        </button>
      </div>

      <!-- Student search -->
      <Input
        v-model="studentSearch"
        :placeholder="t('Payment.lang.search_student')"
        class="w-48"
        @input="onSearchInput"
      />

      <div class="flex-1" />

      <Button variant="outline" :loading="exporting" @click="handleExport">
        <svg class="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
            d="M12 10v6m0 0l-3-3m3 3l3-3M3 17V7a2 2 0 012-2h6l2 2h6a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2z"/>
        </svg>
        {{ t('Payment.lang.export') }}
      </Button>

      <Button @click="showCreateModal = true">
        <svg class="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
        </svg>
        {{ t('Payment.lang.add') }}
      </Button>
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

      <div v-else-if="store.payments.length === 0" class="text-center py-12 text-muted-foreground text-sm">
        {{ t('Payment.lang.no_payments') }}
      </div>

      <div v-else class="overflow-x-auto">
        <table class="w-full text-sm">
          <thead>
            <tr class="border-b border-border bg-muted/30">
              <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Payment.lang.student') }}</th>
              <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Payment.lang.label') }}</th>
              <th class="text-right px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Payment.lang.amount_due') }}</th>
              <th class="text-right px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Payment.lang.amount_paid') }}</th>
              <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Payment.lang.due_date') }}</th>
              <th class="px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Payment.lang.status') }}</th>
              <th class="px-6 py-3"></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="p in store.payments"
              :key="p.id"
              class="border-b border-border last:border-0 hover:bg-muted/20 transition-colors"
            >
              <td class="px-6 py-3 font-medium text-foreground whitespace-nowrap">
                {{ p.student ? `${p.student.first_name} ${p.student.last_name}` : '—' }}
              </td>
              <td class="px-6 py-3 text-muted-foreground">{{ p.label }}</td>
              <td class="px-6 py-3 text-right font-medium">{{ formatTND(p.amount_due) }}</td>
              <td class="px-6 py-3 text-right text-primary font-medium">{{ formatTND(p.amount_paid) }}</td>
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
                  <button
                    class="text-xs font-medium text-destructive hover:underline whitespace-nowrap disabled:opacity-40"
                    :disabled="deletingPayment === p.id"
                    @click="deletePayment(p)"
                  >
                    {{ deletingPayment === p.id ? '…' : t('shared.lang.delete') }}
                  </button>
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

    <!-- Create payment modal -->
    <Modal :show="showCreateModal" :title="t('Payment.lang.add')" @close="closeCreate">
      <div class="space-y-4">
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Payment.lang.student') }} *</label>
          <select
            v-model.number="createForm.student_id"
            class="w-full rounded-md border border-input bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="">{{ t('shared.lang.select') }}</option>
            <option v-for="s in studentsStore.students" :key="s.id" :value="s.id">
              {{ s.first_name }} {{ s.last_name }}
            </option>
          </select>
        </div>

        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Payment.lang.fee_structure') }}</label>
          <select
            v-model.number="createForm.fee_structure_id"
            @change="onFeeStructureChange"
            class="w-full rounded-md border border-input bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="">{{ t('Payment.lang.no_fee_structure') }}</option>
            <option v-for="fs in feesStore.structures" :key="fs.id" :value="fs.id">
              {{ fs.name }} — {{ formatTND(fs.amount) }}
            </option>
          </select>
        </div>

        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Payment.lang.label') }} *</label>
          <Input v-model="createForm.label" :placeholder="t('Payment.lang.label')" />
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Payment.lang.amount_due') }} *</label>
            <Input v-model="createForm.amount_due" type="number" step="0.001" min="0" />
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Payment.lang.due_date') }} *</label>
            <Input v-model="createForm.due_date" type="date" />
          </div>
        </div>

        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Payment.lang.amount_paid') }}</label>
            <Input v-model="createForm.amount_paid" type="number" step="0.001" min="0" placeholder="0" />
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Payment.lang.method') }}</label>
            <select
              v-model="createForm.payment_method"
              class="w-full rounded-md border border-input bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary"
            >
              <option value="cash">{{ t('Payment.lang.cash') }}</option>
              <option value="bank_transfer">{{ t('Payment.lang.bank_transfer') }}</option>
              <option value="cheque">{{ t('Payment.lang.cheque') }}</option>
              <option value="online">{{ t('Payment.lang.online') }}</option>
            </select>
          </div>
        </div>

        <div v-if="createError" class="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">
          {{ createError }}
        </div>
      </div>

      <template #footer>
        <div class="flex justify-end gap-3">
          <Button variant="outline" @click="closeCreate">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="creating" @click="submitCreate">{{ t('shared.lang.save') }}</Button>
        </div>
      </template>
    </Modal>

    <!-- Record payment modal -->
    <Modal
      :show="showRecordModal"
      :title="t('Payment.lang.record')"
      @close="showRecordModal = false"
    >
      <div v-if="selectedPayment" class="space-y-4">
        <div class="bg-muted/40 rounded-lg p-4 space-y-1 text-sm">
          <div class="flex justify-between">
            <span class="text-muted-foreground">{{ t('Payment.lang.student') }}</span>
            <span class="font-medium">
              {{ selectedPayment.student
                ? `${selectedPayment.student.first_name} ${selectedPayment.student.last_name}`
                : '—' }}
            </span>
          </div>
          <div class="flex justify-between">
            <span class="text-muted-foreground">{{ t('Payment.lang.amount_due') }}</span>
            <span class="font-medium">{{ formatTND(selectedPayment.amount_due) }}</span>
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
          <Input
            v-model="recordForm.amount_paid"
            type="number"
            step="0.001"
            min="0"
            :placeholder="t('Payment.lang.amount_paid')"
          />
        </div>

        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Payment.lang.method') }}</label>
          <select
            v-model="recordForm.payment_method"
            class="w-full rounded-md border border-input bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="cash">{{ t('Payment.lang.cash') }}</option>
            <option value="bank_transfer">{{ t('Payment.lang.bank_transfer') }}</option>
            <option value="cheque">{{ t('Payment.lang.cheque') }}</option>
            <option value="online">{{ t('Payment.lang.online') }}</option>
          </select>
        </div>

        <div v-if="formError" class="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">
          {{ formError }}
        </div>
      </div>

      <template #footer>
        <div class="flex justify-end gap-3">
          <Button variant="outline" @click="showRecordModal = false">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="saving" @click="submitRecord">{{ t('shared.lang.save') }}</Button>
        </div>
      </template>
    </Modal>

  </div>
</template>
