import api from './api';

const BASE = '/trip_likes';

export const getAllTripLikes = () => api.get(`${BASE}/fetch`);
export const getTripLikeById = (id) => api.get(`${BASE}/fetch/${id}`);
export const addTripLike = (data) => api.post(`${BASE}/insert`, data);
export const updateTripLike = (id, data) => api.put(`${BASE}/update/${id}`, data);
export const deleteTripLike = (id) => api.delete(`${BASE}/delete/${id}`);