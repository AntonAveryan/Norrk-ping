import { createContext, useContext, useState, useEffect } from 'react';
import type { ReactNode } from 'react';
import type { DemoUser, Role } from '../../types';
import { storage, STORAGE_KEYS } from '../../lib/storage';
import { getDemoUserByRole } from '../../data/demoUsers';

interface StudentAccount {
  id: string;
  username: string;
  passwordHash: string;
  displayName: string;
  savedEventIds: string[];
}

interface AuthContextType {
  currentUser: DemoUser | null;
  isGuest: boolean;
  login: (role: Role) => void;
  loginGuest: () => void;
  loginWithCredentials: (username: string, password: string) => boolean;
  register: (username: string, password: string, displayName: string) => boolean;
  logout: () => void;
  isAuthenticated: boolean;
  // per-user event attendance (overrides EventsContext savedEventIds for real accounts)
  accountSavedEventIds: string[];
  toggleAccountSaveEvent: (id: string) => void;
  isAccountEventSaved: (id: string) => boolean;
}

const AuthContext = createContext<AuthContextType | null>(null);

function hashPassword(password: string): string {
  // Simple deterministic hash for local-only storage — not cryptographic
  let hash = 0;
  const str = password + 'koppla_salt_2026';
  for (let i = 0; i < str.length; i++) {
    const char = str.charCodeAt(i);
    hash = ((hash << 5) - hash) + char;
    hash = hash & hash;
  }
  return hash.toString(36);
}

const GUEST_USER: DemoUser = {
  id: 'user-guest',
  role: 'student',
  email: 'guest@koppla.se',
  displayName: 'Guest',
  profile: getDemoUserByRole('student').profile,
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [currentUser, setCurrentUser] = useState<DemoUser | null>(() =>
    storage.get<DemoUser | null>(STORAGE_KEYS.currentUser, null)
  );
  const [isGuest, setIsGuest] = useState<boolean>(() =>
    storage.get<boolean>('is_guest', false)
  );
  const [accounts, setAccounts] = useState<StudentAccount[]>(() =>
    storage.get<StudentAccount[]>(STORAGE_KEYS.accounts, [])
  );

  // Per-account savedEventIds (keyed by user id in accounts list)
  const currentAccount = accounts.find(a => a.id === currentUser?.id);
  const accountSavedEventIds = currentAccount?.savedEventIds ?? [];

  useEffect(() => { storage.set(STORAGE_KEYS.currentUser, currentUser); }, [currentUser]);
  useEffect(() => { storage.set('is_guest', isGuest); }, [isGuest]);
  useEffect(() => { storage.set(STORAGE_KEYS.accounts, accounts); }, [accounts]);

  // Auto-login as guest if no session exists
  useEffect(() => {
    if (!currentUser) {
      setCurrentUser(GUEST_USER);
      setIsGuest(true);
    }
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const login = (role: Role) => {
    setCurrentUser(getDemoUserByRole(role));
    setIsGuest(false);
  };

  const loginGuest = () => {
    setCurrentUser(GUEST_USER);
    setIsGuest(true);
  };

  const loginWithCredentials = (username: string, password: string): boolean => {
    const hash = hashPassword(password);
    const account = accounts.find(a => a.username.toLowerCase() === username.toLowerCase() && a.passwordHash === hash);
    if (!account) return false;
    const user: DemoUser = {
      id: account.id,
      role: 'student',
      email: `${account.username}@koppla.se`,
      displayName: account.displayName,
      profile: {
        ...getDemoUserByRole('student').profile,
        id: account.id,
        displayName: account.displayName,
        avatarInitials: account.displayName.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase(),
        isDemo: false,
      },
    };
    setCurrentUser(user);
    setIsGuest(false);
    return true;
  };

  const register = (username: string, password: string, displayName: string): boolean => {
    const exists = accounts.some(a => a.username.toLowerCase() === username.toLowerCase());
    if (exists) return false;
    const id = `user-${Date.now()}`;
    const newAccount: StudentAccount = {
      id,
      username,
      passwordHash: hashPassword(password),
      displayName: displayName || username,
      savedEventIds: [],
    };
    setAccounts(prev => [...prev, newAccount]);
    const user: DemoUser = {
      id,
      role: 'student',
      email: `${username}@koppla.se`,
      displayName: newAccount.displayName,
      profile: {
        ...getDemoUserByRole('student').profile,
        id,
        displayName: newAccount.displayName,
        avatarInitials: newAccount.displayName.split(' ').map(w => w[0]).join('').slice(0, 2).toUpperCase(),
        isDemo: false,
      },
    };
    setCurrentUser(user);
    setIsGuest(false);
    return true;
  };

  const logout = () => {
    setCurrentUser(null);
    setIsGuest(false);
    storage.remove(STORAGE_KEYS.currentUser);
    storage.remove('is_guest');
  };

  const toggleAccountSaveEvent = (id: string) => {
    if (!currentUser || currentUser.id === 'user-guest') return;
    setAccounts(prev => prev.map(a => {
      if (a.id !== currentUser.id) return a;
      const ids = a.savedEventIds.includes(id)
        ? a.savedEventIds.filter(s => s !== id)
        : [...a.savedEventIds, id];
      return { ...a, savedEventIds: ids };
    }));
  };

  const isAccountEventSaved = (id: string) => accountSavedEventIds.includes(id);

  return (
    <AuthContext.Provider value={{
      currentUser, isGuest, login, loginGuest, loginWithCredentials, register, logout,
      isAuthenticated: currentUser !== null,
      accountSavedEventIds, toggleAccountSaveEvent, isAccountEventSaved,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
