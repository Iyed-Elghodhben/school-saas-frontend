<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useClassesStore, type SchoolClass, CLASS_LEVELS } from '@/stores/classes'
import { useAcademicYearsStore } from '@/stores/academicYears'
import { useToast } from '@/composables/useToast'
import Modal  from '@/components/ui/Modal.vue'
import Button from '@/components/ui/Button.vue'
import Input  from '@/components/ui/Input.vue'

const { t }    = useI18n()
const store    = useClassesStore()
const years    = useAcademicYearsStore()
const toast    = useToast()

// ── Create modal ──────────────────────────────────────────────────────────────
const showCreate  = ref(false)
const createForm  = ref({ name: '', level: '', section: '', academic_year_id: 0 })
const saving      = ref(false)
const levels      = CLASS_LEVELS

function openCreate() {
  const current = years.years.find(y => y.is_current) ?? years.years[0]
  createForm.value = { name: '', level: '', section: '', academic_year_id: current?.id ?? 0 }
  showCreate.value = true
}

async function submitCreate() {
  saving.value = true
  try {
    await store.create({
      name: createForm.value.name,
      level: createForm.value.level,
      section: createForm.value.section,
      academic_year_id: createForm.value.academic_year_id,
    })
    showCreate.value = false
    toast.success(t('Classes.lang.class_created'))
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    saving.value = false
  }
}

// ── Edit modal ────────────────────────────────────────────────────────────────
const showEdit  = ref(false)
const editId    = ref(0)
const editForm  = ref({ name: '', level: '', section: '' })

function openEdit(cls: SchoolClass) {
  editId.value   = cls.id
  editForm.value = { name: cls.name, level: cls.level ?? '', section: cls.section ?? '' }
  showEdit.value = true
}

async function submitEdit() {
  saving.value = true
  try {
    await store.update(editId.value, { name: editForm.value.name, level: editForm.value.level, section: editForm.value.section })
    showEdit.value = false
    toast.success(t('Classes.lang.class_updated'))
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    saving.value = false
  }
}

// ── Students modal ────────────────────────────────────────────────────────────
const showStudents = ref(false)
const activeClass  = ref<SchoolClass | null>(null)
const assignIds    = ref<number[]>([])
const assigning    = ref(false)

async function openStudents(cls: SchoolClass) {
  activeClass.value  = cls
  showStudents.value = true
  assignIds.value    = []
  await Promise.all([store.fetchStudents(cls.id), store.fetchUnassigned(cls.academic_year_id)])
}

async function submitAssign() {
  if (!assignIds.value.length) return
  assigning.value = true
  try {
    await store.assignStudents(activeClass.value!.id, assignIds.value)
    await Promise.all([store.fetchStudents(activeClass.value!.id), store.fetchUnassigned(activeClass.value!.academic_year_id)])
    assignIds.value = []
    toast.success(t('Classes.lang.students_assigned'))
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    assigning.value = false
  }
}

async function removeStudent(studentId: number) {
  await store.removeStudent(activeClass.value!.id, studentId)
  toast.success(t('Classes.lang.student_removed'))
}

// ── Delete ────────────────────────────────────────────────────────────────────
async function destroy(id: number) {
  if (!confirm(t('Classes.lang.confirm_delete'))) return
  try {
    await store.destroy(id)
    toast.success(t('Classes.lang.class_deleted'))
  } catch {
    toast.error(t('shared.lang.error'))
  }
}

onMounted(async () => {
  await Promise.all([store.fetchAll(), years.fetchAll()])
})
</script>

