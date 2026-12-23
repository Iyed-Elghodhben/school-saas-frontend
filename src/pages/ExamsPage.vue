<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useGradesStore, type Exam } from '@/stores/grades'
import { useClassesStore } from '@/stores/classes'
import { useAcademicYearsStore } from '@/stores/academicYears'
import { useAuthStore } from '@/stores/auth'
import { useToast } from '@/composables/useToast'
import Modal  from '@/components/ui/Modal.vue'
import Button from '@/components/ui/Button.vue'
import Input  from '@/components/ui/Input.vue'
import ApiService from '@/core/services/ApiService'

const { t }   = useI18n()
const store   = useGradesStore()
const classes = useClassesStore()
const years   = useAcademicYearsStore()
const auth    = useAuthStore()
const toast   = useToast()

const isDirector = computed(() => auth.user?.role === 'director' || auth.user?.role === 'secretary')

// ── Subjects ──────────────────────────────────────────────────────────────────
interface Subject { id: number; name: string }
const subjects = ref<Subject[]>([])

// ── Staff ─────────────────────────────────────────────────────────────────────
interface StaffMember { id: number; name: string; role: string }
const staffList = ref<StaffMember[]>([])

// ── Filters ───────────────────────────────────────────────────────────────────
const filterTrimester = ref('')
const filterClassId   = ref('')

async function loadExams() {
  const f: Record<string, string> = {}
  if (filterTrimester.value) f.trimester = filterTrimester.value
  if (filterClassId.value)   f.school_class_id = filterClassId.value
  await store.fetchExams(f)
}

// ── Create exam ───────────────────────────────────────────────────────────────
const showCreate = ref(false)
const creating   = ref(false)
const createForm = ref({
  academic_year_id: 0,
  school_class_id: 0,
  subject_id: 0,
  exam_type_id: 0,
  teacher_id: 0,
  name: '',
  date: '',
  trimester: 1,
  coefficient: 1,
  max_score: 20,
})

function openCreate() {
  const y = years.years.find(yr => yr.is_current) ?? years.years[0]
  createForm.value = {
    academic_year_id: y?.id ?? 0,
    school_class_id: 0, subject_id: 0, exam_type_id: 0, teacher_id: auth.user?.id ?? 0,
    name: '', date: new Date().toISOString().slice(0,10),
    trimester: 1, coefficient: 1, max_score: 20,
  }
  showCreate.value = true
}

async function submitCreate() {
  creating.value = true
  try {
    await store.createExam({ ...createForm.value })
    showCreate.value = false
    toast.success(t('Exams.lang.created'))
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    creating.value = false
  }
}

// ── Delete exam ───────────────────────────────────────────────────────────────
async function deleteExam(id: number) {
  if (!confirm(t('Exams.lang.confirm_delete'))) return
  try {
    await store.deleteExam(id)
    toast.success(t('Exams.lang.deleted'))
  } catch {
    toast.error(t('shared.lang.error'))
  }
}

// ── Grades entry ──────────────────────────────────────────────────────────────
const showGrades  = ref(false)
const activeExam  = ref<Exam | null>(null)
const gradeRows   = ref<{ student_id: number; first_name: string; last_name: string; score: string; comment: string }[]>([])
const loadingGrades = ref(false)
const savingGrades  = ref(false)

async function openGrades(exam: Exam) {
  activeExam.value   = exam
  showGrades.value   = true
  loadingGrades.value = true
  importFile.value   = null
  importResult.value = null
  try {
    await classes.fetchStudents(exam.school_class_id)
    gradeRows.value = classes.students.map(s => ({
      student_id: s.id,
      first_name: s.first_name,
      last_name:  s.last_name,
      score:      '',
      comment:    '',
    }))
  } finally {
    loadingGrades.value = false
  }
}

async function submitGrades() {
  const grades = gradeRows.value
    .filter(r => r.score !== '')
    .map(r => ({ student_id: r.student_id, score: parseFloat(r.score), comment: r.comment || undefined }))

  if (!grades.length) { toast.error(t('Exams.lang.no_grades')); return }

  savingGrades.value = true
  try {
    await store.batchGrade(activeExam.value!.id, grades)
    showGrades.value = false
    toast.success(t('Exams.lang.grades_saved'))
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    savingGrades.value = false
  }
}

