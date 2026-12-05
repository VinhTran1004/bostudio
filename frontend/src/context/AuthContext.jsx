/**
 * @file frontend/src/context/AuthContext.jsx
 * @description Quản lý phiên đăng nhập JWT toàn ứng dụng (localStorage + đồng bộ đa tab).
 */

import { createContext, useContext, useState, useEffect, useCallback, useMemo, useRef } from "react";
import axiosClient, { TOKEN_KEY, USER_KEY } from "../api/axiosClient";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => {
    try {
      const saved = localStorage.getItem(USER_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      return null;
    }
  });
  const [loading, setLoading] = useState(true);
  const syncSeqRef = useRef(0);

  const syncUserFromServer = useCallback(async () => {
    const seq = ++syncSeqRef.current;
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await axiosClient.get("/api/auth/me");
      if (seq !== syncSeqRef.current) return;
      if (res.data?.success && res.data.user) {
        setUser(res.data.user);
        localStorage.setItem(USER_KEY, JSON.stringify(res.data.user));
      } else {
        setUser(null);
        localStorage.removeItem(TOKEN_KEY);
        localStorage.removeItem(USER_KEY);
      }
    } catch {
      if (seq !== syncSeqRef.current) return;
      setUser(null);
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } finally {
      if (seq === syncSeqRef.current) {
        setLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    syncUserFromServer();

    // Đồng bộ phiên đăng nhập giữa nhiều tab trình duyệt & cùng tab khi 401 (MED-09)
    const handleStorageChange = (e) => {
      if (e.key === TOKEN_KEY || e.key === USER_KEY) {
        syncUserFromServer();
      }
    };
    const handleAuthExpired = () => {
      syncSeqRef.current += 1;
      setUser(null);
      setLoading(false);
    };
    window.addEventListener("storage", handleStorageChange);
    window.addEventListener("bo:auth-expired", handleAuthExpired);
    return () => {
      window.removeEventListener("storage", handleStorageChange);
      window.removeEventListener("bo:auth-expired", handleAuthExpired);
    };
  }, [syncUserFromServer]);

  const login = useCallback((token, userData) => {
    syncSeqRef.current += 1;
    localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(userData));
    setUser(userData);
  }, []);

  const updateUser = useCallback((token, userData) => {
    syncSeqRef.current += 1;
    if (token) localStorage.setItem(TOKEN_KEY, token);
    localStorage.setItem(USER_KEY, JSON.stringify(userData));
    setUser(userData);
  }, []);

  const logout = useCallback(() => {
    syncSeqRef.current += 1;
    localStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(USER_KEY);
    setUser(null);
  }, []);

  const contextValue = useMemo(
    () => ({ user, loading, login, logout, updateUser, refreshUser: syncUserFromServer }),
    [user, loading, login, logout, updateUser, syncUserFromServer]
  );

  return <AuthContext.Provider value={contextValue}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth phải được sử dụng bên trong AuthProvider");
  return ctx;
}
