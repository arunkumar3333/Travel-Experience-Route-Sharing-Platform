import api from './api';

export const getAllWayPoints = () => api.get('/waypoint/fetch');
export const getWayPointById = (id) => api.get(`/waypoint/fetch/${id}`);
export const createWayPoint = (data) => api.post('/waypoint/insert', data);
export const createManyWayPoints = (data) => api.post('/waypoint/insertMany', data);
export const deleteWayPoint = (id) => api.delete(`/waypoint/delete/${id}`);