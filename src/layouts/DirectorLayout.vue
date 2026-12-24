<script setup lang="ts">
import { computed, ref } from 'vue'
import { useRouter, RouterLink, RouterView } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '@/stores/auth'
import { useConfigStore } from '@/stores/config'
import { useOnboardingStore } from '@/stores/onboarding'
import Toaster from '@/components/ui/Toaster.vue'
import NotificationBell from '@/components/NotificationBell.vue'
import SubscriptionBanner from '@/components/SubscriptionBanner.vue'

const { t, locale } = useI18n()
const auth       = useAuthStore()
const config     = useConfigStore()
const onboarding = useOnboardingStore()
const router     = useRouter()

const dropdownOpen = ref(false)

const ALL_NAV_ITEMS = [
  { name: 'dashboard',       icon: 'M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 001 1h3m10-11l2 2m-2-2v10a1 1 0 01-1 1h-3m-6 0a1 1 0 001-1v-4a1 1 0 011-1h2a1 1 0 011 1v4a1 1 0 001 1m-6 0h6' },
  { name: 'teacher-classes', icon: 'M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z' },
  { name: 'students',        icon: 'M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z' },
  { name: 'classes',      icon: 'M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10' },
  { name: 'enrollments',  icon: 'M9 12h6m-3-3v6m-7 4h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z' },
  { name: 'timetable',    icon: 'M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z' },
  { name: 'attendance',   icon: 'M9 5H7a2 2 0 00-2 2v12a2 2 0 002 2h10a2 2 0 002-2V7a2 2 0 00-2-2h-2M9 5a2 2 0 002 2h2a2 2 0 002-2M9 5a2 2 0 012-2h2a2 2 0 012 2m-6 9l2 2 4-4' },
  { name: 'exams',        icon: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' },
  { name: 'report-cards', icon: 'M9 17v-2m3 2v-4m3 4v-6m2 10H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z' },
  { name: 'library',      icon: 'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253' },
  { name: 'rooms',        icon: 'M3 21h18M5 21V7l8-4v18M19 21V10l-6-3M9 9v.01M9 12v.01M9 15v.01' },
  { name: 'payments',     icon: 'M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z' },
  { name: 'fees',         icon: 'M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2zM10 8.5a.5.5 0 11-1 0 .5.5 0 011 0zm5 5a.5.5 0 11-1 0 .5.5 0 011 0z' },
  { name: 'reports',      icon: 'M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z' },
  { name: 'announcements', icon: 'M11 5.882V19.24a1.76 1.76 0 01-3.417.592l-2.147-6.15M18 13a3 3 0 100-6M5.436 13.683A4.001 4.001 0 017 6h1.832c4.1 0 7.625-1.234 9.168-3v14c-1.543-1.766-5.067-3-9.168-3H7a3.988 3.988 0 01-1.564-.317z' },
  { name: 'notifications', icon: 'M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6.002 6.002 0 00-4-5.659V5a2 2 0 10-4 0v.341C7.67 6.165 6 8.388 6 11v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9' },
]

const ROLE_ROUTES: Record<string, string[]> = {
  director:  ['dashboard', 'students', 'classes', 'enrollments', 'timetable', 'attendance', 'exams', 'report-cards', 'library', 'rooms', 'payments', 'fees', 'reports', 'announcements', 'notifications'],
  cashier:   ['dashboard', 'students', 'payments', 'reports', 'notifications'],
  secretary: ['dashboard', 'students', 'classes', 'enrollments', 'timetable', 'attendance', 'library', 'rooms', 'payments', 'announcements', 'notifications'],
  teacher:   ['teacher-classes', 'timetable', 'attendance', 'exams', 'library', 'rooms', 'notifications'],
}

const navItems = computed(() => {
  const role    = auth.user?.role ?? 'director'
  const allowed = ROLE_ROUTES[role] ?? ROLE_ROUTES.director
  return ALL_NAV_ITEMS.filter(item => allowed.includes(item.name))
})

const roleBadge = computed(() => {
  const map: Record<string, { label: string; cls: string }> = {
    director:  { label: t('Staff.lang.role_director'),  cls: 'bg-indigo-50 text-indigo-700' },
    cashier:   { label: t('Staff.lang.role_cashier'),   cls: 'bg-purple-50 text-purple-700' },
    secretary: { label: t('Staff.lang.role_secretary'), cls: 'bg-teal-50 text-teal-700' },
    teacher:   { label: t('Staff.lang.role_teacher'),   cls: 'bg-blue-50 text-blue-700' },
  }
  return map[auth.user?.role ?? ''] ?? null
})

const avatarInitials = computed(() => {
  const name  = auth.user?.name?.trim() ?? ''
  const parts = name.split(/\s+/).filter(Boolean)
  if (parts.length >= 2) return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase()
  return name.slice(0, 2).toUpperCase() || '?'
})

const avatarBg = computed(() => {
  const map: Record<string, string> = {
    director:  'bg-indigo-600',
    cashier:   'bg-purple-600',
    secretary: 'bg-teal-600',
    teacher:   'bg-blue-600',
  }
  return map[auth.user?.role ?? ''] ?? 'bg-gray-500'
})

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
      <div class="h-16 flex items-center gap-3 px-5 border-b border-border">
        <div class="w-8 h-8 rounded-lg bg-primary flex items-center justify-center shrink-0">
          <svg class="w-5 h-5 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
              d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z"/>
          </svg>
        </div>
        <span class="font-bold text-foreground text-sm">{{ t('App.lang.name') }}</span>
      </div>

      <!-- Nav items -->
      <nav class="flex-1 py-4 px-3 space-y-1">
        <template v-for="item in navItems" :key="item.name">
          <!-- Locked nav item (onboarding not done) -->
          <div
            v-if="!onboarding.done && item.name !== 'settings'"
            class="flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium text-muted-foreground/40 cursor-not-allowed select-none"
            :title="t('Onboarding.lang.locked_hint')"
          >
            <svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" :d="item.icon"/>
            </svg>
            <span class="flex-1">{{ t(`Nav.lang.${item.name}`) }}</span>
            <svg class="w-3.5 h-3.5 shrink-0 opacity-60" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/>
            </svg>
          </div>
          <!-- Normal nav item -->
          <RouterLink
            v-else
            :to="'/' + item.name"
            class="flex items-center gap-3 px-3 py-2 rounded-md text-sm font-medium transition-colors"
            :class="$route.name === item.name || ($route.name === 'student-detail' && item.name === 'students')
              ? 'bg-accent text-primary'
              : 'text-muted-foreground hover:bg-muted hover:text-foreground'"
          >
            <svg class="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" :d="item.icon"/>
            </svg>
            {{ t(`Nav.lang.${item.name}`) }}
          </RouterLink>
        </template>
      </nav>

    </aside>

    <!-- Main content -->
    <div class="flex-1 flex flex-col overflow-hidden">

      <!-- Topbar -->
      <header class="h-16 bg-white border-b border-border flex items-center justify-between px-6 shrink-0">
        <h1 class="font-semibold text-foreground">{{ t(`Nav.lang.${$route.name as string}`) }}</h1>

        <div class="flex items-center gap-3">

          <!-- Notifications -->
          <NotificationBell />

          <!-- Language toggle -->
          <button
            class="text-xs text-muted-foreground hover:text-foreground transition-colors px-3 py-1 rounded border border-border"
            @click="toggleLocale"
          >
            {{ locale === 'fr' ? 'عربية' : 'Français' }}
          </button>

          <div class="w-px h-6 bg-border" />

          <!-- User dropdown -->
          <div class="relative">

            <!-- Backdrop — closes dropdown when clicking outside -->
            <div
              v-if="dropdownOpen"
              class="fixed inset-0 z-10"
              @click="dropdownOpen = false"
            />

            <!-- Trigger button -->
            <button
              class="flex items-center gap-2.5 rounded-lg pl-1 pr-3 py-1.5 hover:bg-muted transition-colors"
              @click.stop="dropdownOpen = !dropdownOpen"
            >
              <!-- Avatar circle -->
              <div
                class="w-8 h-8 rounded-full flex items-center justify-center text-white text-xs font-bold shrink-0 select-none"
                :class="avatarBg"
              >
                {{ avatarInitials }}
              </div>
              <!-- Name -->
              <span class="text-sm font-medium text-foreground max-w-[120px] truncate hidden sm:block">
                {{ auth.user?.name }}
              </span>
              <!-- Chevron -->
              <svg
                class="w-4 h-4 text-muted-foreground transition-transform duration-150"
                :class="dropdownOpen ? 'rotate-180' : ''"
                fill="none" stroke="currentColor" viewBox="0 0 24 24"
              >
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 9l-7 7-7-7"/>
              </svg>
            </button>

            <!-- Dropdown panel -->
            <Transition
              enter-active-class="transition ease-out duration-100"
              enter-from-class="opacity-0 scale-95"
              enter-to-class="opacity-100 scale-100"
              leave-active-class="transition ease-in duration-75"
              leave-from-class="opacity-100 scale-100"
              leave-to-class="opacity-0 scale-95"
            >
              <div
                v-if="dropdownOpen"
                class="absolute right-0 top-full mt-2 w-64 bg-white rounded-xl border border-border shadow-lg z-20 overflow-hidden origin-top-right"
              >
                <!-- User info -->
                <div class="px-4 py-3 border-b border-border">
                  <div class="flex items-center gap-3">
                    <div
                      class="w-10 h-10 rounded-full flex items-center justify-center text-white text-sm font-bold shrink-0 select-none"
                      :class="avatarBg"
                    >
                      {{ avatarInitials }}
                    </div>
                    <div class="min-w-0">
                      <p class="text-sm font-semibold text-foreground truncate">{{ auth.user?.name }}</p>
                      <p class="text-xs text-muted-foreground truncate">{{ auth.user?.email }}</p>
                      <span
                        v-if="roleBadge"
                        class="mt-1 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium"
                        :class="roleBadge.cls"
                      >{{ roleBadge.label }}</span>
                    </div>
                  </div>
                </div>

                <!-- Actions -->
                <div class="p-1.5 space-y-0.5">

                  <!-- Mon profil — all roles -->
                  <RouterLink
                    to="/profile"
                    class="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-foreground hover:bg-muted transition-colors"
                    @click="dropdownOpen = false"
                  >
                    <svg class="w-4 h-4 text-muted-foreground shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"
                        d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z"/>
                    </svg>
                    {{ t('Nav.lang.profile') }}
                  </RouterLink>

                  <!-- Paramètres école — directors only -->
                  <RouterLink
                    v-if="auth.isDirector"
                    to="/settings"
                    class="flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-foreground hover:bg-muted transition-colors"
                    @click="dropdownOpen = false"
                  >
                    <svg class="w-4 h-4 text-muted-foreground shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"
                        d="M10.325 4.317c.426-1.756 2.924-1.756 3.35 0a1.724 1.724 0 002.573 1.066c1.543-.94 3.31.826 2.37 2.37a1.724 1.724 0 001.065 2.572c1.756.426 1.756 2.924 0 3.35a1.724 1.724 0 00-1.066 2.573c.94 1.543-.826 3.31-2.37 2.37a1.724 1.724 0 00-2.572 1.065c-.426 1.756-2.924 1.756-3.35 0a1.724 1.724 0 00-2.573-1.066c-1.543.94-3.31-.826-2.37-2.37a1.724 1.724 0 00-1.065-2.572c-1.756-.426-1.756-2.924 0-3.35a1.724 1.724 0 001.066-2.573c-.94-1.543.826-3.31 2.37-2.37.996.608 2.296.07 2.572-1.065z M15 12a3 3 0 11-6 0 3 3 0 016 0z"/>
                    </svg>
                    {{ t('Nav.lang.settings') }}
                  </RouterLink>

                  <div class="my-1 border-t border-border" />

                  <button
                    class="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-sm text-red-600 hover:bg-red-50 transition-colors"
                    @click="handleLogout"
                  >
                    <svg class="w-4 h-4 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5"
                        d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1"/>
                    </svg>
                    {{ t('Nav.lang.logout') }}
                  </button>
                </div>
              </div>
            </Transition>

          </div>
        </div>
      </header>

      <!-- Subscription banner (suspended / trial ending) -->
      <SubscriptionBanner class="shrink-0" />

      <!-- Onboarding banner -->
      <div
        v-if="!onboarding.done"
        class="shrink-0 bg-indigo-50 border-b border-indigo-100 px-6 py-3"
      >
        <div class="flex items-center gap-4">
          <svg class="w-5 h-5 text-indigo-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
              d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/>
          </svg>
          <p class="text-sm text-indigo-700 font-medium">{{ t('Onboarding.lang.welcome') }}</p>
        </div>
        <div class="mt-2 ml-9 flex items-center gap-6">

          <!-- Step 1: Profil école -->
          <div class="flex items-center gap-1.5">
            <svg v-if="onboarding.profileDone" class="w-4 h-4 text-emerald-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/>
            </svg>
            <div v-else class="w-4 h-4 rounded-full border-2 border-indigo-300 shrink-0" />
            <span class="text-xs font-medium" :class="onboarding.profileDone ? 'text-emerald-600 line-through' : 'text-indigo-700'">
              {{ t('Onboarding.lang.step_profile') }}
            </span>
          </div>

          <div class="w-px h-3 bg-indigo-200" />

          <!-- Step 2: Année scolaire -->
          <div class="flex items-center gap-1.5">
            <svg v-if="onboarding.yearDone" class="w-4 h-4 text-emerald-500 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" d="M5 13l4 4L19 7"/>
            </svg>
            <div v-else class="w-4 h-4 rounded-full border-2 border-indigo-300 shrink-0" />
            <span class="text-xs font-medium" :class="onboarding.yearDone ? 'text-emerald-600 line-through' : 'text-indigo-700'">
              {{ t('Onboarding.lang.step_year') }}
            </span>
          </div>

        </div>
      </div>

      <!-- Page content -->
      <main class="flex-1 overflow-auto p-6">
        <RouterView />
      </main>
    </div>
  </div>
</template>
