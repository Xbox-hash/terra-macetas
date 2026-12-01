import React from 'react';
import { Outlet, ScrollRestoration } from 'react-router-dom';
import { Header } from '../components/public/Header';
import { Footer } from '../components/public/Footer';
import { CartDrawer } from '../components/public/CartDrawer';
import { CartProvider } from '../contexts/CartContext';

/**
 * Sección de revendedores (/revendedores). Igual que la tienda, pero con su propio carrito:
 * los precios mayoristas nunca se mezclan con el carrito público.
 */
export const ResellerLayout: React.FC = () => {
  return (
    <CartProvider channel="reseller" storageKey="terra_cart_revendedor">
      <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#2C332A]">
        <ScrollRestoration />
        <Header />
        <main className="flex-1">
          <Outlet />
        </main>
        <Footer />
        <CartDrawer />
      </div>
    </CartProvider>
  );
};
