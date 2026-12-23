<script setup lang="ts">
import { ref, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useGradesStore, type ReportCard } from '@/stores/grades'
import { useStudentsStore } from '@/stores/students'
import { useAcademicYearsStore } from '@/stores/academicYears'
import { useToast } from '@/composables/useToast'
import ApiService from '@/core/services/ApiService'
import Button from '@/components/ui/Button.vue'

const { t }    = useI18n()
const store    = useGradesStore()
const students = useStudentsStore()
const years    = useAcademicYearsStore()
const toast    = useToast()

// ── Report cards list ─────────────────────────────────────────────────────────
const reportCards = ref<ReportCard[]>([])
const loading     = ref(false)

async function fetchReportCards() {
  // Fetch report cards by querying per student (simplified approach)
  // In a real implementation you'd have a GET /report-cards endpoint
  loading.value = true
  try {
    const { data } = await ApiService.get('/report-cards')
    reportCards.value = data.data ?? []
  } catch {
    reportCards.value = []
  } finally {
    loading.value = false
  }
}

// ── Generate ──────────────────────────────────────────────────────────────────
const genStudentId = ref(0)
const genYearId    = ref(0)
const genTrimester = ref(1)
const generating   = ref(false)

async function generate() {
  if (!genStudentId.value || !genYearId.value) {
    toast.error(t('ReportCards.lang.select_required'))
    return
  }
  generating.value = true
  try {
    const card = await store.generateReportCard(genStudentId.value, genYearId.value, genTrimester.value)
    toast.success(t('ReportCards.lang.generated'))
    // Add to list if not already there
    const idx = reportCards.value.findIndex(r => r.id === card.id)
    if (idx !== -1) {
      reportCards.value[idx] = card
    } else {
      reportCards.value.unshift(card)
    }
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    generating.value = false
  }
}

// ── Publish ───────────────────────────────────────────────────────────────────
async function publish(card: ReportCard) {
  try {
    const updated = await store.publishReportCard(card.id)
    const idx = reportCards.value.findIndex(r => r.id === card.id)
    if (idx !== -1) reportCards.value[idx] = updated
    toast.success(t('ReportCards.lang.published'))
  } catch {
    toast.error(t('shared.lang.error'))
  }
}

// ── PDF download ──────────────────────────────────────────────────────────────
async function downloadPdf(card: ReportCard) {
  try {
    const blob = await store.downloadReportCardPdf(card.id)
    const url  = URL.createObjectURL(blob)
    const a    = document.createElement('a')
    const studentName = `${card.student?.first_name ?? ''}_${card.student?.last_name ?? ''}`
    a.href = url
    a.download = `bulletin_t${card.trimester}_${studentName}.pdf`
    a.click()
    URL.revokeObjectURL(url)
  } catch {
    toast.error(t('shared.lang.error'))
  }
}

// ── Send email ────────────────────────────────────────────────────────────────
async function sendEmail(card: ReportCard) {
  try {
    await store.sendEmail(card.id)
    toast.success(t('ReportCards.lang.email_sent'))
  } catch {
    toast.error(t('shared.lang.error'))
  }
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—'
  return new Date(dateStr).toLocaleDateString('fr-TN', { day: '2-digit', month: '2-digit', year: 'numeric' })
}

onMounted(async () => {
  await Promise.allSettled([years.fetchAll(), students.fetchAll()])
  const current = years.years.find(y => y.is_current)
  if (current) genYearId.value = current.id
  await fetchReportCards()
})
</script>

