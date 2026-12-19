import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('dsa_user') || sessionStorage.getItem('dsa_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [isGuest, setIsGuest] = useState(() => sessionStorage.getItem('dsa_guest') === 'true');
  const [showGuestModal, setShowGuestModal] = useState(
    () => sessionStorage.getItem('dsa_guest') === 'true' && !sessionStorage.getItem('dsa_guest_dismissed')
  );
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('dsa_token') || sessionStorage.getItem('dsa_token');
    if (!token) {
      setLoading(false);
      return;
    }
    api.me()
      .then((u) => {
        setUser(u);
        if (sessionStorage.getItem('dsa_guest') === 'true') {
          sessionStorage.setItem('dsa_user', JSON.stringify(u));
          setIsGuest(true);
        } else {
          localStorage.setItem('dsa_user', JSON.stringify(u));
          setIsGuest(false);
        }
      })
      .catch(() => {
        localStorage.removeItem('dsa_token');
        localStorage.removeItem('dsa_user');
        sessionStorage.removeItem('dsa_token');
        sessionStorage.removeItem('dsa_user');
        sessionStorage.removeItem('dsa_guest');
        sessionStorage.removeItem('dsa_guest_dismissed');
        setUser(null);
        setIsGuest(false);
      })
      .finally(() => setLoading(false));
  }, []);

  const saveAuth = (res) => {
    sessionStorage.removeItem('dsa_token');
    sessionStorage.removeItem('dsa_user');
    sessionStorage.removeItem('dsa_guest');
    sessionStorage.removeItem('dsa_guest_dismissed');
    localStorage.setItem('dsa_token', res.token);
    localStorage.setItem('dsa_user', JSON.stringify(res.user));
    setUser(res.user);
    setIsGuest(false);
    setShowGuestModal(false);
    return res.user;
  };

  const login = async (email, password) => saveAuth(await api.login({ email, password }));
  const register = async (name, email, password) => saveAuth(await api.register({ name, email, password }));

  const guestLogin = async () => {
    localStorage.removeItem('dsa_token');
    localStorage.removeItem('dsa_user');
    const res = await api.guestLogin();
    sessionStorage.setItem('dsa_token', res.token);
    sessionStorage.setItem('dsa_user', JSON.stringify(res.user));
    sessionStorage.setItem('dsa_guest', 'true');
    sessionStorage.removeItem('dsa_guest_dismissed');
    setUser(res.user);
    setIsGuest(true);
    setShowGuestModal(true);
    return res.user;
  };

  const dismissGuestModal = () => {
    sessionStorage.setItem('dsa_guest_dismissed', 'true');
    setShowGuestModal(false);
  };

  const logout = () => {
    localStorage.removeItem('dsa_token');
    localStorage.removeItem('dsa_user');
    sessionStorage.removeItem('dsa_token');
    sessionStorage.removeItem('dsa_user');
    sessionStorage.removeItem('dsa_guest');
    sessionStorage.removeItem('dsa_guest_dismissed');
    setUser(null);
    setIsGuest(false);
    setShowGuestModal(false);
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, isGuest, showGuestModal, dismissGuestModal, login, register, guestLogin, logout }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
