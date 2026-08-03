import client from './client';

const unwrap = (response) => response.data.data;

export const loginRequest = (email, password) => client.post('/auth/login', { email, password }).then(unwrap);
export const fetchMyClaims = () => client.get('/claims/mine').then(unwrap);
export const fetchClaimById = (id) => client.get(`/claims/${id}`).then(unwrap);
export const submitClaim = (formData) => client.post('/claims', formData).then(unwrap);
export const updateClaim = (id, payload) => client.patch(`/claims/${id}`, payload).then(unwrap);
export const fetchClaimsStats = () => client.get('/claims/stats').then(unwrap);

export const fetchAllClaims = (filters = {}) => {
  const params = Object.fromEntries(
    Object.entries(filters).filter(([, value]) => value !== '' && value !== undefined && value !== null),
  );
  return client.get('/claims', { params }).then(unwrap);
};