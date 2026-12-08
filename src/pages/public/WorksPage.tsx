import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Camera, ChevronLeft, ChevronRight, MapPin, X } from 'lucide-react';
import { ClientWork } from '../../types';
import { workService, workTitle } from '../../services/workService';
import { posicionFoco } from '../../utils/encuadre';
import { InstagramIcon } from '../../components/common/InstagramIcon';

const CACHE_KEY = 'terra_cached_works';

const getCached = (): ClientWork[] => {
  try {
    const raw = localStorage.getItem(CACHE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return [];
};

/** Destacados primero, después el orden del admin y los más nuevos. */
const ordenar = (lista: ClientWork[]) =>
  [...lista]
    .filter((w) => w.images?.length)
    .sort(
      (a, b) =>
        Number(!!b.featured) - Number(!!a.featured) ||
        (a.sortOrder ?? 0) - (b.sortOrder ?? 0) ||
        (b.createdAt ?? '').localeCompare(a.createdAt ?? '')
    );

/** Cuántas miniaturas se ven debajo de la foto principal. */
const MINIATURAS = 3;

interface Abierto {
  work: ClientWork;
  image: number;
}

const Foto: React.FC<{ src: string; label: string; onClick: () => void; className: string; children?: React.ReactNode }> = ({
  src,
  label,
  onClick,
  className,
  children,
}) => (
  <button
    type="button"
    onClick={onClick}
    className={`group/foto relative block w-full overflow-hidden rounded-2xl bg-[#EBE5DA] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2D3A2F] focus-visible:ring-offset-2 ${className}`}
    aria-label={label}
  >
    <img
      src={src}
      alt=""
      loading="lazy"
      decoding="async"
      style={posicionFoco(src)}
      className="absolute inset-0 w-full h-full object-cover transition-transform duration-[900ms] ease-[cubic-bezier(.2,.8,.2,1)] group-hover/foto:scale-[1.05]"
    />
    {children}
  </button>
);

/**
 * Fotos de un trabajo, siempre con el mismo alto:
 * una sola → grande; dos → lado a lado; tres o más → una grande y miniaturas (la última dice cuántas faltan).
 */
const Collage: React.FC<{ work: ClientWork; titulo: string; onOpen: (image: number) => void }> = ({ work, titulo, onOpen }) => {
  const fotos = work.images;
  const label = (i: number) => `Ver foto ${i + 1} de ${fotos.length} de ${titulo}`;

  if (fotos.length === 1) {
    return <Foto src={fotos[0]} label={label(0)} onClick={() => onOpen(0)} className="aspect-4/3" />;
  }

  if (fotos.length === 2) {
    return (
      <div className="grid grid-cols-2 gap-2 sm:gap-3">
        {fotos.map((src, i) => (
          <Foto key={src} src={src} label={label(i)} onClick={() => onOpen(i)} className="aspect-3/4" />
        ))}
      </div>
    );
  }

  const miniaturas = fotos.slice(1, 1 + MINIATURAS);
  const ocultas = fotos.length - 1 - miniaturas.length;
  return (
    <div className={`grid gap-2 sm:gap-3 ${miniaturas.length === 2 ? 'grid-cols-2' : 'grid-cols-3'}`}>
      <Foto src={fotos[0]} label={label(0)} onClick={() => onOpen(0)} className="col-span-full aspect-16/10" />
      {miniaturas.map((src, i) => {
        const ultima = i === miniaturas.length - 1 && ocultas > 0;
        return (
          <Foto
            key={src}
            src={src}
            label={ultima ? `Ver las ${fotos.length} fotos de ${titulo}` : label(i + 1)}
            onClick={() => onOpen(i + 1)}
            className={miniaturas.length === 2 ? 'aspect-16/10' : 'aspect-4/3'}
          >
            {ultima && (
              <span className="absolute inset-0 bg-[#1A221B]/55 group-hover/foto:bg-[#1A221B]/65 transition-colors text-white flex flex-col items-center justify-center">
                <span className="font-serif text-2xl sm:text-3xl leading-none">+{ocultas + 1}</span>
                <span className="text-[10px] uppercase tracking-widest mt-1 opacity-80">fotos</span>
              </span>
            )}
          </Foto>
        );
      })}
    </div>
  );
};

export const WorksPage: React.FC = () => {
  const [works, setWorks] = useState<ClientWork[]>(() => ordenar(getCached()));
  const [loading, setLoading] = useState(() => getCached().length === 0);
  const [abierto, setAbierto] = useState<Abierto | null>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);
  const tiraRef = useRef<HTMLDivElement>(null);
  const estaAbierto = !!abierto;

  useEffect(() => {
    workService.getAll().then((list) => {
      setWorks(ordenar(list));
      setLoading(false);
      try {
        localStorage.setItem(CACHE_KEY, JSON.stringify(list));
      } catch {}
    });
  }, []);

  const cerrar = useCallback(() => setAbierto(null), []);

  const mover = useCallback((delta: number) => {
    setAbierto((o) => (o ? { ...o, image: (o.image + delta + o.work.images.length) % o.work.images.length } : o));
  }, []);

  // Teclado y bloqueo del scroll de fondo mientras está abierta
  useEffect(() => {
    if (!estaAbierto) return;
    closeBtnRef.current?.focus({ preventScroll: true });
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') cerrar();
      if (e.key === 'ArrowRight') mover(1);
      if (e.key === 'ArrowLeft') mover(-1);
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    window.addEventListener('keydown', onKey);
    return () => {
      window.removeEventListener('keydown', onKey);
      document.body.style.overflow = prevOverflow;
    };
  }, [estaAbierto, cerrar, mover]);

  // La miniatura de la foto actual queda a la vista en la tira
  useEffect(() => {
    tiraRef.current
      ?.querySelector<HTMLElement>(`[data-foto="${abierto?.image}"]`)
      ?.scrollIntoView({ block: 'nearest', inline: 'center', behavior: 'smooth' });
  }, [abierto?.image]);

  const actual = abierto ? workTitle(abierto.work) : null;

  return (
    <div className="max-w-7xl 2xl:max-w-[1536px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12 py-10 sm:py-14 space-y-12 sm:space-y-16">
      <div className="border-b border-[#E8E2D6] pb-8 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <span className="text-xs font-bold uppercase tracking-widest text-[#5E725F] block mb-2">Portafolio</span>
          <h1 className="font-serif text-3xl sm:text-5xl font-medium text-[#222A21] mb-3">Trabajos realizados</h1>
          <p className="text-sm sm:text-base text-[#657363] max-w-2xl">
            Proyectos realizados para casas, negocios y oficinas. Tocá una foto para verla en grande.
          </p>
        </div>
        <Link to="/catalogo" className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2D3A2F] hover:text-[#4A5D4E] shrink-0">
          Ver el catálogo <ArrowRight className="w-4 h-4" />
        </Link>
      </div>

      {loading ? (
        <div className="space-y-16">
          {[0, 1].map((i) => (
            <div key={i} className="grid lg:grid-cols-12 gap-6 lg:gap-12">
              <div className="lg:col-span-7 animate-pulse bg-[#EBE5DA] rounded-2xl aspect-4/3" />
              <div className="lg:col-span-5 space-y-3">
                <div className="animate-pulse bg-[#EBE5DA] rounded h-4 w-32" />
                <div className="animate-pulse bg-[#EBE5DA] rounded h-8 w-56" />
                <div className="animate-pulse bg-[#EBE5DA] rounded h-20" />
              </div>
            </div>
          ))}
        </div>
      ) : works.length === 0 ? (
        <div className="py-20 text-center space-y-4 max-w-md mx-auto">
          <div className="w-16 h-16 rounded-full bg-[#EAE4D7] flex items-center justify-center mx-auto text-[#4A5D4E]">
            <Camera className="w-8 h-8 opacity-60" />
          </div>
          <h2 className="font-serif text-2xl font-medium text-[#222A21]">Pronto vas a ver acá nuestros trabajos</h2>
          <p className="text-xs text-[#6F7B6D] leading-relaxed">Mientras tanto, mirá todas las piezas disponibles en el catálogo.</p>
        </div>
      ) : (
        <div className="space-y-16 sm:space-y-24">
          {works.map((w, i) => {
            const t = workTitle(w);
            const invertido = i % 2 === 1;
            return (
              <article
                key={w.id}
                className="grid lg:grid-cols-12 gap-6 lg:gap-12 lg:items-center animate-fade-in-up"
                style={{ animationDelay: `${Math.min(i, 4) * 80}ms` }}
              >
                <div className={`lg:col-span-7 ${invertido ? 'lg:order-2' : ''}`}>
                  <Collage work={w} titulo={t.title} onOpen={(image) => setAbierto({ work: w, image })} />
                </div>

                <div className={`lg:col-span-5 space-y-4 ${invertido ? 'lg:order-1' : ''}`}>
                  <div className="flex items-center gap-3 text-[11px] font-semibold uppercase tracking-widest text-[#7D8B7A]">
                    <span>{String(i + 1).padStart(2, '0')}</span>
                    <span className="h-px w-8 bg-[#CFC7B8]" />
                    <span>{t.eyebrow}</span>
                  </div>
                  <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#222A21] leading-tight">{t.title}</h2>
                  {w.city && w.showClientName && w.clientName && (
                    <p className="text-xs text-[#6F7B6D] inline-flex items-center gap-1">
                      <MapPin className="w-3.5 h-3.5" /> {w.city}
                    </p>
                  )}
                  {w.description && (
                    <p className="text-sm sm:text-[15px] text-[#4A5748] leading-relaxed whitespace-pre-line">{w.description}</p>
                  )}
                  <div className="flex flex-wrap items-center gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => setAbierto({ work: w, image: 0 })}
                      className="inline-flex items-center gap-2 bg-[#2D3A2F] text-white text-xs font-semibold px-4 py-2.5 rounded-xl hover:bg-[#3E4E40] cursor-pointer"
                    >
                      <Camera className="w-3.5 h-3.5" />
                      {w.images.length === 1 ? 'Ver la foto' : `Ver las ${w.images.length} fotos`}
                    </button>
                    {w.productId && w.productName && (
                      <Link
                        to={`/producto/${w.productId}`}
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#2D3A2F] hover:text-[#4A5D4E]"
                      >
                        {w.productName} <ArrowRight className="w-3.5 h-3.5" />
                      </Link>
                    )}
                    {w.instagramUrl && (
                      <a
                        href={w.instagramUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#C13584] hover:text-[#8134AF]"
                      >
                        <InstagramIcon className="w-3.5 h-3.5" /> Ver en Instagram
                      </a>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Galería del trabajo */}
      {abierto && actual && (
        <div
          className="fixed inset-0 z-50 flex flex-col bg-[#121612]/95 backdrop-blur-sm animate-fade-in"
          role="dialog"
          aria-modal="true"
          aria-label={actual.title}
        >
          <div className="flex items-center justify-between gap-4 px-4 sm:px-6 py-3 text-white">
            <div className="min-w-0">
              <span className="block text-[10px] uppercase tracking-widest text-white/60">{actual.eyebrow}</span>
              <span className="block font-serif text-lg sm:text-xl font-semibold truncate">{actual.title}</span>
            </div>
            <div className="flex items-center gap-3 shrink-0">
              <span className="text-xs tabular-nums text-white/70">
                {abierto.image + 1} / {abierto.work.images.length}
              </span>
              {abierto.work.instagramUrl && (
                <a
                  href={abierto.work.instagramUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 p-2.5 sm:px-3.5 rounded-full bg-white/10 text-white text-xs font-semibold hover:bg-white/20"
                  aria-label="Ver en Instagram"
                >
                  <InstagramIcon className="w-4 h-4" />
                  <span className="hidden sm:inline">Ver en Instagram</span>
                </a>
              )}
              <button
                ref={closeBtnRef}
                type="button"
                onClick={cerrar}
                className="p-2.5 rounded-full bg-white/10 text-white hover:bg-white/20 cursor-pointer"
                aria-label="Cerrar"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
          </div>

          {/* Foto completa, sin recortar */}
          <div className="relative flex-1 min-h-0 flex items-center justify-center px-2 sm:px-16" onClick={cerrar}>
            <img
              key={abierto.work.images[abierto.image]}
              src={abierto.work.images[abierto.image]}
              alt={`${actual.title}, foto ${abierto.image + 1}`}
              onClick={(e) => e.stopPropagation()}
              className="max-w-full max-h-full object-contain rounded-lg shadow-2xl animate-fade-in"
            />
            {abierto.work.images.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    mover(-1);
                  }}
                  className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-white/85 text-[#2D3A2F] shadow-md hover:bg-white cursor-pointer"
                  aria-label="Foto anterior"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    mover(1);
                  }}
                  className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 p-2.5 rounded-full bg-white/85 text-[#2D3A2F] shadow-md hover:bg-white cursor-pointer"
                  aria-label="Foto siguiente"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}
          </div>

          {/* Todas las fotos del trabajo */}
          {abierto.work.images.length > 1 && (
            <div ref={tiraRef} className="flex gap-2 overflow-x-auto scrollbar-none px-4 sm:px-6 py-3 sm:justify-center">
              {abierto.work.images.map((src, i) => (
                <button
                  key={src}
                  type="button"
                  data-foto={i}
                  onClick={() => setAbierto({ ...abierto, image: i })}
                  aria-label={`Foto ${i + 1}`}
                  aria-current={i === abierto.image}
                  className={`relative w-16 h-16 sm:w-20 sm:h-20 shrink-0 rounded-lg overflow-hidden cursor-pointer transition-opacity ${
                    i === abierto.image ? 'ring-2 ring-white opacity-100' : 'opacity-50 hover:opacity-80'
                  }`}
                >
                  <img src={src} alt="" loading="lazy" style={posicionFoco(src)} className="absolute inset-0 w-full h-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
