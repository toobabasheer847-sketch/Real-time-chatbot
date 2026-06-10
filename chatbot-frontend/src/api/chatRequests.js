import api from './axios';

export async function sendChatRequest(receiverId) {
  const { data } = await api.post('/api/chat-requests/send', { receiverId });
  return data;
}

export async function fetchPendingRequests() {
  const { data } = await api.get('/api/chat-requests/pending');
  return data;
}

export async function respondToChatRequest(requestId, status) {
  const { data } = await api.post('/api/chat-requests/respond', {
    requestId,
    status,
  });
  return data;
}

export async function fetchConnectionStatus(receiverId) {
  const { data } = await api.get(`/api/chat-requests/status/${receiverId}`);
  return data;
}
