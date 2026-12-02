import React, { useState, useEffect, useMemo } from 'react';
import { useOutletContext, useSearchParams } from 'react-router-dom';
import { Plus, Edit2, Trash2, Power, Search, Filter, Sparkles, X, Package, Check, Palette, Camera, UploadCloud, ArrowLeft, Save, Eye, Clock } from 'lucide-react';
import { Product, ProductLine, ProductColor, ProductDetailPhoto } from '../../types';
import { productService } from '../../services/productService';
import { lineService } from '../../services/lineService';
import { AdminHeader } from '../../components/admin/AdminHeader';
import { Button } from '../../components/common/Button';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { FormInput } from '../../components/common/FormInput';
import { InstagramIcon } from '../../components/common/InstagramIcon';
import { ImageUploader } from '../../components/common/ImageUploader';
import { StatusBadge } from '../../components/common/StatusBadge';
import { Pagination } from '../../components/common/Pagination';
import { usePagination } from '../../hooks/usePagination';
import { formatPrice } from '../../utils';
import { useToast } from '../../contexts/ToastContext';
import { colorService } from '../../services/colorService';
import { compressImageFile } from '../../utils/imageCompressor';
import { uploadService } from '../../services/uploadService';
import { rangoPrecios } from '../../utils/precios';

const getCachedAdminProducts = (): Product[] => {
  try {
    const cached = localStorage.getItem('terra_cached_all_products');
    if (cached) return JSON.parse(cached);
  } catch {}
  return [];
};

