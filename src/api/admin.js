import api from './axios';

// ── GET /api/admin/stats ──────────────────────
export const getAdminStatsApi = () =>
  api.get('/api/admin/stats').then((r) => r.data);

// ── GET /api/admin/revenue ────────────────────
export const getRevenueStatsApi = () =>
  api.get('/api/admin/revenue').then((r) => r.data);

// ── GET /api/admin/dentists?search=keyword&plan=...&filter=...&subscriptionStatus=...&page=1&limit=10
export const getAdminDentistsApi = (filters = {}) =>
  api
    .get('/api/admin/dentists', {
      params: {
        search: filters.search || '',
        page: filters.page || 1,
        limit: filters.limit || 10,
        ...(filters.filter ? { filter: filters.filter } : {}),
        ...(filters.status ? { status: filters.status } : {}),
        ...(filters.plan ? { plan: filters.plan } : {}),
        ...(filters.subscriptionStatus ? { subscriptionStatus: filters.subscriptionStatus } : {}),
      },
    })
    .then((r) => r.data);

// ── GET /api/admin/dentists/:id ───────────────
export const getDentistProfileApi = (id) =>
  api.get(`/api/admin/dentists/${id}`).then((r) => r.data);

// ── PATCH /api/admin/dentists/:id ─────────────
export const updateDentistByAdminApi = ({ id, ...payload }) =>
  api.patch(`/api/admin/dentists/${id}`, payload).then((r) => r.data);

// ── DELETE /api/admin/dentists/:id ────────────
export const deleteDentistCascadeApi = (id) =>
  api.delete(`/api/admin/dentists/${id}`).then((r) => r.data);

// ── PATCH /api/admin/dentists/:id/status ──────
export const toggleDentistStatusApi = (id) =>
  api.patch(`/api/admin/dentists/${id}/status`).then((r) => r.data);

// ── POST /api/admin/dentists/:id/reset-password
export const resetDentistPasswordApi = (id) =>
  api.post(`/api/admin/dentists/${id}/reset-password`).then((r) => r.data);

// ── Announcements (Admin) ─────────────────────
export const getAdminAnnouncementsApi = () =>
  api.get('/api/admin/announcements').then((r) => r.data);

export const createAnnouncementApi = (data) =>
  api.post('/api/admin/announcements', data).then((r) => r.data);

export const toggleAnnouncementApi = (id) =>
  api.patch(`/api/admin/announcements/${id}/toggle`).then((r) => r.data);

export const deleteAnnouncementApi = (id) =>
  api.delete(`/api/admin/announcements/${id}`).then((r) => r.data);

// ── POST /api/admin/dentists/:id/impersonate
export const impersonateDentistApi = (id) =>
  api.post(`/api/admin/dentists/${id}/impersonate`).then((r) => r.data);

// ── PATCH /api/admin/dentists/:id/portfolio-status
export const togglePortfolioStatusApi = (id) =>
  api.patch(`/api/admin/dentists/${id}/portfolio-status`).then((r) => r.data);

// ── PATCH /api/admin/dentists/:id/subscription
export const updateDentistSubscriptionApi = ({ id, ...payload }) =>
  api.patch(`/api/admin/dentists/${id}/subscription`, payload).then((r) => r.data);

// ── POST /api/admin/seed-founding-doctors
export const seedFoundingDoctorsApi = () =>
  api.post('/api/admin/seed-founding-doctors').then((r) => r.data);

// ── Announcements (Public/Auth) ───────────────
export const getActiveAnnouncementApi = () =>
  api.get('/api/announcements/active').then((r) => r.data);
