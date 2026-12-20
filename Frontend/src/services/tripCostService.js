import api from './api';

export const getAllTripCosts = () => api.get('/trip_costs/fetch');
export const getTripCostById = (id) => api.get(`/trip_costs/fetch/${id}`);
export const createTripCost = (payload) => api.post('/trip_costs/insert', payload);
export const updateTripCost = (id, payload) =>
api.put(`/trip_costs/update/${id}`, payload);
export const deleteTripCost = (id) => api.delete(`/trip_costs/delete/${id}`);