<script setup lang="ts">
import { onMounted, reactive, ref, computed } from 'vue'
import { useI18n } from 'vue-i18n'
import { useCommunicationStore, type AudienceType } from '@/stores/communication'
import { useClassesStore } from '@/stores/classes'
import { formatDate } from '@/lib/utils'
import Modal from '@/components/ui/Modal.vue'
import Button from '@/components/ui/Button.vue'

const { t } = useI18n()
const comm    = useCommunicationStore()
const classes = useClassesStore()

const showModal = ref(false)
const saving    = ref(false)
const error     = ref('')

const ROLES = ['teacher', 'parent', 'secretary', 'cashier'] as const

const form = reactive<{ title: string; body: string; audience_type: AudienceType; audience_ref: string }>({
  title: '',
  body: '',
  audience_type: 'all',
  audience_ref: '',
})

const needsRef = computed(() => form.audience_type !== 'all')

function openModal() {
  Object.assign(form, { title: '', body: '', audience_type: 'all', audience_ref: '' })
  error.value = ''
  showModal.value = true
  if (classes.classes.length === 0) classes.fetchAll()
}

function audienceLabel(a: { audience_type: string; audience_ref: string | null }): string {
  if (a.audience_type === 'all') return t('Communication.lang.audience_all')
  if (a.audience_type === 'role') return t('Communication.lang.audience_role', { role: t(`Staff.lang.role_${a.audience_ref}`) })
  if (a.audience_type === 'parents_of_class') {
    const c = classes.classes.find(x => String(x.id) === String(a.audience_ref))
    return t('Communication.lang.audience_class', { class: c?.name ?? a.audience_ref ?? '' })
  }
  return a.audience_type
}

async function submit() {
  if (!form.title.trim() || !form.body.trim()) { error.value = t('Communication.lang.err_required'); return }
  if (needsRef.value && !form.audience_ref) { error.value = t('Communication.lang.err_audience'); return }
  saving.value = true
  error.value = ''
  try {
    await comm.createAnnouncement({
      title: form.title.trim(),
      body: form.body.trim(),
      audience_type: form.audience_type,
      audience_ref: needsRef.value ? form.audience_ref : undefined,
    })
    showModal.value = false
  } catch (e: any) {
    error.value = e?.response?.data?.status?.message ?? t('shared.lang.error')
  } finally {
    saving.value = false
  }
}

onMounted(() => { comm.fetchAnnouncements(); classes.fetchAll() })
</script>

<template>
  <div class="p-6">
    <div class="flex items-center justify-between mb-6">
      <h2 class="text-lg font-semibold text-foreground">{{ t('Communication.lang.announcements') }}</h2>
      <Button @click="openModal">{{ t('Communication.lang.new_announcement') }}</Button>
    </div>

    <div v-if="comm.loading" class="text-sm text-muted-foreground">{{ t('shared.lang.loading') }}</div>

    <p v-else-if="comm.announcements.length === 0" class="text-center text-sm text-muted-foreground py-12">
      {{ t('Communication.lang.no_announcements') }}
    </p>

    <ul v-else class="space-y-3">
      <li v-for="a in comm.announcements" :key="a.id" class="rounded-lg border border-border bg-white p-4">
        <div class="flex items-start justify-between gap-3">
          <div class="min-w-0">
            <p class="font-medium text-foreground">{{ a.title }}</p>
            <p class="text-sm text-muted-foreground mt-1 whitespace-pre-line">{{ a.body }}</p>
          </div>
          <span class="text-xs text-muted-foreground shrink-0">{{ formatDate(a.published_at) }}</span>
        </div>
        <div class="flex items-center gap-3 mt-3 text-xs">
          <span class="inline-flex items-center rounded-full bg-accent px-2 py-0.5 text-primary font-medium">
            {{ audienceLabel(a) }}
          </span>
          <span v-if="a.recipients_count != null" class="text-muted-foreground">
            {{ t('Communication.lang.recipients', { count: a.recipients_count }) }}
          </span>
        </div>
      </li>
    </ul>

    <!-- Compose modal -->
    <Modal :show="showModal" :title="t('Communication.lang.new_announcement')" @close="showModal = false">
      <form class="p-6 space-y-4" @submit.prevent="submit">
        <div>
          <label class="block text-sm font-medium text-foreground mb-1">{{ t('Communication.lang.title') }}</label>
          <input v-model="form.title" type="text" class="w-full rounded-lg border border-border px-3 py-2 text-sm" />
        </div>

        <div>
          <label class="block text-sm font-medium text-foreground mb-1">{{ t('Communication.lang.message') }}</label>
          <textarea v-model="form.body" rows="4" class="w-full rounded-lg border border-border px-3 py-2 text-sm"></textarea>
        </div>

        <div>
          <label class="block text-sm font-medium text-foreground mb-1">{{ t('Communication.lang.audience') }}</label>
          <select v-model="form.audience_type" class="w-full rounded-lg border border-border px-3 py-2 text-sm">
            <option value="all">{{ t('Communication.lang.audience_all') }}</option>
            <option value="role">{{ t('Communication.lang.audience_by_role') }}</option>
            <option value="parents_of_class">{{ t('Communication.lang.audience_parents_of_class') }}</option>
          </select>
        </div>

        <div v-if="form.audience_type === 'role'">
          <label class="block text-sm font-medium text-foreground mb-1">{{ t('shared.lang.select') }}</label>
          <select v-model="form.audience_ref" class="w-full rounded-lg border border-border px-3 py-2 text-sm">
            <option value="" disabled>—</option>
            <option v-for="r in ROLES" :key="r" :value="r">{{ t(`Staff.lang.role_${r}`) }}</option>
          </select>
        </div>

        <div v-if="form.audience_type === 'parents_of_class'">
          <label class="block text-sm font-medium text-foreground mb-1">{{ t('shared.lang.select') }}</label>
          <select v-model="form.audience_ref" class="w-full rounded-lg border border-border px-3 py-2 text-sm">
            <option value="" disabled>—</option>
            <option v-for="c in classes.classes" :key="c.id" :value="String(c.id)">{{ c.name }}</option>
          </select>
        </div>

        <p v-if="error" class="text-sm text-destructive">{{ error }}</p>

        <div class="flex justify-end gap-2 pt-2">
          <Button type="button" variant="outline" @click="showModal = false">{{ t('shared.lang.cancel') }}</Button>
          <Button type="submit" :disabled="saving">{{ saving ? t('shared.lang.loading') : t('Communication.lang.publish') }}</Button>
        </div>
      </form>
    </Modal>
  </div>
</template>
