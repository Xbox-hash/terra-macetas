import React from 'react';
import { createBrowserRouter, RouterProvider } from 'react-router-dom';
import { PublicLayout } from '../layouts/PublicLayout';
import { AdminLayout } from '../layouts/AdminLayout';
import { ResellerLayout } from '../layouts/ResellerLayout';

// Public Pages
import { HomePage } from '../pages/public/HomePage';
import { CatalogPage } from '../pages/public/CatalogPage';
import { ProductDetailPage } from '../pages/public/ProductDetailPage';
import { CartPage } from '../pages/public/CartPage';
import { ContactPage } from '../pages/public/ContactPage';
import { WorksPage } from '../pages/public/WorksPage';

// Revendedores
import { ResellerLoginPage } from '../pages/reseller/ResellerLoginPage';
import { ResellerCatalogPage } from '../pages/reseller/ResellerCatalogPage';

// Admin Pages
import { LoginPage } from '../pages/admin/LoginPage';
import { DashboardPage } from '../pages/admin/DashboardPage';
import { LinesAdminPage } from '../pages/admin/LinesAdminPage';
import { ProductsAdminPage } from '../pages/admin/ProductsAdminPage';
import { ColorsAdminPage } from '../pages/admin/ColorsAdminPage';
import { CompanyAdminPage } from '../pages/admin/CompanyAdminPage';
import { WhatsAppAdminPage } from '../pages/admin/WhatsAppAdminPage';
import { UsersAdminPage } from '../pages/admin/UsersAdminPage';
import { AnalyticsPage } from '../pages/admin/AnalyticsPage';
import { WorksAdminPage } from '../pages/admin/WorksAdminPage';
import { WorksNewPage } from '../pages/admin/WorksNewPage';
import { HomeAdminPage } from '../pages/admin/HomeAdminPage';
import { ResellersAdminPage } from '../pages/admin/ResellersAdminPage';

export const router = createBrowserRouter([
  // Public Site routes
  {
    path: '/',
    element: <PublicLayout />,
    children: [
      { index: true, element: <HomePage /> },
      { path: 'catalogo', element: <CatalogPage /> },
      { path: 'producto/:id', element: <ProductDetailPage /> },
      { path: 'carrito', element: <CartPage /> },
      { path: 'trabajos', element: <WorksPage /> },
      { path: 'contacto', element: <ContactPage /> },
    ],
  },
  // Sección de revendedores: catálogo mayorista con su propio carrito
  {
    path: '/revendedores',
    element: <ResellerLayout />,
    children: [
      { index: true, element: <ResellerCatalogPage /> },
      { path: 'ingresar', element: <ResellerLoginPage /> },
    ],
  },
  // Admin Login route
  {
    path: '/admin/login',
    element: <LoginPage />,
  },
  // Admin Protected Area routes
  {
    path: '/admin',
    element: <AdminLayout />,
    children: [
      { index: true, element: <HomeAdminPage /> },
      { path: 'dashboard', element: <HomeAdminPage /> },
      { path: 'pedidos', element: <DashboardPage /> },
      { path: 'reportes', element: <AnalyticsPage /> },
      { path: 'analytics', element: <AnalyticsPage /> },
      { path: 'lineas', element: <LinesAdminPage /> },
      { path: 'productos', element: <ProductsAdminPage /> },
      { path: 'colores', element: <ColorsAdminPage /> },
      { path: 'trabajos', element: <WorksAdminPage /> },
      { path: 'trabajos/nuevo', element: <WorksNewPage /> },
      { path: 'empresa', element: <CompanyAdminPage /> },
      { path: 'whatsapp', element: <WhatsAppAdminPage /> },
      { path: 'usuarios', element: <UsersAdminPage /> },
      { path: 'revendedores', element: <ResellersAdminPage /> },
    ],
  },
]);

export const AppRouter: React.FC = () => {
  return <RouterProvider router={router} />;
};
