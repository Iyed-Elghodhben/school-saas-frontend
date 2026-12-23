<script setup lang="ts">
import { onMounted, watch, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useParentStore } from '@/stores/parent'
import { formatDate } from '@/lib/utils'

const { t } = useI18n()
const store = useParentStore()

const downloading = ref<number | null>(null)

onMounted(() => { if (store.selectedChild) store.fetchReportCards(store.selectedChild.id) })
watch(() => store.selectedChild, c => { if (c) store.fetchReportCards(c.id) })

async function downloadPdf(cardId: number, trimester: number) {
  if (!store.selectedChild) return
  downloading.value = cardId
  try {
    await store.downloadReportCardPdf(store.selectedChild.id, cardId, trimester)
  } finally {
    downloading.value = null
  }
}

const mentionColor = (m: string | null) => ({
  'Très bien':  'bg-emerald-100 text-emerald-700',
  'Bien':       'bg-blue-100 text-blue-700',
  'Assez bien': 'bg-indigo-100 text-indigo-700',
  'Passable':   'bg-yellow-100 text-yellow-700',
  'Insuffisant':'bg-red-100 text-red-700',
}[m ?? ''] ?? 'bg-gray-100 text-gray-600')
</script>

<template>
  <div class="space-y-6">
    <h1 class="text-xl font-bold text-foreground">{{ t('Parent.lang.report_cards') }}</h1>

    <div v-if="!store.selectedChild" class="text-center py-12 text-muted-foreground">
      {{ t('Parent.lang.select_child') }}
    </div>

    <div v-else-if="store.loading" class="text-center py-12 text-muted-foreground">
      {{ t('shared.lang.loading') }}
    </div>

    <div v-else-if="!store.reportCards.length" class="text-center py-12 text-muted-foreground">
      {{ t('Parent.lang.no_report_cards') }}
    </div>

    <div v-else class="space-y-4">
      <div
        v-for="card in store.reportCards"
        :key="card.id"
        class="bg-white rounded-xl border border-border p-5"
      >
        <div class="flex items-start justify-between">
          <div>
            <h2 class="font-semibold text-foreground">
              {{ t('Parent.lang.trimester') }} {{ card.trimester }}
            </h2>
            <p class="text-xs text-muted-foreground mt-0.5">
              {{ t('Parent.lang.published') }}: {{ formatDate(card.published_at) }}
            </p>
          </div>

          <div class="flex items-center gap-3">
            <div v-if="card.grade_data?.general_average !== null" class="text-right">
              <p class="text-xl font-bold text-foreground">{{ card.grade_data.general_average }}/20</p>
              <span v-if="card.grade_data.mention" class="text-xs px-2 py-0.5 rounded-full" :class="mentionColor(card.grade_data.mention)">
                {{ card.grade_data.mention }}
              </span>
            </div>

            <button
              @click="downloadPdf(card.id, card.trimester)"
              :disabled="downloading === card.id"
              class="flex items-center gap-1.5 px-3 py-1.5 text-sm bg-primary text-white rounded-lg hover:bg-primary/90 disabled:opacity-50"
            >
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4"/>
              </svg>
              {{ downloading === card.id ? '…' : t('Parent.lang.download_pdf') }}
            </button>
          </div>
        </div>

        <!-- Subject breakdown -->
        <div v-if="card.grade_data?.subjects?.length" class="mt-4 space-y-1">
          <div
            v-for="subj in card.grade_data.subjects"
            :key="subj.subject"
            class="flex items-center justify-between text-sm"
          >
            <span class="text-muted-foreground">{{ subj.subject }}</span>
            <span class="font-medium" :class="subj.average >= 10 ? 'text-foreground' : 'text-destructive'">
              {{ subj.average }}/20
            </span>
          </div>
        </div>
      </div>
    </div>
  </div>
</template>
