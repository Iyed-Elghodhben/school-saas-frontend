<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useCommunicationStore } from '@/stores/communication'
import { useAuthStore } from '@/stores/auth'

const { t } = useI18n()
const comm   = useCommunicationStore()
const auth   = useAuthStore()
const router = useRouter()

const open = ref(false)

const seeAllRoute = computed(() =>
  auth.user?.role === 'parent' ? 'parent-notifications' : 'notifications',
)

async function toggle() {
  open.value = !open.value
  if (open.value) await comm.fetchNotifications({ per_page: 8 })
}

function goToAll() {
  open.value = false
  router.push({ name: seeAllRoute.value })
}

async function onItemClick(id: number, read: boolean) {
  if (!read) await comm.markNotificationRead(id)
}

onMounted(() => { comm.fetchUnreadCount() })
</script>

<template>
  <div class="relative">
    <!-- Backdrop -->
    <div v-if="open" class="fixed inset-0 z-10" @click="open = false" />

    <!-- Bell trigger -->
    <button
      class="relative flex items-center justify-center w-9 h-9 rounded-lg hover:bg-muted transition-colors"
      :aria-label="t('Communication.lang.notifications')"
      @click.stop="toggle"
    >
      <svg class="w-5 h-5 text-muted-foreground" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"
          d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
      </svg>
      <span
        v-if="comm.unreadCount > 0"
        class="absolute -top-0.5 -right-0.5 min-w-[18px] h-[18px] px-1 rounded-full bg-destructive text-white text-[10px] font-bold flex items-center justify-center"
      >{{ comm.unreadCount > 99 ? '99+' : comm.unreadCount }}</span>
    </button>

    <!-- Dropdown -->
    <Transition
      enter-active-class="transition ease-out duration-100"
      enter-from-class="opacity-0 scale-95"
      enter-to-class="opacity-100 scale-100"
      leave-active-class="transition ease-in duration-75"
      leave-from-class="opacity-100 scale-100"
      leave-to-class="opacity-0 scale-95"
    >
      <div
        v-if="open"
        class="absolute end-0 top-full mt-2 w-80 bg-white rounded-xl border border-border shadow-lg z-20 overflow-hidden origin-top-right"
      >
        <div class="flex items-center justify-between px-4 py-3 border-b border-border">
          <span class="text-sm font-semibold text-foreground">{{ t('Communication.lang.notifications') }}</span>
          <button
            v-if="comm.unreadCount > 0"
            class="text-xs text-primary hover:underline"
            @click="comm.markAllNotificationsRead()"
          >{{ t('Communication.lang.mark_all_read') }}</button>
        </div>

        <div class="max-h-80 overflow-y-auto">
          <p v-if="comm.notifications.length === 0" class="px-4 py-6 text-center text-sm text-muted-foreground">
            {{ t('Communication.lang.no_notifications') }}
          </p>
          <button
            v-for="n in comm.notifications"
            :key="n.id"
            class="w-full text-start px-4 py-3 border-b border-border/60 hover:bg-muted transition-colors"
            :class="!n.read_at ? 'bg-accent/40' : ''"
            @click="onItemClick(n.id, !!n.read_at)"
          >
            <div class="flex items-start gap-2">
              <span v-if="!n.read_at" class="mt-1.5 w-2 h-2 rounded-full bg-primary shrink-0" />
              <div class="min-w-0 flex-1">
                <p class="text-sm font-medium text-foreground truncate">{{ n.title }}</p>
                <p v-if="n.body" class="text-xs text-muted-foreground line-clamp-2">{{ n.body }}</p>
              </div>
            </div>
          </button>
        </div>

        <button
          class="w-full px-4 py-2.5 text-sm text-primary hover:bg-muted transition-colors border-t border-border"
          @click="goToAll"
        >{{ t('Communication.lang.see_all') }}</button>
      </div>
    </Transition>
  </div>
</template>
