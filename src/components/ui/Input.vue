<script setup lang="ts">
import { cn } from '@/lib/utils'

const props = defineProps<{
  class?: string
  type?: string
  placeholder?: string
  modelValue?: string | number | null
  label?: string
  required?: boolean
  disabled?: boolean
}>()

defineEmits(['update:modelValue'])
</script>

<template>
  <div v-if="props.label" :class="props.class ? undefined : 'w-full'">
    <label class="block text-sm font-medium text-foreground mb-1.5">
      {{ props.label }}<span v-if="props.required" class="text-destructive"> *</span>
    </label>
    <input
      v-bind="$attrs"
      :type="props.type ?? 'text'"
      :placeholder="props.placeholder"
      :value="props.modelValue"
      :disabled="props.disabled"
      :class="cn(
        'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background',
        'placeholder:text-muted-foreground',
        'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
        'disabled:cursor-not-allowed disabled:opacity-50'
      )"
      @input="$emit('update:modelValue', ($event.target as HTMLInputElement).value)"
    />
  </div>
  <input
    v-else
    v-bind="$attrs"
    :type="props.type ?? 'text'"
    :placeholder="props.placeholder"
    :value="props.modelValue"
    :disabled="props.disabled"
    :class="cn(
      'flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background',
      'placeholder:text-muted-foreground',
      'focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2',
      'disabled:cursor-not-allowed disabled:opacity-50',
      props.class
    )"
    @input="$emit('update:modelValue', ($event.target as HTMLInputElement).value)"
  />
</template>
