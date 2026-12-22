import type { Role, User } from '@blanket-run/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { createContext, useContext, useEffect, useState } from 'react';
import { api, getActiveDevUser, setActiveDevUser, setBearerTokenGetter } from '../api';
import {
  completeCognitoCallbackIfPresent,
  getCognitoIdToken,
  isCognitoConfigured,
  isDemoSession,
  isDemoSignInConfigured,
  signInAsDemo,
  signOutCognito,
} from '../lib/cognitoAuth';

export interface PresetDevUser {
  userId: string;
  label: string;
  role: Role;
}

export const PRESET_DEV_USERS: PresetDevUser[] = [
  { userId: 'priya', label: 'Priya · Volunteer', role: 'VOLUNTEER' },
  { userId: 'aarav', label: 'Aarav · Volunteer', role: 'VOLUNTEER' },
  { userId: 'kabir', label: 'Kabir · Volunteer', role: 'VOLUNTEER' },
  { userId: 'meera', label: 'Meera · Karol Bagh Admin', role: 'COLLECTION_ADMIN' },
  { userId: 'dev', label: 'Dev · Saket Admin', role: 'COLLECTION_ADMIN' },
  { userId: 'sunita', label: 'Sunita · Asha Shelter Coord', role: 'SHELTER_COORD' },
  { userId: 'imran', label: 'Imran · Roshni Shelter Coord', role: 'SHELTER_COORD' },
  { userId: 'hyd-ananya', label: 'Ananya · Begumpet Admin', role: 'COLLECTION_ADMIN' },
  { userId: 'hyd-fatima', label: 'Fatima · Sahara Coordinator', role: 'SHELTER_COORD' },
  { userId: 'hyd-kiran', label: 'Kiran · Sneha Coordinator', role: 'SHELTER_COORD' },
  { userId: 'root', label: 'Root · System Admin', role: 'ADMIN' },
];

interface AuthContextValue {
  authMode: 'dev' | 'cognito';
  devUserId: string;
  setDevUserId: (userId: string) => void;
  user: User | null;
  isLoading: boolean;
  canManageCollectionPoint: (locationId: string) => boolean;
  canManageShelter: (locationId: string) => boolean;
  canActAsVolunteer: boolean;
  authModalOpen: boolean;
  authModalTab: 'login' | 'signup';
  openAuthModal: (tab?: 'login' | 'signup') => void;
  closeAuthModal: () => void;
  completeDirectSignIn: () => Promise<void>;
  isDemoAvailable: boolean;
  isDemoUser: boolean;
  signInAsDemoUser: () => Promise<void>;
  signIn: () => Promise<void>;
  signOut: () => void;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const authMode = import.meta.env.VITE_AUTH_MODE === 'cognito' ? 'cognito' : 'dev';
  const [devUserId, setDevUserIdState] = useState<string>(() => getActiveDevUser());
  const [cognitoReady, setCognitoReady] = useState<boolean>(authMode === 'dev');
  const [hasCognitoToken, setHasCognitoToken] = useState<boolean>(false);
  const [isDemoUser, setIsDemoUser] = useState<boolean>(() => isDemoSession());
  const [authModalOpen, setAuthModalOpen] = useState<boolean>(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'signup'>('login');
  const queryClient = useQueryClient();
  const isDemoAvailable = authMode === 'cognito' && isDemoSignInConfigured();

  useEffect(() => {
    if (authMode !== 'cognito') return;
    setBearerTokenGetter(getCognitoIdToken);

    let cancelled = false;
    void (async () => {
      try {
        await completeCognitoCallbackIfPresent();
        const token = await getCognitoIdToken();
        if (!cancelled) {
          setHasCognitoToken(Boolean(token));
          setIsDemoUser(Boolean(token) && isDemoSession());
          setCognitoReady(true);
        }
      } catch {
        if (!cancelled) {
          setHasCognitoToken(false);
          setIsDemoUser(false);
          setCognitoReady(true);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authMode]);

  const meQuery = useQuery({
    queryKey: ['me', authMode === 'dev' ? devUserId : 'cognito'],
    queryFn: () => api.getMe(),
    enabled: authMode === 'dev' || (cognitoReady && hasCognitoToken),
  });

  const handleSetDevUser = (nextId: string) => {
    setActiveDevUser(nextId);
    setDevUserIdState(nextId);
    void queryClient.invalidateQueries();
  };

  const openAuthModal = (tab: 'login' | 'signup' = 'login') => {
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  };

  const closeAuthModal = () => {
    setAuthModalOpen(false);
  };

  const completeDirectSignIn = async () => {
    setBearerTokenGetter(getCognitoIdToken);
    setHasCognitoToken(true);
    setIsDemoUser(isDemoSession());
    setCognitoReady(true);
    await queryClient.invalidateQueries();
  };

  const signInAsDemoUser = async () => {
    await signInAsDemo();
    await completeDirectSignIn();
  };

  const signIn = async () => {
    if (authMode === 'cognito' && isCognitoConfigured()) {
      openAuthModal('login');
    }
  };

  const signOut = () => {
    if (authMode === 'cognito') {
      setHasCognitoToken(false);
      setIsDemoUser(false);
      void queryClient.clear();
      signOutCognito();
    }
  };

  const user = meQuery.data ?? null;

  const canManageCollectionPoint = (locationId: string): boolean => {
    if (!user) return false;
    if (user.role === 'ADMIN') return true;
    return user.role === 'COLLECTION_ADMIN' && user.locationIds.includes(locationId);
  };

  const canManageShelter = (locationId: string): boolean => {
    if (!user) return false;
    if (user.role === 'ADMIN') return true;
    return user.role === 'SHELTER_COORD' && user.locationIds.includes(locationId);
  };

  const canActAsVolunteer = Boolean(
    user && (user.role === 'VOLUNTEER' || user.role === 'ADMIN'),
  );

  return (
    <AuthContext.Provider
      value={{
        authMode,
        devUserId,
        setDevUserId: handleSetDevUser,
        user,
        isLoading: !cognitoReady || meQuery.isLoading,
        canManageCollectionPoint,
        canManageShelter,
        canActAsVolunteer,
        authModalOpen,
        authModalTab,
        openAuthModal,
        closeAuthModal,
        completeDirectSignIn,
        isDemoAvailable,
        isDemoUser,
        signInAsDemoUser,
        signIn,
        signOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return ctx;
}
