<script setup lang="ts">
import { onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useCommunicationStore } from '@/stores/communication'
import { formatDate } from '@/lib/utils'

const { t } = useI18n()
const comm = useCommunicationStore()

onMounted(() => {
  comm.fetchNotifications()
  comm.fetchUnreadCount()
})
</script>

<template>
  <div class="p-6 max-w-3xl mx-auto">
    <div class="flex items-center justify-between mb-6">
      <h2 class="text-lg font-semibold text-foreground">{{ t('Communication.lang.notifications') }}</h2>
      <button
        v-if="comm.unreadCount > 0"
        class="text-sm text-primary hover:underline"
        @click="comm.markAllNotificationsRead()"
      >{{ t('Communication.lang.mark_all_read') }}</button>
    </div>

    <div v-if="comm.loading" class="text-sm text-muted-foreground">{{ t('shared.lang.loading') }}</div>

    <p v-else-if="comm.notifications.length === 0" class="text-center text-sm text-muted-foreground py-12">
      {{ t('Communication.lang.no_notifications') }}
    </p>

    <ul v-else class="space-y-2">
      <li
        v-for="n in comm.notifications"
        :key="n.id"
        class="flex items-start gap-3 rounded-lg border border-border bg-white px-4 py-3"
        :class="!n.read_at ? 'border-primary/30 bg-accent/30' : ''"
      >
        <span v-if="!n.read_at" class="mt-1.5 w-2 h-2 rounded-full bg-primary shrink-0" />
        <span v-else class="mt-1.5 w-2 h-2 rounded-full bg-transparent shrink-0" />
        <div class="min-w-0 flex-1">
          <div class="flex items-center justify-between gap-2">
            <p class="text-sm font-medium text-foreground">{{ n.title }}</p>
            <span class="text-xs text-muted-foreground shrink-0">{{ formatDate(n.created_at) }}</span>
          </div>
          <p v-if="n.body" class="text-sm text-muted-foreground mt-0.5">{{ n.body }}</p>
        </div>
        <button
          v-if="!n.read_at"
          class="text-xs text-primary hover:underline shrink-0"
          @click="comm.markNotificationRead(n.id)"
        >{{ t('Communication.lang.mark_read') }}</button>
      </li>
    </ul>
  </div>
</template>
