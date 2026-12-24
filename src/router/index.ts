import { createRouter, createWebHistory } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useOnboardingStore } from '@/stores/onboarding'

const ROLE_ROUTES: Record<string, string[]> = {
  director:  ['dashboard', 'students', 'student-detail', 'payments', 'fees', 'reports', 'settings', 'profile', 'classes', 'timetable', 'attendance', 'exams', 'report-cards', 'library', 'rooms', 'enrollments', 'announcements', 'notifications'],
  cashier:   ['dashboard', 'students', 'student-detail', 'payments', 'reports', 'profile', 'notifications'],
  secretary: ['dashboard', 'students', 'student-detail', 'payments', 'profile', 'classes', 'timetable', 'attendance', 'library', 'rooms', 'enrollments', 'announcements', 'notifications'],
  teacher:   ['teacher-classes', 'timetable', 'attendance', 'exams', 'profile', 'library', 'rooms', 'notifications'],
  parent:    ['parent-dashboard', 'parent-grades', 'parent-attendance', 'parent-timetable', 'parent-payments', 'parent-report-cards', 'parent-notifications'],
  super_admin: ['admin-dashboard', 'admin-schools', 'profile'],
}

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/login',
      name: 'login',
      component: () => import('@/pages/LoginPage.vue'),
      meta: { guest: true },
    },
    {
      path: '/',
      component: () => import('@/layouts/DirectorLayout.vue'),
      meta: { requiresAuth: true },
      children: [
        { path: '',        redirect: '/dashboard' },
        { path: 'dashboard', name: 'dashboard', component: () => import('@/pages/DashboardPage.vue') },
        { path: 'students',        name: 'students',       component: () => import('@/pages/StudentsPage.vue') },
        { path: 'students/:id',   name: 'student-detail', component: () => import('@/pages/StudentDetailPage.vue'), props: true },
        { path: 'payments',  name: 'payments',  component: () => import('@/pages/PaymentsPage.vue') },
        { path: 'fees',      name: 'fees',      component: () => import('@/pages/FeeStructuresPage.vue') },
        { path: 'reports',   name: 'reports',   component: () => import('@/pages/ReportsPage.vue') },
        { path: 'settings',  name: 'settings',  component: () => import('@/pages/SettingsPage.vue') },
        { path: 'profile',       name: 'profile',       component: () => import('@/pages/ProfilePage.vue') },
        { path: 'classes',       name: 'classes',       component: () => import('@/pages/ClassesPage.vue') },
        { path: 'enrollments',   name: 'enrollments',   component: () => import('@/pages/EnrollmentsPage.vue') },
        { path: 'timetable',     name: 'timetable',     component: () => import('@/pages/TimetablePage.vue') },
        { path: 'attendance',    name: 'attendance',    component: () => import('@/pages/AttendancePage.vue') },
        { path: 'exams',         name: 'exams',         component: () => import('@/pages/ExamsPage.vue') },
        { path: 'report-cards',  name: 'report-cards',  component: () => import('@/pages/ReportCardsPage.vue') },
        { path: 'announcements', name: 'announcements', component: () => import('@/pages/AnnouncementsPage.vue') },
        { path: 'notifications', name: 'notifications', component: () => import('@/pages/NotificationsPage.vue') },
        { path: 'library',         name: 'library',         component: () => import('@/pages/LibraryPage.vue') },
        { path: 'rooms',           name: 'rooms',           component: () => import('@/pages/RoomsPage.vue') },
        { path: 'teacher-classes', name: 'teacher-classes', component: () => import('@/pages/TeacherClassesPage.vue') },
      ],
    },
    // ── Parent portal ─────────────────────────────────────────────────────────
    {
      path: '/parent',
      component: () => import('@/layouts/ParentLayout.vue'),
      meta: { requiresAuth: true, role: 'parent' },
      children: [
        { path: '',              redirect: '/parent/dashboard' },
        { path: 'dashboard',     name: 'parent-dashboard',    component: () => import('@/pages/ParentDashboardPage.vue') },
        { path: 'grades',        name: 'parent-grades',       component: () => import('@/pages/ParentGradesPage.vue') },
        { path: 'attendance',    name: 'parent-attendance',   component: () => import('@/pages/ParentAttendancePage.vue') },
        { path: 'timetable',     name: 'parent-timetable',    component: () => import('@/pages/ParentTimetablePage.vue') },
        { path: 'payments',      name: 'parent-payments',     component: () => import('@/pages/ParentPaymentsPage.vue') },
        { path: 'report-cards',  name: 'parent-report-cards', component: () => import('@/pages/ParentReportCardsPage.vue') },
        { path: 'notifications', name: 'parent-notifications', component: () => import('@/pages/NotificationsPage.vue') },
      ],
    },
    // ── Platform super-admin console ────────────────────────────────────────────
    {
      path: '/admin',
      component: () => import('@/layouts/AdminLayout.vue'),
      meta: { requiresAuth: true, role: 'super_admin' },
      children: [
        { path: '',          redirect: '/admin/dashboard' },
        { path: 'dashboard', name: 'admin-dashboard', component: () => import('@/pages/PlatformDashboardPage.vue') },
        { path: 'schools',   name: 'admin-schools',   component: () => import('@/pages/AdminSchoolsPage.vue') },
      ],
    },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

function homeFor(role?: string) {
  switch (role) {
    case 'super_admin': return { name: 'admin-dashboard' }
    case 'parent':      return { name: 'parent-dashboard' }
    case 'teacher':     return { name: 'teacher-classes' }
    default:            return { name: 'dashboard' }
  }
}

router.beforeEach(async (to) => {
  const auth = useAuthStore()
  const onboarding = useOnboardingStore()

  if (auth.token && !auth.user) {
    await auth.init()
  }

  if (to.meta.requiresAuth && !auth.isAuthenticated) {
    return { name: 'login' }
  }
  if (to.meta.guest && auth.isAuthenticated) {
    return homeFor(auth.user?.role)
  }

  if (auth.isAuthenticated && auth.user) {

    if (auth.user.school_id) {
      onboarding.init(auth.user.school_id)
    }

    // Onboarding only applies to directors
    if (auth.user.role === 'director' && !onboarding.done && to.name !== 'settings' && to.meta.requiresAuth) {
      return { name: 'settings' }
    }

    // Role-based route access
    const allowed   = ROLE_ROUTES[auth.user.role] ?? ['dashboard']
    const routeName = typeof to.name === 'string' ? to.name : ''
    if (to.meta.requiresAuth && routeName && !allowed.includes(routeName)) {
      return homeFor(auth.user.role)
    }
  }
})

export default router
