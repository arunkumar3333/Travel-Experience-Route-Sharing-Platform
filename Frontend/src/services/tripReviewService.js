import api from './api';

// POST /api/trip_review/insert?tripId=1&userId=1
export const addReview = (tripId, userId, reviewData) =>
  api.post('/trip_review/insert', reviewData, {
    params: { tripId, userId },
  });

// GET /api/trip_review/fetch
export const getAllReviews = () => api.get('/trip_review/fetch');

// GET /api/trip_review/fetch/{reviewId}
export const getReviewById = (reviewId) =>
  api.get(`/trip_review/fetch/${reviewId}`);

// GET /api/trip_review/fetch/trip/{tripId}
export const getReviewsByTripId = (tripId) =>
  api.get(`/trip_review/fetch/trip/${tripId}`);

// GET /api/trip_review/fetch/user/{userId}
export const getReviewsByUserId = (userId) =>
  api.get(`/trip_review/fetch/user/${userId}`);

// GET /api/trip_review/fetch/search?tripId=1&userId=1
export const getReviewByTripAndUser = (tripId, userId) =>
  api.get('/trip_review/fetch/search', {
    params: { tripId, userId },
  });

// PUT /api/trip_review/update/{reviewId}?userId=1
export const updateReview = (reviewId, userId, updatedDetails) =>
  api.put(`/trip_review/update/${reviewId}`, updatedDetails, {
    params: { userId },
  });

// DELETE /api/trip_review/delete/{reviewId}?userId=1
export const deleteReview = (reviewId, userId) =>
  api.delete(`/trip_review/delete/${reviewId}`, {
    params: { userId },
  });
