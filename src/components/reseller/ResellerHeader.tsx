import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { LogOut, ShoppingBag, Sparkles, Store } from 'lucide-react';
import { useCart } from '../../contexts/CartContext';
import { useCompany } from '../../contexts/CompanyContext';
import { useReseller } from '../../contexts/ResellerContext';

/**
 * Encabezado de la sección de revendedores. Es una sección aparte de la tienda:
 * no tiene el menú público (Inicio, Catálogo, Trabajos...) ni enlaces hacia la tienda.
 */
export const ResellerHeader: React.FC = () => {
  const { totalItems, openCartDrawer } = useCart();
  const { config } = useCompany();
  const { reseller, isAuthenticated, logout } = useReseller();
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 20);
    window.addEventListener('scroll', onScroll);
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const conectado = isAuthenticated && !!reseller;

  return (
    <header
      className={`sticky top-0 z-40 transition-all duration-300 ${
        scrolled ? 'bg-[#FAF8F5]/90 backdrop-blur-md shadow-xs border-b border-[#EDE7DC]' : 'bg-[#FAF8F5] border-b border-[#EDE7DC]'
      }`}
    >
      <div className="max-w-7xl 2xl:max-w-[1536px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12">
        <div className="flex items-center justify-between gap-3 h-20">
          {/* El logo vuelve al catálogo mayorista, nunca a la tienda */}
          <Link to={conectado ? '/revendedores' : '/revendedores/ingresar'} className="flex items-center gap-2.5 min-w-0">
            {config.logoUrl ? (
              <img src={config.logoUrl} alt={config.storeName} className="w-10 h-10 rounded-xl object-cover shadow-xs shrink-0" />
            ) : (
              <div className="w-10 h-10 rounded-full bg-[#2D3A2F] text-[#FAF8F5] flex items-center justify-center shadow-xs shrink-0">
                <Sparkles className="w-5 h-5 text-[#C4D1B8]" />
              </div>
            )}
            <div className="min-w-0">
              <span className="font-serif text-xl sm:text-2xl font-bold tracking-wider text-[#2D3A2F] block leading-none truncate">
                {config.storeName || 'Donna Botânica'}
              </span>
              <span className="text-[10px] tracking-widest uppercase text-[#6C7969] font-semibold block mt-0.5">Portal de revendedores</span>
            </div>
          </Link>

          {conectado && (
            <div className="flex items-center gap-1 sm:gap-3 shrink-0">
              <span className="hidden md:inline-flex items-center gap-2 text-xs text-[#4A5748] max-w-[16rem]">
                <Store className="w-4 h-4 text-[#7D8B7A] shrink-0" />
                <span className="truncate">
                  <strong className="text-[#2D3A2F]">{reseller.businessName || reseller.name}</strong>
                </span>
              </span>
              <button
                type="button"
                onClick={openCartDrawer}
                className="relative p-2.5 rounded-full text-[#2D3A2F] hover:bg-[#EAE4D7] active:scale-90 transition-all cursor-pointer"
                aria-label="Abrir pedido"
              >
                <ShoppingBag className="w-5 h-5" />
                {totalItems > 0 && (
                  <span className="absolute top-1 right-1 bg-[#4A5D4E] text-white text-[11px] font-bold h-5 w-5 rounded-full flex items-center justify-center animate-scale-up">
                    {totalItems}
                  </span>
                )}
              </button>
              <button
                type="button"
                onClick={logout}
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-semibold text-[#2D3A2F] hover:bg-[#EAE4D7] cursor-pointer"
              >
                <LogOut className="w-4 h-4" /> <span className="hidden sm:inline">Salir</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
