import api from './api';

export const getAllUsers = () => api.get('/user/fetch');
export const getUserById = (id) => api.get(`/user/fetch/${id}`);
export const createUser = (userData) => api.post('/user/insert', userData);
export const loginUser = (credentials) => api.post('/user/login', credentials);
export const updateUser = (id, userData) => api.put(`/user/update/${id}`, userData);

export const deleteUser = (id) => {
  const currentUser = JSON.parse(localStorage.getItem('currentUser') || 'null');
  return api.delete(`/user/delete/${id}`, {
    headers: { 'X-User-Role': currentUser?.role || '' },
  });
};