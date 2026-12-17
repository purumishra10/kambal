import type { Role, User } from '@blanket-run/shared';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import React, { createContext, useContext, useState } from 'react';
import { api, getActiveDevUser, setActiveDevUser } from '../api';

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
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const authMode = import.meta.env.VITE_AUTH_MODE === 'cognito' ? 'cognito' : 'dev';
  const [devUserId, setDevUserIdState] = useState<string>(() => getActiveDevUser());
  const queryClient = useQueryClient();

  const meQuery = useQuery({
    queryKey: ['me', devUserId],
    queryFn: () => api.getMe(),
  });

  const handleSetDevUser = (nextId: string) => {
    setActiveDevUser(nextId);
    setDevUserIdState(nextId);
    void queryClient.invalidateQueries();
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
        isLoading: meQuery.isLoading,
        canManageCollectionPoint,
        canManageShelter,
        canActAsVolunteer,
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
