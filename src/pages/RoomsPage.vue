<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoomsStore, type Room, type RoomType } from '@/stores/rooms'
import { useAuthStore } from '@/stores/auth'
import { useToast } from '@/composables/useToast'
import Modal  from '@/components/ui/Modal.vue'
import Button from '@/components/ui/Button.vue'
import Input  from '@/components/ui/Input.vue'

const { t }   = useI18n()
const store   = useRoomsStore()
const auth    = useAuthStore()
const toast   = useToast()

const isDirector = computed(() => auth.user?.role === 'director')

const ROOM_TYPES: RoomType[] = ['classroom', 'lab', 'gym', 'library', 'other']

function todayStr(): string {
  return new Date().toISOString().slice(0, 10)
}

// ── Selected room / bookings ───────────────────────────────────────────────────
const selectedRoom = ref<Room | null>(null)
const bookingDate   = ref(todayStr())

async function selectRoom(room: Room) {
  selectedRoom.value = room
  await store.fetchBookings(room.id, bookingDate.value)
}

async function reloadBookings() {
  if (!selectedRoom.value) return
  await store.fetchBookings(selectedRoom.value.id, bookingDate.value)
}

function closeBookings() {
  selectedRoom.value = null
  store.resetBookings()
}

// ── Room: add/edit ──────────────────────────────────────────────────────────────
const showRoomModal = ref(false)
const editRoom       = ref<Room | null>(null)
const roomSaving     = ref(false)
const roomError      = ref('')
const roomForm = ref<{ name: string; type: RoomType; capacity: string; equipment: string; is_available: boolean }>({
  name: '', type: 'classroom', capacity: '', equipment: '', is_available: true,
})

function openCreateRoom() {
  editRoom.value = null
  roomError.value = ''
  roomForm.value  = { name: '', type: 'classroom', capacity: '', equipment: '', is_available: true }
  showRoomModal.value = true
}

function openEditRoom(room: Room) {
  editRoom.value  = room
  roomError.value = ''
  roomForm.value  = {
    name: room.name,
    type: room.type,
    capacity: room.capacity != null ? String(room.capacity) : '',
    equipment: room.equipment ?? '',
    is_available: room.is_available,
  }
  showRoomModal.value = true
}

function closeRoomModal() {
  showRoomModal.value = false
  editRoom.value      = null
  roomError.value     = ''
}

async function submitRoom() {
  if (!roomForm.value.name) {
    roomError.value = t('shared.lang.error')
    return
  }
  roomSaving.value = true
  roomError.value  = ''
  const payload: Record<string, unknown> = {
    name: roomForm.value.name,
    type: roomForm.value.type,
    equipment: roomForm.value.equipment || null,
    is_available: roomForm.value.is_available,
  }
  payload.capacity = roomForm.value.capacity ? Number(roomForm.value.capacity) : null
  try {
    if (editRoom.value) {
      await store.update(editRoom.value.id, payload)
      toast.success(t('Rooms.lang.updated'))
    } else {
      await store.create(payload as { name: string; type: RoomType })
      toast.success(t('Rooms.lang.added'))
    }
    closeRoomModal()
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }
    const first = err.response?.data?.errors ? Object.values(err.response.data.errors)[0]?.[0] : null
    roomError.value = first ?? err.response?.data?.message ?? t('shared.lang.error')
  } finally {
    roomSaving.value = false
  }
}

const deletingRoom = ref<number | null>(null)

async function deleteRoom(room: Room) {
  if (!confirm(t('Rooms.lang.confirm_delete'))) return
  deletingRoom.value = room.id
  try {
    await store.remove(room.id)
    if (selectedRoom.value?.id === room.id) closeBookings()
    toast.success(t('Rooms.lang.deleted'))
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string } } }
    toast.error(err.response?.data?.message ?? t('shared.lang.error'))
  } finally {
    deletingRoom.value = null
  }
}

