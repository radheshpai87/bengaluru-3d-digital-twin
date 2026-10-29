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
  isAuthenticated: boolean;
  login: (email: string, pass: string) => Promise<{ success: boolean; error?: string }>;
  signup: (name: string, email: string, pass: string, role: UserProfile["role"]) => Promise<{ success: boolean; error?: string }>;
  logout: () => void;
  openAuthModal: () => void;
  closeAuthModal: () => void;
  isAuthModalOpen: boolean;
}

const STORAGE_KEY = "naksha_auth_user";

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
  const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

  // Restore stored session on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY);
      if (stored) {
        setUser(JSON.parse(stored));
      } else {
        // Default guest user logged in as Architect for immediate exploration
        const defaultUser: UserProfile = {
          id: "demo-architect-1",
          name: "Arun Sharma",
          email: "architect@naksha.ai",
          role: "Architect",
          organization: "Studio Naksha Bengaluru"
        };
        setUser(defaultUser);
        localStorage.setItem(STORAGE_KEY, JSON.stringify(defaultUser));
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const login = async (email: string, password: string) => {
    if (!password) return { success: false, error: "Password required" };
    // Check if matching demo account
    const matched = DEMO_ACCOUNTS.find((a) => a.email.toLowerCase() === email.toLowerCase());
    const loggedUser: UserProfile = {
      id: "user-" + Date.now(),
      name: matched ? matched.name : email.split("@")[0].replace(/[._]/g, " ").replace(/\b\w/g, (c) => c.toUpperCase()),
      email,
      role: matched ? matched.role : "Architect",
      organization: matched?.organization || "Bengaluru Spatial Lab"
    };

    setUser(loggedUser);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(loggedUser));
    } catch {
      // non-blocking
    }
    setIsAuthModalOpen(false);
    return { success: true };
  };

  const signup = async (name: string, email: string, password: string, role: UserProfile["role"]) => {
    if (!password) return { success: false, error: "Password required" };
    const newUser: UserProfile = {
      id: "user-" + Date.now(),
      name: name.trim() || email.split("@")[0],
      email,
      role,
      organization: "Bengaluru Urban Practice"
    };

    setUser(newUser);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(newUser));
    } catch {
      // non-blocking
    }
    setIsAuthModalOpen(false);
    return { success: true };
  };

  const logout = () => {
    setUser(null);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      // non-blocking
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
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
