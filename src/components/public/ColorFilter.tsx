import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, X } from 'lucide-react';
import { ProductColor } from '../../types';

export type ColorConCantidad = ProductColor & { count: number };

/** Muestra redonda con la textura real del acabado (o el color plano si no tiene foto). */
export const MuestraDeColor: React.FC<{ color: ProductColor; texture?: string; className?: string }> = ({
  color,
  texture,
  className = 'w-6 h-6',
}) => (
  <span className={`relative inline-block rounded-full overflow-hidden shrink-0 ring-1 ring-black/10 ${className}`} style={{ backgroundColor: color.hex }}>
    {texture && <img src={texture} alt="" loading="lazy" decoding="async" className="absolute inset-0 w-full h-full object-cover scale-110" />}
  </span>
);

interface ColorFilterProps {
  colors: ColorConCantidad[];
  textures: Map<string, string>;
  selectedId: string;
  onSelect: (colorId: string) => void;
}

/**
 * Filtro de color del catálogo: un botón que abre un panel con la textura y el nombre de cada acabado.
 * Reemplaza la fila de puntos de colores, que no decía qué color era cada uno.
 */
export const ColorFilter: React.FC<ColorFilterProps> = ({ colors, textures, selectedId, onSelect }) => {
  const [open, setOpen] = useState(false);
  const wrapRef = useRef<HTMLDivElement>(null);
  const selected = colors.find((c) => c.id === selectedId);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrapRef.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  const elegir = (id: string) => {
    onSelect(id);
    setOpen(false);
  };

  // Vista previa en el botón: las primeras texturas, encimadas
  const vistaPrevia = colors.slice(0, 4);

  return (
    <div ref={wrapRef} className="relative flex items-center gap-2 min-w-0">
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        aria-haspopup="dialog"
        className={`inline-flex items-center gap-2.5 pl-2 pr-3 py-1.5 rounded-xl border text-xs font-semibold cursor-pointer transition-colors ${
          open || selected ? 'bg-white border-[#2D3A2F] text-[#2D3A2F]' : 'bg-white border-[#D9D2C5] text-[#2D3A2F] hover:border-[#9AA597]'
        }`}
      >
        {selected ? (
          <>
            <MuestraDeColor color={selected} texture={textures.get(selected.id)} className="w-6 h-6" />
            <span className="truncate max-w-[9rem]">{selected.name}</span>
          </>
        ) : (
          <>
            <span className="flex -space-x-2">
              {vistaPrevia.map((c) => (
                <MuestraDeColor key={c.id} color={c} texture={textures.get(c.id)} className="w-6 h-6 ring-2 ring-white" />
              ))}
            </span>
            <span>
              Color <span className="font-normal text-[#7D8B7A]">· {colors.length}</span>
            </span>
          </>
        )}
        <ChevronDown className={`w-3.5 h-3.5 text-[#7A8878] transition-transform ${open ? 'rotate-180' : ''}`} />
      </button>

      {selected && (
        <button
          type="button"
          onClick={() => onSelect(selected.id)}
          className="p-1.5 rounded-full text-[#7A8878] hover:text-[#2D3A2F] hover:bg-[#EDE7DC] cursor-pointer"
          aria-label={`Quitar el filtro ${selected.name}`}
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}

      {open && (
        <div
          role="dialog"
          aria-label="Elegir color"
          className="absolute left-0 top-full mt-2 z-30 w-[calc(100vw-2rem)] max-w-[640px] bg-[#FAF8F5] border border-[#E2DBCE] rounded-2xl shadow-xl p-3 sm:p-4 animate-fade-in"
        >
          <div className="flex items-center justify-between mb-3 px-1">
            <span className="text-[11px] font-semibold uppercase tracking-widest text-[#7D8B7A]">Color / acabado</span>
            {selected && (
              <button type="button" onClick={() => elegir(selected.id)} className="text-xs font-semibold text-[#2D3A2F] underline cursor-pointer">
                Ver todos
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-1 max-h-[min(60vh,420px)] overflow-y-auto overscroll-contain pr-1">
            {colors.map((c) => {
              const active = c.id === selectedId;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => elegir(c.id)}
                  aria-pressed={active}
                  className={`flex items-center gap-2.5 p-2 rounded-xl text-left cursor-pointer transition-colors ${
                    active ? 'bg-[#2D3A2F] text-white' : 'hover:bg-[#EFE9DE] text-[#2D3A2F]'
                  }`}
                >
                  <span className="relative shrink-0 flex">
                    <MuestraDeColor color={c} texture={textures.get(c.id)} className="w-9 h-9" />
                    {active && (
                      <span className="absolute inset-0 m-auto w-5 h-5 rounded-full bg-black/55 text-white flex items-center justify-center">
                        <Check className="w-3 h-3 stroke-[3]" />
                      </span>
                    )}
                  </span>
                  <span className="min-w-0">
                    <span className="block text-[13px] font-semibold leading-tight truncate">{c.name}</span>
                    <span className={`block text-[11px] ${active ? 'text-white/70' : 'text-[#7D8B7A]'}`}>
                      {c.count} {c.count === 1 ? 'pieza' : 'piezas'}
                    </span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
