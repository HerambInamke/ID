import { createContext, useContext, useEffect, useState } from 'react';
import { loginRequest } from '../api/claims';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const token = localStorage.getItem('claims_token');
      const storedUser = localStorage.getItem('claims_user');
      if (token && storedUser) setUser(JSON.parse(storedUser));
    } catch {
      localStorage.removeItem('claims_token');
      localStorage.removeItem('claims_user');
    } finally {
      setLoading(false);
    }
  }, []);

  const login = async (email, password) => {
    const result = await loginRequest(email, password);
    localStorage.setItem('claims_token', result.token);
    localStorage.setItem('claims_user', JSON.stringify(result.user));
    setUser(result.user);
    return result.user;
  };

  const logout = () => {
    localStorage.removeItem('claims_token');
    localStorage.removeItem('claims_user');
    setUser(null);
  };

  return <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}