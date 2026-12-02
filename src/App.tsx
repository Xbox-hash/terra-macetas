import React from 'react';
import { AuthProvider } from './contexts/AuthContext';
import { ResellerProvider } from './contexts/ResellerContext';
import { CartProvider } from './contexts/CartContext';
import { ToastProvider } from './contexts/ToastContext';
import { CompanyProvider } from './contexts/CompanyContext';
import { AppRouter } from './routes';

export const App: React.FC = () => {
  return (
    <CompanyProvider>
      <AuthProvider>
        <ResellerProvider>
          <CartProvider>
            <ToastProvider>
              <AppRouter />
            </ToastProvider>
          </CartProvider>
        </ResellerProvider>
      </AuthProvider>
    </CompanyProvider>
  );
};

export default App;
