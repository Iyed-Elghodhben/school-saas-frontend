<script setup lang="ts">
import { onMounted, reactive, ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { usePlatformStore, type Plan, type AdminSchool } from '@/stores/platform'
import { formatDate } from '@/lib/utils'
import Modal from '@/components/ui/Modal.vue'
import Button from '@/components/ui/Button.vue'

const { t } = useI18n()
const store = usePlatformStore()

const PLANS: Plan[] = ['starter', 'growth', 'scale']

const showModal = ref(false)
const saving    = ref(false)
const error     = ref('')

const form = reactive({
  name: '', email: '', plan: 'starter' as Plan,
  director_name: '', director_email: '', director_password: '',
})

function openModal() {
  Object.assign(form, { name: '', email: '', plan: 'starter', director_name: '', director_email: '', director_password: '' })
  error.value = ''
  showModal.value = true
}

function statusClass(status: string): string {
  return {
    active:   'bg-emerald-50 text-emerald-700',
    trial:    'bg-amber-50 text-amber-700',
    inactive: 'bg-red-50 text-red-700',
  }[status] ?? 'bg-gray-100 text-gray-600'
}

async function submit() {
  if (!form.name.trim() || !form.director_name.trim() || !form.director_email.trim() || form.director_password.length < 8) {
    error.value = t('Platform.lang.err_required')
    return
  }
  saving.value = true
  error.value = ''
  try {
    await store.onboardSchool({
      name: form.name.trim(),
      email: form.email.trim() || undefined,
      plan: form.plan,
      director_name: form.director_name.trim(),
      director_email: form.director_email.trim(),
      director_password: form.director_password,
    })
    showModal.value = false
  } catch (e: any) {
    error.value = e?.response?.data?.status?.message ?? t('shared.lang.error')
  } finally {
    saving.value = false
  }
}

async function onChangePlan(school: AdminSchool, event: Event) {
  const plan = (event.target as HTMLSelectElement).value as Plan
  await store.changePlan(school.id, plan)
}

onMounted(() => store.fetchSchools())
</script>

<template>
  <div>
    <div class="flex items-center justify-between mb-6">
      <h2 class="text-lg font-semibold text-foreground">{{ t('Platform.lang.schools') }}</h2>
      <Button @click="openModal">{{ t('Platform.lang.onboard_school') }}</Button>
    </div>

    <div v-if="store.loading" class="text-sm text-muted-foreground">{{ t('shared.lang.loading') }}</div>

    <div v-else class="bg-white rounded-xl border border-border overflow-x-auto">
      <table class="w-full text-sm">
        <thead>
          <tr class="border-b border-border text-start text-xs text-muted-foreground uppercase">
            <th class="px-4 py-3 text-start font-medium">{{ t('Platform.lang.school') }}</th>
            <th class="px-4 py-3 text-start font-medium">{{ t('Platform.lang.plan') }}</th>
            <th class="px-4 py-3 text-start font-medium">{{ t('shared.lang.status') }}</th>
            <th class="px-4 py-3 text-start font-medium">{{ t('Platform.lang.trial_ends') }}</th>
            <th class="px-4 py-3 text-end font-medium">{{ t('shared.lang.actions') }}</th>
          </tr>
        </thead>
        <tbody>
          <tr v-for="s in store.schools" :key="s.id" class="border-b border-border/60 last:border-0">
            <td class="px-4 py-3">
              <p class="font-medium text-foreground">{{ s.name }}</p>
              <p class="text-xs text-muted-foreground">{{ s.email ?? '—' }} · {{ s.users_count ?? 0 }} {{ t('Platform.lang.users') }}</p>
            </td>
            <td class="px-4 py-3">
              <select
                :value="s.plan"
                class="rounded-md border border-border px-2 py-1 text-xs bg-white"
                @change="onChangePlan(s, $event)"
              >
                <option v-for="p in PLANS" :key="p" :value="p">{{ p }}</option>
              </select>
            </td>
            <td class="px-4 py-3">
              <span class="inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium" :class="statusClass(s.status)">
                {{ t(`Platform.lang.status_${s.status}`) }}
              </span>
            </td>
            <td class="px-4 py-3 text-muted-foreground">{{ s.trial_ends_at ? formatDate(s.trial_ends_at) : '—' }}</td>
            <td class="px-4 py-3 text-end">
              <button
                v-if="s.status !== 'inactive'"
                class="text-xs text-destructive hover:underline"
                @click="store.suspend(s.id)"
              >{{ t('Platform.lang.suspend') }}</button>
              <button
                v-else
                class="text-xs text-primary hover:underline"
                @click="store.activate(s.id)"
              >{{ t('Platform.lang.activate') }}</button>
            </td>
          </tr>
          <tr v-if="store.schools.length === 0">
            <td colspan="5" class="px-4 py-10 text-center text-sm text-muted-foreground">{{ t('Platform.lang.no_schools') }}</td>
          </tr>
        </tbody>
      </table>
    </div>

    <!-- Onboarding modal -->
    <Modal :show="showModal" :title="t('Platform.lang.onboard_school')" @close="showModal = false">
      <form class="p-6 space-y-4" @submit.prevent="submit">
        <div>
          <label class="block text-sm font-medium text-foreground mb-1">{{ t('Platform.lang.school_name') }}</label>
          <input v-model="form.name" type="text" class="w-full rounded-lg border border-border px-3 py-2 text-sm" />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-sm font-medium text-foreground mb-1">{{ t('Platform.lang.school_email') }}</label>
            <input v-model="form.email" type="email" class="w-full rounded-lg border border-border px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block text-sm font-medium text-foreground mb-1">{{ t('Platform.lang.plan') }}</label>
            <select v-model="form.plan" class="w-full rounded-lg border border-border px-3 py-2 text-sm">
              <option v-for="p in PLANS" :key="p" :value="p">{{ p }}</option>
            </select>
          </div>
        </div>
        <hr class="border-border" />
        <p class="text-sm font-medium text-foreground">{{ t('Platform.lang.director_account') }}</p>
        <div>
          <label class="block text-sm font-medium text-foreground mb-1">{{ t('Platform.lang.director_name') }}</label>
          <input v-model="form.director_name" type="text" class="w-full rounded-lg border border-border px-3 py-2 text-sm" />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-sm font-medium text-foreground mb-1">{{ t('Platform.lang.director_email') }}</label>
            <input v-model="form.director_email" type="email" class="w-full rounded-lg border border-border px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block text-sm font-medium text-foreground mb-1">{{ t('Platform.lang.director_password') }}</label>
            <input v-model="form.director_password" type="password" class="w-full rounded-lg border border-border px-3 py-2 text-sm" />
          </div>
        </div>

        <p v-if="error" class="text-sm text-destructive">{{ error }}</p>

        <div class="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" @click="showModal = false">{{ t('shared.lang.cancel') }}</Button>
          <Button type="submit" :disabled="saving">{{ saving ? t('shared.lang.loading') : t('Platform.lang.create') }}</Button>
        </div>
      </form>
    </Modal>
  </div>
</template>
