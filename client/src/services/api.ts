import axios from 'axios';

const apiHost = typeof window !== 'undefined' && window.location.hostname !== 'localhost' && window.location.hostname !== '127.0.0.1'
  ? `http://${window.location.hostname}:4000/api`
  : 'http://localhost:4000/api';
export const api = axios.create({ baseURL: import.meta.env.VITE_API_URL || apiHost });
api.interceptors.request.use(config => { const token=localStorage.getItem('lfd_token'); if(token) config.headers.Authorization=`Bearer ${token}`; return config; });
