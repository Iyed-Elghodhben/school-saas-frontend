<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useLibraryStore, type Book, type BookLoan, type BookReservation } from '@/stores/library'
import { useStaffStore } from '@/stores/staff'
import { useAuthStore } from '@/stores/auth'
import { useToast } from '@/composables/useToast'
import Modal  from '@/components/ui/Modal.vue'
import Button from '@/components/ui/Button.vue'
import Input  from '@/components/ui/Input.vue'

const { t }    = useI18n()
const store    = useLibraryStore()
const staff    = useStaffStore()
const auth     = useAuthStore()
const toast    = useToast()

const canWrite = computed(() => auth.user?.role === 'director' || auth.user?.role === 'secretary')

// ── Tabs ─────────────────────────────────────────────────────────────────────
type Tab = 'books' | 'loans' | 'reservations'
const activeTab = ref<Tab>('books')

async function switchTab(tab: Tab) {
  activeTab.value = tab
  if (tab === 'loans')        await store.fetchLoans(loanFilter.value ? { status: loanFilter.value } : {})
  if (tab === 'reservations') await store.fetchReservations(resFilter.value ? { status: resFilter.value } : {})
}

// ── Filters ───────────────────────────────────────────────────────────────────
const bookSearch     = ref('')
const availableOnly  = ref(false)
const loanFilter     = ref('')
const resFilter      = ref('')

async function applyBookFilter() {
  const f: Record<string, string | boolean> = {}
  if (bookSearch.value)   f.search    = bookSearch.value
  if (availableOnly.value) f.available = true
  await store.fetchBooks(f)
}

async function applyLoanFilter() {
  await store.fetchLoans(loanFilter.value ? { status: loanFilter.value } : {})
}

async function applyResFilter() {
  await store.fetchReservations(resFilter.value ? { status: resFilter.value } : {})
}

// ── Book CRUD ─────────────────────────────────────────────────────────────────
const showBookModal = ref(false)
const editingBook   = ref<Book | null>(null)
const bookForm      = ref({ isbn: '', title: '', author: '', category: '', total_copies: 1 })
const savingBook    = ref(false)

function openAddBook() {
  editingBook.value = null
  bookForm.value    = { isbn: '', title: '', author: '', category: '', total_copies: 1 }
  showBookModal.value = true
}

function openEditBook(book: Book) {
  editingBook.value = book
  bookForm.value = {
    isbn:         book.isbn ?? '',
    title:        book.title,
    author:       book.author,
    category:     book.category ?? '',
    total_copies: book.total_copies,
  }
  showBookModal.value = true
}

async function submitBook() {
  savingBook.value = true
  try {
    const payload = {
      title:        bookForm.value.title,
      author:       bookForm.value.author,
      isbn:         bookForm.value.isbn   || undefined,
      category:     bookForm.value.category || undefined,
      total_copies: bookForm.value.total_copies,
    }
    if (editingBook.value) {
      await store.updateBook(editingBook.value.id, payload)
      toast.success(t('Library.lang.book_updated'))
    } else {
      await store.createBook(payload)
      toast.success(t('Library.lang.book_added'))
    }
    showBookModal.value = false
    await store.fetchStats()
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    savingBook.value = false
  }
}

async function destroyBook(book: Book) {
  if (!confirm(t('Library.lang.confirm_delete_book', { title: book.title }))) return
  try {
    await store.deleteBook(book.id)
    toast.success(t('Library.lang.book_deleted'))
    await store.fetchStats()
  } catch {
    toast.error(t('shared.lang.error'))
  }
}

// ── Loan CRUD ─────────────────────────────────────────────────────────────────
const showLoanModal = ref(false)
const loanForm      = ref({ book_id: 0, borrower_id: 0, loaned_at: '', due_date: '', notes: '' })
const savingLoan    = ref(false)

function todayStr() {
  return new Date().toISOString().split('T')[0]
}
function twoWeeksStr() {
  const d = new Date()
  d.setDate(d.getDate() + 14)
  return d.toISOString().split('T')[0]
}

async function openAddLoan() {
  if (!staff.staff.length) await staff.fetchAll()
  loanForm.value = { book_id: 0, borrower_id: 0, loaned_at: todayStr(), due_date: twoWeeksStr(), notes: '' }
  showLoanModal.value = true
}

