import { createContext, useContext, useEffect, useState } from "react";
import api from "../lib/api";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const storedUser = window.localStorage.getItem("cc_user");
    const token = window.localStorage.getItem("cc_token");
    if (storedUser && token) {
      setUser(JSON.parse(storedUser));
    }
    setLoading(false);
  }, []);

  const persistSession = (token, user) => {
    window.localStorage.setItem("cc_token", token);
    window.localStorage.setItem("cc_user", JSON.stringify(user));
    setUser(user);
  };

  const register = async (name, email, password) => {
    const res = await api.post("/api/auth/register", { name, email, password });
    persistSession(res.data.token, res.data.user);
    return res.data.user;
  };

  const login = async (email, password) => {
    const res = await api.post("/api/auth/login", { email, password });
    persistSession(res.data.token, res.data.user);
    return res.data.user;
  };

  const logout = () => {
    window.localStorage.removeItem("cc_token");
    window.localStorage.removeItem("cc_user");
    setUser(null);
  };

  // Call this after actions that change points/streak so the navbar stays in sync
  const refreshUserStats = (partial) => {
    setUser((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, ...partial };
      window.localStorage.setItem("cc_user", JSON.stringify(updated));
      return updated;
    });
  };

  return (
    <AuthContext.Provider
      value={{ user, loading, register, login, logout, refreshUserStats }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
