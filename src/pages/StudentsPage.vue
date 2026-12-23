<script setup lang="ts">
import { ref, watch, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useStudentsStore, type Student } from '@/stores/students'
import { useAcademicYearsStore } from '@/stores/academicYears'
import { useToast } from '@/composables/useToast'
import Modal      from '@/components/ui/Modal.vue'
import Button     from '@/components/ui/Button.vue'
import Input      from '@/components/ui/Input.vue'
import Badge      from '@/components/ui/Badge.vue'
import Pagination from '@/components/ui/Pagination.vue'

const { t }    = useI18n()
const router     = useRouter()
const store      = useStudentsStore()
const yearsStore = useAcademicYearsStore()
const toast      = useToast()

// ── Search + pagination ──────────────────────────────────────────────────────
const search = ref('')
const activeSearch = ref<Record<string, string>>({})
let searchTimer: ReturnType<typeof setTimeout>

watch(search, (val) => {
  clearTimeout(searchTimer)
  searchTimer = setTimeout(() => {
    activeSearch.value = val ? { search: val } : {}
    store.fetchAll(activeSearch.value, 1)
  }, 350)
})

function onPage(page: number) {
  store.fetchAll(activeSearch.value, page)
}

// ── Add student modal ────────────────────────────────────────────────────────
const showAddModal  = ref(false)
const saving        = ref(false)
const addError      = ref('')
const addForm = ref({
  first_name:   '',
  last_name:    '',
  gender:       'male' as 'male' | 'female',
  parent_name:  '',
  parent_phone: '',
})

function openAdd() {
  addForm.value   = { first_name: '', last_name: '', gender: 'male', parent_name: '', parent_phone: '' }
  addError.value  = ''
  showAddModal.value = true
}

async function submitAdd() {
  if (!addForm.value.first_name.trim() || !addForm.value.last_name.trim()) {
    addError.value = t('shared.lang.error')
    return
  }
  saving.value   = true
  addError.value = ''
  try {
    await store.create({ ...addForm.value })
    showAddModal.value = false
    toast.success(t('Student.lang.student_added'))
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    addError.value = err.response?.data?.message ?? t('shared.lang.error')
  } finally {
    saving.value = false
  }
}

// ── Enrollment modal ─────────────────────────────────────────────────────────
const showEnrollModal   = ref(false)
const enrollingStudent  = ref<Student | null>(null)
const enrolling         = ref(false)
const enrollError       = ref('')
const selectedYearId    = ref<number | ''>('')

function openEnroll(student: Student) {
  enrollingStudent.value = student
  enrollError.value      = ''
  selectedYearId.value   = yearsStore.years.find(y => y.is_current)?.id ?? yearsStore.years[0]?.id ?? ''
  showEnrollModal.value  = true
}

async function submitEnroll() {
  if (!selectedYearId.value) { enrollError.value = t('shared.lang.error'); return }
  enrolling.value    = true
  enrollError.value  = ''
  try {
    await store.enroll(enrollingStudent.value!.id, Number(selectedYearId.value))
    showEnrollModal.value = false
    toast.success(t('Student.lang.enroll') + ' ✓')
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }
    const msg = err.response?.data?.message ?? ''
    enrollError.value = msg.includes('already_enrolled') || msg.includes('already enrolled')
      ? t('Student.lang.already_enrolled')
      : msg || t('shared.lang.error')
  } finally {
    enrolling.value = false
  }
}

// ── Delete student ────────────────────────────────────────────────────────────
const deletingId = ref<number | null>(null)

async function deleteStudent(id: number) {
  if (!confirm(t('Student.lang.confirm_delete'))) return
  deletingId.value = id
  try {
    await store.remove(id)
    toast.success(t('Student.lang.student_deleted'))
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    deletingId.value = null
  }
}

onMounted(async () => {
  await Promise.all([store.fetchAll(), yearsStore.fetchAll()])
})
</script>

