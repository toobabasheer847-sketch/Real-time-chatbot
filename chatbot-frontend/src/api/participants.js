import api from './axios';

export async function inviteParticipant({ email, username }) {
  const { data } = await api.post('/api/participants/invite', { email, username });
  return data;
}
