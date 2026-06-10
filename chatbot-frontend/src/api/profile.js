import api from './axios';

export async function fetchMyProfile() {
  const { data } = await api.get('/api/profile/me');
  return data;
}

export async function updateProfile(payload) {
  const { data } = await api.patch('/api/profile/me', payload);
  return data;
}

export async function uploadProfilePicture(file) {
  const formData = new FormData();
  formData.append('file', file);
  const { data } = await api.post('/api/profile/upload', formData, {
    headers: { 'Content-Type': 'multipart/form-data' },
  });
  return data;
}