async function submitLoan() {
  savingLoan.value = true
  try {
    await store.createLoan({
      book_id:     loanForm.value.book_id,
      borrower_id: loanForm.value.borrower_id,
      loaned_at:   loanForm.value.loaned_at,
      due_date:    loanForm.value.due_date,
      notes:       loanForm.value.notes || undefined,
    })
    showLoanModal.value = false
    toast.success(t('Library.lang.loan_created'))
    await store.fetchStats()
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    savingLoan.value = false
  }
}

async function doReturn(loan: BookLoan) {
  if (!confirm(t('Library.lang.confirm_return', { title: loan.book?.title }))) return
  try {
    await store.returnLoan(loan.id)
    toast.success(t('Library.lang.book_returned'))
    await store.fetchStats()
  } catch {
    toast.error(t('shared.lang.error'))
  }
}

// ── Reservation ───────────────────────────────────────────────────────────────
const showResModal  = ref(false)
const resForm       = ref({ book_id: 0, borrower_id: 0 })
const savingRes     = ref(false)

async function openAddRes() {
  if (!staff.staff.length) await staff.fetchAll()
  resForm.value = { book_id: 0, borrower_id: 0 }
  showResModal.value = true
}

async function submitRes() {
  savingRes.value = true
  try {
    await store.createReservation(resForm.value.book_id, resForm.value.borrower_id)
    showResModal.value = false
    toast.success(t('Library.lang.reservation_created'))
    await store.fetchStats()
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    savingRes.value = false
  }
}

async function doCancel(res: BookReservation) {
  if (!confirm(t('Library.lang.confirm_cancel_res'))) return
  try {
    await store.cancelReservation(res.id)
    toast.success(t('Library.lang.reservation_cancelled'))
    await store.fetchStats()
  } catch {
    toast.error(t('shared.lang.error'))
  }
}

// ── Status helpers ─────────────────────────────────────────────────────────────
function loanStatusClass(status: string) {
  const map: Record<string, string> = {
    active:   'badge-paid',
    returned: 'bg-gray-100 text-gray-700 text-xs font-medium px-2 py-0.5 rounded-full',
    overdue:  'badge-overdue',
  }
  return map[status] ?? ''
}

function loanStatusLabel(status: string) {
  const map: Record<string, string> = {
    active:   t('Library.lang.status_active'),
    returned: t('Library.lang.status_returned'),
    overdue:  t('Library.lang.status_overdue'),
  }
  return map[status] ?? status
}

function resStatusClass(status: string) {
  const map: Record<string, string> = {
    pending:   'badge-pending',
    fulfilled: 'badge-paid',
    cancelled: 'bg-gray-100 text-gray-700 text-xs font-medium px-2 py-0.5 rounded-full',
  }
  return map[status] ?? ''
}

function resStatusLabel(status: string) {
  const map: Record<string, string> = {
    pending:   t('Library.lang.status_pending'),
    fulfilled: t('Library.lang.status_fulfilled'),
    cancelled: t('Library.lang.status_cancelled'),
  }
  return map[status] ?? status
}

function formatDate(d: string | null) {
  if (!d) return '—'
  return new Date(d).toLocaleDateString('fr-TN')
}

onMounted(async () => {
  await Promise.allSettled([store.fetchBooks(), store.fetchStats()])
})
</script>

