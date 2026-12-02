import React from 'react';
import { Navigate } from 'react-router-dom';
import { useReseller } from '../../contexts/ResellerContext';
import { CatalogPage } from '../public/CatalogPage';

/** Catálogo mayorista: el mismo catálogo de la tienda, con los precios para revendedores. */
export const ResellerCatalogPage: React.FC = () => {
  const { reseller, isAuthenticated } = useReseller();

  if (!isAuthenticated || !reseller) return <Navigate to="/revendedores/ingresar" replace />;

  // El nombre del revendedor y "Salir" están en el encabezado de la sección (ResellerHeader)
  return <CatalogPage mode="reseller" />;
};
