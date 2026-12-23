import { reactive } from 'vue'

interface Toast {
  id: number
  message: string
  type: 'success' | 'error'
}

const toasts = reactive<Toast[]>([])
let next = 0

function add(message: string, type: Toast['type']) {
  const id = ++next
  toasts.push({ id, message, type })
  setTimeout(() => remove(id), 3500)
}

function remove(id: number) {
  const i = toasts.findIndex(t => t.id === id)
  if (i !== -1) toasts.splice(i, 1)
}

export function useToast() {
  return {
    toasts,
    success: (msg: string) => add(msg, 'success'),
    error:   (msg: string) => add(msg, 'error'),
    remove,
  }
}
