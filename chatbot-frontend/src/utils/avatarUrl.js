import { API_BASE_URL } from '../config';

export function resolveAvatarUrl(profilePic) {
  if (!profilePic) return null;
  if (profilePic.startsWith('http://') || profilePic.startsWith('https://')) {
    return profilePic;
  }
  const base = API_BASE_URL.replace(/\/$/, '');
  const path = profilePic.startsWith('/') ? profilePic : `/${profilePic}`;
  return `${base}${path}`;
}

export function displayName(user) {
  if (!user) return 'User';
  if (user.isBot || user.email === 'ai@talkflow.local') return 'TalkFlow AI';
  if (user.displayName) return user.displayName;
  const name = [user.firstName, user.lastName].filter(Boolean).join(' ').trim();
  if (name) return name;
  return user.email ?? 'User';
}
