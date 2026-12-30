'use client';

import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { usePathname, useRouter } from 'next/navigation';
import { Sparkles } from 'lucide-react';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { CommandPalette } from '@/components/ui/CommandPalette';
import { QuickAddModal } from '@/components/ui/QuickAddModal';
import { AiAssistantDrawer } from '@/components/ui/AiAssistantDrawer';
import { RadialQuickAdd } from '@/components/ui/RadialQuickAdd';

interface AppShellProps {
  children: React.ReactNode;
}

const RADIAL_DIRECT_ROUTES: Record<string, string> = {
  quote: '/quotes/new',
  order: '/orders/new',
  printjob: '/production/new-job',
  spool: '/filament',
  qc: '/quality',
  rnd: '/rnd',
  task: '/tasks',
};

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [quickAddInitialType, setQuickAddInitialType] = useState<string | null>(null);
  const [isAiOpen, setIsAiOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarPinned, setSidebarPinned] = useState(false);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const savedPin = localStorage.getItem('layers3d_sidebar_pinned');
      if (savedPin === 'true') setSidebarPinned(true);
    } catch {}
  }, []);

  const handleTogglePin = () => {
    const next = !sidebarPinned;
    setSidebarPinned(next);
    try {
      localStorage.setItem('layers3d_sidebar_pinned', String(next));
    } catch {}
  };

  // Global Ctrl+K / Cmd+K shortcut to toggle Command Palette
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Close mobile drawer on route change
  useEffect(() => {
    setMobileMenuOpen(false);
  }, [pathname]);

  // Bypass shell layout on auth pages
  if (pathname === '/login' || pathname?.startsWith('/login/')) {
    return <>{children}</>;
  }

  return (
    <div className="app-container">
      {/* Mobile Sidebar Backdrop */}
      <div
        className={`sidebar-mobile-backdrop ${mobileMenuOpen ? 'open' : ''}`}
        onClick={() => setMobileMenuOpen(false)}
      />

      {/* Floating Hover-Expand Left Dock */}
      <Sidebar
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        pinned={sidebarPinned}
        onTogglePin={handleTogglePin}
      />

      {/* Main View Area */}
      <div className={`main-content ${sidebarPinned ? 'sidebar-pinned' : ''}`}>
        {/* Floating Topbar */}
        <Topbar
          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
          onOpenQuickAdd={() => {
            setQuickAddInitialType(null);
            setIsQuickAddOpen(true);
          }}
          onToggleMobileMenu={() => setMobileMenuOpen((prev) => !prev)}
        />

        {/* Page Content Body */}
        <main className="page-body">{children}</main>
      </div>

      {/* Global Command Palette (Ctrl+K) */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onOpenQuickAdd={(type?: string) => {
          setQuickAddInitialType(type || null);
          setIsQuickAddOpen(true);
        }}
      />

      {/* Global Quick Add Action Modal */}
      <QuickAddModal
        isOpen={isQuickAddOpen}
        initialType={quickAddInitialType}
        onClose={() => {
          setIsQuickAddOpen(false);
          setQuickAddInitialType(null);
        }}
      />

      {/* Portal Floating Controls to document.body so fixed coordinates never shift across pages */}
      {mounted &&
        createPortal(
          <>
            <RadialQuickAdd
              onSelectAction={(actionId) => {
                const direct = RADIAL_DIRECT_ROUTES[actionId];
                if (direct) {
                  router.push(direct);
                } else {
                  setQuickAddInitialType(actionId);
                  setIsQuickAddOpen(true);
                }
              }}
            />
            <button
              type="button"
              onClick={() => setIsAiOpen(true)}
              className="floating-ai-btn no-print"
              title="LAYERS AI Advisor & Recommendations"
              aria-label="Open LAYERS AI Advisor"
            >
              <Sparkles size={21} />
            </button>
          </>,
          document.body
        )}

      {/* LAYERS AI Insights Drawer */}
      <AiAssistantDrawer
        isOpen={isAiOpen}
        onClose={() => setIsAiOpen(false)}
      />
    </div>
  );
}
