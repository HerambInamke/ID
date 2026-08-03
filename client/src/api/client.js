import axios from 'axios';

const apiUrl = import.meta.env.VITE_API_URL || '/api';

const client = axios.create({ baseURL: apiUrl });

client.interceptors.request.use((config) => {
  const token = localStorage.getItem('claims_token');
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

export const FILE_BASE_URL = apiUrl.replace(/\/api\/?$/, '');
export default client;