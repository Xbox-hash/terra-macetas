import React, { useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { AlertCircle, Eye, EyeOff, Store } from 'lucide-react';
import { useReseller } from '../../contexts/ResellerContext';
import { useCompany } from '../../contexts/CompanyContext';
import { Button } from '../../components/common/Button';

/** Ingreso a la sección de revendedores. Las cuentas las crea la tienda desde el panel. */
export const ResellerLoginPage: React.FC = () => {
  const { login, isAuthenticated } = useReseller();
  const { config } = useCompany();
  const navigate = useNavigate();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  if (isAuthenticated) return <Navigate to="/revendedores" replace />;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!username.trim() || !password) {
      setError('Completá el usuario y la contraseña.');
      return;
    }
    setError('');
    setLoading(true);
    try {
      await login(username.trim(), password);
      navigate('/revendedores', { replace: true });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo ingresar. Probá de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  const whatsapp = config.whatsappNumber?.replace(/[^0-9]/g, '');

  return (
    <div className="max-w-md mx-auto px-4 py-14 sm:py-20">
      <div className="text-center space-y-3 mb-8">
        <div className="w-14 h-14 rounded-2xl bg-[#EAE4D7] text-[#3E5040] flex items-center justify-center mx-auto">
          <Store className="w-7 h-7" />
        </div>
        <span className="text-xs font-bold uppercase tracking-widest text-[#5E725F] block">Revendedores</span>
        <h1 className="font-serif text-3xl sm:text-4xl font-medium text-[#222A21]">Ingresá a tu cuenta</h1>
        <p className="text-sm text-[#6F7B6D]">Accedé al catálogo con precios mayoristas de {config.storeName || 'la tienda'}.</p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white border border-[#E8E2D6] rounded-2xl p-6 space-y-4 shadow-xs">
        <div className="space-y-1.5">
          <label htmlFor="reseller-username" className="block text-xs font-bold uppercase tracking-wider text-[#4A5748]">
            Usuario
          </label>
          <input
            id="reseller-username"
            type="text"
            autoComplete="username"
            autoCapitalize="none"
            value={username}
            onChange={(e) => setUsername(e.target.value)}
            className="w-full px-3.5 py-3 bg-white border border-[#D9D3C7] rounded-xl text-sm text-[#2D3A2F] focus:outline-none focus:ring-2 focus:ring-[#2D3A2F] focus:border-transparent"
          />
        </div>

        <div className="space-y-1.5">
          <label htmlFor="reseller-password" className="block text-xs font-bold uppercase tracking-wider text-[#4A5748]">
            Contraseña
          </label>
          <div className="relative">
            <input
              id="reseller-password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full pl-3.5 pr-11 py-3 bg-white border border-[#D9D3C7] rounded-xl text-sm text-[#2D3A2F] focus:outline-none focus:ring-2 focus:ring-[#2D3A2F] focus:border-transparent"
            />
            <button
              type="button"
              onClick={() => setShowPassword((v) => !v)}
              className="absolute right-2 top-1/2 -translate-y-1/2 p-2 text-[#7A8878] hover:text-[#2D3A2F] cursor-pointer"
              aria-label={showPassword ? 'Ocultar contraseña' : 'Mostrar contraseña'}
            >
              {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {error && (
          <p role="alert" className="flex items-start gap-2 text-xs text-rose-700 bg-rose-50 border border-rose-200 rounded-xl px-3 py-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" /> {error}
          </p>
        )}

        <Button type="submit" variant="primary" size="lg" className="w-full justify-center" isLoading={loading}>
          Ingresar
        </Button>
      </form>

      <p className="text-center text-xs text-[#6F7B6D] mt-6">
        ¿Querés ser revendedor?{' '}
        {whatsapp ? (
          <a
            href={`https://wa.me/${whatsapp}?text=${encodeURIComponent('Hola, quiero ser revendedor.')}`}
            target="_blank"
            rel="noopener noreferrer"
            className="font-semibold text-[#2D3A2F] underline"
          >
            Escribinos por WhatsApp
          </a>
        ) : (
          'Comunicate con la tienda.'
        )}
      </p>
    </div>
  );
};
