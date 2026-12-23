<script setup lang="ts">
import { computed, onMounted, watch, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useParentStore } from '@/stores/parent'

const { t } = useI18n()
const store = useParentStore()

const selectedYearId = ref<number | null>(null)

const currentYear = computed(() =>
  store.selectedChild?.enrollments?.find(e => e.academic_year?.is_current)?.academic_year ?? null
)

function load() {
  if (!store.selectedChild) return
  const yearId = selectedYearId.value ?? currentYear.value?.id
  if (!yearId) return
  store.fetchGrades(store.selectedChild.id, yearId)
}

onMounted(() => {
  if (store.selectedChild) {
    selectedYearId.value = currentYear.value?.id ?? null
    load()
  }
})

watch(() => store.selectedChild, () => {
  selectedYearId.value = currentYear.value?.id ?? null
  load()
})

const trimesters = computed(() => Object.values(store.grades).sort((a, b) => a.trimester - b.trimester))

const mentionColor = (mention: string | null) => ({
  'Très bien': 'text-emerald-600',
  'Bien':      'text-blue-600',
  'Assez bien':'text-indigo-600',
  'Passable':  'text-orange-600',
  'Insuffisant':'text-red-600',
}[mention ?? ''] ?? 'text-muted-foreground')

const years = computed(() =>
  store.selectedChild?.enrollments?.map(e => e.academic_year) ?? []
)
</script>

<template>
  <div class="space-y-6">
    <div class="flex items-center justify-between">
      <h1 class="text-xl font-bold text-foreground">{{ t('Parent.lang.grades') }}</h1>
      <select v-if="years.length" v-model="selectedYearId" @change="load"
        class="border border-border rounded-lg px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-primary">
        <option v-for="y in years" :key="y.id" :value="y.id">{{ y.name }}</option>
      </select>
    </div>

    <div v-if="!store.selectedChild" class="text-center py-12 text-muted-foreground">
      {{ t('Parent.lang.select_child') }}
    </div>

    <div v-else-if="store.loading" class="text-center py-12 text-muted-foreground">
      {{ t('shared.lang.loading') }}
    </div>

    <div v-else-if="!trimesters.length" class="text-center py-12 text-muted-foreground">
      {{ t('Parent.lang.no_grades') }}
    </div>

    <div v-else class="space-y-6">
      <div v-for="trimData in trimesters" :key="trimData.trimester" class="bg-white rounded-xl border border-border overflow-hidden">
        <!-- Trimester header -->
        <div class="px-5 py-4 border-b border-border flex items-center justify-between">
          <h2 class="font-semibold text-foreground">
            {{ t('Parent.lang.trimester') }} {{ trimData.trimester }}
          </h2>
          <div class="flex items-center gap-3">
            <span v-if="trimData.general_average !== null" class="text-sm font-bold" :class="mentionColor(trimData.mention)">
              {{ trimData.general_average }}/20
            </span>
            <span v-if="trimData.mention" class="text-xs px-2 py-0.5 rounded-full bg-muted/40" :class="mentionColor(trimData.mention)">
              {{ trimData.mention }}
            </span>
          </div>
        </div>

        <!-- Subjects table -->
        <table class="w-full text-sm">
          <thead class="bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th class="text-left px-4 py-3">{{ t('Parent.lang.subject') }}</th>
              <th class="text-right px-4 py-3">{{ t('Parent.lang.average') }}/20</th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border">
            <tr v-for="subj in trimData.subjects" :key="subj.subject_id" class="hover:bg-muted/20">
              <td class="px-4 py-3 font-medium text-foreground">{{ subj.subject }}</td>
              <td class="px-4 py-3 text-right">
                <span class="font-semibold" :class="subj.average >= 10 ? 'text-foreground' : 'text-destructive'">
                  {{ subj.average }}
                </span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  </div>
</template>
