import { CartItem, Order, Product, Reseller } from '../types';
import { API_BASE, apiFetch } from './apiConfig';

/**
 * Sección de revendedores. La sesión se guarda aparte de la del panel /admin
 * (otra clave y otro token): una no sirve para la otra.
 */
export const RESELLER_STORAGE_KEY = 'terra_reseller_auth';

interface ResellerSession {
  token: string;
  expiresAt: string;
  reseller: Reseller;
}

export function getResellerSession(): ResellerSession | null {
  try {
    const raw = localStorage.getItem(RESELLER_STORAGE_KEY);
    if (!raw) return null;
    const session = JSON.parse(raw) as ResellerSession;
    if (!session.token || new Date(session.expiresAt).getTime() <= Date.now()) {
      localStorage.removeItem(RESELLER_STORAGE_KEY);
      return null;
    }
    return session;
  } catch {
    return null;
  }
}

function saveSession(session: ResellerSession | null) {
  try {
    if (session) localStorage.setItem(RESELLER_STORAGE_KEY, JSON.stringify(session));
    else localStorage.removeItem(RESELLER_STORAGE_KEY);
  } catch {
    /* sin almacenamiento: la sesión dura lo que la pestaña */
  }
}

/** Error que indica que la sesión venció o la cuenta se desactivó. */
export class ResellerSessionError extends Error {}

/** fetch con el token del revendedor. Si responde 401, cierra la sesión. */
async function resellerFetch(path: string, init: RequestInit = {}): Promise<Response> {
  const session = getResellerSession();
  const headers = new Headers(init.headers);
  if (session) headers.set('Authorization', `Bearer ${session.token}`);

  const res = await fetch(`${API_BASE}/reseller${path}`, { ...init, headers });
  if (res.status === 401) {
    saveSession(null);
    const body = await res.json().catch(() => ({}));
    throw new ResellerSessionError(body.message || 'Tu sesión terminó. Ingresá de nuevo.');
  }
  return res;
}

async function errorMessage(res: Response, fallback: string) {
  const body = await res.json().catch(() => ({}));
  return body.message || fallback;
}

export const resellerService = {
  getSession: getResellerSession,

  async login(username: string, password: string): Promise<Reseller> {
    const res = await apiFetch(`${API_BASE}/reseller/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password }),
    });
    if (!res.ok) throw new Error(await errorMessage(res, 'No se pudo ingresar. Probá de nuevo.'));
    const session = (await res.json()) as ResellerSession;
    saveSession(session);
    return session.reseller;
  },

  logout() {
    saveSession(null);
  },

  /** Catálogo mayorista: "price" ya es el precio para revendedores. */
  async getProducts(): Promise<Product[]> {
    const res = await resellerFetch('/products');
    if (!res.ok) throw new Error(await errorMessage(res, 'No se pudo cargar el catálogo.'));
    return await res.json();
  },

  async createOrder(payload: { customerPhone?: string; customerCity?: string; notes?: string; items: CartItem[] }): Promise<Order> {
    const items = payload.items.map((item) => ({
      productId: item.product.id,
      productName: item.selectedColor ? `${item.product.name} (Color: ${item.selectedColor})` : item.product.name,
      productImage: item.product.images[0] || '',
      price: item.product.price, // el servidor lo recalcula con el precio mayorista
      quantity: item.quantity,
      subtotal: item.subtotal,
    }));

    const res = await resellerFetch('/orders', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        customerPhone: payload.customerPhone,
        customerCity: payload.customerCity,
        notes: payload.notes,
        items,
      }),
    });
    if (!res.ok) throw new Error(await errorMessage(res, 'No se pudo registrar el pedido.'));
    return await res.json();
  },
};

/** Alta y edición de revendedores desde el panel /admin (usa el token del panel). */
export const resellerAdminService = {
  async getAll(): Promise<Reseller[]> {
    const res = await apiFetch(`${API_BASE}/resellers`);
    if (!res.ok) throw new Error(await errorMessage(res, 'No se pudieron cargar los revendedores.'));
    return await res.json();
  },

  async create(data: Omit<Reseller, 'id' | 'createdAt'> & { password: string }): Promise<Reseller> {
    const res = await apiFetch(`${API_BASE}/resellers`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(await errorMessage(res, 'No se pudo crear el revendedor.'));
    return await res.json();
  },

  async update(id: string, data: Omit<Reseller, 'id' | 'createdAt'> & { newPassword?: string }): Promise<Reseller> {
    const res = await apiFetch(`${API_BASE}/resellers/${id}`, {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data),
    });
    if (!res.ok) throw new Error(await errorMessage(res, 'No se pudo guardar el revendedor.'));
    return await res.json();
  },

  async remove(id: string): Promise<void> {
    const res = await apiFetch(`${API_BASE}/resellers/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error(await errorMessage(res, 'No se pudo eliminar el revendedor.'));
  },
};
