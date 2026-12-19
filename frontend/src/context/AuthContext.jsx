import React, { createContext, useContext, useState, useEffect } from 'react';
import { api } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    const saved = localStorage.getItem('dsa_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = localStorage.getItem('dsa_token');
    if (!token) {
      setLoading(false);
      return;
    }
    api.me()
      .then((u) => {
        setUser(u);
        localStorage.setItem('dsa_user', JSON.stringify(u));
      })
      .catch(() => {
        localStorage.removeItem('dsa_token');
        localStorage.removeItem('dsa_user');
        setUser(null);
      })
      .finally(() => setLoading(false));
  }, []);

  const saveAuth = (res) => {
    localStorage.setItem('dsa_token', res.token);
    localStorage.setItem('dsa_user', JSON.stringify(res.user));
    setUser(res.user);
    return res.user;
  };

  const login = async (email, password) => saveAuth(await api.login({ email, password }));
  const register = async (name, email, password) => saveAuth(await api.register({ name, email, password }));
  const demoLogin = async () => saveAuth(await api.demoLogin());
  const logout = () => {
    localStorage.removeItem('dsa_token');
    localStorage.removeItem('dsa_user');
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, demoLogin, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
