import api from './axios';

export const getPlanCatalogApi = () =>
  api.get('/api/subscription/plans').then((r) => r.data);

export const getMySubscriptionApi = () =>
  api.get('/api/subscription/me').then((r) => r.data);

export const requestActivationApi = (payload) =>
  api.post('/api/subscription/request', payload).then((r) => r.data);

export const cancelActivationRequestApi = () =>
  api.post('/api/subscription/cancel-request').then((r) => r.data);
