import React from 'react';
import { MessageCircle } from 'lucide-react';
import { useCompany } from '../../contexts/CompanyContext';

/** Pie de la sección de revendedores: solo el contacto para pedidos, sin enlaces a la tienda. */
export const ResellerFooter: React.FC = () => {
  const { config } = useCompany();
  const whatsapp = config.whatsappNumber?.replace(/\D/g, '');

  return (
    <footer className="bg-[#222A21] text-[#C9D1C5]">
      <div className="max-w-7xl 2xl:max-w-[1536px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12 py-8 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs">
        <div className="space-y-1">
          <span className="font-serif text-lg text-white block">{config.storeName || 'Donna Botânica'}</span>
          <span className="block opacity-80">Portal de revendedores · precios mayoristas</span>
        </div>
        {whatsapp && (
          <a
            href={`https://wa.me/${whatsapp}?text=${encodeURIComponent('Hola, soy revendedor y tengo una consulta.')}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex items-center gap-2 self-start sm:self-auto bg-white/10 hover:bg-white/15 text-white font-semibold px-4 py-2.5 rounded-xl transition-colors"
          >
            <MessageCircle className="w-4 h-4" /> Consultas de revendedores
          </a>
        )}
      </div>
      <div className="border-t border-white/10">
        <p className="max-w-7xl 2xl:max-w-[1536px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12 py-4 text-[11px] opacity-60">
          © {new Date().getFullYear()} {config.storeName || 'Donna Botânica'}. Acceso exclusivo para revendedores.
        </p>
      </div>
    </footer>
  );
};
