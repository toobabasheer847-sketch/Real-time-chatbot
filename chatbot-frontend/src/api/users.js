import api from './axios';

export async function searchUsers(query) {
  const { data } = await api.get('/api/users/search', { params: { query } });
  return data;
}
