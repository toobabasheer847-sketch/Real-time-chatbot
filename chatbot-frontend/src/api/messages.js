import api from './axios';

export async function fetchChatHistory(senderId, receiverId) {
  try {
    const { data } = await api.get(`/api/messages/between/${senderId}/${receiverId}`);
    return data;
  } catch (err) {
    // Backward-compatible fallback when backend only exposes /api/messages/:receiverId
    if (err?.response?.status === 404) {
      const { data } = await api.get(`/api/messages/${receiverId}`);
      return data;
    }
    throw err;
  }
}

export async function sendMessageHttp({ senderId, receiverId, content }) {
  const { data } = await api.post('/api/messages/send', {
    senderId: String(senderId),
    receiverId: String(receiverId),
    content,
  });
  return data;
}
