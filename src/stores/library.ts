import { defineStore } from 'pinia'
import { ref } from 'vue'
import ApiService from '@/core/services/ApiService'

export interface Book {
  id: number
  isbn: string | null
  title: string
  author: string
  category: string | null
  total_copies: number
  available_copies: number
  deleted_at?: string | null
}

export interface Borrower {
  id: number
  name: string
}

export interface BookLoan {
  id: number
  book_id: number
  borrower_id: number
  book: Book
  borrower: Borrower
  loaned_at: string
  due_date: string
  returned_at: string | null
  status: 'active' | 'returned' | 'overdue'
  notes: string | null
}

export interface BookReservation {
  id: number
  book_id: number
  borrower_id: number
  book: Book
  borrower: Borrower
  reserved_at: string
  expires_at: string
  status: 'pending' | 'fulfilled' | 'cancelled'
}

export interface LibraryStats {
  total_books: number
  total_copies: number
  available_copies: number
  active_loans: number
  overdue_loans: number
  pending_reservations: number
}

export interface BooksMeta {
  current_page: number
  last_page: number
  total: number
  per_page: number
}

export const useLibraryStore = defineStore('library', () => {
  const books        = ref<Book[]>([])
  const booksMeta    = ref<BooksMeta>({ current_page: 1, last_page: 1, total: 0, per_page: 15 })
  const loans        = ref<BookLoan[]>([])
  const reservations = ref<BookReservation[]>([])
  const stats        = ref<LibraryStats | null>(null)
  const loading      = ref(false)

  // ── Books ───────────────────────────────────────────────────────────────────

  async function fetchBooks(filters: Record<string, string | boolean | number> = {}) {
    loading.value = true
    try {
      const { data } = await ApiService.get('/library/books', filters)
      books.value    = data.data?.data ?? data.data ?? []
      if (data.data?.meta) booksMeta.value = data.data.meta
      else if (data.data?.current_page) {
        booksMeta.value = {
          current_page: data.data.current_page,
          last_page:    data.data.last_page,
          total:        data.data.total,
          per_page:     data.data.per_page,
        }
      }
    } finally {
      loading.value = false
    }
  }

  async function createBook(payload: { title: string; author: string; isbn?: string; category?: string; total_copies: number }): Promise<Book> {
    const { data } = await ApiService.post('/library/books', payload)
    const book: Book = data.data
    books.value.unshift(book)
    booksMeta.value.total++
    return book
  }

  async function updateBook(id: number, payload: Partial<Book>): Promise<Book> {
    const { data } = await ApiService.put(`/library/books/${id}`, payload)
    const updated: Book = data.data
    const idx = books.value.findIndex(b => b.id === id)
    if (idx !== -1) books.value[idx] = updated
    return updated
  }

  async function deleteBook(id: number): Promise<void> {
    await ApiService.delete(`/library/books/${id}`)
    books.value = books.value.filter(b => b.id !== id)
    booksMeta.value.total = Math.max(0, booksMeta.value.total - 1)
  }

  async function fetchStats(): Promise<void> {
    const { data } = await ApiService.get('/library/stats')
    stats.value = data.data
  }

  // ── Loans ───────────────────────────────────────────────────────────────────

  async function fetchLoans(filters: Record<string, string> = {}) {
    loading.value = true
    try {
      const { data } = await ApiService.get('/library/loans', filters)
      loans.value = data.data?.data ?? data.data ?? []
    } finally {
      loading.value = false
    }
  }

  async function createLoan(payload: { book_id: number; borrower_id: number; loaned_at: string; due_date: string; notes?: string }): Promise<BookLoan> {
    const { data } = await ApiService.post('/library/loans', payload)
    const loan: BookLoan = data.data
    loans.value.unshift(loan)
    return loan
  }

  async function returnLoan(id: number): Promise<BookLoan> {
    const { data } = await ApiService.patch(`/library/loans/${id}/return`, {})
    const updated: BookLoan = data.data
    const idx = loans.value.findIndex(l => l.id === id)
    if (idx !== -1) loans.value[idx] = updated
    return updated
  }

  // ── Reservations ─────────────────────────────────────────────────────────────

  async function fetchReservations(filters: Record<string, string> = {}) {
    loading.value = true
    try {
      const { data } = await ApiService.get('/library/reservations', filters)
      reservations.value = data.data ?? []
    } finally {
      loading.value = false
    }
  }

  async function createReservation(bookId: number, borrowerId: number): Promise<BookReservation> {
    const { data } = await ApiService.post('/library/reservations', { book_id: bookId, borrower_id: borrowerId })
    const res: BookReservation = data.data
    reservations.value.unshift(res)
    return res
  }

  async function cancelReservation(id: number): Promise<void> {
    const { data } = await ApiService.patch(`/library/reservations/${id}/cancel`, {})
    const updated: BookReservation = data.data
    const idx = reservations.value.findIndex(r => r.id === id)
    if (idx !== -1) reservations.value[idx] = updated
  }

  return {
    books, booksMeta, loans, reservations, stats, loading,
    fetchBooks, createBook, updateBook, deleteBook, fetchStats,
    fetchLoans, createLoan, returnLoan,
    fetchReservations, createReservation, cancelReservation,
  }
})
