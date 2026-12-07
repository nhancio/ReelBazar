import React, { createContext, useContext } from 'react';
import { useAuth } from './AuthContext';
import { personaThemes } from '@reelbazaar/ui';
import type { PersonaTheme } from '@reelbazaar/ui';
import type { Role, User } from '@reelbazaar/config';

export function roleFromUser(user: User | null): Role {
  if (user?.role === 'brand' || user?.role === 'influencer') return user.role;
  return user?.persona === 'Brand' ? 'brand' : 'influencer';
}

interface RoleContextType {
  role: Role;
  theme: PersonaTheme;
}

const RoleContext = createContext<RoleContextType | undefined>(undefined);

export function RoleProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const role = roleFromUser(user);
  return <RoleContext.Provider value={{ role, theme: personaThemes[role] }}>{children}</RoleContext.Provider>;
}

export function useRole() {
  const ctx = useContext(RoleContext);
  if (!ctx) throw new Error('useRole must be used within RoleProvider');
  return ctx;
}
