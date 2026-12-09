import React, { lazy, Suspense } from 'react';
import { BrowserRouter, Routes, Route, Navigate, useLocation } from 'react-router-dom';
import useSmoothScroll from './hooks/useSmoothScroll';
import ScrollToTop from './components/ScrollToTop';
import Navbar from './components/Navbar';
import AnnouncementBar from './components/AnnouncementBar';
import { ChristmasRibbon } from './components/ChristmasDecor';
import { CHRISTMAS_PREVIEW } from './data/seasonal';
import Footer from './components/Footer';

// Pages
const HomePage = lazy(() => import('./pages/HomePage'));
const MascotasPage = lazy(() => import('./pages/MascotasPage'));
const KidsPage = lazy(() => import('./pages/KidsPage'));
const LoginPage = lazy(() => import('./pages/LoginPage'));
const ContactoPage = lazy(() => import('./pages/ContactoPage'));
const ScanPage = lazy(() => import('./pages/ScanPage'));
const VigioAdminMasterPage = lazy(() => import('./pages/VigioAdminMasterPage'));
import { AuthProvider } from './contexts/AuthContext';
const AccountRoute = lazy(() => import('./components/AccountRoute'));
const ActivateProductPage = lazy(() => import('./pages/ActivateProductPage'));
const AccountPage = lazy(() => import('./pages/AccountPage'));
const ProductPage = lazy(() => import('./pages/ProductPage'));
import FloatingCart from './components/FloatingCart';
import FloatingSocials from './components/FloatingSocials';

function StorefrontOverlays() {
  const { pathname } = useLocation();
  if (/^\/(p|scan)\//.test(pathname)) return null;
  return <><FloatingCart /><FloatingSocials /></>;
}

function StorefrontAnnouncement() {
  const { pathname } = useLocation();
  // Paused until the next promotional campaign.
  const promotionEnabled = false;
  const storefront = ['/', '/pagina_principal', '/mascotas', '/animales', '/pulseras', '/kids', '/ninos', '/contacto'].includes(pathname.replace(/\/$/, '') || '/') || /^\/producto\/[^/]+\/?$/.test(pathname);
  if (CHRISTMAS_PREVIEW) return <ChristmasRibbon enabled={storefront} />;
  return <AnnouncementBar enabled={promotionEnabled && storefront} />;
}

export default function App() {
  // Initialize Lenis smooth scroll synchronized with GSAP
  useSmoothScroll();

  return (
    <BrowserRouter>
      <AuthProvider>
      {/* Scroll to top automatically on route changes */}
      <ScrollToTop />

      <div className="min-h-screen flex flex-col bg-[#07080a] text-white font-sans antialiased selection:bg-orange-brand selection:text-white">
        {/* Accessibility jump link */}
        <a 
          href="#main-content" 
          className="sr-only focus:not-sr-only focus:absolute focus:top-2 focus:left-2 focus:z-[100] focus:bg-white focus:text-ink focus:px-4 focus:py-2 focus:rounded-lg focus:shadow-lg focus:outline-none focus:ring-2 focus:ring-teal-brand"
        >
          Saltar al contenido principal
        </a>

        {/* Barra de anuncios fija sobre el menú */}
        <StorefrontAnnouncement />

        {/* Floating Glass Navbar with Routing Links */}
        <Navbar />

        {/* Dynamic Route Pages */}
        <main id="main-content" className="flex-1">
          <Suspense fallback={<div role="status" className="min-h-[50vh] grid place-items-center text-zinc-300">Cargando…</div>}><Routes>
            {/* 1. Página Principal (Master Brand Portal & Autonomous Autoplay Video) */}
            <Route path="/" element={<HomePage />} />
            <Route path="/pagina_principal" element={<HomePage />} />

            {/* 2. Vigio Mascotas / Animales (Universal, Luna reference, no 3D inspection) */}
            <Route path="/mascotas" element={<MascotasPage />} />
            <Route path="/animales" element={<MascotasPage />} />

            {/* 3. Vigio Pulseras (Waterproof silicone wristbands & personas) */}
            <Route path="/pulseras" element={<KidsPage />} />
            <Route path="/kids" element={<KidsPage />} />
            <Route path="/ninos" element={<KidsPage />} />

            {/* Restaurantes queda temporalmente fuera de la experiencia pública. */}
            <Route path="/restaurantes" element={<Navigate to="/" replace />} />
            <Route path="/restaurant" element={<Navigate to="/" replace />} />

            {/* Página de producto: una plantilla para todos (datos en src/data/products.json) */}
            <Route path="/producto/:id" element={<ProductPage />} />

            {/* 5. Contacto (Ruta dedicada estándar) */}
            <Route path="/contacto" element={<ContactoPage />} />

            {/* 6. Login / Portal del Dueño (Vigio ID - RBAC) */}
            <Route path="/login" element={<LoginPage />} />
            <Route path="/minfc" element={<LoginPage />} />

            {/* 7. Paneles de Usuario RBAC Dedicados */}
            <Route path="/mi-cuenta" element={<AccountRoute />} />
            <Route path="/panel" element={<AccountRoute />} />
            <Route path="/panel/cuenta" element={<AccountRoute><AccountPage /></AccountRoute>} />
            <Route path="/activar/:token" element={<AccountRoute><ActivateProductPage /></AccountRoute>} />
            <Route path="/panel-mascota" element={<AccountRoute />} />
            <Route path="/panel-kids" element={<AccountRoute />} />
            <Route path="/admin" element={<AccountRoute />} />

            {/* 8. Escaneo público de dispositivos NFC */}
            <Route path="/scan/:code" element={<ScanPage />} />
            <Route path="/p/:code" element={<ScanPage />} />

            <Route path="/dashboard-restaurante" element={<Navigate to="/" replace />} />
            <Route path="/demo/restaurante" element={<Navigate to="/" replace />} />
            <Route path="/restaurante/:id/mi-tarjeta" element={<Navigate to="/" replace />} />
            <Route path="/restaurante/mi-tarjeta" element={<Navigate to="/" replace />} />

            <Route path="/admin-master" element={<VigioAdminMasterPage />} />
            <Route path="/gestion-vigio" element={<VigioAdminMasterPage />} />

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes></Suspense>
        </main>

        <StorefrontOverlays />

        {/* Global Footer */}
        <Footer />
      </div>
      </AuthProvider>
    </BrowserRouter>
  );
}
