"use client";

import React, { createContext, useContext, useState, useEffect } from "react";

export interface UserProfile {
  id: string;
  name: string;
  email: string;
  role: "Architect" | "Urban Planner" | "Developer" | "Citizen";
  organization?: string;
  avatarUrl?: string;
}

interface AuthContextType {
  user: UserProfile | null;
  token: string | null;
  isAuthenticated: boolean;
  login: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  signup: (name: string, email: string, pass: string, role: UserProfile["role"], organization?: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  isAuthModalOpen: boolean;
}

const STORAGE_USER_KEY = "naksha_auth_user";
const STORAGE_TOKEN_KEY = "naksha_jwt_token";

// Default demo accounts
export const DEMO_ACCOUNTS = [
  {
    name: "Arun Sharma",
    email: "architect@naksha.ai",
    role: "Architect" as const,
    organization: "Studio Naksha Bengaluru"
  },
  {
    name: "Priya Nair",
    email: "developer@bengaluru.in",
    role: "Developer" as const,
    organization: "Prestige Urban Dynamics"
  },
  {
    name: "Suresh Kumar",
    email: "planner@bbmp.gov.in",
    role: "Urban Planner" as const,
    organization: "BBMP Town Planning Cell"
  }
];

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  // Restore stored session and verify JWT on mount
  useEffect(() => {
    async function initAuth() {
      try {
        const storedToken = localStorage.getItem(STORAGE_TOKEN_KEY);
        const storedUser = localStorage.getItem(STORAGE_USER_KEY);

        if (storedToken) {
          // Verify JWT with backend
          const res = await fetch("/api/auth/me", {
            headers: { Authorization: `Bearer ${storedToken}` }
          });
          const data = await res.json();
          if (data.success && data.user) {
            setUser(data.user);
            setToken(storedToken);
            return;
          }
        }

        if (storedUser) {
          setUser(JSON.parse(storedUser));
        } else {
          // Auto login default demo Architect with a real signed JWT
          const loginRes = await fetch("/api/auth/login", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ email: "architect@naksha.ai", password: "demo_password_2026" })
          });
          const loginData = await loginRes.json();
          if (loginData.success && loginData.user) {
            setUser(loginData.user);
            setToken(loginData.token);
            localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(loginData.user));
            localStorage.setItem(STORAGE_TOKEN_KEY, loginData.token);
          }
        }
      } catch {
        // non-blocking
      }
    }

    initAuth();
  }, []);

  const login = async (email: string, password: string) => {
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password })
      });
      const data = await res.json();

      if (!data.success) {
        return { success: false, error: data.error || "Login failed" };
      }

      setUser(data.user);
      setToken(data.token);
      localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(data.user));
      localStorage.setItem(STORAGE_TOKEN_KEY, data.token);
      setIsAuthModalOpen(false);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || "Network error" };
    }
  };

  const signup = async (name: string, email: string, password: string, role: UserProfile["role"], organization?: string) => {
    try {
      const res = await fetch("/api/auth/signup", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, role, organization })
      });
      const data = await res.json();

      if (!data.success) {
        return { success: false, error: data.error || "Signup failed" };
      }

      setUser(data.user);
      setToken(data.token);
      localStorage.setItem(STORAGE_USER_KEY, JSON.stringify(data.user));
      localStorage.setItem(STORAGE_TOKEN_KEY, data.token);
      setIsAuthModalOpen(false);
      return { success: true };
    } catch (err: any) {
      return { success: false, error: err.message || "Network error" };
    }
  };

  const logout = async () => {
    try {
      await fetch("/api/auth/logout", { method: "POST" });
    } catch {
      // non-blocking
    }
    setUser(null);
    setToken(null);
    try {
      localStorage.removeItem(STORAGE_USER_KEY);
      localStorage.removeItem(STORAGE_TOKEN_KEY);
    } catch {
      // non-blocking
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!user,
        login,
        signup,
        logout,
        openAuthModal: () => setIsAuthModalOpen(true),
        closeAuthModal: () => setIsAuthModalOpen(false),
        isAuthModalOpen
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
