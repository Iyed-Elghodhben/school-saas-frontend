<script setup lang="ts">
import { onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { usePlatformStore } from '@/stores/platform'
import { formatTND } from '@/lib/utils'

const { t } = useI18n()
const store = usePlatformStore()

onMounted(() => store.fetchMetrics())
</script>

<template>
  <div class="space-y-6">
    <div v-if="!store.metrics" class="text-sm text-muted-foreground">{{ t('shared.lang.loading') }}</div>

    <template v-else>
      <!-- KPI cards -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div class="bg-white rounded-xl border border-border p-5">
          <p class="text-sm text-muted-foreground">{{ t('Platform.lang.mrr') }}</p>
          <p class="mt-2 text-2xl font-bold text-primary">{{ formatTND(store.metrics.mrr) }}</p>
          <p class="mt-1 text-xs text-muted-foreground">{{ t('Platform.lang.per_month') }}</p>
        </div>
        <div class="bg-white rounded-xl border border-border p-5">
          <p class="text-sm text-muted-foreground">{{ t('Platform.lang.total_schools') }}</p>
          <p class="mt-2 text-2xl font-bold text-foreground">{{ store.metrics.total_schools }}</p>
        </div>
        <div class="bg-white rounded-xl border border-border p-5">
          <p class="text-sm text-muted-foreground">{{ t('Platform.lang.active_schools') }}</p>
          <p class="mt-2 text-2xl font-bold text-foreground">{{ store.metrics.active_schools }}</p>
        </div>
        <div class="bg-white rounded-xl border border-border p-5">
          <p class="text-sm text-muted-foreground">{{ t('Platform.lang.on_trial') }}</p>
          <p class="mt-2 text-2xl font-bold text-foreground">{{ store.metrics.by_status.trial ?? 0 }}</p>
        </div>
      </div>

      <!-- Breakdown by plan -->
      <div class="bg-white rounded-xl border border-border p-5">
        <p class="text-sm font-medium text-foreground mb-4">{{ t('Platform.lang.by_plan') }}</p>
        <div class="space-y-3">
          <div v-for="(count, plan) in store.metrics.by_plan" :key="plan" class="flex items-center gap-3">
            <span class="w-20 text-sm text-muted-foreground capitalize">{{ plan }}</span>
            <div class="flex-1 h-2 rounded-full bg-muted overflow-hidden">
              <div
                class="h-full bg-primary rounded-full"
                :style="{ width: Math.round((count / Math.max(store.metrics.total_schools, 1)) * 100) + '%' }"
              />
            </div>
            <span class="w-8 text-end text-sm font-medium text-foreground">{{ count }}</span>
          </div>
        </div>
      </div>
    </template>
  </div>
</template>
