import React, { createContext, useContext, useState, useEffect } from 'react';
import type { UserRole } from '@shared/contracts';

export interface UserInfo {
  id: string;
  name: string;
  email: string;
  role: UserRole;

}

export interface WorkspaceInfo {
  id: string;
  name: string;
  industry: string;
  plan: 'trial' | 'pro';
  expiresAt: string;
}

interface AuthContextType {
  token: string | null;
  user: UserInfo | null;
  workspace: WorkspaceInfo | null;
  loading: boolean;
  loginSuccess: (token: string, user: UserInfo, workspace: WorkspaceInfo) => void;
  logout: () => void;
  apiUrl: string;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [token, setToken] = useState<string | null>(() => localStorage.getItem('proptech_token'));
  const [user, setUser] = useState<UserInfo | null>(() => {
    const saved = localStorage.getItem('proptech_user');
    return saved ? JSON.parse(saved) : null;
  });
  const [workspace, setWorkspace] = useState<WorkspaceInfo | null>(() => {
    const saved = localStorage.getItem('proptech_workspace');
    return saved ? JSON.parse(saved) : null;
  });
  const [loading, setLoading] = useState<boolean>(true);

  const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:5000';

  const logout = () => {
    localStorage.removeItem('proptech_token');
    localStorage.removeItem('proptech_user');
    localStorage.removeItem('proptech_workspace');
    setToken(null);
    setUser(null);
    setWorkspace(null);
  };

  const loginSuccess = (newToken: string, newUser: UserInfo, newWorkspace: WorkspaceInfo) => {
    localStorage.setItem('proptech_token', newToken);
    localStorage.setItem('proptech_user', JSON.stringify(newUser));
    localStorage.setItem('proptech_workspace', JSON.stringify(newWorkspace));
    setToken(newToken);
    setUser(newUser);
    setWorkspace(newWorkspace);
  };

  // التحقق من صلاحية الجلسة واشتراك المكتب عند فتح التطبيق
  useEffect(() => {
    const verifySession = async () => {
      if (!token) {
        setLoading(false);
        return;
      }

      try {
        const res = await fetch(`${apiUrl}/api/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });

        if (!res.ok) {
          logout();
        } else {
          const data = await res.json();
          setUser(data.user);
          setWorkspace(data.workspace);
        }
      } catch {
        // الإبقاء على البيانات المخزنة مؤقتاً في حال انقطاع الشبكة
      } finally {
        setLoading(false);
      }
    };

    verifySession();
  }, [token, apiUrl]);

  return (
    <AuthContext.Provider
      value={{ token, user, workspace, loading, loginSuccess, logout, apiUrl }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
