<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useFeeStructuresStore, type FeeStructure } from '@/stores/feeStructures'
import { useAcademicYearsStore } from '@/stores/academicYears'
import { useToast } from '@/composables/useToast'
import ApiService from '@/core/services/ApiService'
import Modal      from '@/components/ui/Modal.vue'
import Button     from '@/components/ui/Button.vue'
import Input      from '@/components/ui/Input.vue'
import Pagination from '@/components/ui/Pagination.vue'
import { formatTND } from '@/lib/utils'

const { t } = useI18n()
const store      = useFeeStructuresStore()
const yearsStore = useAcademicYearsStore()
const toast      = useToast()

// ── Bulk generate modal ───────────────────────────────────────────────────────
const showBulkModal  = ref(false)
const bulkTarget     = ref<FeeStructure | null>(null)
const bulkDueDate    = ref('')
const bulkGenerating = ref(false)
const bulkError      = ref('')

function openBulk(s: FeeStructure) {
  bulkTarget.value  = s
  bulkDueDate.value = ''
  bulkError.value   = ''
  showBulkModal.value = true
}

function closeBulk() {
  showBulkModal.value = false
  bulkTarget.value    = null
}

async function submitBulk() {
  if (!bulkDueDate.value) { bulkError.value = t('shared.lang.error'); return }
  bulkGenerating.value = true
  bulkError.value      = ''
  try {
    const { data } = await ApiService.post('/payments/bulk', {
      fee_structure_id: bulkTarget.value!.id,
      due_date:         bulkDueDate.value,
    })
    const count = data.data?.created ?? 0
    closeBulk()
    toast.success(`${count} ${t('FeeStructure.lang.payments_generated')}`)
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    bulkError.value = err.response?.data?.message ?? t('shared.lang.error')
  } finally {
    bulkGenerating.value = false
  }
}

function onPage(page: number) {
  store.fetchAll(page)
}

// ── Edit fee structure ────────────────────────────────────────────────────────
const showEditModal = ref(false)
const editSaving    = ref(false)
const editError     = ref('')
const editTarget    = ref<FeeStructure | null>(null)
const editForm      = ref({ name: '', name_ar: '', amount: 0, frequency: 'monthly' as FeeStructure['frequency'], academic_year_id: 0, due_day: null as number | null, is_active: true })

function openEdit(s: FeeStructure) {
  editTarget.value    = s
  editForm.value      = { name: s.name, name_ar: s.name_ar ?? '', amount: s.amount, frequency: s.frequency, academic_year_id: s.academic_year_id, due_day: s.due_day, is_active: s.is_active }
  editError.value     = ''
  showEditModal.value = true
}

function closeEdit() {
  showEditModal.value = false
  editTarget.value    = null
}

async function submitEdit() {
  if (!editTarget.value) return
  editSaving.value = true
  editError.value  = ''
  try {
    await store.update(editTarget.value.id, { ...editForm.value })
    closeEdit()
    toast.success(t('FeeStructure.lang.structure_updated'))
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    editError.value = err.response?.data?.message ?? t('shared.lang.error')
  } finally {
    editSaving.value = false
  }
}

// ── Delete fee structure ──────────────────────────────────────────────────────
const deletingId = ref<number | null>(null)

async function deleteFeeStructure(id: number) {
  if (!confirm(t('FeeStructure.lang.confirm_delete'))) return
  deletingId.value = id
  try {
    await store.remove(id)
    toast.success(t('FeeStructure.lang.structure_deleted'))
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    deletingId.value = null
  }
}

// ── Add fee structure ─────────────────────────────────────────────────────────
const showAddModal = ref(false)
const saving       = ref(false)
const addError     = ref('')

const defaultForm = () => ({
  name: '',
  name_ar: '',
  amount: 0,
  frequency: 'monthly' as const,
  academic_year_id: yearsStore.years.find(y => y.is_current)?.id ?? yearsStore.years[0]?.id ?? '',
  due_day: null as number | null,
  description: '',
  is_active: true,
})

const form = ref(defaultForm())

function closeAdd() {
  showAddModal.value = false
  addError.value     = ''
  form.value         = defaultForm()
}

async function submitAdd() {
  saving.value   = true
  addError.value = ''
  try {
    const payload: Record<string, unknown> = {
      name:             form.value.name,
      amount:           form.value.amount,
      frequency:        form.value.frequency,
      academic_year_id: form.value.academic_year_id,
      is_active:        form.value.is_active,
    }
    if (form.value.name_ar)     payload.name_ar     = form.value.name_ar
    if (form.value.due_day)     payload.due_day      = form.value.due_day
    if (form.value.description) payload.description  = form.value.description

    await store.create(payload)
    closeAdd()
    toast.success(t('FeeStructure.lang.structure_added'))
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    addError.value = err.response?.data?.message ?? t('shared.lang.error')
  } finally {
    saving.value = false
  }
}

