import React from 'react';
import { Navigate } from 'react-router-dom';
import { LogOut, Store } from 'lucide-react';
import { useReseller } from '../../contexts/ResellerContext';
import { CatalogPage } from '../public/CatalogPage';

/** Catálogo mayorista: el mismo catálogo de la tienda, con los precios para revendedores. */
export const ResellerCatalogPage: React.FC = () => {
  const { reseller, isAuthenticated, logout } = useReseller();

  if (!isAuthenticated || !reseller) return <Navigate to="/revendedores/ingresar" replace />;

  return (
    <>
      <div className="bg-[#2D3A2F] text-[#FAF8F5]">
        <div className="max-w-7xl 2xl:max-w-[1536px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12 py-2.5 flex items-center justify-between gap-3 text-xs">
          <span className="inline-flex items-center gap-2 min-w-0">
            <Store className="w-4 h-4 shrink-0" />
            <span className="truncate">
              Revendedor: <strong>{reseller.businessName || reseller.name}</strong>
            </span>
          </span>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-1.5 font-semibold hover:underline cursor-pointer shrink-0"
          >
            <LogOut className="w-3.5 h-3.5" /> Salir
          </button>
        </div>
      </div>
      <CatalogPage mode="reseller" />
    </>
  );
};