<template>
  <div class="space-y-4">

    <!-- Toolbar -->
    <div class="flex items-center gap-3">
      <Input
        v-model="search"
        :placeholder="t('Student.lang.search')"
        class="max-w-xs"
      />
      <div class="flex-1" />
      <Button @click="openAdd">
        <svg class="w-4 h-4 mr-1.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M12 4v16m8-8H4"/>
        </svg>
        {{ t('Student.lang.add') }}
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

      <div v-else-if="store.students.length === 0" class="text-center py-12 text-muted-foreground text-sm">
        {{ t('Student.lang.no_students') }}
      </div>

      <table v-else class="w-full text-sm">
        <thead>
          <tr class="border-b border-border bg-muted/30">
            <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Student.lang.first_name') }}</th>
            <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Student.lang.last_name') }}</th>
            <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Student.lang.gender') }}</th>
            <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Student.lang.parent_name') }}</th>
            <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Student.lang.parent_phone') }}</th>
            <th class="px-6 py-3"></th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="s in store.students"
            :key="s.id"
            class="border-b border-border last:border-0 hover:bg-muted/20 transition-colors cursor-pointer"
            @click="router.push({ name: 'student-detail', params: { id: s.id } })"
          >
            <td class="px-6 py-3 font-medium text-foreground">{{ s.first_name }}</td>
            <td class="px-6 py-3 text-foreground">{{ s.last_name }}</td>
            <td class="px-6 py-3">
              <Badge :value="s.gender">{{ t(`Student.lang.${s.gender}`) }}</Badge>
            </td>
            <td class="px-6 py-3 text-muted-foreground">{{ s.parent_name ?? '—' }}</td>
            <td class="px-6 py-3 text-muted-foreground">{{ s.parent_phone ?? '—' }}</td>
            <td class="px-6 py-3 text-right" @click.stop>
              <div class="flex items-center justify-end gap-3">
                <button class="text-xs font-medium text-primary hover:underline whitespace-nowrap" @click="openEnroll(s)">
                  {{ t('Student.lang.enroll') }}
                </button>
                <button
                  class="text-xs font-medium text-destructive hover:underline whitespace-nowrap disabled:opacity-40"
                  :disabled="deletingId === s.id"
                  @click="deleteStudent(s.id)"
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

    <!-- Add student modal -->
    <Modal :show="showAddModal" :title="t('Student.lang.add')" @close="showAddModal = false">
      <form class="space-y-4" @submit.prevent="submitAdd">

        <div class="grid grid-cols-2 gap-3">
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Student.lang.first_name') }} *</label>
            <Input v-model="addForm.first_name" :placeholder="t('Student.lang.first_name')" />
          </div>
          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Student.lang.last_name') }} *</label>
            <Input v-model="addForm.last_name" :placeholder="t('Student.lang.last_name')" />
          </div>
        </div>

        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Student.lang.gender') }} *</label>
          <select
            v-model="addForm.gender"
            class="w-full rounded-md border border-input bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary"
          >
            <option value="male">{{ t('Student.lang.male') }}</option>
            <option value="female">{{ t('Student.lang.female') }}</option>
          </select>
        </div>

        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Student.lang.parent_name') }}</label>
          <Input v-model="addForm.parent_name" :placeholder="t('Student.lang.parent_name')" />
        </div>

        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Student.lang.parent_phone') }}</label>
          <Input v-model="addForm.parent_phone" :placeholder="t('Student.lang.parent_phone')" />
        </div>

        <div v-if="addError" class="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">
          {{ addError }}
        </div>
      </form>

      <template #footer>
        <div class="flex justify-end gap-3">
          <Button variant="outline" type="button" @click="showAddModal = false">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="saving" @click="submitAdd">{{ t('shared.lang.save') }}</Button>
        </div>
      </template>
    </Modal>

    <!-- Enrollment modal -->
    <Modal :show="showEnrollModal" :title="t('Student.lang.enroll')" @close="showEnrollModal = false">
      <div class="space-y-4">
        <p v-if="enrollingStudent" class="text-sm text-muted-foreground">
          {{ enrollingStudent.first_name }} {{ enrollingStudent.last_name }}
        </p>

        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('FeeStructure.lang.academic_year') }} *</label>
          <select
            v-model.number="selectedYearId"
            class="w-full rounded-md border border-input bg-white px-3 py-2 text-sm shadow-sm focus:outline-none focus:ring-1 focus:ring-primary"
          >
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

  </div>
</template>
