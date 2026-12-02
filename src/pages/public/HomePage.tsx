import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight, Sparkles, ShieldCheck, Truck, Palette, HeartHandshake } from 'lucide-react';
import { Product, ProductLine } from '../../types';
import { productService } from '../../services/productService';
import { lineService } from '../../services/lineService';
import { ProductCard } from '../../components/public/ProductCard';
import { LineCard } from '../../components/public/LineCard';
import { Button } from '../../components/common/Button';
import { useCompany } from '../../contexts/CompanyContext';
import { ImageStack } from '../../components/common/ImageStack';
import { useSlideshow } from '../../hooks/useSlideshow';
import { buildProductSlides, ProductSlide } from '../../utils/productSlides';
import { ClientWork } from '../../types';
import { workService } from '../../services/workService';
import { WorksShowcase } from '../../components/public/WorksShowcase';

const MAX_HERO_IMAGES = 6;

const getCachedLines = (): ProductLine[] => {
  try {
    const cached = localStorage.getItem('terra_cached_lines');
    if (cached) return JSON.parse(cached);
  } catch {}
  return [];
};

const getCachedFeatured = (): Product[] => {
  try {
    const cached = localStorage.getItem('terra_cached_featured');
    if (cached) return JSON.parse(cached);
  } catch {}
  return [];
};

