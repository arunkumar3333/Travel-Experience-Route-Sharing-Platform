import api from './api';

// If you keep the space in Spring Boot's @RequestMapping, change this to '/route%20segment'
const BASE = '/route-segment';

export const getAllRouteSegments = () => api.get(`${BASE}/fetch`);
export const getRouteSegmentById = (id) => api.get(`${BASE}/fetch/${id}`);
export const createRouteSegment = (data) => api.post(`${BASE}/insert`, data);
export const updateRouteSegment = (id, data) => api.put(`${BASE}/update/${id}`, data);
export const deleteRouteSegment = (id) => api.delete(`${BASE}/delete/${id}`);