// ── Booking: add ────────────────────────────────────────────────────────────────
const showBookingModal = ref(false)
const bookingSaving     = ref(false)
const bookingError      = ref('')
const bookingForm = ref({ title: '', date: todayStr(), start_time: '08:00', end_time: '09:00', notes: '' })

function openCreateBooking() {
  bookingError.value = ''
  bookingForm.value  = { title: '', date: bookingDate.value, start_time: '08:00', end_time: '09:00', notes: '' }
  showBookingModal.value = true
}

function closeBookingModal() {
  showBookingModal.value = false
  bookingError.value     = ''
}

async function submitBooking() {
  if (!selectedRoom.value) return
  if (!bookingForm.value.title || !bookingForm.value.date) {
    bookingError.value = t('shared.lang.error')
    return
  }
  bookingSaving.value = true
  bookingError.value  = ''
  try {
    await store.createBooking(selectedRoom.value.id, { ...bookingForm.value })
    closeBookingModal()
    toast.success(t('Rooms.lang.booking_added'))
    if (bookingForm.value.date === bookingDate.value) await reloadBookings()
  } catch (e: unknown) {
    const err = e as { response?: { data?: { message?: string; errors?: Record<string, string[]> } } }
    const first = err.response?.data?.errors ? Object.values(err.response.data.errors)[0]?.[0] : null
    bookingError.value = first ?? err.response?.data?.message ?? t('shared.lang.error')
  } finally {
    bookingSaving.value = false
  }
}

const cancellingBooking = ref<number | null>(null)

async function cancelBooking(bookingId: number) {
  if (!selectedRoom.value) return
  if (!confirm(t('Rooms.lang.confirm_cancel_booking'))) return
  cancellingBooking.value = bookingId
  try {
    await store.removeBooking(selectedRoom.value.id, bookingId)
    toast.success(t('Rooms.lang.booking_cancelled'))
  } catch {
    toast.error(t('shared.lang.error'))
  } finally {
    cancellingBooking.value = null
  }
}

const TYPE_ICONS: Record<RoomType, string> = {
  classroom: 'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253',
  lab: 'M9 3v2m6-2v2M9 21v-2m6 2v-2M5 9H3m2 6H3m18-6h-2m2 6h-2M7 19h10a2 2 0 002-2V7a2 2 0 00-2-2H7a2 2 0 00-2 2v10a2 2 0 002 2z',
  gym: 'M4.5 9.5l15 15M3 13.5l3-3 7 7-3 3-7-7zM13.5 3l3 3 7 7-3 3-7-7-3-3z',
  library: 'M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253',
  other: 'M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z',
}

onMounted(async () => {
  await store.fetchAll()
})
</script>

