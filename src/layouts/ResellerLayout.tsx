import React from 'react';
import { Outlet, ScrollRestoration } from 'react-router-dom';
import { ResellerHeader } from '../components/reseller/ResellerHeader';
import { ResellerFooter } from '../components/reseller/ResellerFooter';
import { CartDrawer } from '../components/public/CartDrawer';
import { CartProvider } from '../contexts/CartContext';

/**
 * Sección de revendedores (/revendedores): una sección aparte de la tienda, con su propio
 * encabezado, pie y carrito. No tiene enlaces hacia la tienda pública y los precios
 * mayoristas nunca se mezclan con el carrito público.
 */
export const ResellerLayout: React.FC = () => {
  return (
    <CartProvider channel="reseller" storageKey="terra_cart_revendedor">
      <div className="min-h-screen flex flex-col bg-[#FAF8F5] text-[#2C332A]">
        <ScrollRestoration />
        <ResellerHeader />
        <main className="flex-1">
          <Outlet />
        </main>
        <ResellerFooter />
        <CartDrawer />
      </div>
    </CartProvider>
  );
};
