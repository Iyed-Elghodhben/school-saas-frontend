import { defineStore } from 'pinia'
import { ref } from 'vue'
import ApiService from '@/core/services/ApiService'

export type RoomType = 'classroom' | 'lab' | 'gym' | 'library' | 'other'

export interface Room {
  id: number
  name: string
  type: RoomType
  capacity: number | null
  equipment: string | null
  is_available: boolean
}

export interface RoomBooking {
  id: number
  room_id: number
  title: string
  date: string
  start_time: string
  end_time: string
  notes: string | null
  booked_by: number
  bookedBy?: { id: number; name: string }
}

export const useRoomsStore = defineStore('rooms', () => {
  const rooms           = ref<Room[]>([])
  const bookings        = ref<RoomBooking[]>([])
  const loading         = ref(false)
  const bookingsLoading = ref(false)

  // ── Rooms ───────────────────────────────────────────────────────────────────

  async function fetchAll(): Promise<void> {
    loading.value = true
    try {
      const { data } = await ApiService.get('/rooms')
      rooms.value = data.data ?? []
    } finally {
      loading.value = false
    }
  }

  async function create(payload: { name: string; type: RoomType; capacity?: number | null; equipment?: string; is_available?: boolean }): Promise<Room> {
    const { data } = await ApiService.post('/rooms', payload)
    const room     = data.data as Room
    rooms.value.push(room)
    rooms.value.sort((a, b) => a.name.localeCompare(b.name))
    return room
  }

  async function update(id: number, payload: Partial<{ name: string; type: RoomType; capacity: number | null; equipment: string; is_available: boolean }>): Promise<Room> {
    const { data } = await ApiService.put(`/rooms/${id}`, payload)
    const updated: Room = data.data
    const idx = rooms.value.findIndex(r => r.id === id)
    if (idx !== -1) rooms.value[idx] = updated
    return updated
  }

  async function remove(id: number): Promise<void> {
    await ApiService.delete(`/rooms/${id}`)
    rooms.value = rooms.value.filter(r => r.id !== id)
  }

  // ── Bookings ─────────────────────────────────────────────────────────────────

  async function fetchBookings(roomId: number, date?: string): Promise<void> {
    bookingsLoading.value = true
    try {
      const { data } = await ApiService.get(`/rooms/${roomId}/bookings`, date ? { date } : {})
      bookings.value = data.data ?? []
    } finally {
      bookingsLoading.value = false
    }
  }

  async function createBooking(roomId: number, payload: { title: string; date: string; start_time: string; end_time: string; notes?: string }): Promise<RoomBooking> {
    const { data } = await ApiService.post(`/rooms/${roomId}/bookings`, payload)
    const booking  = data.data as RoomBooking
    bookings.value.push(booking)
    return booking
  }

  async function removeBooking(roomId: number, bookingId: number): Promise<void> {
    await ApiService.delete(`/rooms/${roomId}/bookings/${bookingId}`)
    bookings.value = bookings.value.filter(b => b.id !== bookingId)
  }

  function resetBookings(): void {
    bookings.value = []
  }

  return {
    rooms, bookings, loading, bookingsLoading,
    fetchAll, create, update, remove,
    fetchBookings, createBooking, removeBooking, resetBookings,
  }
})
