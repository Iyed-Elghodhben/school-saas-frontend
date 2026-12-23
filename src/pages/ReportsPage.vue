<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useDashboardStore } from '@/stores/dashboard'
import ApiService from '@/core/services/ApiService'
import { formatTND } from '@/lib/utils'

const { t }   = useI18n()
const dashboard = useDashboardStore()

interface MonthStat {
  month: string
  total_due: number
  total_collected: number
  count: number
}

const monthly   = ref<MonthStat[]>([])
const loading   = ref(false)

const monthNames: Record<string, string> = {
  '01': 'Jan', '02': 'Fév', '03': 'Mar', '04': 'Avr',
  '05': 'Mai', '06': 'Juin', '07': 'Juil', '08': 'Août',
  '09': 'Sep', '10': 'Oct', '11': 'Nov', '12': 'Déc',
}

const maxCollected = computed(() =>
  Math.max(...monthly.value.map(m => m.total_collected), 1)
)

const collectionRate = computed(() => {
  if (!dashboard.stats) return 0
  const { total_due, total_collected } = dashboard.stats
  if (!total_due) return 0
  return Math.round((total_collected / total_due) * 100)
})

function barHeight(val: number): string {
  return `${Math.round((val / maxCollected.value) * 100)}%`
}

function shortMonth(month: string): string {
  const mm = month.split('-')[1]
  return monthNames[mm] ?? mm
}

onMounted(async () => {
  loading.value = true
  try {
    const [, monthlyRes] = await Promise.all([
      dashboard.stats ? Promise.resolve() : dashboard.fetch(),
      ApiService.get('/payments/monthly'),
    ])
    monthly.value = monthlyRes.data.data ?? []
  } finally {
    loading.value = false
  }
})
</script>

