import api from './axios';

export async function fetchFriends() {
  const { data } = await api.get('/api/friends');
  return data;
}