<template>
  <div>
    <!-- Header -->
    <div class="flex items-center justify-between mb-6">
      <div>
        <h2 class="text-xl font-bold text-foreground">{{ t('Rooms.lang.title') }}</h2>
        <p class="text-sm text-muted-foreground mt-0.5">{{ t('Rooms.lang.subtitle') }}</p>
      </div>
      <Button v-if="isDirector" @click="openCreateRoom">{{ t('Rooms.lang.add') }}</Button>
    </div>

    <!-- Loading -->
    <div v-if="store.loading" class="flex justify-center py-16 text-muted-foreground text-sm">
      {{ t('shared.lang.loading') }}
    </div>

    <div v-else-if="!store.rooms.length" class="bg-white rounded-xl border border-border p-12 text-center text-muted-foreground">
      {{ t('Rooms.lang.no_rooms') }}
    </div>

    <!-- Room grid -->
    <div v-else class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
      <div
        v-for="room in store.rooms"
        :key="room.id"
        class="bg-white rounded-xl border p-4 space-y-3 cursor-pointer transition-colors"
        :class="selectedRoom?.id === room.id ? 'border-primary ring-1 ring-primary' : 'border-border hover:border-primary/40'"
        @click="selectRoom(room)"
      >
        <div class="flex items-start justify-between gap-2">
          <div class="flex items-center gap-2 min-w-0">
            <svg class="w-5 h-5 text-primary shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="1.5" :d="TYPE_ICONS[room.type]"/>
            </svg>
            <span class="font-semibold text-foreground truncate">{{ room.name }}</span>
          </div>
          <span
            class="shrink-0 inline-flex items-center rounded-full px-2 py-0.5 text-xs font-medium"
            :class="room.is_available ? 'bg-green-50 text-green-700' : 'bg-gray-100 text-gray-600'"
          >
            {{ room.is_available ? t('Rooms.lang.available') : t('Rooms.lang.unavailable') }}
          </span>
        </div>

        <div class="flex items-center gap-3 text-xs text-muted-foreground">
          <span class="inline-flex items-center rounded-full px-2 py-0.5 bg-muted font-medium">{{ t(`Rooms.lang.type_${room.type}`) }}</span>
          <span v-if="room.capacity">{{ t('Rooms.lang.capacity') }}: {{ room.capacity }}</span>
        </div>

        <p v-if="room.equipment" class="text-xs text-muted-foreground truncate">{{ room.equipment }}</p>

        <div v-if="isDirector" class="flex items-center justify-end gap-3 pt-1 border-t border-border" @click.stop>
          <button class="text-xs font-medium text-blue-600 hover:underline" @click="openEditRoom(room)">{{ t('shared.lang.edit') }}</button>
          <button
            class="text-xs font-medium text-destructive hover:underline disabled:opacity-40"
            :disabled="deletingRoom === room.id"
            @click="deleteRoom(room)"
          >{{ deletingRoom === room.id ? '…' : t('shared.lang.delete') }}</button>
        </div>
      </div>
    </div>

    <!-- Bookings panel for selected room -->
    <div v-if="selectedRoom" class="mt-6 bg-white rounded-xl border border-border overflow-hidden">
      <div class="flex items-center justify-between px-6 py-4 border-b border-border gap-3">
        <h3 class="font-semibold text-foreground">{{ t('Rooms.lang.bookings_for') }} — {{ selectedRoom.name }}</h3>
        <div class="flex items-center gap-2">
          <input
            v-model="bookingDate"
            type="date"
            class="rounded-lg border border-input bg-white px-3 py-1.5 text-sm"
            @change="reloadBookings"
          />
          <Button size="sm" @click="openCreateBooking">{{ t('Rooms.lang.book_room') }}</Button>
          <button class="p-1.5 rounded hover:bg-muted text-muted-foreground" @click="closeBookings">
            <svg class="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M6 18L18 6M6 6l12 12"/>
            </svg>
          </button>
        </div>
      </div>

      <div v-if="store.bookingsLoading" class="px-6 py-8 text-center text-sm text-muted-foreground">{{ t('shared.lang.loading') }}</div>
      <div v-else-if="!store.bookings.length" class="px-6 py-8 text-center text-sm text-muted-foreground">{{ t('Rooms.lang.no_bookings') }}</div>

      <div v-else class="divide-y divide-border">
        <div v-for="b in store.bookings" :key="b.id" class="flex items-center gap-3 px-6 py-3">
          <div class="w-28 shrink-0 text-xs font-mono text-muted-foreground">
            {{ b.start_time.slice(0,5) }} – {{ b.end_time.slice(0,5) }}
          </div>
          <div class="flex-1 min-w-0">
            <p class="text-sm font-medium text-foreground truncate">{{ b.title }}</p>
            <p v-if="b.notes" class="text-xs text-muted-foreground truncate">{{ b.notes }}</p>
          </div>
          <div v-if="b.bookedBy" class="text-xs text-muted-foreground shrink-0">{{ b.bookedBy.name }}</div>
          <button
            class="text-xs font-medium text-destructive hover:underline disabled:opacity-40 shrink-0"
            :disabled="cancellingBooking === b.id"
            @click="cancelBooking(b.id)"
          >{{ cancellingBooking === b.id ? '…' : t('Rooms.lang.cancel_booking') }}</button>
        </div>
      </div>
    </div>

    <!-- Room add/edit modal -->
    <Modal :show="showRoomModal" :title="editRoom ? t('Rooms.lang.edit') : t('Rooms.lang.add')" @close="closeRoomModal">
      <div class="space-y-3">
        <div>
          <label class="block text-xs font-medium text-foreground mb-1">{{ t('Rooms.lang.name') }} *</label>
          <Input v-model="roomForm.name" />
        </div>
        <div>
          <label class="block text-xs font-medium text-foreground mb-1">{{ t('Rooms.lang.type') }} *</label>
          <select v-model="roomForm.type" class="w-full rounded-lg border border-input bg-background px-3 py-2 text-sm">
            <option v-for="ty in ROOM_TYPES" :key="ty" :value="ty">{{ t(`Rooms.lang.type_${ty}`) }}</option>
          </select>
        </div>
        <div class="grid grid-cols-2 gap-3">
          <div>
            <label class="block text-xs font-medium text-foreground mb-1">{{ t('Rooms.lang.capacity') }}</label>
            <Input v-model="roomForm.capacity" type="number" min="1" />
          </div>
          <div class="flex items-end pb-2">
            <label class="flex items-center gap-2 text-sm font-medium text-foreground">
              <input v-model="roomForm.is_available" type="checkbox" class="rounded border-gray-300 text-primary" />
              {{ t('Rooms.lang.available') }}
            </label>
          </div>
        </div>
        <div>
          <label class="block text-xs font-medium text-foreground mb-1">{{ t('Rooms.lang.equipment') }}</label>
          <Input v-model="roomForm.equipment" />
        </div>
        <p v-if="roomError" class="text-xs text-red-600 bg-red-50 px-3 py-2 rounded-lg">{{ roomError }}</p>
      </div>
      <template #footer>
        <div class="flex justify-end gap-2">
          <Button variant="ghost" @click="closeRoomModal">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="roomSaving" @click="submitRoom">{{ t('shared.lang.save') }}</Button>
        </div>
      </template>
    </Modal>

    <!-- Booking add modal -->
    <Modal :show="showBookingModal" :title="t('Rooms.lang.book_room')" @close="closeBookingModal">
      <div class="space-y-3">
        <div>
          <label class="block text-xs font-medium text-foreground mb-1">{{ t('Rooms.lang.booking_title') }} *</label>
          <Input v-model="bookingForm.title" />
        </div>
        <div>
          <label class="block text-xs font-medium text-foreground mb-1">{{ t('Settings.lang.start_date') }} *</label>
          <Input v-model="bookingForm.date" type="date" />
        </div>
        <div class="grid grid-cols-2 gap-3">
          <Input v-model="bookingForm.start_time" :label="t('Timetable.lang.start')" type="time" />
          <Input v-model="bookingForm.end_time"   :label="t('Timetable.lang.end')"   type="time" />
        </div>
        <div>
          <label class="block text-xs font-medium text-foreground mb-1">{{ t('Rooms.lang.notes') }}</label>
          <Input v-model="bookingForm.notes" />
        </div>
        <p v-if="bookingError" class="text-xs text-red-600 bg-red-50 px-3 py-2 rounded-lg">{{ bookingError }}</p>
      </div>
      <template #footer>
        <div class="flex justify-end gap-2">
          <Button variant="ghost" @click="closeBookingModal">{{ t('shared.lang.cancel') }}</Button>
          <Button :loading="bookingSaving" @click="submitBooking">{{ t('shared.lang.save') }}</Button>
        </div>
      </template>
    </Modal>
  </div>
</template>
