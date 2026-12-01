import React, { createContext, useCallback, useContext, useState } from 'react';
import { Reseller } from '../types';
import { resellerService } from '../services/resellerService';

interface ResellerContextType {
  reseller: Reseller | null;
  isAuthenticated: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  /** Para cuando el servidor responde que la sesión terminó (401). */
  sessionEnded: () => void;
}

const ResellerContext = createContext<ResellerContextType | undefined>(undefined);

export const ResellerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [reseller, setReseller] = useState<Reseller | null>(() => resellerService.getSession()?.reseller ?? null);

  const login = useCallback(async (username: string, password: string) => {
    setReseller(await resellerService.login(username, password));
  }, []);

  const logout = useCallback(() => {
    resellerService.logout();
    setReseller(null);
  }, []);

  return (
    <ResellerContext.Provider value={{ reseller, isAuthenticated: !!reseller, login, logout, sessionEnded: logout }}>
      {children}
    </ResellerContext.Provider>
  );
};

export const useReseller = () => {
  const context = useContext(ResellerContext);
  if (!context) throw new Error('useReseller debe utilizarse dentro de un ResellerProvider');
  return context;
};
