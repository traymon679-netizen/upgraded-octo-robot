import { createContext, useContext, useState, useEffect, useCallback, type ReactNode } from 'react';
import { api, setToken, clearToken } from '../api';

export interface User {
  id: number;
  email: string;
  name: string;
  bio: string;
  gender: string;
  birth_date: string;
  prefer_gender: string;
  prefer_age_min: number;
  prefer_age_max: number;
  location: string;
  photos: string;
  streak_count: number;
  streak_start_date: string | null;
  last_weekly_checkin: string | null;
  is_premium: number;
  streak_freezes_remaining: number;
  created_at: string;
}

interface RegisterData {
  email: string;
  password: string;
  name: string;
  gender: string;
  birth_date: string;
}

interface AuthContextValue {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  error: string | null;
  login: (email: string, password: string) => Promise<void>;
  register: (data: RegisterData) => Promise<void>;
  logout: () => void;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [token, setTokenState] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // On mount, check for existing token
  useEffect(() => {
    const stored = localStorage.getItem('streak_token');
    if (stored) {
      setTokenState(stored);
      api.get<{ user: User }>('/api/profile')
        .then((data) => {
          setUser(data.user);
        })
        .catch(() => {
          clearToken();
          setTokenState(null);
        })
        .finally(() => {
          setIsLoading(false);
        });
    } else {
      setIsLoading(false);
    }
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    setError(null);
    const data = await api.post<{ token: string; user: User }>('/api/auth/login', { email, password });
    setToken(data.token);
    setTokenState(data.token);
    setUser(data.user);
  }, []);

  const register = useCallback(async (regData: RegisterData) => {
    setError(null);
    const data = await api.post<{ token: string; user: User }>('/api/auth/register', regData);
    setToken(data.token);
    setTokenState(data.token);
    setUser(data.user);
  }, []);

  const logout = useCallback(() => {
    clearToken();
    setTokenState(null);
    setUser(null);
  }, []);

  const refreshUser = useCallback(async () => {
    const data = await api.get<{ user: User }>('/api/profile');
    setUser(data.user);
  }, []);

  return (
    <AuthContext.Provider value={{ user, token, isLoading, error, login, register, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