<template>
  <div>
    <!-- Header -->
    <div class="flex items-center justify-between mb-6">
      <div>
        <h2 class="text-xl font-bold text-foreground">{{ t('ReportCards.lang.title') }}</h2>
        <p class="text-sm text-muted-foreground mt-0.5">{{ t('ReportCards.lang.subtitle') }}</p>
      </div>
    </div>

    <!-- Generate section -->
    <div class="bg-white rounded-xl border border-border p-5 mb-5">
      <p class="text-sm font-semibold text-foreground mb-4">{{ t('ReportCards.lang.generate') }}</p>
      <div class="flex flex-wrap gap-3 items-end">
        <div>
          <label class="block text-xs font-medium text-foreground mb-1">{{ t('ReportCards.lang.student') }}</label>
          <select
            v-model="genStudentId"
            class="rounded-lg border border-input bg-background px-3 py-2 text-sm min-w-[180px]"
          >
            <option value="0" disabled>{{ t('shared.lang.select') }}</option>
            <option v-for="s in students.students" :key="s.id" :value="s.id">
              {{ s.first_name }} {{ s.last_name }}
            </option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-medium text-foreground mb-1">{{ t('ReportCards.lang.year') }}</label>
          <select
            v-model="genYearId"
            class="rounded-lg border border-input bg-background px-3 py-2 text-sm"
          >
            <option v-for="y in years.years" :key="y.id" :value="y.id">{{ y.name }}</option>
          </select>
        </div>
        <div>
          <label class="block text-xs font-medium text-foreground mb-1">{{ t('ReportCards.lang.trimester') }}</label>
          <select
            v-model="genTrimester"
            class="rounded-lg border border-input bg-background px-3 py-2 text-sm"
          >
            <option :value="1">Trimestre 1</option>
            <option :value="2">Trimestre 2</option>
            <option :value="3">Trimestre 3</option>
          </select>
        </div>
        <Button :loading="generating" @click="generate">{{ t('ReportCards.lang.generate_btn') }}</Button>
      </div>
    </div>

    <!-- Report cards list -->
    <div class="bg-white rounded-xl border border-border overflow-hidden">
      <div class="px-4 py-3 border-b border-border">
        <p class="text-sm font-semibold text-foreground">{{ t('ReportCards.lang.list') }}</p>
      </div>

      <div v-if="loading" class="p-8 text-center text-sm text-muted-foreground">{{ t('shared.lang.loading') }}</div>
      <div v-else-if="!reportCards.length" class="p-8 text-center text-sm text-muted-foreground">{{ t('ReportCards.lang.empty') }}</div>

      <table v-else class="w-full text-sm">
        <thead class="bg-muted/30 border-b border-border">
          <tr>
            <th class="text-left px-4 py-2.5 font-medium text-foreground">{{ t('ReportCards.lang.student') }}</th>
            <th class="text-left px-4 py-2.5 font-medium text-foreground">{{ t('ReportCards.lang.year') }}</th>
            <th class="text-center px-4 py-2.5 font-medium text-foreground">{{ t('ReportCards.lang.trimester') }}</th>
            <th class="text-center px-4 py-2.5 font-medium text-foreground">{{ t('ReportCards.lang.status') }}</th>
            <th class="text-left px-4 py-2.5 font-medium text-foreground">{{ t('ReportCards.lang.generated_at') }}</th>
            <th class="text-right px-4 py-2.5 font-medium text-foreground">{{ t('shared.lang.actions') }}</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-border">
          <tr v-for="card in reportCards" :key="card.id">
            <td class="px-4 py-3 font-medium">
              {{ card.student?.first_name }} {{ card.student?.last_name }}
            </td>
            <td class="px-4 py-3 text-muted-foreground">{{ card.academic_year?.name }}</td>
            <td class="px-4 py-3 text-center">
              <span class="inline-flex items-center justify-center w-7 h-7 rounded-full bg-indigo-50 text-indigo-700 text-xs font-bold">
                T{{ card.trimester }}
              </span>
            </td>
            <td class="px-4 py-3 text-center">
              <span
                :class="['inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium',
                  card.published_at ? 'bg-emerald-50 text-emerald-700' : 'bg-amber-50 text-amber-700']"
              >
                {{ card.published_at ? t('ReportCards.lang.published') : t('ReportCards.lang.draft') }}
              </span>
            </td>
            <td class="px-4 py-3 text-muted-foreground text-xs">{{ formatDate(card.generated_at) }}</td>
            <td class="px-4 py-3">
              <div class="flex justify-end gap-1">
                <button
                  class="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                  :title="t('ReportCards.lang.download')"
                  @click="downloadPdf(card)"
                >
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/>
                  </svg>
                </button>
                <button
                  v-if="!card.published_at"
                  class="px-2.5 py-1 text-xs rounded-lg bg-emerald-50 text-emerald-700 hover:bg-emerald-100 transition-colors font-medium"
                  @click="publish(card)"
                >{{ t('ReportCards.lang.publish') }}</button>
                <button
                  class="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground"
                  :title="t('ReportCards.lang.send_email')"
                  @click="sendEmail(card)"
                >
                  <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
                  </svg>
                </button>
              </div>
            </td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>