onMounted(async () => {
  await Promise.allSettled([store.fetchAll(1), yearsStore.fetchAll()])
  if (!form.value.academic_year_id && yearsStore.years.length) {
    form.value.academic_year_id = yearsStore.years.find(y => y.is_current)?.id ?? yearsStore.years[0].id
  }
})
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-2xl font-bold text-foreground">{{ t('FeeStructure.lang.title') }}</h1>
      <Button @click="showAddModal = true">
        <svg class="h-4 w-4 mr-1.5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4" />
        </svg>
        {{ t('FeeStructure.lang.add') }}
      </Button>
    </div>

    <div v-if="store.loading" class="text-center py-12 text-muted-foreground">
      {{ t('shared.lang.loading') }}
    </div>

    <div v-else-if="store.structures.length === 0" class="rounded-xl border border-dashed border-border p-12 text-center">
      <svg class="mx-auto h-10 w-10 text-muted-foreground/40 mb-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"
          d="M9 7h6m0 10v-3m-3 3h.01M9 17h.01M9 11h.01M12 11h.01M15 11h.01M4 19h16a2 2 0 002-2V7a2 2 0 00-2-2H4a2 2 0 00-2 2v10a2 2 0 002 2z" />
      </svg>
      <p class="text-muted-foreground">{{ t('FeeStructure.lang.no_structures') }}</p>
    </div>

    <div v-else class="overflow-hidden rounded-xl border border-border bg-white shadow-sm">
      <table class="min-w-full divide-y divide-border">
        <thead class="bg-muted/30">
          <tr>
            <th class="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {{ t('FeeStructure.lang.name') }}
            </th>
            <th class="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {{ t('FeeStructure.lang.amount') }}
            </th>
            <th class="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {{ t('FeeStructure.lang.frequency') }}
            </th>
            <th class="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {{ t('FeeStructure.lang.academic_year') }}
            </th>
            <th class="px-6 py-3 text-left text-xs font-medium uppercase tracking-wider text-muted-foreground">
              {{ t('FeeStructure.lang.is_active') }}
            </th>
            <th class="px-6 py-3"></th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border bg-white">
          <tr v-for="s in store.structures" :key="s.id" class="hover:bg-muted/20 transition-colors">
            <td class="px-6 py-4">
              <div class="font-medium text-foreground">{{ s.name }}</div>
              <div v-if="s.name_ar" class="text-xs text-muted-foreground mt-0.5 font-arabic">{{ s.name_ar }}</div>
            </td>
            <td class="px-6 py-4 text-foreground font-mono">
              {{ formatTND(s.amount) }}
            </td>
            <td class="px-6 py-4">
              <span class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium bg-primary/10 text-primary">
                {{ t(`FeeStructure.lang.${s.frequency}`) }}
              </span>
            </td>
            <td class="px-6 py-4 text-muted-foreground text-sm">
              {{ s.academic_year?.name ?? '—' }}
            </td>
            <td class="px-6 py-4">
              <span
                :class="s.is_active ? 'bg-green-50 text-green-700' : 'bg-muted text-muted-foreground'"
                class="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium"
              >
                {{ s.is_active ? t('shared.lang.yes') : t('shared.lang.no') }}
              </span>
            </td>
            <td class="px-6 py-4 text-right">
              <div class="flex items-center justify-end gap-3">
                <button class="text-xs font-medium text-primary hover:underline whitespace-nowrap" @click="openBulk(s)">
                  {{ t('FeeStructure.lang.generate') }}
                </button>
                <button class="text-xs font-medium text-muted-foreground hover:text-foreground whitespace-nowrap" @click="openEdit(s)">
                  {{ t('shared.lang.edit') }}
                </button>
                <button
                  class="text-xs font-medium text-destructive hover:underline whitespace-nowrap disabled:opacity-40"
                  :disabled="deletingId === s.id"
                  @click="deleteFeeStructure(s.id)"
                >
                  {{ deletingId === s.id ? '…' : t('shared.lang.delete') }}
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
      <Pagination
        v-if="!store.loading"
        :current-page="store.currentPage"
        :last-page="store.lastPage"
        :total="store.total"
        @change="onPage"
      />
    </div>

    <!-- Edit modal -->
    <Modal :show="showEditModal" :title="t('shared.lang.edit')" @close="closeEdit">
      <div class="space-y-4">
        <div class="grid grid-cols-2 gap-4">
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('FeeStructure.lang.name') }} *</label>
            <Input v-model="editForm.name" />
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('FeeStructure.lang.name_ar') }}</label>
            <Input v-model="editForm.name_ar" dir="rtl" />
          </div>
        </div>
        <div class="grid grid-cols-2 gap-4">
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('FeeStructure.lang.amount') }} *</label>
            <Input v-model.number="editForm.amount" type="number" min="0" step="0.001" />
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('FeeStructure.lang.frequency') }}</label>
            <select v-model="editForm.frequency" class="w-full rounded-md border border-input bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary">
              <option value="monthly">{{ t('FeeStructure.lang.monthly') }}</option>
              <option value="quarterly">{{ t('FeeStructure.lang.quarterly') }}</option>
              <option value="yearly">{{ t('FeeStructure.lang.yearly') }}</option>
              <option value="one_time">{{ t('FeeStructure.lang.one_time') }}</option>
            </select>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-4">
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('FeeStructure.lang.academic_year') }}</label>
            <select v-model.number="editForm.academic_year_id" class="w-full rounded-md border border-input bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary">
              <option v-for="y in yearsStore.years" :key="y.id" :value="y.id">{{ y.name }}</option>
            </select>
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('FeeStructure.lang.due_day') }}</label>
            <Input v-model.number="editForm.due_day" type="number" min="1" max="28" />
          </div>
        </div>
        <div class="flex items-center gap-2">
          <input id="edit_is_active" v-model="editForm.is_active" type="checkbox" class="rounded border-input text-primary" />
          <label for="edit_is_active" class="text-sm font-medium text-foreground">{{ t('FeeStructure.lang.is_active') }}</label>
        </div>
        <div v-if="editError" class="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{{ editError }}</div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-3">
          <Button variant="outline" type="button" @click="closeEdit">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="editSaving" @click="submitEdit">{{ t('shared.lang.save') }}</Button>
        </div>
      </template>
    </Modal>

    <!-- Bulk generate modal -->
    <Modal :show="showBulkModal" :title="t('FeeStructure.lang.generate')" @close="closeBulk">
      <div class="space-y-4">
        <div v-if="bulkTarget" class="bg-muted/40 rounded-lg p-3 text-sm space-y-1">
          <div class="flex justify-between">
            <span class="text-muted-foreground">{{ t('FeeStructure.lang.name') }}</span>
            <span class="font-medium">{{ bulkTarget.name }}</span>
          </div>
          <div class="flex justify-between">
            <span class="text-muted-foreground">{{ t('FeeStructure.lang.amount') }}</span>
            <span class="font-medium">{{ formatTND(bulkTarget.amount) }}</span>
          </div>
        </div>
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Payment.lang.due_date') }} *</label>
          <Input v-model="bulkDueDate" type="date" />
        </div>
        <p class="text-xs text-muted-foreground">{{ t('FeeStructure.lang.generate_hint') }}</p>
        <div v-if="bulkError" class="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">
          {{ bulkError }}
        </div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-3">
          <Button variant="outline" type="button" @click="closeBulk">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="bulkGenerating" @click="submitBulk">{{ t('FeeStructure.lang.generate') }}</Button>
        </div>
      </template>
    </Modal>

    <!-- Add modal -->
    <Modal :show="showAddModal" :title="t('FeeStructure.lang.add')" @close="closeAdd">
      <form @submit.prevent="submitAdd" class="space-y-4">
        <div class="grid grid-cols-2 gap-4">
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('FeeStructure.lang.name') }} *</label>
            <Input v-model="form.name" required />
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('FeeStructure.lang.name_ar') }}</label>
            <Input v-model="form.name_ar" dir="rtl" />
          </div>
        </div>

        <div class="grid grid-cols-2 gap-4">
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('FeeStructure.lang.amount') }} *</label>
            <Input v-model.number="form.amount" type="number" min="0" step="0.001" required />
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('FeeStructure.lang.frequency') }} *</label>
            <select v-model="form.frequency" required class="w-full rounded-md border border-input bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary">
              <option value="monthly">{{ t('FeeStructure.lang.monthly') }}</option>
              <option value="quarterly">{{ t('FeeStructure.lang.quarterly') }}</option>
              <option value="yearly">{{ t('FeeStructure.lang.yearly') }}</option>
              <option value="one_time">{{ t('FeeStructure.lang.one_time') }}</option>
            </select>
          </div>
        </div>

        <div class="grid grid-cols-2 gap-4">
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('FeeStructure.lang.academic_year') }} *</label>
            <select v-model.number="form.academic_year_id" required class="w-full rounded-md border border-input bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary">
              <option v-if="yearsStore.years.length === 0" disabled value="">{{ t('AcademicYear.lang.none') }}</option>
              <option v-for="y in yearsStore.years" :key="y.id" :value="y.id">{{ y.name }}</option>
            </select>
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">
              {{ t('FeeStructure.lang.due_day') }}
              <span class="text-xs text-muted-foreground ml-1">({{ t('FeeStructure.lang.due_day_hint') }})</span>
            </label>
            <Input v-model.number="form.due_day" type="number" min="1" max="28" />
          </div>
        </div>

        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('FeeStructure.lang.description') }}</label>
          <textarea
            v-model="form.description"
            rows="2"
            class="w-full rounded-md border border-input bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary"
          />
        </div>

        <div class="flex items-center gap-2">
          <input id="is_active" v-model="form.is_active" type="checkbox" class="rounded border-input text-primary" />
          <label for="is_active" class="text-sm font-medium text-foreground">{{ t('FeeStructure.lang.is_active') }}</label>
        </div>

        <div v-if="addError" class="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{{ addError }}</div>
      </form>

      <template #footer>
        <div class="flex justify-end gap-3">
          <Button variant="outline" type="button" @click="closeAdd">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="saving" @click="submitAdd">{{ t('shared.lang.save') }}</Button>
        </div>
      </template>
    </Modal>
  </div>
</template>
