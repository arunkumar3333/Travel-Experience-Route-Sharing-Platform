import api from './api';

const BASE = '/trip_saved';

export const getAllTripSaved = () => api.get(`${BASE}/fetch`);
export const getTripSavedById = (id) => api.get(`${BASE}/fetch/${id}`);
export const addTripSaved = (data) => api.post(`${BASE}/insert`, data);
export const updateTripSaved = (id, data) => api.put(`${BASE}/update/${id}`, data);
export const deleteTripSaved = (id) => api.delete(`${BASE}/delete/${id}`);