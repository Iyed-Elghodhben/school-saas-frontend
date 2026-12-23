<script setup lang="ts">
import { computed, onMounted, watch, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { useParentStore } from '@/stores/parent'
import { formatTND, formatDate } from '@/lib/utils'

const { t } = useI18n()
const store = useParentStore()

const downloading = ref<number | null>(null)

onMounted(() => { if (store.selectedChild) store.fetchPayments(store.selectedChild.id) })
watch(() => store.selectedChild, c => { if (c) store.fetchPayments(c.id) })

const statusColor = (s: string) => ({
  paid:    'bg-green-100 text-green-700',
  pending: 'bg-yellow-100 text-yellow-700',
  overdue: 'bg-red-100 text-red-700',
  partial: 'bg-blue-100 text-blue-700',
}[s] ?? 'bg-gray-100 text-gray-600')

const totalDue  = computed(() => store.payments.reduce((s, p) => s + Number(p.amount_due), 0))
const totalPaid = computed(() => store.payments.reduce((s, p) => s + Number(p.amount_paid), 0))
const totalLeft = computed(() => totalDue.value - totalPaid.value)

async function downloadReceipt(p: typeof store.payments[0]) {
  if (!p.amount_paid || p.amount_paid <= 0) return
  downloading.value = p.id
  try {
    await store.downloadPaymentReceipt(p.id, p.label)
  } finally {
    downloading.value = null
  }
}
</script>

<template>
  <div class="space-y-6">
    <h1 class="text-xl font-bold text-foreground">{{ t('Parent.lang.payments') }}</h1>

    <div v-if="!store.selectedChild" class="text-center py-12 text-muted-foreground">
      {{ t('Parent.lang.select_child') }}
    </div>

    <template v-else>
      <!-- Summary -->
      <div class="grid grid-cols-3 gap-4">
        <div class="bg-white rounded-xl border border-border p-4">
          <p class="text-xs text-muted-foreground">{{ t('Parent.lang.total_due') }}</p>
          <p class="text-xl font-bold text-foreground mt-1">{{ formatTND(totalDue) }}</p>
        </div>
        <div class="bg-white rounded-xl border border-border p-4">
          <p class="text-xs text-muted-foreground">{{ t('Dashboard.lang.total_collected') }}</p>
          <p class="text-xl font-bold text-primary mt-1">{{ formatTND(totalPaid) }}</p>
        </div>
        <div class="bg-white rounded-xl border border-border p-4">
          <p class="text-xs text-muted-foreground">{{ t('Dashboard.lang.outstanding') }}</p>
          <p class="text-xl font-bold mt-1" :class="totalLeft > 0 ? 'text-orange-600' : 'text-primary'">
            {{ formatTND(totalLeft) }}
          </p>
        </div>
      </div>

      <!-- Table -->
      <div class="bg-white rounded-xl border border-border overflow-hidden">
        <div v-if="store.loading" class="py-10 text-center text-sm text-muted-foreground">
          {{ t('shared.lang.loading') }}
        </div>
        <div v-else-if="!store.payments.length" class="py-10 text-center text-sm text-muted-foreground">
          {{ t('Parent.lang.no_payments') }}
        </div>
        <table v-else class="w-full text-sm">
          <thead class="bg-muted/40 text-xs text-muted-foreground">
            <tr>
              <th class="text-left px-4 py-3">{{ t('Payment.lang.label') }}</th>
              <th class="text-right px-4 py-3">{{ t('Payment.lang.amount_due') }}</th>
              <th class="text-right px-4 py-3">{{ t('Payment.lang.amount_paid') }}</th>
              <th class="text-left px-4 py-3">{{ t('Payment.lang.due_date') }}</th>
              <th class="text-left px-4 py-3">{{ t('shared.lang.status') }}</th>
              <th class="text-right px-4 py-3"></th>
            </tr>
          </thead>
          <tbody class="divide-y divide-border">
            <tr v-for="p in store.payments" :key="p.id" class="hover:bg-muted/20">
              <td class="px-4 py-3 font-medium text-foreground">{{ p.label }}</td>
              <td class="px-4 py-3 text-right text-muted-foreground">{{ formatTND(p.amount_due) }}</td>
              <td class="px-4 py-3 text-right font-medium" :class="p.amount_paid > 0 ? 'text-primary' : 'text-muted-foreground'">
                {{ formatTND(p.amount_paid) }}
              </td>
              <td class="px-4 py-3 text-muted-foreground">{{ formatDate(p.due_date) }}</td>
              <td class="px-4 py-3">
                <span class="text-xs font-medium px-2 py-0.5 rounded-full" :class="statusColor(p.status)">
                  {{ t(`Payment.lang.${p.status}`) }}
                </span>
              </td>
              <td class="px-4 py-3 text-right">
                <button
                  v-if="Number(p.amount_paid) > 0"
                  @click="downloadReceipt(p)"
                  :disabled="downloading === p.id"
                  class="text-xs text-primary hover:underline disabled:opacity-50"
                >
                  {{ downloading === p.id ? '…' : t('Payment.lang.receipt') }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </template>
  </div>
</template>
