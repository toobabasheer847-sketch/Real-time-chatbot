import api from './axios';

export async function signup({ firstName, lastName, email, phoneNumber, password }) {
  const { data } = await api.post('/api/auth/signup', {
    firstName,
    lastName,
    email,
    phoneNumber,
    password,
  });
  return data;
}

export async function login({ email, password }) {
  const { data } = await api.post('/api/auth/login', { email, password });
  return data;
}

export async function verifyInvite(token) {
  const { data } = await api.get('/api/auth/verify-invite', { params: { token } });
  return data;
}

export async function setupPassword({ token, password }) {
  const { data } = await api.post('/api/auth/setup-password', { token, password });
  return data;
}