// ── Grades import (CSV/XLSX) ───────────────────────────────────────────────────
const importFile     = ref<File | null>(null)
const importing      = ref(false)
const importResult   = ref<{ imported: number; errors: string[] } | null>(null)
const importInputRef = ref<HTMLInputElement | null>(null)

function onImportFileChange(e: Event) {
  const input = e.target as HTMLInputElement
  importFile.value   = input.files?.[0] ?? null
  importResult.value = null
}

async function submitImport() {
  if (!importFile.value || !activeExam.value) return
  importing.value    = true
  importResult.value = null
  try {
    const result = await store.importGrades(activeExam.value.id, importFile.value)
    importResult.value = result
    if (result.imported > 0) {
      toast.success(t('Exams.lang.grades_saved'))
      await classes.fetchStudents(activeExam.value.school_class_id)
    }
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    importing.value = false
    importFile.value = null
    if (importInputRef.value) importInputRef.value.value = ''
  }
}

// ── Exam type modal ───────────────────────────────────────────────────────────
const showExamTypes   = ref(false)
const newTypeName     = ref('')
const newTypeMaxScore = ref(20)
const savingType      = ref(false)

async function submitExamType() {
  if (!newTypeName.value.trim()) return
  savingType.value = true
  try {
    await store.createExamType({ name: newTypeName.value, max_score: newTypeMaxScore.value })
    newTypeName.value = ''
    toast.success(t('Exams.lang.type_created'))
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    savingType.value = false
  }
}

async function deleteExamType(id: number) {
  await store.deleteExamType(id)
}

onMounted(async () => {
  await Promise.allSettled([
    years.fetchAll(),
    classes.fetchAll(),
    store.fetchExamTypes(),
  ])
  try {
    const [subRes, staffRes] = await Promise.all([
      ApiService.get('/subjects'),
      ApiService.get('/staff'),
    ])
    subjects.value  = subRes.data.data ?? []
    staffList.value = staffRes.data.data ?? []
  } catch { /* ignore */ }
  await loadExams()
})
</script>

