<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRouter, RouterLink, RouterView } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '@/stores/auth'
import { useConfigStore } from '@/stores/config'
import { useParentStore } from '@/stores/parent'
import Toaster from '@/components/ui/Toaster.vue'
import NotificationBell from '@/components/NotificationBell.vue'

const { t, locale } = useI18n()
const auth    = useAuthStore()
const config  = useConfigStore()
const parent  = useParentStore()
const router  = useRouter()

const dropdownOpen = ref(false)

onMounted(() => parent.fetchChildren())

const avatarInitials = computed(() => {
  const name  = auth.user?.name?.trim() ?? ''
  const parts = name.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  return name.slice(0, 2).toUpperCase() || '?'
})

const NAV_ITEMS = [
  { name: 'parent-dashboard',    labelKey: 'Parent.lang.dashboard',   icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
  { name: 'parent-grades',       labelKey: 'Parent.lang.grades',      icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2' },
  { name: 'parent-attendance',   labelKey: 'Parent.lang.attendance',  icon: 'M9 12l2 2 4-4m6 2a9 9 0 11-18 0 9 9 0 0118 0z' },
  { name: 'parent-timetable',    labelKey: 'Parent.lang.timetable',   icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z' },
  { name: 'parent-payments',     labelKey: 'Parent.lang.payments',    icon: 'M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z' },
  { name: 'parent-report-cards', labelKey: 'Parent.lang.report_cards', icon: 'M7 21h10a2 2 0 002-2V9.414a1 1 0 00-.293-.707l-5.414-5.414A1 1 0 0012.586 3H7a2 2 0 00-2 2v14a2 2 0 002 2z' },
  { name: 'parent-notifications', labelKey: 'Communication.lang.notifications', icon: 'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9' },
]

async function handleLogout() {
  await auth.logout()
  router.push({ name: 'login' })
}

function toggleLocale() {
  config.setLang(locale.value === 'fr' ? 'ar' : 'fr')
}
</script>

<template>
  <div class="flex h-screen bg-background overflow-hidden">
    <Toaster />

    <!-- Sidebar -->
    <aside class="w-60 bg-white border-r border-border flex flex-col shrink-0">

      <!-- Brand -->
      <div class="h-16 flex items-center px-5 border-b border-border">
        <span class="font-bold text-lg text-primary tracking-tight">MadraSa</span>
        <span class="ml-2 text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 font-medium">
          {{ t('Parent.lang.portal') }}
        </span>
        <div class="ms-auto">
          <NotificationBell />
        </div>
      </div>

      <!-- Child switcher -->
      <div class="px-3 py-3 border-b border-border">
        <p class="text-xs font-medium text-muted-foreground mb-2 px-1">{{ t('Parent.lang.my_children') }}</p>

        <div v-if="parent.loading && !parent.children.length" class="text-xs text-muted-foreground px-1 py-2">
          {{ t('shared.lang.loading') }}
        </div>

        <div v-else-if="!parent.children.length" class="text-xs text-muted-foreground px-1 py-2">
          {{ t('Parent.lang.no_children') }}
        </div>

        <div v-else class="space-y-1">
          <button
            v-for="child in parent.children"
            :key="child.id"
            @click="parent.selectChild(child)"
            class="w-full flex items-center gap-2 px-2 py-2 rounded-lg text-left transition-colors"
            :class="parent.selectedChild?.id === child.id
              ? 'bg-primary/10 text-primary'
              : 'text-foreground hover:bg-accent'"
          >
            <div class="w-7 h-7 rounded-full bg-emerald-100 flex items-center justify-center text-xs font-bold text-emerald-700 shrink-0">
              {{ (child.first_name[0] + child.last_name[0]).toUpperCase() }}
            </div>
            <span class="text-sm font-medium truncate">{{ child.first_name }} {{ child.last_name }}</span>
          </button>
        </div>
      </div>

      <!-- Navigation -->
      <nav class="flex-1 overflow-y-auto px-3 py-4">
        <ul class="space-y-1">
          <li v-for="item in NAV_ITEMS" :key="item.name">
            <RouterLink
              :to="{ name: item.name }"
              class="flex items-center gap-3 px-3 py-2 rounded-lg text-sm font-medium transition-colors"
              :class="$route.name === item.name
                ? 'bg-primary text-white'
                : 'text-muted-foreground hover:bg-accent hover:text-foreground'"
            >
              <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" stroke-width="1.5" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" :d="item.icon" />
              </svg>
              {{ t(item.labelKey) }}
            </RouterLink>
          </li>
        </ul>
      </nav>

      <!-- User -->
      <div class="border-t border-border p-3">
        <div class="relative">
          <button
            @click="dropdownOpen = !dropdownOpen"
            class="flex items-center gap-2 w-full px-2 py-2 rounded-lg hover:bg-accent transition-colors"
          >
            <div class="w-7 h-7 rounded-full bg-emerald-600 flex items-center justify-center text-white text-xs font-bold shrink-0">
              {{ avatarInitials }}
            </div>
            <div class="flex-1 min-w-0 text-left">
              <p class="text-xs font-medium text-foreground truncate">{{ auth.user?.name }}</p>
              <p class="text-[10px] text-muted-foreground">{{ t('Parent.lang.parent') }}</p>
            </div>
            <svg class="w-3 h-3 text-muted-foreground shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/>
            </svg>
          </button>

          <div v-if="dropdownOpen" class="absolute bottom-full left-0 w-full mb-1 bg-white rounded-lg border border-border shadow-lg z-50 overflow-hidden">
            <button @click="toggleLocale(); dropdownOpen = false" class="flex items-center gap-2 w-full px-3 py-2 text-sm text-foreground hover:bg-accent">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M21 12a9 9 0 01-9 9m9-9a9 9 0 00-9-9m9 9H3m9 9a9 9 0 01-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9m-9 9a9 9 0 019-9"/>
              </svg>
              {{ locale === 'fr' ? 'العربية' : 'Français' }}
            </button>
            <button @click="handleLogout" class="flex items-center gap-2 w-full px-3 py-2 text-sm text-destructive hover:bg-red-50">
              <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
              </svg>
              {{ t('Nav.lang.logout') }}
            </button>
          </div>
        </div>
      </div>
    </aside>

    <!-- Main content -->
    <main class="flex-1 overflow-y-auto">
      <div class="max-w-5xl mx-auto px-6 py-6">
        <RouterView />
      </div>
    </main>
  </div>
</template>
