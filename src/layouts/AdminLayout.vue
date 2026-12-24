<script setup lang="ts">
import { useRouter, RouterLink, RouterView } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '@/stores/auth'
import { useConfigStore } from '@/stores/config'
import Toaster from '@/components/ui/Toaster.vue'

const { t, locale } = useI18n()
const auth   = useAuthStore()
const config = useConfigStore()
const router = useRouter()

const NAV_ITEMS = [
  { name: 'admin-dashboard', labelKey: 'Platform.lang.dashboard', icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
  { name: 'admin-schools',   labelKey: 'Platform.lang.schools',   icon: 'M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4' },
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
      <div class="h-16 flex items-center gap-2 px-5 border-b border-border">
        <span class="font-bold text-lg text-primary tracking-tight">MadraSa</span>
        <span class="text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 font-medium">
          {{ t('Platform.lang.console') }}
        </span>
      </div>

      <nav class="flex-1 py-4 px-3 space-y-1">
        <RouterLink
          v-for="item in NAV_ITEMS"
          :key="item.name"
          :to="{ name: item.name }"
          class="flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors"
          :class="$route.name === item.name
            ? 'bg-accent text-primary'
            : 'text-muted-foreground hover:bg-muted hover:text-foreground'"
        >
          <svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" :d="item.icon" />
          </svg>
          {{ t(item.labelKey) }}
        </RouterLink>
      </nav>

      <div class="p-3 border-t border-border">
        <p class="px-3 text-sm font-medium text-foreground truncate">{{ auth.user?.name }}</p>
        <p class="px-3 text-xs text-muted-foreground truncate mb-2">{{ auth.user?.email }}</p>
        <button
          class="flex items-center gap-2 w-full px-3 py-2 rounded-lg text-sm text-destructive hover:bg-red-50 transition-colors"
          @click="handleLogout"
        >
          <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
          </svg>
          {{ t('Nav.lang.logout') }}
        </button>
      </div>
    </aside>

    <!-- Main -->
    <div class="flex-1 flex flex-col overflow-hidden">
      <header class="h-16 bg-white border-b border-border flex items-center justify-between px-6 shrink-0">
        <h1 class="font-semibold text-foreground">{{ t(`Platform.lang.${$route.name === 'admin-schools' ? 'schools' : 'dashboard'}`) }}</h1>
        <button
          class="text-xs text-muted-foreground hover:text-foreground transition-colors px-3 py-1 rounded border border-border"
          @click="toggleLocale"
        >
          {{ locale === 'fr' ? 'عربية' : 'Français' }}
        </button>
      </header>

      <main class="flex-1 overflow-y-auto p-6">
        <RouterView />
      </main>
    </div>
  </div>
</template>
