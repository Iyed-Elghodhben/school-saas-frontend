<script setup lang="ts">
import { onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useDashboardStore } from '@/stores/dashboard'
import { formatTND, formatDate } from '@/lib/utils'
import Badge from '@/components/ui/Badge.vue'

const { t }  = useI18n()
const router = useRouter()
const store  = useDashboardStore()

onMounted(() => store.fetch())
</script>

<template>
  <div class="space-y-6">

    <!-- Loading -->
    <div v-if="store.loading" class="flex items-center justify-center h-40 text-muted-foreground">
      <svg class="animate-spin w-6 h-6 mr-2" fill="none" viewBox="0 0 24 24">
        <circle class="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" stroke-width="4"/>
        <path class="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z"/>
      </svg>
      {{ t('shared.lang.loading') }}
    </div>

    <template v-else-if="store.stats">

      <!-- KPI cards -->
      <div class="grid grid-cols-2 lg:grid-cols-4 gap-4">

        <div class="bg-white rounded-xl border border-border p-5">
          <p class="text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Dashboard.lang.total_collected') }}</p>
          <p class="mt-2 text-2xl font-bold text-primary">{{ formatTND(store.stats.total_collected) }}</p>
          <p class="mt-1 text-xs text-muted-foreground">{{ store.stats.paid_count }} {{ t('Payment.lang.paid') }}</p>
        </div>

        <div class="bg-white rounded-xl border border-border p-5">
          <p class="text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Dashboard.lang.outstanding') }}</p>
          <p class="mt-2 text-2xl font-bold text-foreground">{{ formatTND(store.stats.total_outstanding) }}</p>
          <p class="mt-1 text-xs text-muted-foreground">{{ store.stats.pending_count }} {{ t('Payment.lang.pending') }}</p>
        </div>

        <div class="bg-white rounded-xl border border-border p-5">
          <p class="text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Dashboard.lang.overdue') }}</p>
          <p class="mt-2 text-2xl font-bold text-destructive">{{ store.stats.overdue_count }}</p>
          <p class="mt-1 text-xs text-muted-foreground">{{ t('Payment.lang.overdue') }}</p>
        </div>

        <div class="bg-white rounded-xl border border-border p-5">
          <p class="text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Dashboard.lang.total_payments') }}</p>
          <p class="mt-2 text-2xl font-bold text-foreground">{{ store.stats.total_payments }}</p>
          <p class="mt-1 text-xs text-muted-foreground">{{ formatTND(store.stats.total_due) }} {{ t('Dashboard.lang.amount_due') }}</p>
        </div>

      </div>

      <!-- Overdue payments -->
      <div class="bg-white rounded-xl border border-border overflow-hidden">
        <div class="flex items-center justify-between px-6 py-4 border-b border-border">
          <h2 class="font-semibold text-foreground">{{ t('Dashboard.lang.overdue_payments') }}</h2>
          <button
            class="text-xs text-primary hover:underline font-medium"
            @click="router.push({ name: 'payments', query: { status: 'overdue' } })"
          >
            {{ t('shared.lang.actions') }} →
          </button>
        </div>

        <div v-if="store.overduePayments.length === 0" class="px-6 py-10 text-center text-muted-foreground text-sm">
          {{ t('Dashboard.lang.no_overdue') }}
        </div>

        <table v-else class="w-full text-sm">
          <thead>
            <tr class="border-b border-border bg-muted/30">
              <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Dashboard.lang.student') }}</th>
              <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Dashboard.lang.label') }}</th>
              <th class="text-right px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Dashboard.lang.amount_due') }}</th>
              <th class="text-left px-6 py-3 text-xs font-medium text-muted-foreground uppercase tracking-wide">{{ t('Dashboard.lang.due_date') }}</th>
              <th class="px-6 py-3"></th>
            </tr>
          </thead>
          <tbody>
            <tr
              v-for="p in store.overduePayments"
              :key="p.id"
              class="border-b border-border last:border-0 hover:bg-muted/20 transition-colors cursor-pointer"
              @click="p.student && router.push({ name: 'student-detail', params: { id: p.student.id } })"
            >
              <td class="px-6 py-3 font-medium text-foreground">
                {{ p.student ? `${p.student.first_name} ${p.student.last_name}` : '—' }}
              </td>
              <td class="px-6 py-3 text-muted-foreground">{{ p.label }}</td>
              <td class="px-6 py-3 text-right font-medium text-destructive">{{ formatTND(p.amount_due - p.amount_paid) }}</td>
              <td class="px-6 py-3 text-muted-foreground">{{ formatDate(p.due_date) }}</td>
              <td class="px-6 py-3"><Badge value="overdue">{{ t('Payment.lang.overdue') }}</Badge></td>
            </tr>
          </tbody>
        </table>
      </div>

    </template>

    <!-- Error -->
    <div v-else-if="store.error" class="text-center text-destructive text-sm py-10">
      {{ t('shared.lang.error') }}
    </div>

  </div>
</template>
