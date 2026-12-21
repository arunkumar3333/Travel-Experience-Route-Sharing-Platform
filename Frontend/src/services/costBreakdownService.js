import api from './api';

export const getAllCostBreakdowns = () => api.get('/cost_breakdowns/fetch');

export const getCostBreakdownById = (id) =>
  api.get(`/cost_breakdowns/fetch/${encodeURIComponent(id)}`);

export const createCostBreakdown = (payload) =>
  api.post('/cost_breakdowns/insert', payload);

export const createManyCostBreakdowns = (payload) =>
  api.post('/cost_breakdowns/insertmany', payload);

export const updateCostBreakdown = (id, payload) =>
  api.put(`/cost_breakdowns/update/${encodeURIComponent(id)}`, payload);

export const deleteCostBreakdown = (id) =>
  api.delete(`/cost_breakdowns/delete/${encodeURIComponent(id)}`);