export const ProductsAdminPage: React.FC = () => {
  const { openMobileSidebar } = useOutletContext<{ openMobileSidebar: () => void }>();
  const [searchParams, setSearchParams] = useSearchParams();
  const { showToast } = useToast();

  const [products, setProducts] = useState<Product[]>(getCachedAdminProducts);
  const [lines, setLines] = useState<ProductLine[]>([]);
  const [availableColors, setAvailableColors] = useState<ProductColor[]>([]);
  const [loading, setLoading] = useState(() => getCachedAdminProducts().length === 0);

  // Filters state
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedLineFilter, setSelectedLineFilter] = useState('all');
  const [selectedStatusFilter, setSelectedStatusFilter] = useState('all');

  // Full-page Form view state ('list' | 'form')
  const [viewMode, setViewMode] = useState<'list' | 'form'>('list');
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [formData, setFormData] = useState({
    name: '',
    lineId: '',
    description: '',
    images: [] as string[],
    dimensions: '',
    material: '',
    finish: '',
    manufacturingTime: '',
    colors: [] as ProductColor[],
    instagramUrl: '',
    detailPhotos: [] as ProductDetailPhoto[],
    active: true,
    featured: false,
  });
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [activeColorPhotoId, setActiveColorPhotoId] = useState<string | null>(null);
  const [tempUrlMap, setTempUrlMap] = useState<Record<string, string>>({});

  const handleSetColorImage = (colorId: string, imageUrl?: string) => {
    setFormData((prev) => ({
      ...prev,
      colors: prev.colors.map((c) =>
        c.id === colorId ? { ...c, image: imageUrl || undefined } : c
      ),
    }));
  };

  // Precios de cada color: el de venta (obligatorio) y el mayorista (vacío = ese color no se ofrece a revendedores)
  const handleSetColorPrice = (colorId: string, campo: 'price' | 'wholesalePrice', value: string) => {
    const precio = value === '' ? null : Number(value);
    setFormData((prev) => ({
      ...prev,
      colors: prev.colors.map((c) => (c.id === colorId ? { ...c, [campo]: precio && precio > 0 ? precio : null } : c)),
    }));
  };

  const handleColorFileUpload = async (colorId: string, e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    try {
      const compressed = await compressImageFile(file, { maxWidth: 600, maxHeight: 600, quality: 0.82 });
      const uploadedUrl = await uploadService.uploadBase64(compressed, 'colors');
      handleSetColorImage(colorId, uploadedUrl);
      setActiveColorPhotoId(null);
      showToast('Foto asignada al color y guardada en el servidor.');
    } catch (err) {
      showToast('Error al procesar y guardar la imagen del color.', 'error');
    } finally {
      e.target.value = '';
    }
  };

  // Delete confirm dialog
  const [deleteTarget, setDeleteTarget] = useState<Product | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  useEffect(() => {
    loadData();
  }, []);

  // Check if edit parameter was passed in url query
  useEffect(() => {
    const editId = searchParams.get('edit');
    if (editId && products.length > 0) {
      const prodToEdit = products.find((p) => p.id === editId);
      if (prodToEdit) {
        handleOpenEdit(prodToEdit);
        searchParams.delete('edit');
        setSearchParams(searchParams);
      }
    }
  }, [products, searchParams]);

  // Desde el botón "Crear" del panel llega ?nuevo=1 (se espera a tener las líneas para preseleccionar una)
  useEffect(() => {
    if (searchParams.get('nuevo') && lines.length > 0) {
      handleOpenCreate();
      searchParams.delete('nuevo');
      setSearchParams(searchParams, { replace: true });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [lines, searchParams]);

  const loadData = async (silent = products.length > 0) => {
    if (!silent) setLoading(true);
    try {
      const [prodsData, linesData, colorsData] = await Promise.all([
        productService.getAll(),
        lineService.getAll(),
        colorService.getActive(),
      ]);
      setProducts(prodsData);
      try {
        localStorage.setItem('terra_cached_all_products', JSON.stringify(prodsData));
      } catch {}
      setLines(linesData);
      setAvailableColors(colorsData || []);
      if (linesData.length > 0 && !formData.lineId) {
        setFormData((prev) => ({ ...prev, lineId: linesData[0].id }));
      }
    } finally {
      setLoading(false);
    }
  };

  const filteredProducts = useMemo(() => {
    return products.filter((p) => {
      if (selectedLineFilter !== 'all' && p.lineId !== selectedLineFilter) return false;
      if (selectedStatusFilter === 'active' && !p.active) return false;
      if (selectedStatusFilter === 'inactive' && p.active) return false;
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase();
        const matchName = p.name.toLowerCase().includes(q);
        const matchDesc = p.description.toLowerCase().includes(q);
        if (!matchName && !matchDesc) return false;
      }
      return true;
    });
  }, [products, selectedLineFilter, selectedStatusFilter, searchQuery]);

  const productsPagination = usePagination(
    filteredProducts,
    10,
    `${selectedLineFilter}|${selectedStatusFilter}|${searchQuery}`
  );

  const handleOpenCreate = () => {
    setEditingProduct(null);
    setFormData({
      name: '',
      lineId: lines[0]?.id || '',
      description: '',
      // Todo vacío: los ejemplos se ven como placeholder y no hay que borrarlos para escribir
      images: [],
      dimensions: '',
      material: '',
      finish: '',
      manufacturingTime: '',
      colors: [],
      instagramUrl: '',
      detailPhotos: [],
      active: true,
      featured: false,
    });
    setActiveColorPhotoId(null);
    setViewMode('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenEdit = async (prod: Product) => {
    setEditingProduct(prod);
    setFormData({
      name: prod.name,
      lineId: prod.lineId,
      description: prod.description,
      images: prod.images || [],
      dimensions: prod.dimensions || '',
      material: prod.material || '',
      finish: prod.finish || '',
      manufacturingTime: prod.manufacturingTime || '',
      colors: prod.colors || [],
      instagramUrl: prod.instagramUrl || '',
      detailPhotos: prod.detailPhotos || [],
      active: prod.active,
      featured: !!prod.featured,
    });
    setActiveColorPhotoId(null);
    setViewMode('form');
    window.scrollTo({ top: 0, behavior: 'smooth' });

    // Cargar detalles completos del producto por si incluye configuraciones avanzadas
    try {
      const full = await productService.getById(prod.id);
      if (full) {
        setEditingProduct(full);
        setFormData((prev) => ({
          ...prev,
          images: full.images || prev.images,
          colors: full.colors || prev.colors,
          manufacturingTime: full.manufacturingTime || prev.manufacturingTime,
          instagramUrl: full.instagramUrl || prev.instagramUrl,
          detailPhotos: full.detailPhotos || prev.detailPhotos,
        }));
      }
    } catch {}
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim()) {
      showToast('Completá el nombre de la pieza.', 'error');
      return;
    }
    if (formData.colors.length === 0) {
      showToast('Asigná al menos un color a la pieza, con su precio.', 'error');
      return;
    }
    const sinPrecio = formData.colors.find((c) => !(c.price && c.price > 0));
    if (sinPrecio) {
      showToast(`Cargá el precio del color "${sinPrecio.name}".`, 'error');
      document.getElementById(`precio-color-${sinPrecio.id}`)?.focus();
      return;
    }

    setIsSubmitting(true);
    try {
      const slug = formData.name.toLowerCase().replace(/[^a-z0-9]+/g, '-');
      const payload = {
        name: formData.name,
        slug,
        lineId: formData.lineId,
        description: formData.description,
        // El precio de la pieza lo calcula el servidor: es el menor de sus colores
        price: Math.min(...formData.colors.map((c) => c.price ?? 0)),
        images: formData.images.length > 0 ? formData.images : ['https://images.unsplash.com/photo-1485955900006-10f4d324d411?auto=format&fit=crop&w=1000&q=80'],
        dimensions: formData.dimensions,
        material: formData.material,
        finish: formData.finish,
        manufacturingTime: formData.manufacturingTime.trim() || undefined,
        colors: formData.colors,
        instagramUrl: formData.instagramUrl.trim() || undefined,
        detailPhotos: formData.detailPhotos,
        active: formData.active,
        featured: formData.featured,
      };

      if (editingProduct) {
        await productService.update(editingProduct.id, payload);
        showToast(`Producto "${formData.name}" actualizado.`);
      } else {
        await productService.create(payload);
        showToast(`Nuevo producto "${formData.name}" creado.`);
      }

      setViewMode('list');
      window.scrollTo({ top: 0, behavior: 'smooth' });
      loadData(true);
    } catch (err: any) {
      showToast(err.message || 'Error al guardar producto', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleToggleStatus = async (prod: Product) => {
    // Actualización optimista inmediata
    setProducts((prev) =>
      prev.map((p) => (p.id === prod.id ? { ...p, active: !p.active } : p))
    );
    try {
      await productService.toggleActive(prod.id);
      showToast(`Estado de "${prod.name}" modificado.`);
      loadData(true);
    } catch (err: any) {
      showToast('Error al modificar estado', 'error');
      loadData(true);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    const targetId = deleteTarget.id;
    const targetName = deleteTarget.name;
    setIsDeleting(true);
    try {
      await productService.delete(targetId);
      setProducts((prev) => prev.filter((p) => p.id !== targetId));
      showToast(`Producto "${targetName}" eliminado.`);
      setDeleteTarget(null);
      loadData(true);
    } catch (err: any) {
      showToast('Error al eliminar producto', 'error');
      loadData(true);
    } finally {
      setIsDeleting(false);
    }
  };

  const getLineName = (lineId: string) => {
    return lines.find((l) => l.id === lineId)?.name || 'Sin línea';
  };

  // FULL-PAGE CREATE / EDIT VIEW
  if (viewMode === 'form') {
    return (
      <div className="flex-1 flex flex-col min-h-screen bg-[#F7F5F0]">
        <AdminHeader
          title={editingProduct ? `Editar Producto: ${editingProduct.name}` : 'Crear Nuevo Producto'}
          subtitle={
            editingProduct
              ? 'Modifica las características, paleta de colores y fotografías de este modelo'
              : 'Completa las especificaciones para publicar una nueva maceta en el catálogo'
          }
          onOpenMobileSidebar={openMobileSidebar}
          actions={
            <div className="flex items-center gap-2.5">
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setViewMode('list');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                leftIcon={<ArrowLeft className="w-4 h-4" />}
              >
                Volver al listado
              </Button>
              <Button
                type="submit"
                form="product-full-form"
                variant="primary"
                size="sm"
                isLoading={isSubmitting}
                leftIcon={<Save className="w-4 h-4" />}
              >
                {editingProduct ? 'Guardar Cambios' : 'Publicar Producto'}
              </Button>
            </div>
          }
        />

        <main className="flex-1 px-4 sm:px-8 py-6 w-full pb-24">
          <form id="product-full-form" onSubmit={handleSave} className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
              
              {/* Columna Izquierda: Datos principales, Colores & Fotos, Ficha técnica */}
              <div className="lg:col-span-8 space-y-6">

                {/* CARD 1: INFORMACIÓN PRINCIPAL */}
                <div className="bg-white p-6 sm:p-7 rounded-2xl border border-[#E5DFD4] shadow-xs space-y-5">
                  <div className="border-b border-[#F0EBE1] pb-3 flex items-center justify-between">
                    <h3 className="font-serif text-base font-bold text-[#222A21] flex items-center gap-2">
                      <Package className="w-4 h-4 text-[#4A5D4E]" />
                      Información Básica del Producto
                    </h3>
                    <span className="text-[11px] text-[#7F8D7E]">* Campos requeridos</span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <FormInput
                      label="Nombre del modelo"
                      required
                      placeholder="Ej: Maceta Roma Terracota"
                      value={formData.name}
                      onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    />

                    <div className="space-y-1.5 text-left">
                      <label className="block text-xs font-semibold uppercase tracking-wider text-[#475446]">
                        Línea de diseño
                      </label>
                      <select
                        required
                        value={formData.lineId}
                        onChange={(e) => setFormData({ ...formData, lineId: e.target.value })}
                        className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#D9D3C7] rounded-xl text-sm text-[#2D3A2F] focus:outline-none focus:ring-2 focus:ring-[#2D3A2F]"
                      >
                        {lines.map((l) => (
                          <option key={l.id} value={l.id}>
                            {l.name}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div className="space-y-1.5 text-left">
                    <label className="block text-xs font-semibold uppercase tracking-wider text-[#475446]">
                      Descripción artesanal
                    </label>
                    <textarea
                      rows={4}
                      required
                      placeholder="Describí detalles del acabado, estilo decorativo, texturas, sugerencias de ubicación en ambientes..."
                      value={formData.description}
                      onChange={(e) => setFormData({ ...formData, description: e.target.value })}
                      className="w-full px-3.5 py-2.5 bg-[#FAF8F5] border border-[#D9D3C7] rounded-xl text-sm text-[#2D3A2F] focus:outline-none focus:ring-2 focus:ring-[#2D3A2F]"
                    />
                  </div>
                </div>

                {/* CARD 2: PALETA DE COLORES Y FOTOS POR COLOR (AMPLIA Y CÓMODA) */}
                <div className="bg-white p-6 sm:p-7 rounded-2xl border border-[#E5DFD4] shadow-xs space-y-6">
                  <div className="border-b border-[#F0EBE1] pb-3 flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <h3 className="font-serif text-base font-bold text-[#222A21] flex items-center gap-2">
                        <Palette className="w-4 h-4 text-[#4A5D4E]" />
                        Colores de Fabricación y Variantes ({formData.colors.length} seleccionados)
                      </h3>
                      <p className="text-xs text-[#6E7B6C] mt-0.5">
                        Selecciona los colores en que se produce esta maceta. Si subes fotos individuales, la tienda cambiará a esa foto al seleccionarlo.
                      </p>
                    </div>
                    {availableColors.length > 0 && (
                      <div className="flex items-center gap-2.5">
                        <a
                          href="/admin/colores"
                          target="_blank"
                          rel="noreferrer"
                          className="text-xs font-semibold text-[#4A5D4E] hover:underline bg-[#F2EFE8] px-2.5 py-1 rounded-lg"
                        >
                          + Administrar paleta
                        </a>
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, colors: [...availableColors] })}
                          className="text-xs font-semibold text-[#4A5D4E] hover:underline cursor-pointer bg-[#F2EFE8] px-2.5 py-1 rounded-lg"
                        >
                          Marcar todos ({availableColors.length})
                        </button>
                        <button
                          type="button"
                          onClick={() => setFormData({ ...formData, colors: [] })}
                          className="text-xs font-semibold text-[#8C988A] hover:underline cursor-pointer bg-[#F2EFE8] px-2.5 py-1 rounded-lg"
                        >
                          Limpiar
                        </button>
                      </div>
                    )}
                  </div>

                  {/* Grid grande de selección de colores */}
                  {availableColors.length === 0 ? (
                    <div className="bg-[#FAF8F5] p-6 rounded-2xl border border-[#EDE7DC] text-center space-y-3">
                      <Palette className="w-8 h-8 text-[#6A7869] mx-auto opacity-70" />
                      <div>
                        <h4 className="font-serif font-bold text-sm text-[#222A21]">No hay colores registrados en la paleta</h4>
                        <p className="text-xs text-[#6F7B6D] max-w-sm mx-auto mt-1">
                          Para habilitar colores en este producto, primero registra tus colores en el módulo de Paleta de Colores.
                        </p>
                      </div>
                      <a
                        href="/admin/colores"
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#354333] hover:underline bg-white border border-[#E0D7C9] px-3.5 py-2 rounded-xl shadow-xs"
                      >
                        <Palette className="w-4 h-4 text-[#4A5D4E]" />
                        Ir a Registro de Colores
                      </a>
                    </div>
                  ) : (
                    <div className="grid grid-cols-4 sm:grid-cols-6 md:grid-cols-9 gap-3">
                      {availableColors.map((color) => {
                        const isSelected = formData.colors.some((c) => c.id === color.id);
                        return (
                          <button
                            key={color.id}
                            type="button"
                            onClick={() => {
                              if (isSelected) {
                                setFormData({
                                  ...formData,
                                  colors: formData.colors.filter((c) => c.id !== color.id),
                                });
                              } else {
                                setFormData({
                                  ...formData,
                                  colors: [...formData.colors, color],
                                });
                              }
                            }}
                            className={`group flex flex-col items-center gap-1.5 p-2 rounded-xl transition-all cursor-pointer border ${
                              isSelected
                                ? 'bg-[#F5F2EB] border-[#2D3A2F] ring-2 ring-[#2D3A2F] shadow-sm'
                                : 'bg-white border-[#E7E1D4] opacity-60 hover:opacity-100 hover:border-[#2D3A2F]/40'
                            }`}
                          >
                            <div
                              className="w-10 h-10 rounded-full border border-black/20 flex items-center justify-center shadow-xs transition-transform group-hover:scale-105 relative overflow-hidden"
                              style={{ backgroundColor: color.hex }}
                            >
                              {color.image ? (
                                <img
                                  src={color.image}
                                  alt={color.name}
                                  className="w-full h-full object-cover rounded-full"
                                />
                              ) : null}
                              {isSelected && (
                                <span className="p-0.5 rounded-full bg-black/60 text-white backdrop-blur-xs absolute">
                                  <Check className="w-3.5 h-3.5 stroke-[3]" />
                                </span>
                              )}
                            </div>
                            <span className="text-[10px] font-semibold text-[#2D3A2F] text-center leading-tight line-clamp-1">
                              {color.name}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}

                  {/* Subpanel de Fotos por cada color seleccionado */}
                  {formData.colors.length === 0 ? (
                    availableColors.length > 0 ? (
                      <div className="p-3.5 bg-[#FAF8F5] rounded-xl border border-[#E7E1D4] text-xs text-[#5D6B5C]">
                        Elegí arriba al menos un color de la paleta: el precio de la pieza se carga en cada color.
                      </div>
                    ) : null
                  ) : (
                    <div className="pt-4 border-t border-[#F0EBE1] space-y-4">
                      <div className="flex items-center justify-between">
                        <div>
                          <h4 className="text-xs font-bold uppercase tracking-wider text-[#475446] flex items-center gap-2">
                            <Camera className="w-4 h-4 text-[#4A5D4E]" />
                            Precio y foto de cada color
                          </h4>
                          <p className="text-xs text-[#6E7B6C] mt-0.5">
                            Cargá el precio de venta de cada color (obligatorio) y, si se ofrece a revendedores, su precio mayorista. La foto real es opcional.
                          </p>
                        </div>
                        <span className="text-xs font-bold text-[#3C6E3D] bg-[#E5F2E6] px-2.5 py-1 rounded-full shrink-0">
                          {formData.colors.filter((c) => !!c.image).length} de {formData.colors.length} con foto
                        </span>
                      </div>

                      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5 pt-1">
                        {formData.colors.map((color) => {
                          const isConfiguring = activeColorPhotoId === color.id;
                          return (
                            <div
                              key={color.id}
                              className={`p-3.5 rounded-2xl border transition-all ${
                                isConfiguring
                                  ? 'bg-white border-[#2D3A2F] ring-2 ring-[#2D3A2F]/20 shadow-md'
                                  : color.image
                                  ? 'bg-[#FCFBF8] border-[#BCD4BE]'
                                  : 'bg-[#FAF8F5] border-[#E5DFD4]'
                              }`}
                            >
                              <div className="flex items-start justify-between gap-3">
                                <div className="flex items-center gap-3 min-w-0">
                                  <span
                                    className="w-6 h-6 rounded-full border border-black/20 shrink-0 shadow-xs"
                                    style={{ backgroundColor: color.hex }}
                                  />
                                  <div className="truncate">
                                    <span className="text-xs font-bold text-[#2D3A2F] block truncate">
                                      {color.name}
                                    </span>
                                    <span className="text-[11px] text-[#7A8878]">
                                      {color.image ? 'Foto real asignada' : 'Tono cerámico interactivo'}
                                    </span>
                                  </div>
                                </div>

                                <div className="flex items-center gap-2 shrink-0">
                                  {color.image ? (
                                    <div className="flex items-center gap-2">
                                      <img
                                        src={color.image}
                                        alt={color.name}
                                        className="w-11 h-11 rounded-xl object-cover border border-[#D5CEC2] shadow-2xs"
                                      />
                                      <button
                                        type="button"
                                        onClick={() => setActiveColorPhotoId(isConfiguring ? null : color.id)}
                                        className="text-xs font-semibold text-[#4A5D4E] hover:underline cursor-pointer"
                                      >
                                        {isConfiguring ? 'Cerrar' : 'Cambiar'}
                                      </button>
                                      <button
                                        type="button"
                                        title="Quitar foto"
                                        onClick={() => handleSetColorImage(color.id, undefined)}
                                        className="p-1.5 text-rose-500 hover:text-rose-700 hover:bg-rose-50 rounded-lg cursor-pointer transition-colors"
                                      >
                                        <Trash2 className="w-3.5 h-3.5" />
                                      </button>
                                    </div>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={() => setActiveColorPhotoId(isConfiguring ? null : color.id)}
                                      className="text-xs font-semibold text-[#2D3A2F] bg-white hover:bg-[#EAE4D7] border border-[#D9D3C7] px-3 py-1.5 rounded-xl transition-all shadow-2xs flex items-center gap-1.5 cursor-pointer"
                                    >
                                      <Camera className="w-3.5 h-3.5 text-[#4A5D4E]" />
                                      {isConfiguring ? 'Cancelar' : 'Asignar foto'}
                                    </button>
                                  )}
                                </div>
                              </div>

                              {/* Precios de este color: venta y mayorista */}
                              <div className="mt-3 grid grid-cols-2 gap-2">
                                <div className="space-y-1">
                                  <label htmlFor={`precio-color-${color.id}`} className="block text-[11px] font-semibold text-[#475446]">
                                    Precio <span className="text-rose-600">*</span>
                                  </label>
                                  <input
                                    id={`precio-color-${color.id}`}
                                    type="number"
                                    min={1000}
                                    step={1000}
                                    inputMode="numeric"
                                    required
                                    value={color.price ?? ''}
                                    onChange={(e) => handleSetColorPrice(color.id, 'price', e.target.value)}
                                    placeholder="Ej: 350000"
                                    className={`w-full px-2.5 py-1.5 bg-white border rounded-lg text-xs text-[#2D3A2F] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2D3A2F] ${
                                      color.price ? 'border-[#D9D3C7]' : 'border-rose-300'
                                    }`}
                                  />
                                </div>
                                <div className="space-y-1">
                                  <label htmlFor={`mayorista-color-${color.id}`} className="block text-[11px] font-semibold text-[#475446]">
                                    Precio mayorista
                                  </label>
                                  <input
                                    id={`mayorista-color-${color.id}`}
                                    type="number"
                                    min={1000}
                                    step={1000}
                                    inputMode="numeric"
                                    value={color.wholesalePrice ?? ''}
                                    onChange={(e) => handleSetColorPrice(color.id, 'wholesalePrice', e.target.value)}
                                    placeholder="Vacío = no a revendedores"
                                    className="w-full px-2.5 py-1.5 bg-white border border-[#D9D3C7] rounded-lg text-xs text-[#2D3A2F] tabular-nums focus:outline-none focus:ring-2 focus:ring-[#2D3A2F]"
                                  />
                                </div>
                              </div>

                              {/* Panel Desplegable para Asignar Foto */}
                              {isConfiguring && (
                                <div className="mt-3 pt-3 border-t border-[#EFECE6] space-y-3 text-left">
                                  <div className="flex items-center gap-2">
                                    <label className="text-xs font-medium bg-[#2D3A2F] hover:bg-[#3D4D3F] text-white px-3 py-2 rounded-xl flex items-center gap-2 cursor-pointer transition-all shadow-xs">
                                      <UploadCloud className="w-4 h-4" />
                                      <span>Subir archivo desde mi PC</span>
                                      <input
                                        type="file"
                                        accept="image/*"
                                        className="hidden"
                                        onChange={(e) => handleColorFileUpload(color.id, e)}
                                      />
                                    </label>
                                  </div>

                                  {formData.images.length > 0 && (
                                    <div className="space-y-1.5">
                                      <span className="text-[11px] font-medium text-[#768474] block">
                                        O seleccionar de las fotos cargadas en este producto:
                                      </span>
                                      <div className="flex gap-2 overflow-x-auto py-1">
                                        {formData.images.map((imgUrl, imgIdx) => (
                                          <button
                                            key={imgIdx}
                                            type="button"
                                            onClick={() => {
                                              handleSetColorImage(color.id, imgUrl);
                                              setActiveColorPhotoId(null);
                                            }}
                                            className={`w-12 h-12 rounded-xl overflow-hidden border-2 transition-all cursor-pointer shrink-0 ${
                                              color.image === imgUrl
                                                ? 'border-[#2D3A2F] ring-2 ring-[#2D3A2F]'
                                                : 'border-transparent opacity-80 hover:opacity-100 hover:scale-105'
                                            }`}
                                          >
                                            <img src={imgUrl} alt="" className="w-full h-full object-cover" />
                                          </button>
                                        ))}
                                      </div>
                                    </div>
                                  )}

                                  <div className="space-y-1">
                                    <span className="text-[11px] font-medium text-[#768474] block">
                                      O pegar enlace web directo:
                                    </span>
                                    <div className="flex items-center gap-1.5">
                                      <input
                                        type="url"
                                        placeholder="https://images.unsplash.com/..."
                                        value={tempUrlMap[color.id] || ''}
                                        onChange={(e) =>
                                          setTempUrlMap({ ...tempUrlMap, [color.id]: e.target.value })
                                        }
                                        className="w-full px-3 py-1.5 text-xs bg-white border border-[#D9D3C7] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#2D3A2F]"
                                      />
                                      <Button
                                        type="button"
                                        variant="outline"
                                        size="sm"
                                        onClick={() => {
                                          const url = tempUrlMap[color.id]?.trim();
                                          if (url) {
                                            handleSetColorImage(color.id, url);
                                            setActiveColorPhotoId(null);
                                          }
                                        }}
                                        className="text-xs px-3 py-1.5 shrink-0"
                                      >
                                        Asignar
                                      </Button>
                                    </div>
                                  </div>
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* CARD 3: ESPECIFICACIONES TÉCNICAS */}
                <div className="bg-white p-6 sm:p-7 rounded-2xl border border-[#E5DFD4] shadow-xs space-y-5">
                  <div className="border-b border-[#F0EBE1] pb-3">
                    <h3 className="font-serif text-base font-bold text-[#222A21]">
                      Ficha Técnica y Dimensiones (Opcional)
                    </h3>
                    <p className="text-xs text-[#6E7B6C] mt-0.5">
                      Detalles constructivos que se muestran en la pestaña de especificaciones en la tienda.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                    <FormInput
                      label="Dimensiones"
                      placeholder="Ej: Ø 24 cm x Alto 28 cm"
                      value={formData.dimensions}
                      onChange={(e) => setFormData({ ...formData, dimensions: e.target.value })}
                    />

                    <FormInput
                      label="Material de fabricación"
                      placeholder="Ej: Cerámica cocida de taller"
                      value={formData.material}
                      onChange={(e) => setFormData({ ...formData, material: e.target.value })}
                    />

                    <FormInput
                      label="Acabado y textura"
                      placeholder="Ej: Mate artesanal"
                      value={formData.finish}
                      onChange={(e) => setFormData({ ...formData, finish: e.target.value })}
                    />

                    <FormInput
                      label="Tiempo de fabricación"
                      placeholder="Ej: 3 a 5 días hábiles"
                      value={formData.manufacturingTime}
                      onChange={(e) => setFormData({ ...formData, manufacturingTime: e.target.value })}
                    />
                  </div>
                </div>

                {/* CARD FOTOS DE DETALLE E INSTAGRAM */}
                <div className="bg-white p-6 rounded-2xl border border-[#E5DFD4] shadow-xs space-y-5">
                  <div className="border-b border-[#F0EBE1] pb-3">
                    <h3 className="font-serif text-base font-bold text-[#222A21] flex items-center gap-2">
                      <Camera className="w-4 h-4 text-[#4A5D4E]" />
                      Fotos de Detalle y Foto Real (Opcional)
                    </h3>
                    <p className="text-xs text-[#6E7B6C] mt-0.5">
                      Se muestran en la página del producto, debajo del botón de pedido.
                    </p>
                  </div>

                  <div className="space-y-1.5">
                    <FormInput
                      label="Link de Instagram con la foto real"
                      placeholder="https://www.instagram.com/p/..."
                      value={formData.instagramUrl}
                      onChange={(e) => setFormData({ ...formData, instagramUrl: e.target.value })}
                    />
                    <p className="text-[11px] text-[#6E7B6C] flex items-center gap-1.5">
                      <InstagramIcon className="w-3.5 h-3.5 shrink-0" />
                      Copiá el link de la publicación desde Instagram (Compartir → Copiar enlace). En la tienda aparece el botón "Ver la foto real en Instagram".
                    </p>
                  </div>

                  <div className="space-y-3">
                    <div>
                      <span className="block text-xs font-semibold text-[#354333]">
                        Fotos de detalle ({formData.detailPhotos.length} de 4)
                      </span>
                      <p className="text-[11px] text-[#6E7B6C] mt-0.5">
                        Por ejemplo: impermeabilización, patitas del fondo, acabado de cerca. Cada foto lleva un texto corto.
                      </p>
                    </div>

                    <ImageUploader
                      maxImages={4}
                      value={formData.detailPhotos.map((p) => p.image)}
                      onChange={(imgs) =>
                        setFormData({
                          ...formData,
                          // Conservar el texto de cada foto que sigue estando
                          detailPhotos: imgs.map((image) => ({
                            image,
                            caption: formData.detailPhotos.find((p) => p.image === image)?.caption ?? '',
                          })),
                        })
                      }
                    />

                    {formData.detailPhotos.length > 0 && (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        {formData.detailPhotos.map((photo, idx) => (
                          <div key={photo.image} className="flex items-center gap-3 p-2 rounded-xl border border-[#EDE7DC] bg-[#FAF8F5]">
                            <img src={photo.image} alt="" className="w-14 h-14 rounded-lg object-cover shrink-0" />
                            <input
                              type="text"
                              maxLength={120}
                              placeholder={['Impermeabilización interna', 'Patitas en el fondo', 'Acabado de cerca', 'Otro detalle'][idx]}
                              value={photo.caption}
                              onChange={(e) =>
                                setFormData({
                                  ...formData,
                                  detailPhotos: formData.detailPhotos.map((p, i) =>
                                    i === idx ? { ...p, caption: e.target.value } : p
                                  ),
                                })
                              }
                              aria-label={`Texto de la foto de detalle ${idx + 1}`}
                              className="flex-1 min-w-0 px-3 py-2 rounded-lg border border-[#DCD5C8] bg-white text-sm text-[#2D3A2F] focus:outline-none focus:ring-2 focus:ring-[#4A5D4E]/30"
                            />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

              </div>

              {/* Columna Derecha: Galería Principal, Toggles y Live Preview */}
              <div className="lg:col-span-4 space-y-6">

                {/* CARD FOTOGRAFÍAS GENERALES */}
                <div className="bg-white p-6 rounded-2xl border border-[#E5DFD4] shadow-xs space-y-4">
                  <div className="border-b border-[#F0EBE1] pb-3">
                    <h3 className="font-serif text-base font-bold text-[#222A21] flex items-center gap-2">
                      <Camera className="w-4 h-4 text-[#4A5D4E]" />
                      Galería Principal (Hasta 4 fotos)
                    </h3>
                    <p className="text-xs text-[#6E7B6C] mt-0.5">
                      Vistas generales para el catálogo y el carrusel de imágenes.
                    </p>
                  </div>

                  <ImageUploader
                    maxImages={4}
                    value={formData.images}
                    onChange={(imgs) => setFormData({ ...formData, images: imgs })}
                  />
                </div>

                {/* CARD VISIBILIDAD & ESTADO */}
                <div className="bg-white p-6 rounded-2xl border border-[#E5DFD4] shadow-xs space-y-4">
                  <h3 className="font-serif text-base font-bold text-[#222A21] border-b border-[#F0EBE1] pb-3">
                    Visibilidad en la Tienda
                  </h3>

                  <div className="space-y-3">
                    <label className="flex items-center gap-3 p-3 rounded-xl bg-[#FAF8F5] border border-[#EAE4D7] cursor-pointer hover:bg-[#F4EFE6] transition-colors">
                      <input
                        type="checkbox"
                        checked={formData.active}
                        onChange={(e) => setFormData({ ...formData, active: e.target.checked })}
                        className="w-4 h-4 rounded text-[#2D3A2F] focus:ring-[#2D3A2F] border-[#D9D3C7]"
                      />
                      <div>
                        <span className="text-xs font-bold text-[#2D3A2F] block">Producto Activo</span>
                        <span className="text-[11px] text-[#6E7B6C]">Visible para compra y consulta en el catálogo</span>
                      </div>
                    </label>

                    <label className="flex items-center gap-3 p-3 rounded-xl bg-[#FAF8F5] border border-[#EAE4D7] cursor-pointer hover:bg-[#F4EFE6] transition-colors">
                      <input
                        type="checkbox"
                        checked={formData.featured}
                        onChange={(e) => setFormData({ ...formData, featured: e.target.checked })}
                        className="w-4 h-4 rounded text-[#2D3A2F] focus:ring-[#2D3A2F] border-[#D9D3C7]"
                      />
                      <div>
                        <span className="text-xs font-bold text-[#2D3A2F] block">⭐ Destacar en Home</span>
                        <span className="text-[11px] text-[#6E7B6C]">Aparece en la sección destacada de la portada</span>
                      </div>
                    </label>
                  </div>
                </div>

                {/* CARD VISTA PREVIA EN VIVO */}
                <div className="bg-white p-6 rounded-2xl border border-[#E5DFD4] shadow-xs space-y-3">
                  <h3 className="font-serif text-xs font-bold uppercase tracking-wider text-[#475446] flex items-center gap-1.5">
                    <Eye className="w-3.5 h-3.5 text-[#4A5D4E]" />
                    Vista Previa en Tienda
                  </h3>

                  <div className="rounded-2xl overflow-hidden border border-[#E5DFD4] bg-[#FAF8F5]">
                    <div className="aspect-4/3 relative bg-[#ECE7DC]">
                      <img
                        src={formData.images[0] || 'https://images.unsplash.com/photo-1485955900006-10f4d324d411?auto=format&fit=crop&w=1000&q=80'}
                        alt=""
                        className="w-full h-full object-cover"
                      />
                      {formData.featured && (
                        <span className="absolute top-2 left-2 bg-[#2D3A2F]/90 text-white text-[9px] font-bold uppercase px-2 py-0.5 rounded-full">
                          Destacado
                        </span>
                      )}
                    </div>
                    <div className="p-4 space-y-1.5">
                      <span className="text-[10px] uppercase font-bold text-[#556353]">
                        {lines.find((l) => l.id === formData.lineId)?.name || 'Línea de diseño'}
                      </span>
                      <h4 className="font-serif text-sm font-bold text-[#222A21] line-clamp-1">
                        {formData.name || 'Nombre del Producto'}
                      </h4>
                      <p className="text-sm font-bold text-[#2D3A2F]">
                        {(() => {
                          const precios = formData.colors.map((c) => c.price ?? 0).filter((p) => p > 0);
                          if (precios.length === 0) return 'Sin precio';
                          const min = Math.min(...precios);
                          return Math.max(...precios) !== min ? `desde ${formatPrice(min)}` : formatPrice(min);
                        })()}
                      </p>
                      {formData.colors.length > 0 && (
                        <div className="flex items-center gap-1 pt-1">
                          {formData.colors.slice(0, 6).map((c) => (
                            <span
                              key={c.id}
                              className="w-3.5 h-3.5 rounded-full border border-black/20"
                              style={{ backgroundColor: c.hex }}
                              title={c.name}
                            />
                          ))}
                          {formData.colors.length > 6 && (
                            <span className="text-[10px] text-[#7A8878] font-medium">
                              +{formData.colors.length - 6}
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* ACCIONES INFERIORES LATERALES */}
                <div className="pt-2 flex flex-col gap-2.5">
                  <Button
                    type="submit"
                    variant="primary"
                    size="lg"
                    className="w-full justify-center"
                    isLoading={isSubmitting}
                    leftIcon={<Save className="w-4 h-4" />}
                  >
                    {editingProduct ? 'Guardar Cambios' : 'Publicar Producto'}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="md"
                    className="w-full justify-center"
                    onClick={() => {
                      setViewMode('list');
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    Cancelar y Volver
                  </Button>
                </div>

              </div>
            </div>
          </form>
        </main>
      </div>
    );
  }

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      <AdminHeader
        title="Catálogo de Productos"
        subtitle="Administrá piezas, precios, fotografías y visibilidad en tienda"
        onOpenMobileSidebar={openMobileSidebar}
        actions={
          <Button variant="primary" size="sm" onClick={handleOpenCreate} leftIcon={<Plus className="w-4 h-4" />}>
            Nuevo Producto
          </Button>
        }
      />

      <main className="flex-1 px-4 sm:px-8 py-6 space-y-6 w-full">
        {/* Filters Toolbar */}
        <div className="bg-white p-4 sm:p-5 rounded-2xl border border-[#E5DFD4] shadow-xs space-y-4 sm:space-y-0 sm:flex sm:items-center sm:justify-between sm:gap-4">
          {/* Search bar */}
          <div className="relative flex-1 max-w-lg">
            <Search className="w-4 h-4 text-[#7A8878] absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              placeholder="Buscar maceta por nombre o descripción..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-10 pr-9 py-2.5 bg-[#FAF8F5] border border-[#D9D2C5] rounded-xl text-sm text-[#2D3A2F] focus:outline-none focus:ring-2 focus:ring-[#2D3A2F]"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-[#7A8878] hover:text-[#2D3A2F]"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Select filters */}
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2 text-sm text-[#5D6B5C]">
              <Filter className="w-4 h-4" />
              <span className="font-medium">Línea:</span>
              <select
                value={selectedLineFilter}
                onChange={(e) => setSelectedLineFilter(e.target.value)}
                className="text-sm bg-[#FAF8F5] border border-[#D9D2C5] rounded-xl px-3 py-2 text-[#2D3A2F] focus:outline-none focus:ring-2 focus:ring-[#2D3A2F]"
              >
                <option value="all">Todas las líneas ({products.length})</option>
                {lines.map((l) => (
                  <option key={l.id} value={l.id}>
                    {l.name}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-2 text-sm text-[#5D6B5C]">
              <span className="font-medium">Estado:</span>
              <select
                value={selectedStatusFilter}
                onChange={(e) => setSelectedStatusFilter(e.target.value)}
                className="text-sm bg-[#FAF8F5] border border-[#D9D2C5] rounded-xl px-3 py-2 text-[#2D3A2F] focus:outline-none focus:ring-2 focus:ring-[#2D3A2F]"
              >
                <option value="all">Todos los estados</option>
                <option value="active">Activos</option>
                <option value="inactive">Inactivos</option>
              </select>
            </div>
          </div>
        </div>

        {/* Table Container */}
        <div className="bg-white rounded-2xl border border-[#E5DFD4] shadow-xs overflow-hidden">
          <div className="p-5 sm:p-6 border-b border-[#EFE9DE] flex items-center justify-between">
            <div>
              <h2 className="font-serif text-xl font-bold text-[#222A21]">Listado de Modelos</h2>
              <p className="text-xs text-[#6F7B6D] mt-0.5">Mostrando {filteredProducts.length} productos en catálogo</p>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-[#2D3A2F]">
              <thead className="bg-[#F8F5EE] text-[#475546] uppercase text-xs font-bold tracking-wider border-b border-[#EFE9DE]">
                <tr>
                  <th className="px-6 py-4">Imagen</th>
                  <th className="px-6 py-4">Producto y Variantes</th>
                  <th className="px-6 py-4">Línea de Diseño</th>
                  <th className="px-6 py-4">Precio de Venta</th>
                  <th className="px-6 py-4">Estado</th>
                  <th className="px-6 py-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2ECE2]">
                {loading ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-14 text-center text-[#7E8B7D]">
                      Cargando productos...
                    </td>
                  </tr>
                ) : filteredProducts.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-6 py-14 text-center text-[#7E8B7D]">
                      No hay productos que coincidan con los filtros.
                    </td>
                  </tr>
                ) : (
                  productsPagination.pageItems.map((product) => (
                    <tr key={product.id} className="hover:bg-[#FAF8F4] transition-colors">
                      <td className="px-6 py-4">
                        <img
                          src={product.images[0] || 'https://images.unsplash.com/photo-1485955900006-10f4d324d411?auto=format&fit=crop&w=1000&q=80'}
                          alt={product.name}
                          className="w-16 h-16 rounded-xl object-cover bg-[#F0ECE4] border border-[#E8E2D7] shadow-2xs"
                        />
                      </td>
                      <td className="px-6 py-4 max-w-sm">
                        <span className="font-bold text-base text-[#222A21] block leading-snug">{product.name}</span>
                        {product.colors && product.colors.length > 0 ? (
                          <div className="flex items-center gap-1.5 mt-1.5 flex-wrap">
                            <div className="flex -space-x-1">
                              {product.colors.slice(0, 6).map((c) => (
                                <span
                                  key={c.id}
                                  className="w-4 h-4 rounded-full border border-white shadow-2xs inline-block"
                                  style={{ backgroundColor: c.hex }}
                                  title={c.name}
                                />
                              ))}
                            </div>
                            <span className="text-xs text-[#768474] font-medium ml-1">
                              {product.colors.length} {product.colors.length === 1 ? 'color' : 'colores'}
                            </span>
                            {product.colors.some((c) => !!c.image) && (
                              <span
                                className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#3C6E3D] bg-[#E3F2E4] px-2 py-0.5 rounded-full"
                                title="Tiene fotos asignadas por color"
                              >
                                <Camera className="w-3 h-3" /> con fotos
                              </span>
                            )}
                          </div>
                        ) : (
                          <span className="text-xs text-[#8C988A] block mt-1">Paleta completa</span>
                        )}
                        {product.featured && (
                          <span className="text-xs font-semibold text-amber-800 bg-amber-50 border border-amber-200/60 px-2 py-0.5 rounded-full inline-block mt-1.5 mr-1.5">
                            ⭐ Destacado en Home
                          </span>
                        )}
                        {product.manufacturingTime && (
                          <span
                            className="text-[11px] font-medium text-[#4A5D4E] bg-[#EAE5DA] px-2 py-0.5 rounded-full inline-flex items-center gap-1 mt-1.5"
                            title="Tiempo de fabricación"
                          >
                            <Clock className="w-3 h-3" /> {product.manufacturingTime}
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4 text-sm font-medium text-[#4A5749]">{getLineName(product.lineId)}</td>
                      <td className="px-6 py-4 font-bold text-base text-[#222A21] tabular-nums">
                        {(() => {
                          const r = rangoPrecios(product);
                          return r.varia ? (
                            <span title="Los colores tienen precios distintos">
                              {formatPrice(r.min)} – {formatPrice(r.max)}
                              <span className="block text-[10px] font-semibold uppercase tracking-wider text-[#7D8B7A]">según color</span>
                            </span>
                          ) : (
                            formatPrice(r.min)
                          );
                        })()}
                        {(() => {
                          const mayoristas = (product.colors ?? []).map((c) => c.wholesalePrice ?? 0).filter((p) => p > 0);
                          if (mayoristas.length === 0) return null;
                          const min = Math.min(...mayoristas);
                          const max = Math.max(...mayoristas);
                          return (
                            <span className="block text-[11px] font-semibold text-[#5E725F]" title="Precio para revendedores">
                              Mayorista: {formatPrice(min)}
                              {max !== min && ` – ${formatPrice(max)}`}
                            </span>
                          );
                        })()}
                        {(product.colors ?? []).length === 0 && (
                          <span className="block text-[11px] font-semibold text-rose-700" title="Editala y asignale al menos un color con su precio">
                            Sin colores: asignale uno
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge active={product.active} />
                      </td>
                      <td className="px-6 py-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            onClick={() => handleToggleStatus(product)}
                            className="p-2 rounded-xl text-[#556353] hover:text-[#222A21] hover:bg-[#EDE7DC] transition-colors"
                            title={product.active ? 'Pausar producto' : 'Activar producto'}
                          >
                            <Power className="w-4.5 h-4.5" />
                          </button>
                          <button
                            onClick={() => handleOpenEdit(product)}
                            className="p-2 rounded-xl text-[#556353] hover:text-[#222A21] hover:bg-[#EDE7DC] transition-colors"
                            title="Editar"
                          >
                            <Edit2 className="w-4.5 h-4.5" />
                          </button>
                          <button
                            onClick={() => setDeleteTarget(product)}
                            className="p-2 rounded-xl text-[#556353] hover:text-rose-600 hover:bg-rose-50 transition-colors"
                            title="Eliminar"
                          >
                            <Trash2 className="w-4.5 h-4.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {!loading && (
            <Pagination
              page={productsPagination.page}
              totalPages={productsPagination.totalPages}
              totalItems={productsPagination.totalItems}
              pageSize={productsPagination.pageSize}
              onPageChange={productsPagination.setPage}
              itemLabel="productos"
            />
          )}
        </div>
      </main>



      {/* DELETE CONFIRM DIALOG */}
      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="¿Eliminar producto?"
        message={`Estás a punto de eliminar permanentemente "${deleteTarget?.name}".`}
        confirmText="Eliminar producto"
        isDestructive
        isLoading={isDeleting}
      />
    </div>
  );
};