<template>
  <div>
    <!-- Header -->
    <div class="flex items-center justify-between mb-6">
      <div>
        <h2 class="text-xl font-bold text-foreground">{{ t('Classes.lang.title') }}</h2>
        <p class="text-sm text-muted-foreground mt-0.5">{{ t('Classes.lang.subtitle') }}</p>
      </div>
      <Button @click="openCreate">{{ t('Classes.lang.add') }}</Button>
    </div>

    <!-- Loading -->
    <div v-if="store.loading" class="flex items-center justify-center py-16 text-muted-foreground text-sm">
      {{ t('shared.lang.loading') }}
    </div>

    <!-- Empty -->
    <div v-else-if="!store.classes.length" class="bg-white rounded-xl border border-border p-12 text-center">
      <p class="text-muted-foreground">{{ t('Classes.lang.empty') }}</p>
    </div>

    <!-- Grid -->
    <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      <div
        v-for="cls in store.classes"
        :key="cls.id"
        class="bg-white rounded-xl border border-border p-5 flex flex-col gap-3"
      >
        <div class="flex items-start justify-between">
          <div>
            <p class="font-semibold text-foreground">{{ cls.name }}</p>
            <p v-if="cls.level" class="text-xs text-muted-foreground mt-0.5">
              {{ t('Classes.lang.level_' + cls.level) }}<span v-if="cls.section"> · {{ cls.section }}</span>
            </p>
            <p class="text-xs text-muted-foreground mt-0.5">{{ cls.academic_year?.name }}</p>
          </div>
          <div class="flex items-center gap-1">
            <button
              class="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
              :title="t('shared.lang.edit')"
              @click="openEdit(cls)"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
              </svg>
            </button>
            <button
              class="p-1.5 rounded hover:bg-red-50 text-muted-foreground hover:text-red-600 transition-colors"
              :title="t('shared.lang.delete')"
              @click="destroy(cls.id)"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
              </svg>
            </button>
          </div>
        </div>
        <button
          class="w-full text-sm text-primary border border-primary/30 rounded-lg py-1.5 hover:bg-primary/5 transition-colors"
          @click="openStudents(cls)"
        >
          {{ t('Classes.lang.manage_students') }}
        </button>
      </div>
    </div>

    <!-- Create modal -->
    <Modal :show="showCreate" :title="t('Classes.lang.add')" @close="showCreate = false">
      <div class="space-y-4">
        <Input v-model="createForm.name" :label="t('Classes.lang.name')" required />
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-sm font-medium text-foreground mb-1.5">{{ t('Classes.lang.level') }} <span class="text-destructive">*</span></label>
            <select
              v-model="createForm.level"
              class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="" disabled>{{ t('Classes.lang.select_level') }}</option>
              <option v-for="lvl in levels" :key="lvl" :value="lvl">{{ t('Classes.lang.level_' + lvl) }}</option>
            </select>
          </div>
          <Input v-model="createForm.section" :label="t('Classes.lang.section')" required />
        </div>
        <div>
          <label class="block text-sm font-medium text-foreground mb-1.5">{{ t('Classes.lang.academic_year') }}</label>
          <select
            v-model="createForm.academic_year_id"
            class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
          >
            <option v-for="y in years.years" :key="y.id" :value="y.id">{{ y.name }}</option>
          </select>
        </div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-2">
          <Button variant="ghost" @click="showCreate = false">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="saving" @click="submitCreate">{{ t('shared.lang.save') }}</Button>
        </div>
      </template>
    </Modal>

    <!-- Edit modal -->
    <Modal :show="showEdit" :title="t('shared.lang.edit')" @close="showEdit = false">
      <div class="space-y-4">
        <Input v-model="editForm.name" :label="t('Classes.lang.name')" required />
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-sm font-medium text-foreground mb-1.5">{{ t('Classes.lang.level') }} <span class="text-destructive">*</span></label>
            <select
              v-model="editForm.level"
              class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
            >
              <option value="" disabled>{{ t('Classes.lang.select_level') }}</option>
              <option v-for="lvl in levels" :key="lvl" :value="lvl">{{ t('Classes.lang.level_' + lvl) }}</option>
            </select>
          </div>
          <Input v-model="editForm.section" :label="t('Classes.lang.section')" required />
        </div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-2">
          <Button variant="ghost" @click="showEdit = false">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="saving" @click="submitEdit">{{ t('shared.lang.save') }}</Button>
        </div>
      </template>
    </Modal>

    <!-- Students modal -->
    <Modal :show="showStudents" :title="activeClass?.name ?? ''" @close="showStudents = false">
      <div class="space-y-4">
        <!-- Enrolled students -->
        <div>
          <p class="text-sm font-medium text-foreground mb-2">{{ t('Classes.lang.enrolled') }}</p>
          <div v-if="!store.students.length" class="text-sm text-muted-foreground">{{ t('Classes.lang.no_students') }}</div>
          <ul v-else class="divide-y divide-border">
            <li v-for="s in store.students" :key="s.id" class="flex items-center justify-between py-2">
              <span class="text-sm">{{ s.first_name }} {{ s.last_name }}</span>
              <button
                class="text-xs text-red-600 hover:underline"
                @click="removeStudent(s.id)"
              >{{ t('shared.lang.delete') }}</button>
            </li>
          </ul>
        </div>

        <!-- Assign from unassigned -->
        <div v-if="store.unassigned.length">
          <p class="text-sm font-medium text-foreground mb-2">{{ t('Classes.lang.assign_students') }}</p>
          <div class="max-h-36 overflow-y-auto border border-border rounded-lg divide-y">
            <label
              v-for="s in store.unassigned"
              :key="s.id"
              class="flex items-center gap-2 px-3 py-2 hover:bg-muted cursor-pointer"
            >
              <input type="checkbox" :value="s.id" v-model="assignIds" class="rounded" />
              <span class="text-sm">{{ s.first_name }} {{ s.last_name }}</span>
            </label>
          </div>
          <Button :loading="assigning" class="mt-2 w-full" @click="submitAssign">
            {{ t('Classes.lang.assign') }} ({{ assignIds.length }})
          </Button>
        </div>
      </div>
    </Modal>
  </div>
</template>
