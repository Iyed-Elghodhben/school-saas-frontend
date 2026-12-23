<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{
  currentPage: number
  lastPage: number
  total: number
  perPage?: number
}>()

const emit = defineEmits<{ change: [page: number] }>()

const pages = computed(() => {
  const p = props.currentPage
  const l = props.lastPage
  if (l <= 7) return Array.from({ length: l }, (_, i) => i + 1)
  if (p <= 4) return [1, 2, 3, 4, 5, '…', l]
  if (p >= l - 3) return [1, '…', l - 4, l - 3, l - 2, l - 1, l]
  return [1, '…', p - 1, p, p + 1, '…', l]
})

const from = computed(() => (props.currentPage - 1) * (props.perPage ?? 25) + 1)
const to   = computed(() => Math.min(props.currentPage * (props.perPage ?? 25), props.total))
</script>

<template>
  <div v-if="lastPage > 1" class="flex items-center justify-between px-6 py-3 border-t border-border bg-white">
    <span class="text-xs text-muted-foreground">
      {{ from }}–{{ to }} / {{ total }}
    </span>
    <div class="flex items-center gap-1">
      <button
        class="w-8 h-8 flex items-center justify-center rounded text-sm transition-colors disabled:opacity-30"
        :class="currentPage === 1 ? 'text-muted-foreground' : 'hover:bg-muted text-foreground'"
        :disabled="currentPage === 1"
        @click="emit('change', currentPage - 1)"
      >
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M15 19l-7-7 7-7"/>
        </svg>
      </button>

      <template v-for="p in pages" :key="p">
        <span v-if="p === '…'" class="w-8 h-8 flex items-center justify-center text-xs text-muted-foreground">…</span>
        <button
          v-else
          class="w-8 h-8 flex items-center justify-center rounded text-sm font-medium transition-colors"
          :class="p === currentPage
            ? 'bg-primary text-primary-foreground'
            : 'hover:bg-muted text-foreground'"
          @click="emit('change', p as number)"
        >
          {{ p }}
        </button>
      </template>

      <button
        class="w-8 h-8 flex items-center justify-center rounded text-sm transition-colors disabled:opacity-30"
        :class="currentPage === lastPage ? 'text-muted-foreground' : 'hover:bg-muted text-foreground'"
        :disabled="currentPage === lastPage"
        @click="emit('change', currentPage + 1)"
      >
        <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M9 5l7 7-7 7"/>
        </svg>
      </button>
    </div>
  </div>
</template>
