import { apiClient } from './client';

// ================= AUTH =================
export const loginApi = async (credentials) => {
  const { data } = await apiClient.post('/auth/login', credentials);
  return data;
};

export const meApi = async () => {
  const { data } = await apiClient.get('/auth/me');
  return data;
};

// ================= SPARE PARTS =================
export const fetchSpareParts = async (params = {}) => {
  const { data } = await apiClient.get('/spare-parts', { params });
  return data;
};

export const fetchSparePartById = async (id) => {
  const { data } = await apiClient.get(`/spare-parts/${encodeURIComponent(id)}`);
  return data;
};

export const createSparePartApi = async (payload) => {
  const { data } = await apiClient.post('/spare-parts', payload);
  return data;
};

export const updateSparePartApi = async ({ id, ...payload }) => {
  const { data } = await apiClient.put(`/spare-parts/${encodeURIComponent(id)}`, payload);
  return data;
};

export const adjustSparePartStockApi = async ({ id, newStock, reason }) => {
  const { data } = await apiClient.post(`/spare-parts/${encodeURIComponent(id)}/adjust`, {
    newStock,
    reason,
  });
  return data;
};

export const deleteSparePartApi = async (id) => {
  const { data } = await apiClient.delete(`/spare-parts/${encodeURIComponent(id)}`);
  return data;
};

// ================= CATEGORIES =================
export const fetchCategories = async () => {
  const { data } = await apiClient.get('/categories');
  return data;
};

export const createCategoryApi = async (payload) => {
  const { data } = await apiClient.post('/categories', payload);
  return data;
};

export const updateCategoryApi = async ({ id, ...payload }) => {
  const { data } = await apiClient.put(`/categories/${encodeURIComponent(id)}`, payload);
  return data;
};

export const deleteCategoryApi = async (id) => {
  const { data } = await apiClient.delete(`/categories/${encodeURIComponent(id)}`);
  return data;
};

// ================= LOCATIONS =================
export const fetchLocations = async () => {
  const { data } = await apiClient.get('/locations');
  return data;
};

export const createLocationApi = async (payload) => {
  const { data } = await apiClient.post('/locations', payload);
  return data;
};

export const updateLocationApi = async ({ id, ...payload }) => {
  const { data } = await apiClient.put(`/locations/${encodeURIComponent(id)}`, payload);
  return data;
};

export const deleteLocationApi = async (id) => {
  const { data } = await apiClient.delete(`/locations/${encodeURIComponent(id)}`);
  return data;
};

// ================= SUPPLIERS =================
export const fetchSuppliers = async () => {
  const { data } = await apiClient.get('/suppliers');
  return data;
};

export const createSupplierApi = async (payload) => {
  const { data } = await apiClient.post('/suppliers', payload);
  return data;
};

export const updateSupplierApi = async ({ id, ...payload }) => {
  const { data } = await apiClient.put(`/suppliers/${encodeURIComponent(id)}`, payload);
  return data;
};

export const deleteSupplierApi = async (id) => {
  const { data } = await apiClient.delete(`/suppliers/${encodeURIComponent(id)}`);
  return data;
};

// ================= TRANSACTIONS =================
export const fetchTransactions = async (params = {}) => {
  const { data } = await apiClient.get('/transactions', { params });
  return data;
};

export const fetchTransactionById = async (id) => {
  const { data } = await apiClient.get(`/transactions/${encodeURIComponent(id)}`);
  return data;
};

export const createIncomingTransactionApi = async (payload) => {
  const { data } = await apiClient.post('/transactions/incoming', payload);
  return data;
};

export const createOutgoingTransactionApi = async (payload) => {
  const { data } = await apiClient.post('/transactions/outgoing', payload);
  return data;
};

export const deleteTransactionApi = async (id) => {
  const { data } = await apiClient.delete(`/transactions/${encodeURIComponent(id)}`);
  return data;
};

// ================= SETTINGS & SYSTEM =================
export const fetchSettings = async () => {
  const { data } = await apiClient.get('/settings');
  return data;
};

export const updateSettingsApi = async (payload) => {
  const { data } = await apiClient.put('/settings', payload);
  return data;
};

export const fetchMovementChart = async () => {
  const { data } = await apiClient.get('/movement-chart');
  return data;
};

export const resetSystemDataApi = async () => {
  const { data } = await apiClient.post('/system/reset');
  return data;
};

export const exportSystemDataApi = async () => {
  const { data } = await apiClient.get('/system/export');
  return data;
};

export const importSystemDataApi = async (payload) => {
  const { data } = await apiClient.post('/system/import', payload);
  return data;
};
