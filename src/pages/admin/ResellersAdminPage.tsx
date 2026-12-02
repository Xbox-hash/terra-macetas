import React, { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { Edit2, ExternalLink, Store, Trash2, UserPlus } from 'lucide-react';
import { AdminHeader } from '../../components/admin/AdminHeader';
import { Button } from '../../components/common/Button';
import { Modal } from '../../components/common/Modal';
import { ConfirmDialog } from '../../components/common/ConfirmDialog';
import { FormInput } from '../../components/common/FormInput';
import { StatusBadge } from '../../components/common/StatusBadge';
import { resellerAdminService } from '../../services/resellerService';
import { useToast } from '../../contexts/ToastContext';
import { Reseller } from '../../types';

const MIN_PASSWORD = 6;

const emptyForm = {
  name: '',
  businessName: '',
  username: '',
  password: '',
  phone: '',
  city: '',
  active: true,
};

/**
 * Cuentas de revendedores: ingresan en /revendedores y ven el catálogo con precio mayorista.
 * El precio mayorista de cada producto se carga en Productos.
 */
export const ResellersAdminPage: React.FC = () => {
  const { openMobileSidebar } = useOutletContext<{ openMobileSidebar: () => void }>();
  const { showToast } = useToast();

  const [resellers, setResellers] = useState<Reseller[]>([]);
  const [loading, setLoading] = useState(true);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editing, setEditing] = useState<Reseller | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Reseller | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const load = async () => {
    setLoading(true);
    try {
      setResellers(await resellerAdminService.getAll());
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudieron cargar los revendedores.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const openCreate = () => {
    setEditing(null);
    setForm(emptyForm);
    setIsModalOpen(true);
  };

  const openEdit = (r: Reseller) => {
    setEditing(r);
    setForm({
      name: r.name,
      businessName: r.businessName ?? '',
      username: r.username,
      password: '',
      phone: r.phone ?? '',
      city: r.city ?? '',
      active: r.active,
    });
    setIsModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim() || !form.username.trim()) {
      showToast('El nombre y el usuario son obligatorios.', 'error');
      return;
    }
    if (!editing && form.password.length < MIN_PASSWORD) {
      showToast(`La contraseña debe tener al menos ${MIN_PASSWORD} caracteres.`, 'error');
      return;
    }
    if (editing && form.password && form.password.length < MIN_PASSWORD) {
      showToast(`La contraseña nueva debe tener al menos ${MIN_PASSWORD} caracteres.`, 'error');
      return;
    }

    const data = {
      name: form.name.trim(),
      businessName: form.businessName.trim() || null,
      username: form.username.trim(),
      phone: form.phone.trim() || null,
      city: form.city.trim() || null,
      active: form.active,
    };

    setIsSubmitting(true);
    try {
      if (editing) {
        await resellerAdminService.update(editing.id, { ...data, newPassword: form.password || undefined });
        showToast(`Revendedor "${data.name}" actualizado.`);
      } else {
        await resellerAdminService.create({ ...data, password: form.password });
        showToast(`Revendedor "${data.name}" creado. Pasale su usuario y contraseña.`);
      }
      setIsModalOpen(false);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo guardar el revendedor.', 'error');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    try {
      await resellerAdminService.remove(deleteTarget.id);
      showToast(`Revendedor "${deleteTarget.name}" eliminado.`);
      setDeleteTarget(null);
      await load();
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'No se pudo eliminar el revendedor.', 'error');
    } finally {
      setIsDeleting(false);
    }
  };

  const loginUrl = `${window.location.origin}/revendedores/ingresar`;

  return (
    <div className="flex-1 flex flex-col min-h-screen">
      <AdminHeader
        title="Revendedores"
        subtitle="Cuentas que ven el catálogo con precio mayorista"
        onOpenMobileSidebar={openMobileSidebar}
        actions={
          <Button variant="primary" size="sm" onClick={openCreate} leftIcon={<UserPlus className="w-4 h-4" />}>
            Nuevo revendedor
          </Button>
        }
      />

      <main className="flex-1 p-4 sm:p-8 space-y-6 max-w-5xl w-full mx-auto">
        <div className="bg-[#F8F5EE] border border-[#E5DFD4] rounded-2xl p-4 text-xs text-[#4A5748] space-y-1.5">
          <p>
            Los revendedores ingresan en{' '}
            <a href={loginUrl} target="_blank" rel="noopener noreferrer" className="font-semibold text-[#2D3A2F] underline inline-flex items-center gap-1">
              {loginUrl} <ExternalLink className="w-3 h-3" />
            </a>
          </p>
          <p>
            Solo ven los productos que tienen <strong>precio mayorista</strong> cargado (en <strong>Productos</strong>). Sus pedidos
            llegan igual que los de la tienda, marcados como <strong>Revendedor</strong>.
          </p>
        </div>

        <div className="bg-white rounded-3xl border border-[#E5DFD4] shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs text-[#2D3A2F]">
              <thead className="bg-[#F8F5EE] text-[#556253] uppercase text-[10px] font-bold tracking-wider border-b border-[#EFE9DE]">
                <tr>
                  <th className="px-6 py-4">Revendedor</th>
                  <th className="px-6 py-4">Usuario</th>
                  <th className="px-6 py-4">Contacto</th>
                  <th className="px-6 py-4">Estado</th>
                  <th className="px-6 py-4 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#EFE9DE]">
                {loading ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-10 text-center text-[#7A8677]">
                      Cargando…
                    </td>
                  </tr>
                ) : resellers.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-6 py-12 text-center text-[#7A8677]">
                      <Store className="w-8 h-8 mx-auto mb-2 opacity-50" />
                      Todavía no hay revendedores. Creá el primero con “Nuevo revendedor”.
                    </td>
                  </tr>
                ) : (
                  resellers.map((r) => (
                    <tr key={r.id} className="hover:bg-[#FCFAF6]">
                      <td className="px-6 py-4">
                        <div className="font-semibold text-sm">{r.businessName || r.name}</div>
                        {r.businessName && <div className="text-[#6F7B6D]">{r.name}</div>}
                      </td>
                      <td className="px-6 py-4 font-mono">{r.username}</td>
                      <td className="px-6 py-4 text-[#4A5748]">
                        {r.phone && <div>{r.phone}</div>}
                        {r.city && <div className="text-[#6F7B6D]">{r.city}</div>}
                        {!r.phone && !r.city && <span className="text-[#A3AD9F]">—</span>}
                      </td>
                      <td className="px-6 py-4">
                        <StatusBadge active={r.active} activeText="Activo" inactiveText="Desactivado" />
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <button
                            type="button"
                            onClick={() => openEdit(r)}
                            className="p-2 rounded-lg text-[#4A5D4E] hover:bg-[#EFE9DE] cursor-pointer"
                            aria-label={`Editar ${r.name}`}
                            title="Editar"
                          >
                            <Edit2 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(r)}
                            className="p-2 rounded-lg text-rose-600 hover:bg-rose-50 cursor-pointer"
                            aria-label={`Eliminar ${r.name}`}
                            title="Eliminar"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </main>

      <Modal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        title={editing ? `Editar revendedor: ${editing.name}` : 'Nuevo revendedor'}
        maxWidth="lg"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <FormInput
              id="reseller-name"
              label="Nombre de contacto *"
              value={form.name}
              onChange={(e) => setForm({ ...form, name: e.target.value })}
              placeholder="Ej: Ana Pérez"
              required
            />
            <FormInput
              id="reseller-business"
              label="Negocio (opcional)"
              value={form.businessName}
              onChange={(e) => setForm({ ...form, businessName: e.target.value })}
              placeholder="Ej: Vivero Sol"
            />
            <FormInput
              id="reseller-phone"
              label="WhatsApp"
              value={form.phone}
              onChange={(e) => setForm({ ...form, phone: e.target.value })}
              placeholder="Ej: 0981 123 456"
            />
            <FormInput
              id="reseller-city"
              label="Ciudad"
              value={form.city}
              onChange={(e) => setForm({ ...form, city: e.target.value })}
              placeholder="Ej: Katueté"
            />
            <FormInput
              id="reseller-username"
              label="Usuario para ingresar *"
              value={form.username}
              onChange={(e) => setForm({ ...form, username: e.target.value.replace(/\s/g, '').toLowerCase() })}
              placeholder="Ej: viverosol"
              autoCapitalize="none"
              required
            />
            <FormInput
              id="reseller-password"
              label={editing ? 'Contraseña nueva (opcional)' : 'Contraseña *'}
              type="text"
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              placeholder={editing ? 'Dejala vacía para no cambiarla' : `Mínimo ${MIN_PASSWORD} caracteres`}
              autoComplete="new-password"
              helperText="Pasásela al revendedor. Si la olvida, le cargás una nueva acá."
            />
          </div>

          <label className="flex items-center gap-2.5 text-sm text-[#2D3A2F] cursor-pointer select-none">
            <input
              type="checkbox"
              checked={form.active}
              onChange={(e) => setForm({ ...form, active: e.target.checked })}
              className="w-4 h-4 accent-[#2D3A2F]"
            />
            Cuenta activa (si la desactivás, no puede ingresar ni hacer pedidos)
          </label>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-[#EAE4D7]">
            <Button type="button" variant="outline" size="sm" onClick={() => setIsModalOpen(false)}>
              Cancelar
            </Button>
            <Button type="submit" variant="primary" size="sm" isLoading={isSubmitting}>
              {editing ? 'Guardar cambios' : 'Crear revendedor'}
            </Button>
          </div>
        </form>
      </Modal>

      <ConfirmDialog
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDelete}
        title="¿Eliminar revendedor?"
        message={`"${deleteTarget?.name}" ya no podrá ingresar. Sus pedidos anteriores se conservan.`}
        confirmText="Eliminar"
        isDestructive
        isLoading={isDeleting}
      />
    </div>
  );
};