<template>
  <div>

    <!-- Stats row -->
    <div class="grid grid-cols-2 lg:grid-cols-4 gap-4 mb-6" v-if="store.stats">
      <div class="bg-white rounded-xl border border-border p-4">
        <p class="text-xs text-muted-foreground mb-1">{{ t('Library.lang.stat_books') }}</p>
        <p class="text-2xl font-bold text-foreground">{{ store.stats.total_books }}</p>
        <p class="text-xs text-muted-foreground mt-0.5">{{ store.stats.available_copies }} {{ t('Library.lang.available') }}</p>
      </div>
      <div class="bg-white rounded-xl border border-border p-4">
        <p class="text-xs text-muted-foreground mb-1">{{ t('Library.lang.stat_copies') }}</p>
        <p class="text-2xl font-bold text-foreground">{{ store.stats.total_copies }}</p>
        <p class="text-xs text-muted-foreground mt-0.5">{{ t('Library.lang.total_copies') }}</p>
      </div>
      <div class="bg-white rounded-xl border border-border p-4">
        <p class="text-xs text-muted-foreground mb-1">{{ t('Library.lang.stat_loans') }}</p>
        <p class="text-2xl font-bold" :class="store.stats.active_loans ? 'text-emerald-600' : 'text-foreground'">
          {{ store.stats.active_loans }}
        </p>
        <p class="text-xs text-red-500 mt-0.5" v-if="store.stats.overdue_loans">
          {{ store.stats.overdue_loans }} {{ t('Library.lang.stat_overdue') }}
        </p>
        <p class="text-xs text-muted-foreground mt-0.5" v-else>{{ t('Library.lang.no_overdue') }}</p>
      </div>
      <div class="bg-white rounded-xl border border-border p-4">
        <p class="text-xs text-muted-foreground mb-1">{{ t('Library.lang.stat_reservations') }}</p>
        <p class="text-2xl font-bold" :class="store.stats.pending_reservations ? 'text-amber-600' : 'text-foreground'">
          {{ store.stats.pending_reservations }}
        </p>
        <p class="text-xs text-muted-foreground mt-0.5">{{ t('Library.lang.pending') }}</p>
      </div>
    </div>

    <!-- Tab bar -->
    <div class="flex items-center gap-1 bg-muted rounded-lg p-1 mb-6 w-fit">
      <button
        v-for="tab in (['books', 'loans', 'reservations'] as Tab[])"
        :key="tab"
        class="px-4 py-1.5 rounded-md text-sm font-medium transition-colors"
        :class="activeTab === tab ? 'bg-white text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'"
        @click="switchTab(tab)"
      >
        {{ t(`Library.lang.tab_${tab}`) }}
      </button>
    </div>

    <!-- ══════════════ BOOKS TAB ══════════════ -->
    <div v-if="activeTab === 'books'">
      <!-- Toolbar -->
      <div class="flex flex-wrap items-center gap-3 mb-4">
        <Input
          v-model="bookSearch"
          :placeholder="t('Library.lang.search_books')"
          class="w-64"
          @keyup.enter="applyBookFilter"
        />
        <label class="flex items-center gap-2 text-sm text-muted-foreground cursor-pointer">
          <input type="checkbox" v-model="availableOnly" class="rounded" @change="applyBookFilter" />
          {{ t('Library.lang.available_only') }}
        </label>
        <button
          class="text-sm text-primary hover:underline"
          @click="applyBookFilter"
        >{{ t('shared.lang.search') }}</button>
        <div class="flex-1" />
        <Button v-if="canWrite" @click="openAddBook">{{ t('Library.lang.add_book') }}</Button>
      </div>

      <!-- Loading -->
      <div v-if="store.loading" class="py-16 text-center text-sm text-muted-foreground">{{ t('shared.lang.loading') }}</div>

      <!-- Empty -->
      <div v-else-if="!store.books.length" class="bg-white rounded-xl border border-border p-12 text-center">
        <svg class="w-12 h-12 mx-auto text-muted-foreground/30 mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253"/>
        </svg>
        <p class="text-muted-foreground text-sm">{{ t('Library.lang.empty_books') }}</p>
        <Button v-if="canWrite" class="mt-4" @click="openAddBook">{{ t('Library.lang.add_book') }}</Button>
      </div>

      <!-- Table -->
      <div v-else class="bg-white rounded-xl border border-border overflow-hidden">
        <table class="w-full text-sm">
          <thead class="bg-muted/50 border-b border-border">
            <tr>
              <th class="text-left px-4 py-3 font-medium text-muted-foreground">{{ t('Library.lang.col_title') }}</th>
              <th class="text-left px-4 py-3 font-medium text-muted-foreground hidden md:table-cell">{{ t('Library.lang.col_author') }}</th>
              <th class="text-left px-4 py-3 font-medium text-muted-foreground hidden lg:table-cell">{{ t('Library.lang.col_category') }}</th>
              <th class="text-left px-4 py-3 font-medium text-muted-foreground hidden sm:table-cell">{{ t('Library.lang.col_isbn') }}</th>
              <th class="text-center px-4 py-3 font-medium text-muted-foreground">{{ t('Library.lang.col_copies') }}</th>
              <th class="px-4 py-3" />
            </tr>
          </thead>
          <tbody class="divide-y divide-border">
            <tr v-for="book in store.books" :key="book.id" class="hover:bg-muted/30 transition-colors">
              <td class="px-4 py-3 font-medium text-foreground">{{ book.title }}</td>
              <td class="px-4 py-3 text-muted-foreground hidden md:table-cell">{{ book.author }}</td>
              <td class="px-4 py-3 text-muted-foreground hidden lg:table-cell">{{ book.category ?? '—' }}</td>
              <td class="px-4 py-3 text-muted-foreground font-mono text-xs hidden sm:table-cell">{{ book.isbn ?? '—' }}</td>
              <td class="px-4 py-3 text-center">
                <span
                  class="text-xs font-semibold"
                  :class="book.available_copies > 0 ? 'text-emerald-600' : 'text-red-500'"
                >
                  {{ book.available_copies }}/{{ book.total_copies }}
                </span>
              </td>
              <td class="px-4 py-3">
                <div class="flex items-center justify-end gap-1">
                  <button
                    v-if="canWrite"
                    class="p-1.5 rounded hover:bg-muted text-muted-foreground hover:text-foreground transition-colors"
                    :title="t('shared.lang.edit')"
                    @click="openEditBook(book)"
                  >
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z"/>
                    </svg>
                  </button>
                  <button
                    v-if="canWrite"
                    class="p-1.5 rounded hover:bg-red-50 text-muted-foreground hover:text-red-600 transition-colors"
                    :title="t('shared.lang.delete')"
                    @click="destroyBook(book)"
                  >
                    <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16"/>
                    </svg>
                  </button>
                </div>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ══════════════ LOANS TAB ══════════════ -->
    <div v-if="activeTab === 'loans'">
      <!-- Toolbar -->
      <div class="flex flex-wrap items-center gap-3 mb-4">
        <div class="flex items-center gap-1 bg-muted rounded-lg p-1">
          <button
            v-for="s in ['', 'active', 'overdue', 'returned']"
            :key="s"
            class="px-3 py-1 rounded-md text-xs font-medium transition-colors"
            :class="loanFilter === s ? 'bg-white text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'"
            @click="loanFilter = s; applyLoanFilter()"
          >
            {{ s ? t(`Library.lang.status_${s}`) : t('shared.lang.all') }}
          </button>
        </div>
        <div class="flex-1" />
        <Button v-if="canWrite" @click="openAddLoan">{{ t('Library.lang.add_loan') }}</Button>
      </div>

      <div v-if="store.loading" class="py-16 text-center text-sm text-muted-foreground">{{ t('shared.lang.loading') }}</div>

      <div v-else-if="!store.loans.length" class="bg-white rounded-xl border border-border p-12 text-center">
        <p class="text-muted-foreground text-sm">{{ t('Library.lang.empty_loans') }}</p>
      </div>

      <div v-else class="bg-white rounded-xl border border-border overflow-hidden">
        <table class="w-full text-sm">
          <thead class="bg-muted/50 border-b border-border">
            <tr>
              <th class="text-left px-4 py-3 font-medium text-muted-foreground">{{ t('Library.lang.col_book') }}</th>
              <th class="text-left px-4 py-3 font-medium text-muted-foreground hidden md:table-cell">{{ t('Library.lang.col_borrower') }}</th>
              <th class="text-left px-4 py-3 font-medium text-muted-foreground hidden sm:table-cell">{{ t('Library.lang.col_loaned_at') }}</th>
              <th class="text-left px-4 py-3 font-medium text-muted-foreground">{{ t('Library.lang.col_due_date') }}</th>
              <th class="text-left px-4 py-3 font-medium text-muted-foreground">{{ t('Library.lang.col_status') }}</th>
              <th class="px-4 py-3" />
            </tr>
          </thead>
          <tbody class="divide-y divide-border">
            <tr v-for="loan in store.loans" :key="loan.id" class="hover:bg-muted/30 transition-colors">
              <td class="px-4 py-3 font-medium text-foreground">{{ loan.book?.title ?? '—' }}</td>
              <td class="px-4 py-3 text-muted-foreground hidden md:table-cell">{{ loan.borrower?.name ?? '—' }}</td>
              <td class="px-4 py-3 text-muted-foreground hidden sm:table-cell">{{ formatDate(loan.loaned_at) }}</td>
              <td class="px-4 py-3" :class="loan.status === 'overdue' ? 'text-red-600 font-medium' : 'text-muted-foreground'">
                {{ formatDate(loan.due_date) }}
              </td>
              <td class="px-4 py-3">
                <span :class="loanStatusClass(loan.status)">{{ loanStatusLabel(loan.status) }}</span>
              </td>
              <td class="px-4 py-3 text-right">
                <button
                  v-if="canWrite && loan.status !== 'returned'"
                  class="text-xs text-primary hover:underline font-medium"
                  @click="doReturn(loan)"
                >
                  {{ t('Library.lang.return') }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ══════════════ RESERVATIONS TAB ══════════════ -->
    <div v-if="activeTab === 'reservations'">
      <!-- Toolbar -->
      <div class="flex flex-wrap items-center gap-3 mb-4">
        <div class="flex items-center gap-1 bg-muted rounded-lg p-1">
          <button
            v-for="s in ['', 'pending', 'fulfilled', 'cancelled']"
            :key="s"
            class="px-3 py-1 rounded-md text-xs font-medium transition-colors"
            :class="resFilter === s ? 'bg-white text-foreground shadow-sm' : 'text-muted-foreground hover:text-foreground'"
            @click="resFilter = s; applyResFilter()"
          >
            {{ s ? t(`Library.lang.status_${s}`) : t('shared.lang.all') }}
          </button>
        </div>
        <div class="flex-1" />
        <Button v-if="canWrite" @click="openAddRes">{{ t('Library.lang.add_reservation') }}</Button>
      </div>

      <div v-if="store.loading" class="py-16 text-center text-sm text-muted-foreground">{{ t('shared.lang.loading') }}</div>

      <div v-else-if="!store.reservations.length" class="bg-white rounded-xl border border-border p-12 text-center">
        <p class="text-muted-foreground text-sm">{{ t('Library.lang.empty_reservations') }}</p>
      </div>

      <div v-else class="bg-white rounded-xl border border-border overflow-hidden">
        <table class="w-full text-sm">
          <thead class="bg-muted/50 border-b border-border">
            <tr>
              <th class="text-left px-4 py-3 font-medium text-muted-foreground">{{ t('Library.lang.col_book') }}</th>
              <th class="text-left px-4 py-3 font-medium text-muted-foreground hidden md:table-cell">{{ t('Library.lang.col_borrower') }}</th>
              <th class="text-left px-4 py-3 font-medium text-muted-foreground hidden sm:table-cell">{{ t('Library.lang.col_reserved_at') }}</th>
              <th class="text-left px-4 py-3 font-medium text-muted-foreground hidden sm:table-cell">{{ t('Library.lang.col_expires_at') }}</th>
              <th class="text-left px-4 py-3 font-medium text-muted-foreground">{{ t('Library.lang.col_status') }}</th>
              <th class="px-4 py-3" />
            </tr>
          </thead>
          <tbody class="divide-y divide-border">
            <tr v-for="res in store.reservations" :key="res.id" class="hover:bg-muted/30 transition-colors">
              <td class="px-4 py-3 font-medium text-foreground">{{ res.book?.title ?? '—' }}</td>
              <td class="px-4 py-3 text-muted-foreground hidden md:table-cell">{{ res.borrower?.name ?? '—' }}</td>
              <td class="px-4 py-3 text-muted-foreground hidden sm:table-cell">{{ formatDate(res.reserved_at) }}</td>
              <td class="px-4 py-3 text-muted-foreground hidden sm:table-cell">{{ formatDate(res.expires_at) }}</td>
              <td class="px-4 py-3">
                <span :class="resStatusClass(res.status)">{{ resStatusLabel(res.status) }}</span>
              </td>
              <td class="px-4 py-3 text-right">
                <button
                  v-if="canWrite && res.status === 'pending'"
                  class="text-xs text-red-600 hover:underline font-medium"
                  @click="doCancel(res)"
                >
                  {{ t('Library.lang.cancel') }}
                </button>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>

    <!-- ══════════════ MODALS ══════════════ -->

    <!-- Add/Edit Book -->
    <Modal :show="showBookModal" :title="editingBook ? t('Library.lang.edit_book') : t('Library.lang.add_book')" @close="showBookModal = false">
      <div class="space-y-4">
        <Input v-model="bookForm.title"  :label="t('Library.lang.field_title')"  required />
        <Input v-model="bookForm.author" :label="t('Library.lang.field_author')" required />
        <Input v-model="bookForm.isbn"   :label="t('Library.lang.field_isbn')" />
        <Input v-model="bookForm.category" :label="t('Library.lang.field_category')" />
        <div>
          <label class="block text-sm font-medium text-foreground mb-1.5">{{ t('Library.lang.field_copies') }}</label>
          <input
            v-model.number="bookForm.total_copies"
            type="number" min="1"
            class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
          />
        </div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-2">
          <Button variant="ghost" @click="showBookModal = false">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="savingBook" @click="submitBook">{{ t('shared.lang.save') }}</Button>
        </div>
      </template>
    </Modal>

    <!-- Add Loan -->
    <Modal :show="showLoanModal" :title="t('Library.lang.add_loan')" @close="showLoanModal = false">
      <div class="space-y-4">
        <div>
          <label class="block text-sm font-medium text-foreground mb-1.5">{{ t('Library.lang.field_book') }}</label>
          <select
            v-model.number="loanForm.book_id"
            class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="0" disabled>{{ t('Library.lang.select_book') }}</option>
            <option
              v-for="b in store.books.filter(b => b.available_copies > 0)"
              :key="b.id"
              :value="b.id"
            >
              {{ b.title }} ({{ b.available_copies }} {{ t('Library.lang.available') }})
            </option>
          </select>
        </div>
        <div>
          <label class="block text-sm font-medium text-foreground mb-1.5">{{ t('Library.lang.field_borrower') }}</label>
          <select
            v-model.number="loanForm.borrower_id"
            class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="0" disabled>{{ t('Library.lang.select_borrower') }}</option>
            <option v-for="s in staff.staff" :key="s.id" :value="s.id">{{ s.name }} ({{ s.role }})</option>
          </select>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-sm font-medium text-foreground mb-1.5">{{ t('Library.lang.field_loaned_at') }}</label>
            <input v-model="loanForm.loaned_at" type="date" class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" />
          </div>
          <div>
            <label class="block text-sm font-medium text-foreground mb-1.5">{{ t('Library.lang.field_due_date') }}</label>
            <input v-model="loanForm.due_date" type="date" class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" />
          </div>
        </div>
        <Input v-model="loanForm.notes" :label="t('Library.lang.field_notes')" />
      </div>
      <template #footer>
        <div class="flex justify-end gap-2">
          <Button variant="ghost" @click="showLoanModal = false">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="savingLoan" :disabled="!loanForm.book_id || !loanForm.borrower_id" @click="submitLoan">
            {{ t('Library.lang.lend') }}
          </Button>
        </div>
      </template>
    </Modal>

    <!-- Add Reservation -->
    <Modal :show="showResModal" :title="t('Library.lang.add_reservation')" @close="showResModal = false">
      <div class="space-y-4">
        <div>
          <label class="block text-sm font-medium text-foreground mb-1.5">{{ t('Library.lang.field_book') }}</label>
          <select
            v-model.number="resForm.book_id"
            class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="0" disabled>{{ t('Library.lang.select_book') }}</option>
            <option v-for="b in store.books" :key="b.id" :value="b.id">{{ b.title }}</option>
          </select>
        </div>
        <div>
          <label class="block text-sm font-medium text-foreground mb-1.5">{{ t('Library.lang.field_borrower') }}</label>
          <select
            v-model.number="resForm.borrower_id"
            class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm"
          >
            <option value="0" disabled>{{ t('Library.lang.select_borrower') }}</option>
            <option v-for="s in staff.staff" :key="s.id" :value="s.id">{{ s.name }} ({{ s.role }})</option>
          </select>
        </div>
      </div>
      <template #footer>
        <div class="flex justify-end gap-2">
          <Button variant="ghost" @click="showResModal = false">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="savingRes" :disabled="!resForm.book_id || !resForm.borrower_id" @click="submitRes">
            {{ t('Library.lang.reserve') }}
          </Button>
        </div>
      </template>
    </Modal>

  </div>
</template>
