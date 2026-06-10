import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

import { fetchMyProfile } from '../api/profile';
import { TOKEN_KEY, USER_KEY } from '../config';

const AuthContext = createContext(null);

function readStoredUser() {
  try {
    const raw = localStorage.getItem(USER_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

function decodeJwtPayload(token) {
  if (!token) return null;
  try {
    const parts = token.split('.');
    if (parts.length < 2) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const json = atob(padded);
    return JSON.parse(json);
  } catch {
    return null;
  }
}

function mergeUserProfile(prev, profile, sessionToken) {
  const decoded = decodeJwtPayload(sessionToken);
  if (!profile && !prev && !decoded) return null;

  return {
    ...(prev || {}),
    ...(profile || {}),
    id: profile?.id ?? prev?.id ?? decoded?.userId,
    email: profile?.email ?? prev?.email,
    firstName: profile?.firstName ?? prev?.firstName,
    lastName: profile?.lastName ?? prev?.lastName,
    phoneNumber: profile?.phoneNumber ?? prev?.phoneNumber,
    bio: profile?.bio ?? prev?.bio,
    profilePic: profile?.profilePic ?? prev?.profilePic,
    displayName: profile?.displayName ?? prev?.displayName,
    role: profile?.role ?? prev?.role ?? decoded?.role,
    isBot: profile?.isBot ?? prev?.isBot,
  };
}

function normalizeUser(sessionUser, sessionToken) {
  return mergeUserProfile(sessionUser, null, sessionToken);
}

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => localStorage.getItem(TOKEN_KEY));
  const [user, setUser] = useState(() =>
    normalizeUser(readStoredUser(), localStorage.getItem(TOKEN_KEY)),
  );

  useEffect(() => {
    if (!token) return undefined;

    let cancelled = false;

    (async () => {
      try {
        const profile = await fetchMyProfile();
        if (cancelled) return;

        setUser((prev) => {
          const merged = mergeUserProfile(prev, profile, token);
          localStorage.setItem(USER_KEY, JSON.stringify(merged));
          return merged;
        });
      } catch {
        // Keep stored user / JWT role when profile refresh fails.
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [token]);

  const loginSession = useCallback((sessionToken, sessionUser) => {
    const normalized = mergeUserProfile(sessionUser, null, sessionToken);
    localStorage.setItem(TOKEN_KEY, sessionToken);
    localStorage.setItem(USER_KEY, JSON.stringify(normalized));
    setToken(sessionToken);
    setUser(normalized);
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setToken(null);
    setUser(null);
  }, []);

  const updateUser = useCallback((nextUser) => {
    setUser((prev) => {
      const merged = mergeUserProfile(prev, nextUser, token);
      localStorage.setItem(USER_KEY, JSON.stringify(merged));
      return merged;
    });
  }, [token]);

  const value = useMemo(
    () => ({
      token,
      user,
      isAuthenticated: Boolean(token && user),
      loginSession,
      logout,
      updateUser,
    }),
    [token, user, loginSession, logout, updateUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
