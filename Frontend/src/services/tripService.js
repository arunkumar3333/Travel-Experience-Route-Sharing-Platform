import api from './api';

export const createTrip = (tripData) => api.post('/trip/insert', tripData);

export const getAllTrips = () => api.get('/trip/fetch');

export const getTripById = (id) => api.get(`/trip/fetch/${id}`);

export const updateTrip = (id, tripData) => api.put(`/trip/update/${id}`, tripData);

export const deleteTrip = (id) => api.delete(`/trip/delete/${id}`);
export const getTripsByUser = (userId) => api.get(`/trip/user/${userId}`);