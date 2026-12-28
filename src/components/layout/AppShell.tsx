'use client';

import React, { useState, useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { Sidebar } from './Sidebar';
import { Topbar } from './Topbar';
import { CommandPalette } from '@/components/ui/CommandPalette';
import { QuickAddModal } from '@/components/ui/QuickAddModal';
import { AiAssistantDrawer } from '@/components/ui/AiAssistantDrawer';

interface AppShellProps {
  children: React.ReactNode;
}

export function AppShell({ children }: AppShellProps) {
  const pathname = usePathname();
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
  const [isAiOpen, setIsAiOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [sidebarPinned, setSidebarPinned] = useState(false);

  useEffect(() => {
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
          onOpenQuickAdd={() => setIsQuickAddOpen(true)}
          onOpenAiInsights={() => setIsAiOpen(true)}
          onToggleMobileMenu={() => setMobileMenuOpen((prev) => !prev)}
        />

        {/* Page Content Body */}
        <main className="page-body">{children}</main>
      </div>

      {/* Global Command Palette (Ctrl+K) */}
      <CommandPalette
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        onOpenQuickAdd={() => setIsQuickAddOpen(true)}
      />

      {/* Global Quick Add Action Modal */}
      <QuickAddModal
        isOpen={isQuickAddOpen}
        onClose={() => setIsQuickAddOpen(false)}
      />

      {/* LAYERS AI Insights Drawer */}
      <AiAssistantDrawer
        isOpen={isAiOpen}
        onClose={() => setIsAiOpen(false)}
      />
    </div>
  );
}