export const HomePage: React.FC = () => {
  const { config } = useCompany();
  const [lines, setLines] = useState<ProductLine[]>(getCachedLines);
  const [featuredProducts, setFeaturedProducts] = useState<Product[]>(getCachedFeatured);
  const [loading, setLoading] = useState(false);
  // Productos activos: dan las fotos que rotan en las tarjetas de líneas
  // (y completan el carrusel de portada si no tiene fotos propias)
  const [activeProducts, setActiveProducts] = useState<Product[]>([]);
  // Todos los trabajos activos para el carrusel: los destacados primero
  const [works, setWorks] = useState<ClientWork[]>([]);

  useEffect(() => {
    let isMounted = true;
    workService.getAll().then((list) => {
      if (!isMounted) return;
      const ordenados = list
        .filter((w) => w.images?.length)
        .sort((a, b) => Number(!!b.featured) - Number(!!a.featured) || (a.sortOrder ?? 0) - (b.sortOrder ?? 0));
      setWorks(ordenados.slice(0, 12));
    });
    return () => {
      isMounted = false;
    };
  }, []);

  useEffect(() => {
    let isMounted = true;
    productService.getActive().then((list) => {
      if (isMounted) setActiveProducts(list);
    });
    return () => {
      isMounted = false;
    };
  }, []);

  // Fotos de cada línea: la de la línea + las de sus productos (una por color)
  const lineSlides = useMemo(() => {
    const byLine = new Map<string, ProductSlide[]>();
    for (const p of activeProducts) {
      const list = byLine.get(p.lineId) ?? [];
      list.push(...buildProductSlides(p));
      byLine.set(p.lineId, list);
    }
    return byLine;
  }, [activeProducts]);

  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      try {
        const [linesRes, featuredRes] = await Promise.allSettled([
          lineService.getActive(),
          productService.getFeatured(),
        ]);

        if (isMounted) {
          if (linesRes.status === 'fulfilled') {
            const loadedLines = linesRes.value || [];
            setLines(loadedLines);
            try {
              localStorage.setItem('terra_cached_lines', JSON.stringify(loadedLines));
            } catch {}
          }
          if (featuredRes.status === 'fulfilled') {
            const loadedFeatured = (featuredRes.value || []).slice(0, 4);
            setFeaturedProducts(loadedFeatured);
            try {
              localStorage.setItem('terra_cached_featured', JSON.stringify(loadedFeatured));
            } catch {}
          }
        }
      } catch (err) {
        console.error('Error cargando datos de inicio:', err);
      } finally {
        if (isMounted) {
          setLoading(false);
        }
      }
    }
    loadData();

    return () => {
      isMounted = false;
    };
  }, []);

  // Carrusel de portada: las fotos cargadas en /admin (Empresa). Si hay menos de 2,
  // se completa con fotos de los productos y las líneas para que igual tenga movimiento.
  const heroImages = useMemo(() => {
    const configured = (config.heroImages ?? []).filter(Boolean);
    if (configured.length >= 2) return configured;

    const pool = [
      ...configured,
      config.heroImageUrl || '/images/hero.jpg',
      ...[...featuredProducts, ...activeProducts.slice(0, MAX_HERO_IMAGES)].flatMap((p) => buildProductSlides(p).map((s) => s.src)),
      ...lines.map((l) => l.image),
    ];
    return Array.from(new Set(pool.filter(Boolean))).slice(0, MAX_HERO_IMAGES);
  }, [config.heroImages, config.heroImageUrl, featuredProducts, activeProducts, lines]);
  const [heroPaused, setHeroPaused] = useState(false);
  const [heroIndex, setHeroIndex] = useSlideshow({
    count: heroImages.length,
    intervalMs: 5500,
    playing: !heroPaused,
  });

  const linesWithProducts = lines.filter((line) => (line.productsCount ?? 0) > 0);

  const getLineName = (lineId: string) => {
    return lines.find((l) => l.id === lineId)?.name;
  };

  return (
    <div className="space-y-20 sm:space-y-24 pb-20">
      {/* HERO SECTION */}
      <section className="relative flex items-center bg-[#F2EDE4] overflow-hidden py-12 sm:py-16 lg:py-20">
        <div className="max-w-7xl 2xl:max-w-[1536px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12 w-full">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            {/* Left Content */}
            <div className="lg:col-span-7 space-y-6 text-left z-10">
              <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-[#E4DDD0] text-[#3D4B3E] text-xs font-semibold tracking-wider uppercase animate-fade-in">
                <Sparkles className="w-3.5 h-3.5 text-[#5A735C] animate-bounce-subtle" />
                Colección Nueva Temporada 2026
              </div>

              <h1 className="font-serif text-4xl sm:text-6xl lg:text-7xl font-medium tracking-tight text-[#222A21] leading-[1.08] animate-fade-in-up delay-100">
                Macetas que <br />
                <span className="italic font-normal text-[#4A5D4E]">transforman</span> tus espacios
              </h1>

              <p className="text-base sm:text-lg text-[#5A6757] max-w-xl leading-relaxed font-normal animate-fade-in-up delay-150">
                Encontrá la pieza ideal para elevar cada rincón. Macetas de cemento de autor, texturas minerales y siluetas contemporáneas pensadas como protagonistas de tu decoración e interiorismo.
              </p>

              <div className="flex flex-wrap items-center gap-4 pt-2 animate-fade-in-up delay-200">
                <Link to="/catalogo">
                  <Button size="lg" className="shadow-md hover:shadow-xl group transition-all duration-300 hover:scale-[1.02]">
                    Ver catálogo completo
                    <ArrowRight className="w-4 h-4 ml-2 transition-transform duration-300 group-hover:translate-x-1.5" />
                  </Button>
                </Link>

                <a href="#lineas">
                  <Button variant="secondary" size="lg" className="transition-all duration-300 hover:scale-[1.02]">
                    Conocer líneas
                  </Button>
                </a>
              </div>

              {/* Value stats banner */}
              <div className="pt-8 border-t border-[#DED7C8] grid grid-cols-3 gap-6 max-w-lg animate-fade-in-up delay-300">
                <div className="transition-transform duration-300 hover:-translate-y-1">
                  <span className="font-serif text-2xl sm:text-3xl font-bold text-[#222A21] block">100%</span>
                  <span className="text-xs text-[#6B7968]">Materiales Nobles</span>
                </div>
                <div className="transition-transform duration-300 hover:-translate-y-1">
                  <span className="font-serif text-2xl sm:text-3xl font-bold text-[#222A21] block">+4</span>
                  <span className="text-xs text-[#6B7968]">Líneas de Diseño</span>
                </div>
                <div className="transition-transform duration-300 hover:-translate-y-1">
                  <span className="font-serif text-2xl sm:text-3xl font-bold text-[#222A21] block">WhatsApp</span>
                  <span className="text-xs text-[#6B7968]">Atención Directa</span>
                </div>
              </div>
            </div>

            {/* Right Hero Images - Editorial Collage */}
            <div className="lg:col-span-5 relative animate-fade-in delay-200">
              <div className="relative mx-auto max-w-md lg:max-w-none">
                <div
                  className="relative aspect-4/5 rounded-3xl overflow-hidden shadow-2xl border-4 border-white/80 transition-all duration-700 hover:shadow-3xl hover:border-white"
                  onMouseEnter={() => setHeroPaused(true)}
                  onMouseLeave={() => setHeroPaused(false)}
                >
                  <ImageStack
                    images={heroImages}
                    activeIndex={heroIndex}
                    alt={config.storeName || 'Donna Botânica'}
                    kenBurns
                    fadeMs={1200}
                    eager
                  />
                  <div className="absolute inset-0 z-[2] bg-gradient-to-t from-black/50 via-transparent to-transparent pointer-events-none" />
                  <div className="absolute bottom-6 left-6 right-6 z-[3] text-white flex items-end justify-between gap-4">
                    <div>
                      <p className="text-xs uppercase tracking-widest text-[#E0EBDC] font-semibold mb-1">
                        Diseño & Decoración
                      </p>
                      <p className="font-serif text-xl sm:text-2xl font-medium">Texturas minerales y tonos tierra</p>
                    </div>
                    {heroImages.length > 1 && (
                      <div className="flex gap-1.5 shrink-0 pb-1.5" role="tablist" aria-label="Fotos de portada">
                        {heroImages.map((src, i) => (
                          <button
                            key={src}
                            type="button"
                            role="tab"
                            aria-selected={i === heroIndex}
                            aria-label={`Ver foto ${i + 1}`}
                            onClick={() => setHeroIndex(i)}
                            className={`h-1.5 rounded-full transition-all duration-500 cursor-pointer ${
                              i === heroIndex ? 'w-6 bg-white' : 'w-1.5 bg-white/55 hover:bg-white/80'
                            }`}
                          />
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECCIÓN DE LÍNEAS (Solo si hay líneas con productos asociados) */}
      {linesWithProducts.length > 0 && (
        <section id="lineas" className="max-w-7xl 2xl:max-w-[1536px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12 scroll-mt-24">
          <div className="flex flex-col md:flex-row md:items-end justify-between mb-12 gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[#5E725F] block mb-2">
                Nuestras Colecciones
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#222A21]">
                Líneas pensadas para cada estilo
              </h2>
            </div>
            <p className="text-sm text-[#667464] max-w-md">
              Desde la solidez del cemento arquitectónico moldeado a mano hasta la sobriedad geométrica nórdica y la durabilidad del hormigón exterior.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {linesWithProducts.map((line) => (
              <LineCard
                key={line.id}
                line={line}
                productCount={line.productsCount ?? 0}
                productSlides={lineSlides.get(line.id)}
              />
            ))}
          </div>
        </section>
      )}

      {/* PRODUCTOS DESTACADOS (Solo si existen productos destacados registrados) */}
      {featuredProducts.length > 0 && (
        <section className="max-w-7xl 2xl:max-w-[1536px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-12 gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[#5E725F] block mb-2">
                Selección Exclusiva
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#222A21]">
                Piezas destacadas
              </h2>
            </div>
            <Link
              to="/catalogo"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2D3A2F] hover:text-[#4A5D4E] transition-colors"
            >
              Ver todo el catálogo <ArrowRight className="w-4 h-4" />
            </Link>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 sm:gap-8">
            {featuredProducts.map((product) => (
              <ProductCard
                key={product.id}
                product={product}
                lineName={product.lineName || getLineName(product.lineId)}
              />
            ))}
          </div>
        </section>
      )}

      {/* TRABAJOS REALIZADOS (solo si hay trabajos cargados) */}
      {works.length > 0 && (
        <section className="max-w-7xl 2xl:max-w-[1536px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 sm:mb-10 gap-4">
            <div>
              <span className="text-xs font-bold uppercase tracking-widest text-[#5E725F] block mb-2">
                Portafolio
              </span>
              <h2 className="font-serif text-3xl sm:text-4xl font-medium text-[#222A21]">Trabajos realizados</h2>
            </div>
            <Link
              to="/trabajos"
              className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#2D3A2F] hover:text-[#4A5D4E] transition-colors"
            >
              Ver todos los trabajos <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <WorksShowcase works={works} className="aspect-4/5 sm:aspect-16/8" />
        </section>
      )}

      {/* SECCIÓN SOBRE EL NEGOCIO */}
      <section className="bg-[#EFEAE1] py-20 border-y border-[#E2DBD0]">
        <div className="max-w-7xl 2xl:max-w-[1536px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-center">
            <div className="lg:col-span-5 relative order-2 lg:order-1">
              <div className="aspect-4/3 sm:aspect-square rounded-3xl overflow-hidden shadow-xl border border-[#DDD6C8] group">
                <img
                  src={config.philosophyImageUrl || 'https://images.unsplash.com/photo-1592150621744-aca64f48394a?auto=format&fit=crop&w=1000&q=80'}
                  alt="Taller de Macetas de Cemento y Hormigón Artesanal"
                  className="w-full h-full object-cover transition-transform duration-700 ease-out group-hover:scale-105"
                />
              </div>
            </div>

            <div className="lg:col-span-7 space-y-6 text-left order-1 lg:order-2">
              <span className="text-xs font-bold uppercase tracking-widest text-[#5E725F] block">
                Nuestra Filosofía
              </span>

              <h2 className="font-serif text-3xl sm:text-5xl font-medium text-[#222A21] leading-tight">
                Pasión por el cemento, las texturas y el diseño de espacios
              </h2>

              <p className="text-base sm:text-lg text-[#526050] font-light leading-relaxed">
                En <strong>{config.storeName || 'DONNA BOTANICA'}</strong> entendemos que cada rincón merece piezas con carácter y distinción. Por eso no creamos macetas genéricas: fabricamos artesanalmente macetas de cemento y hormigón de autor, con peso, texturas minerales y proporciones estudiadas al milímetro para aportar elegancia, solidez y volumen a livings, galerías, oficinas y cualquier ambiente.
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-6 pt-4">
                <div className="flex gap-3.5 items-start p-4 rounded-2xl bg-white/60 hover:bg-white border border-[#EBE5DA] card-hover group">
                  <div className="p-2.5 rounded-xl bg-[#E2DACB] text-[#2D3A2F] shrink-0 transition-transform duration-300 group-hover:scale-110">
                    <Palette className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-serif text-base font-semibold text-[#222A21] mb-1">Texturas Únicas</h4>
                    <p className="text-xs text-[#667464] leading-relaxed">
                      Hormigón pulido, texturas rústicas, arenas minerales y selladores protectores trabajados a mano en taller.
                    </p>
                  </div>
                </div>

                <div className="flex gap-3.5 items-start p-4 rounded-2xl bg-white/60 hover:bg-white border border-[#EBE5DA] card-hover group">
                  <div className="p-2.5 rounded-xl bg-[#E2DACB] text-[#2D3A2F] shrink-0 transition-transform duration-300 group-hover:scale-110">
                    <HeartHandshake className="w-5 h-5" />
                  </div>
                  <div>
                    <h4 className="font-serif text-base font-semibold text-[#222A21] mb-1">Asesoría en Decoración</h4>
                    <p className="text-xs text-[#667464] leading-relaxed">
                      Atención directa por WhatsApp para ayudarte a elegir el modelo, tono y tamaño perfecto para tus espacios.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* CTA FINAL */}
      <section className="max-w-7xl 2xl:max-w-[1536px] mx-auto px-4 sm:px-6 lg:px-8 2xl:px-12">
        <div className="relative bg-[#2D3A2F] text-white rounded-3xl p-10 sm:p-16 lg:p-20 overflow-hidden text-center shadow-2xl">
          {/* Subtle background graphic element */}
          <div className="absolute -right-16 -bottom-16 w-80 h-80 rounded-full bg-[#3B4C3E]/50 blur-3xl pointer-events-none" />
          <div className="absolute -left-16 -top-16 w-80 h-80 rounded-full bg-[#3B4C3E]/50 blur-3xl pointer-events-none" />

          <div className="relative z-10 max-w-2xl mx-auto space-y-6">
            <span className="text-xs font-bold uppercase tracking-widest text-[#C4D1B8] block">
              Explorá la Colección Completa
            </span>
            <h2 className="font-serif text-3xl sm:text-5xl font-medium tracking-tight text-white leading-tight">
              ¿Listo para renovar la estética de tu hogar?
            </h2>
            <p className="text-sm sm:text-base text-[#CAD6C6] leading-relaxed">
              Descubrí todos los modelos, diámetros y acabados disponibles. Hacé tu pedido fácilmente y coordiná la entrega directa por WhatsApp.
            </p>
            <div className="pt-4">
              <Link to="/catalogo">
                <Button size="lg" className="bg-[#FAF8F5] text-[#222A21] hover:bg-white hover:text-black shadow-lg">
                  Ver todas las macetas
                </Button>
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