<template>
  <div class="space-y-6">

    <!-- KPI summary row -->
    <div class="grid grid-cols-3 gap-4">
      <div class="bg-white rounded-xl border border-border p-5">
        <p class="text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Reports.lang.total_due') }}</p>
        <p class="mt-2 text-2xl font-bold text-foreground">
          {{ dashboard.stats ? formatTND(dashboard.stats.total_due) : '—' }}
        </p>
        <p class="mt-1 text-xs text-muted-foreground">{{ dashboard.stats?.total_payments ?? 0 }} paiements</p>
      </div>

      <div class="bg-white rounded-xl border border-border p-5">
        <p class="text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Reports.lang.total_collected') }}</p>
        <p class="mt-2 text-2xl font-bold text-primary">
          {{ dashboard.stats ? formatTND(dashboard.stats.total_collected) : '—' }}
        </p>
        <p class="mt-1 text-xs text-muted-foreground">{{ dashboard.stats?.paid_count ?? 0 }} payés</p>
      </div>

      <div class="bg-white rounded-xl border border-border p-5">
        <p class="text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Reports.lang.collection_rate') }}</p>
        <p class="mt-2 text-2xl font-bold"
          :class="collectionRate >= 80 ? 'text-green-600' : collectionRate >= 50 ? 'text-yellow-600' : 'text-red-600'"
        >
          {{ collectionRate }}%
        </p>
        <div class="mt-2 h-1.5 bg-muted rounded-full overflow-hidden">
          <div
            class="h-full rounded-full transition-all duration-500"
            :class="collectionRate >= 80 ? 'bg-green-500' : collectionRate >= 50 ? 'bg-yellow-500' : 'bg-red-500'"
            :style="{ width: collectionRate + '%' }"
          />
        </div>
      </div>
    </div>

    <!-- Monthly chart -->
    <div class="bg-white rounded-xl border border-border p-6">
      <h2 class="font-semibold text-foreground mb-6">
        {{ t('Reports.lang.monthly_revenue') }}
        <span class="text-xs font-normal text-muted-foreground ml-2">{{ t('Reports.lang.year') }}</span>
      </h2>

      <div v-if="loading" class="flex items-center justify-center h-48 text-muted-foreground text-sm">
        <svg class="animate-spin w-5 h-5 mr-2" fill="none" viewBox="0 0 24 24">
          <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"/>
          <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
        </svg>
        {{ t('shared.lang.loading') }}
      </div>

      <div v-else-if="monthly.length === 0" class="flex items-center justify-center h-48 text-sm text-muted-foreground">
        {{ t('Reports.lang.no_data') }}
      </div>

      <div v-else class="flex items-end gap-3 h-52">
        <div
          v-for="m in monthly"
          :key="m.month"
          class="flex-1 flex flex-col items-center gap-1 min-w-0 group"
        >
          <!-- Bar -->
          <div class="w-full flex items-end justify-center gap-0.5" style="height: 180px">
            <!-- Due (lighter) -->
            <div
              class="w-5 bg-indigo-100 rounded-t transition-all duration-500 relative"
              :style="{ height: barHeight(m.total_due) }"
              :title="`Dû: ${m.total_due} TND`"
            />
            <!-- Collected (solid) -->
            <div
              class="w-5 bg-indigo-600 rounded-t transition-all duration-500"
              :style="{ height: barHeight(m.total_collected) }"
              :title="`Encaissé: ${m.total_collected} TND`"
            />
          </div>
          <!-- Label -->
          <span class="text-xs text-muted-foreground truncate w-full text-center">{{ shortMonth(m.month) }}</span>
          <!-- Tooltip on hover -->
          <div class="hidden group-hover:block absolute -translate-y-full bg-foreground text-background text-xs rounded px-2 py-1 whitespace-nowrap pointer-events-none z-10">
            {{ formatTND(m.total_collected) }} / {{ formatTND(m.total_due) }}
          </div>
        </div>
      </div>

      <!-- Legend -->
      <div class="flex items-center gap-6 mt-4 text-xs text-muted-foreground">
        <span class="flex items-center gap-1.5">
          <span class="w-3 h-3 rounded-sm bg-indigo-100 inline-block" /> {{ t('Reports.lang.total_due') }}
        </span>
        <span class="flex items-center gap-1.5">
          <span class="w-3 h-3 rounded-sm bg-indigo-600 inline-block" /> {{ t('Reports.lang.total_collected') }}
        </span>
      </div>
    </div>

    <!-- Breakdown table -->
    <div class="bg-white rounded-xl border border-border overflow-hidden">
      <div class="px-6 py-4 border-b border-border">
        <h2 class="font-semibold text-foreground">{{ t('Reports.lang.monthly_revenue') }}</h2>
      </div>
      <div v-if="monthly.length === 0" class="px-6 py-8 text-center text-sm text-muted-foreground">
        {{ t('Reports.lang.no_data') }}
      </div>
      <table v-else class="w-full text-sm">
        <thead>
          <tr class="bg-muted/30 border-b border-border">
            <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Mois</th>
            <th class="text-right px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Reports.lang.total_due') }}</th>
            <th class="text-right px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Reports.lang.total_collected') }}</th>
            <th class="text-right px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Reports.lang.collection_rate') }}</th>
            <th class="text-right px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">Nb.</th>
          </tr>
        </thead>
        <tbody>
          <tr
            v-for="m in monthly"
            :key="m.month"
            class="border-b border-border last:border-0 hover:bg-muted/20 transition-colors"
          >
            <td class="px-6 py-3 font-medium text-foreground">{{ shortMonth(m.month) }} {{ m.month.split('-')[0] }}</td>
            <td class="px-6 py-3 text-right text-foreground">{{ formatTND(m.total_due) }}</td>
            <td class="px-6 py-3 text-right text-primary font-medium">{{ formatTND(m.total_collected) }}</td>
            <td class="px-6 py-3 text-right">
              <span
                class="font-medium"
                :class="m.total_due
                  ? (m.total_collected / m.total_due >= 0.8 ? 'text-green-600' : m.total_collected / m.total_due >= 0.5 ? 'text-yellow-600' : 'text-red-500')
                  : 'text-muted-foreground'"
              >
                {{ m.total_due ? Math.round((m.total_collected / m.total_due) * 100) : 0 }}%
              </span>
            </td>
            <td class="px-6 py-3 text-right text-muted-foreground">{{ m.count }}</td>
          </tr>
        </tbody>
      </table>
    </div>

  </div>
</template>
