<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ value: string }>()

const cls = computed(() => {
  const map: Record<string, string> = {
    paid:            'badge-paid',
    pending:         'badge-pending',
    overdue:         'badge-overdue',
    partial:         'badge-partial',
    male:            'bg-blue-100 text-blue-700',
    female:          'bg-pink-100 text-pink-700',
    present:         'bg-green-100 text-green-700 text-xs font-medium px-2 py-0.5 rounded-full',
    absent:          'bg-red-100 text-red-700 text-xs font-medium px-2 py-0.5 rounded-full',
    late:            'bg-yellow-100 text-yellow-700 text-xs font-medium px-2 py-0.5 rounded-full',
    early_departure: 'bg-orange-100 text-orange-700 text-xs font-medium px-2 py-0.5 rounded-full',
  }
  return map[props.value] ?? 'bg-gray-100 text-gray-600 text-xs px-2 py-0.5 rounded font-medium'
})
</script>

<template>
  <span :class="cls"><slot /></span>
</template>