<template>
  <div>
    <!-- Header -->
    <div class="flex items-center justify-between mb-6">
      <div>
        <h2 class="text-xl font-bold text-foreground">{{ t('Exams.lang.title') }}</h2>
        <p class="text-sm text-muted-foreground mt-0.5">{{ t('Exams.lang.subtitle') }}</p>
      </div>
      <div class="flex gap-2">
        <Button v-if="isDirector" variant="ghost" @click="showExamTypes = true">
          {{ t('Exams.lang.exam_types') }}
        </Button>
        <Button v-if="isDirector" @click="openCreate">{{ t('Exams.lang.add') }}</Button>
      </div>
    </div>

    <!-- Filters -->
    <div class="flex gap-3 mb-5">
      <select
        v-model="filterTrimester"
        class="rounded-lg border border-input bg-white px-3 py-2 text-sm"
        @change="loadExams"
      >
        <option value="">{{ t('Exams.lang.all_trimesters') }}</option>
        <option value="1">{{ t('Exams.lang.trimester') }} 1</option>
        <option value="2">{{ t('Exams.lang.trimester') }} 2</option>
        <option value="3">{{ t('Exams.lang.trimester') }} 3</option>
      </select>
      <select
        v-model="filterClassId"
        class="rounded-lg border border-input bg-white px-3 py-2 text-sm"
        @change="loadExams"
      >
        <option value="">{{ t('Exams.lang.all_classes') }}</option>
        <option v-for="c in classes.classes" :key="c.id" :value="String(c.id)">{{ c.name }}</option>
      </select>
    </div>

    <!-- Loading -->
    <div v-if="store.loading" class="flex justify-center py-16 text-sm text-muted-foreground">{{ t('shared.lang.loading') }}</div>

    <!-- Empty -->
    <div v-else-if="!store.exams.length" class="bg-white rounded-xl border border-border p-12 text-center text-muted-foreground">
      {{ t('Exams.lang.empty') }}
    </div>

    <!-- Table -->
    <div v-else class="bg-white rounded-xl border border-border overflow-hidden">
      <table class="w-full text-sm">
        <thead class="bg-muted/30 border-b border-border">
          <tr>
            <th class="text-left px-4 py-2.5 font-medium text-foreground">{{ t('Exams.lang.name') }}</th>
            <th class="text-left px-4 py-2.5 font-medium text-foreground">{{ t('Exams.lang.subject') }}</th>
            <th class="text-left px-4 py-2.5 font-medium text-foreground">{{ t('Exams.lang.class') }}</th>
            <th class="text-left px-4 py-2.5 font-medium text-foreground">{{ t('Exams.lang.date') }}</th>
            <th class="text-center px-4 py-2.5 font-medium text-foreground">T</th>
            <th class="text-center px-4 py-2.5 font-medium text-foreground">Coeff.</th>
            <th class="text-right px-4 py-2.5 font-medium text-foreground">{{ t('shared.lang.actions') }}</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border">
          <tr v-for="exam in store.exams" :key="exam.id">
            <td class="px-4 py-3 font-medium">{{ exam.name }}</td>
            <td class="px-4 py-3 text-muted-foreground">{{ exam.subject?.name }}</td>
            <td class="px-4 py-3 text-muted-foreground">{{ exam.school_class?.name }}</td>
            <td class="px-4 py-3 text-muted-foreground">{{ exam.date }}</td>
            <td class="px-4 py-3 text-center">
              <span class="inline-flex items-center justify-center w-6 h-6 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold">
                {{ exam.trimester }}
              </span>
            </td>
            <td class="px-4 py-3 text-center text-muted-foreground">×{{ exam.coefficient }}</td>
            <td class="px-4 py-3">
              <div class="flex justify-end gap-1">
                <button
                  class="px-2.5 py-1 text-xs rounded-lg bg-primary/10 text-primary hover:bg-primary/20 transition-colors font-medium"
                  @click="openGrades(exam)"
                >{{ t('Exams.lang.enter_grades') }}</button>
                <button
                  v-if="isDirector"
                  class="p-1.5 rounded hover:bg-red-50 text-muted-foreground hover:text-red-600"
                  @click="deleteExam(exam.id)"
                >
                  <svg class="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
                  </svg>
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Create exam modal -->
    <Modal :show="showCreate" :title="t('Exams.lang.add')" @close="showCreate = false">
      <div class="space-y-3">
        <Input v-model="createForm.name" :label="t('Exams.lang.name')" required />
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-medium text-foreground mb-1">{{ t('Exams.lang.class') }}</label>
            <select v-model="createForm.school_class_id" class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm">
              <option value="0" disabled>{{ t('shared.lang.select') }}</option>
              <option v-for="c in classes.classes" :key="c.id" :value="c.id">{{ c.name }}</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-medium text-foreground mb-1">{{ t('Exams.lang.subject') }}</label>
            <select v-model="createForm.subject_id" class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm">
              <option value="0" disabled>{{ t('shared.lang.select') }}</option>
              <option v-for="s in subjects" :key="s.id" :value="s.id">{{ s.name }}</option>
            </select>
          </div>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-medium text-foreground mb-1">{{ t('Exams.lang.type') }}</label>
            <select v-model="createForm.exam_type_id" class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm">
              <option value="0" disabled>{{ t('shared.lang.select') }}</option>
              <option v-for="et in store.examTypes" :key="et.id" :value="et.id">{{ et.name }}</option>
            </select>
          </div>
          <div>
            <label class="block text-xs font-medium text-foreground mb-1">{{ t('Exams.lang.teacher') }}</label>
            <select v-model="createForm.teacher_id" class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm">
              <option value="0" disabled>{{ t('shared.lang.select') }}</option>
              <option v-for="s in staffList" :key="s.id" :value="s.id">{{ s.name }}</option>
            </select>
          </div>
        </div>
        <div class="grid grid-cols-3 gap-3">
          <div>
            <label class="block text-xs font-medium text-foreground mb-1">{{ t('Exams.lang.trimester') }}</label>
            <select v-model="createForm.trimester" class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm">
              <option :value="1">1</option>
              <option :value="2">2</option>
              <option :value="3">3</option>
            </select>
          </div>
          <Input v-model.number="createForm.coefficient" :label="t('Exams.lang.coefficient')" type="number" step="0.5" min="0.5" />
          <Input v-model.number="createForm.max_score" :label="t('Exams.lang.max_score')" type="number" />
        </div>
        <Input v-model="createForm.date" :label="t('Exams.lang.date')" type="date" required />
      </div>
      <template #footer>
        <div class="flex justify-end gap-2">
          <Button variant="ghost" @click="showCreate = false">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="creating" @click="submitCreate">{{ t('shared.lang.save') }}</Button>
        </div>
      </template>
    </Modal>

    <!-- Grades entry modal -->
    <Modal :show="showGrades" :title="activeExam ? `${t('Exams.lang.enter_grades')} — ${activeExam.name}` : ''" @close="showGrades = false">
      <div>
        <p class="text-xs text-muted-foreground mb-3">{{ t('Exams.lang.max_score') }}: {{ activeExam?.max_score }}</p>

        <!-- Bulk import -->
        <div class="flex items-center gap-2 mb-4 bg-muted/30 rounded-lg p-3">
          <input
            ref="importInputRef"
            type="file"
            accept=".csv,.xlsx"
            class="flex-1 text-xs"
            @change="onImportFileChange"
          />
          <Button size="sm" variant="outline" :disabled="!importFile" :loading="importing" @click="submitImport">
            {{ t('Exams.lang.import') }}
          </Button>
        </div>
        <div v-if="importResult" class="mb-4 text-xs space-y-1">
          <p class="text-green-700">{{ t('Exams.lang.import_success', { count: importResult.imported }) }}</p>
          <p v-for="(err, i) in importResult.errors" :key="i" class="text-destructive">{{ err }}</p>
        </div>

        <div v-if="loadingGrades" class="py-6 text-center text-sm text-muted-foreground">{{ t('shared.lang.loading') }}</div>
        <div v-else class="space-y-2">
          <div v-for="r in gradeRows" :key="r.student_id" class="flex items-center gap-2">
            <span class="flex-1 text-sm">{{ r.first_name }} {{ r.last_name }}</span>
            <input
              v-model="r.score"
              type="number"
              :max="activeExam?.max_score"
              min="0"
              step="0.5"
              class="w-20 rounded-lg border border-input px-2 py-1.5 text-sm text-right"
              :placeholder="'/' + activeExam?.max_score"
            />
            <input
              v-model="r.comment"
              type="text"
              class="w-32 rounded-lg border border-input px-2 py-1.5 text-sm"
              :placeholder="t('Exams.lang.comment')"
            />
          </div>
        </div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-2">
          <Button variant="ghost" @click="showGrades = false">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="savingGrades" @click="submitGrades">{{ t('shared.lang.save') }}</Button>
        </div>
      </template>
    </Modal>

    <!-- Exam types modal -->
    <Modal :show="showExamTypes" :title="t('Exams.lang.exam_types')" @close="showExamTypes = false">
      <div class="space-y-4">
        <ul class="divide-y divide-border">
          <li v-for="et in store.examTypes" :key="et.id" class="flex items-center justify-between py-2">
            <span class="text-sm">{{ et.name }}</span>
            <button class="text-xs text-red-600 hover:underline" @click="deleteExamType(et.id)">
              {{ t('shared.lang.delete') }}
            </button>
          </li>
          <li v-if="!store.examTypes.length" class="py-3 text-sm text-muted-foreground">{{ t('Exams.lang.no_types') }}</li>
        </ul>
        <div class="border-t border-border pt-3 space-y-2">
          <div class="flex gap-2">
            <input v-model="newTypeName" type="text" :placeholder="t('Exams.lang.type_name')" class="flex-1 rounded-lg border border-input px-3 py-2 text-sm" />
            <input v-model.number="newTypeMaxScore" type="number" class="w-16 rounded-lg border border-input px-2 py-2 text-sm text-right" placeholder="20" />
            <Button :loading="savingType" size="sm" @click="submitExamType">{{ t('shared.lang.save') }}</Button>
          </div>
        </div>
      </div>
    </Modal>
  </div>
</template>
