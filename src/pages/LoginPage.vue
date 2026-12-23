<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from 'vue-i18n'
import { useAuthStore } from '@/stores/auth'
import { useConfigStore } from '@/stores/config'
import Button from '@/components/ui/Button.vue'
import Input  from '@/components/ui/Input.vue'
import Card   from '@/components/ui/Card.vue'

const { t, locale } = useI18n()
const router = useRouter()
const auth   = useAuthStore()
const config = useConfigStore()

const email    = ref('')
const password = ref('')
const loading  = ref(false)
const error    = ref('')

async function handleLogin() {
  error.value   = ''
  loading.value = true
  try {
    await auth.login(email.value, password.value)
    router.push({ name: 'dashboard' })
  } catch {
    error.value = t('Auth.lang.invalid')
  } finally {
    loading.value = false
  }
}

function toggleLocale() {
  config.setLang(locale.value === 'fr' ? 'ar' : 'fr')
}
</script>

<template>
  <div class="min-h-screen bg-gradient-to-br from-emerald-50 to-white flex items-center justify-center p-4">

    <!-- Language toggle -->
    <button
      class="absolute top-4 right-4 text-sm text-muted-foreground hover:text-foreground transition-colors"
      @click="toggleLocale"
    >
      {{ locale === 'fr' ? 'عربية' : 'Français' }}
    </button>

    <div class="w-full max-w-sm space-y-6">

      <!-- Logo / Brand -->
      <div class="text-center">
        <div class="inline-flex items-center justify-center w-14 h-14 rounded-2xl bg-primary mb-4">
          <svg class="w-8 h-8 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2"
              d="M12 14l9-5-9-5-9 5 9 5zm0 0l6.16-3.422a12.083 12.083 0 01.665 6.479A11.952 11.952 0 0012 20.055a11.952 11.952 0 00-6.824-2.998 12.078 12.078 0 01.665-6.479L12 14z"/>
          </svg>
        </div>
        <h1 class="text-2xl font-bold text-foreground">{{ t('App.lang.name') }}</h1>
        <p class="text-sm text-muted-foreground mt-1">{{ t('App.lang.tagline') }}</p>
      </div>

      <!-- Login Card -->
      <Card class="p-6">
        <form class="space-y-4" @submit.prevent="handleLogin">

          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Auth.lang.email') }}</label>
            <Input
              v-model="email"
              type="email"
              :placeholder="t('Auth.lang.email')"
              :disabled="loading"
              autocomplete="email"
            />
          </div>

          <div class="space-y-1.5">
            <label class="text-sm font-medium text-foreground">{{ t('Auth.lang.password') }}</label>
            <Input
              v-model="password"
              type="password"
              :placeholder="t('Auth.lang.password')"
              :disabled="loading"
              autocomplete="current-password"
            />
          </div>

          <!-- Error -->
          <div v-if="error" class="text-sm text-destructive bg-destructive/10 rounded-md px-3 py-2">
            {{ error }}
          </div>

          <Button type="submit" class="w-full" :loading="loading">
            {{ loading ? t('Auth.lang.signing_in') : t('Auth.lang.login') }}
          </Button>

        </form>
      </Card>

      <p class="text-center text-xs text-muted-foreground">
        MadraSa © {{ new Date().getFullYear() }}
      </p>
    </div>
  </div>
</template>
