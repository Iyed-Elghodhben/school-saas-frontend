<script setup lang="ts">
import { ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '@/stores/auth'
import { useToast } from '@/composables/useToast'
import ApiService from '@/core/services/ApiService'
import Button from '@/components/ui/Button.vue'
import Input  from '@/components/ui/Input.vue'

const { t } = useI18n()
const auth  = useAuthStore()
const toast = useToast()

// ── Avatar initials (same logic as header) ────────────────────────────────────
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
  }
  return map[auth.user?.role ?? ''] ?? 'bg-gray-500'
})

const roleBadge = computed(() => {
  const map: Record<string, { label: string; cls: string }> = {
    director:  { label: t('Staff.lang.role_director'),  cls: 'bg-indigo-50 text-indigo-700' },
    cashier:   { label: t('Staff.lang.role_cashier'),   cls: 'bg-purple-50 text-purple-700' },
    secretary: { label: t('Staff.lang.role_secretary'), cls: 'bg-teal-50 text-teal-700' },
  }
  return map[auth.user?.role ?? ''] ?? null
})

// ── Personal info (name only — email requires verification in Stage 3) ────────
const infoForm    = ref({ name: auth.user?.name ?? '' })
const infoSaving  = ref(false)
const infoError   = ref('')
const infoSuccess = ref(false)

async function saveInfo() {
  if (!infoForm.value.name.trim()) {
    infoError.value = t('shared.lang.error')
    return
  }
  infoSaving.value  = true
  infoError.value   = ''
  infoSuccess.value = false
  try {
    await auth.updateProfile(infoForm.value.name, auth.user!.email)
    infoSuccess.value = true
    toast.success(t('Profile.lang.info_saved'))
  } catch (e: unknown) {
    const err = e as { response?: { data?: { errors?: Record<string, string[]>; message?: string } } }
    const first = err.response?.data?.errors ? Object.values(err.response.data.errors)[0]?.[0] : null
    infoError.value = first ?? err.response?.data?.message ?? t('shared.lang.error')
  } finally {
    infoSaving.value = false
  }
}

// ── Password change ───────────────────────────────────────────────────────────
const pwForm    = ref({ current_password: '', new_password: '', confirm_password: '' })
const pwSaving  = ref(false)
const pwError   = ref('')
const pwSuccess = ref(false)

async function changePassword() {
  if (!pwForm.value.current_password || !pwForm.value.new_password) {
    pwError.value = t('shared.lang.error')
    return
  }
  if (pwForm.value.new_password !== pwForm.value.confirm_password) {
    pwError.value = t('Profile.lang.passwords_mismatch')
    return
  }
  pwSaving.value  = true
  pwError.value   = ''
  pwSuccess.value = false
  try {
    await ApiService.post('/auth/change-password', {
      current_password: pwForm.value.current_password,
      new_password:     pwForm.value.new_password,
    })
    pwForm.value    = { current_password: '', new_password: '', confirm_password: '' }
    pwSuccess.value = true
    toast.success(t('Profile.lang.password_changed'))
  } catch (e: unknown) {
    const err = e as { response?: { data?: { errors?: Record<string, string[]>; message?: string } } }
    const first = err.response?.data?.errors ? Object.values(err.response.data.errors)[0]?.[0] : null
    pwError.value = first ?? err.response?.data?.message ?? t('shared.lang.error')
  } finally {
    pwSaving.value = false
  }
}
</script>

<template>
  <div class="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">

    <!-- Personal info -->
    <div class="bg-white rounded-xl border border-border overflow-hidden">

      <!-- Header with avatar -->
      <div class="px-6 py-5 border-b border-border flex items-center gap-4">
        <div
          class="w-16 h-16 rounded-full flex items-center justify-center text-white text-xl font-bold shrink-0 select-none"
          :class="avatarBg"
        >
          {{ avatarInitials }}
        </div>
        <div>
          <h2 class="font-semibold text-foreground text-lg leading-tight">{{ auth.user?.name }}</h2>
          <p class="text-sm text-muted-foreground">{{ auth.user?.email }}</p>
          <span
            v-if="roleBadge"
            class="mt-1 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium"
            :class="roleBadge.cls"
          >{{ roleBadge.label }}</span>
        </div>
      </div>

      <!-- Fields -->
      <div class="p-6 space-y-5">
        <h3 class="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
          {{ t('Profile.lang.personal_info') }}
        </h3>

        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Profile.lang.full_name') }}</label>
          <Input v-model="infoForm.name" :placeholder="t('Profile.lang.full_name')" />
        </div>

        <!-- Email — read-only until Stage 3 verification -->
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Profile.lang.email') }}</label>
          <div class="relative">
            <Input :model-value="auth.user?.email" type="email" class="bg-muted/40 text-muted-foreground cursor-not-allowed" readonly />
            <div class="absolute inset-y-0 right-3 flex items-center pointer-events-none">
              <svg class="w-4 h-4 text-muted-foreground/50" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
                  d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"/>
              </svg>
            </div>
          </div>
          <p class="text-xs text-muted-foreground">{{ t('Profile.lang.email_locked') }}</p>
        </div>

        <div v-if="infoError" class="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{{ infoError }}</div>
        <div v-if="infoSuccess" class="text-sm text-green-600 bg-green-50 rounded-md px-3 py-2">{{ t('Profile.lang.info_saved') }}</div>

        <div class="flex justify-end">
          <Button :loading="infoSaving" @click="saveInfo">{{ t('shared.lang.save') }}</Button>
        </div>
      </div>
    </div>

    <!-- Security / password -->
    <div class="bg-white rounded-xl border border-border p-6 space-y-5">
      <h3 class="text-sm font-semibold text-muted-foreground uppercase tracking-wide">
        {{ t('Profile.lang.security') }}
      </h3>

      <div class="space-y-4">
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Profile.lang.current_password') }}</label>
          <Input v-model="pwForm.current_password" type="password" autocomplete="current-password" />
        </div>
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Profile.lang.new_password') }}</label>
          <Input v-model="pwForm.new_password" type="password" autocomplete="new-password" />
        </div>
        <div class="space-y-1.5">
          <label class="text-sm font-medium text-foreground">{{ t('Profile.lang.confirm_password') }}</label>
          <Input v-model="pwForm.confirm_password" type="password" autocomplete="new-password" />
        </div>
      </div>

      <div v-if="pwError" class="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">{{ pwError }}</div>
      <div v-if="pwSuccess" class="text-sm text-green-600 bg-green-50 rounded-md px-3 py-2">{{ t('Profile.lang.password_changed') }}</div>

      <div class="flex justify-end">
        <Button :loading="pwSaving" variant="outline" @click="changePassword">
          {{ t('Profile.lang.change_password') }}
        </Button>
      </div>
    </div>

  </div>
</template>
