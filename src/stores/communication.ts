import { defineStore } from 'pinia'
import { ref } from 'vue'
import ApiService from '@/core/services/ApiService'

export type AudienceType = 'all' | 'role' | 'parents_of_class' | 'users'

export interface Announcement {
  id: number
  author_id: number
  title: string
  body: string
  audience_type: AudienceType
  audience_ref: string | null
  published_at: string | null
  recipients_count?: number
  author?: { id: number; name: string }
}

export interface AppNotification {
  id: number
  type: string
  title: string
  body: string | null
  data: Record<string, unknown> | null
  read_at: string | null
  created_at: string
}

export interface PageMeta {
  current_page: number
  last_page: number
  total: number
  per_page: number
}

const emptyMeta = (): PageMeta => ({ current_page: 1, last_page: 1, total: 0, per_page: 15 })

export const useCommunicationStore = defineStore('communication', () => {
  const announcements     = ref<Announcement[]>([])
  const announcementsMeta = ref<PageMeta>(emptyMeta())
  const notifications     = ref<AppNotification[]>([])
  const notificationsMeta = ref<PageMeta>(emptyMeta())
  const unreadCount        = ref(0)
  const loading            = ref(false)

  function applyMeta(target: typeof announcementsMeta, payload: any) {
    if (payload?.current_page) {
      target.value = {
        current_page: payload.current_page,
        last_page:    payload.last_page,
        total:        payload.total,
        per_page:     payload.per_page,
      }
    }
  }

  // ── Announcements ─────────────────────────────────────────────────────────────

  async function fetchAnnouncements(filters: Record<string, string | number> = {}) {
    loading.value = true
    try {
      const { data } = await ApiService.get('/announcements', filters)
      announcements.value = data.data?.data ?? data.data ?? []
      applyMeta(announcementsMeta, data.data)
    } finally {
      loading.value = false
    }
  }

  async function createAnnouncement(payload: {
    title: string
    body: string
    audience_type: AudienceType
    audience_ref?: string
  }): Promise<Announcement> {
    const { data } = await ApiService.post('/announcements', payload)
    const created: Announcement = data.data
    announcements.value.unshift(created)
    announcementsMeta.value.total++
    return created
  }

  // ── Notifications ─────────────────────────────────────────────────────────────

  async function fetchNotifications(filters: Record<string, string | number> = {}) {
    loading.value = true
    try {
      const { data } = await ApiService.get('/notifications', filters)
      notifications.value = data.data?.data ?? data.data ?? []
      applyMeta(notificationsMeta, data.data)
    } finally {
      loading.value = false
    }
  }

  async function fetchUnreadCount(): Promise<number> {
    const { data } = await ApiService.get('/notifications/unread-count')
    unreadCount.value = data.data?.unread ?? 0
    return unreadCount.value
  }

  async function markNotificationRead(id: number): Promise<void> {
    await ApiService.patch(`/notifications/${id}/read`, {})
    const n = notifications.value.find(x => x.id === id)
    if (n && !n.read_at) {
      n.read_at = new Date().toISOString()
      unreadCount.value = Math.max(0, unreadCount.value - 1)
    }
  }

  async function markAllNotificationsRead(): Promise<void> {
    await ApiService.patch('/notifications/read-all', {})
    const now = new Date().toISOString()
    notifications.value.forEach(n => { if (!n.read_at) n.read_at = now })
    unreadCount.value = 0
  }

  return {
    announcements, announcementsMeta, notifications, notificationsMeta, unreadCount, loading,
    fetchAnnouncements, createAnnouncement,
    fetchNotifications, fetchUnreadCount, markNotificationRead, markAllNotificationsRead,
  }
})
