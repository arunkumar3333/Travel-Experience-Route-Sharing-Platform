import api from './api';

// POST /api/trip_tags/insert?tripId=1
export const addTag = (tripId, tagName) =>
  api.post('/trip_tags/insert', { tagName }, { params: { tripId } });

// GET /api/trip_tags/fetch
export const getAllTags = () => api.get('/trip_tags/fetch');

// GET /api/trip_tags/unique
export const getUniqueTags = () => api.get('/trip_tags/unique');

// GET /api/trip_tags/search?tag=mysore&exact=false
export const searchTripsByTag = (tag, exact = false) =>
  api.get('/trip_tags/search', { params: { tag, exact } });

// GET /api/trip_tags/trip/{tripId}
export const getTagsByTripId = (tripId) =>
  api.get(`/trip_tags/trip/${tripId}`);

// PUT /api/trip_tags/update/{tagId}
export const updateTag = (tagId, tagName) =>
  api.put(`/trip_tags/update/${tagId}`, { tagName });

// DELETE /api/trip_tags/delete/{tagId}
export const deleteTag = (tagId) =>
  api.delete(`/trip_tags/delete/${tagId}`);