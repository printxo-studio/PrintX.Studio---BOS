export const ACCESS_MODULE_GROUPS = [
  { id: 'overview', label: 'Overview', desc: 'Executive Dashboard & Command Center', paths: ['/', '/command-center'] },
  { id: 'sales', label: 'Sales & Commercial', desc: 'CRM, Customers, Quotes, Orders & Store Listings', paths: ['/crm', '/customers', '/quotes', '/orders', '/listings'] },
  { id: 'website', label: 'Website Management', desc: 'Storefront Dashboard, Web Customers, Products, Categories, Materials, Orders, Wishlists, Custom Requests, Reviews & Analytics', paths: ['/website'] },
  { id: 'manufacturing', label: 'Manufacturing', desc: 'Production, Products/CAD, Printers, Filament & Inventory', paths: ['/production', '/products', '/printers', '/filament', '/inventory'] },
  { id: 'quality', label: 'Quality & Engineering', desc: 'Quality/TQM, Calibrations, Print Profiles & R&D', paths: ['/quality', '/calibrations', '/print-profiles', '/rnd'] },
  { id: 'operations', label: 'Operations & Finance', desc: 'Shipping, Finance/Invoices, Tasks & Documents/SOPs', paths: ['/shipping', '/finance', '/tasks', '/documents'] },
  { id: 'analytics', label: 'Analytics & Reports', desc: 'Business Analytics & Report Generator', paths: ['/analytics', '/reports'] },
  { id: 'system', label: 'System & Access', desc: 'Settings & Colleague Access Control', paths: ['/settings', '/access'] },
] as const;

export const ROLE_DEFAULT_MODULES: Record<string, string[]> = {
  OWNER: ['ALL'],
  ADMIN: ['ALL'],
  MANAGER: ['overview', 'sales', 'website', 'manufacturing', 'quality', 'operations', 'analytics'],
  PRODUCTION: ['overview', 'manufacturing', 'quality'],
  DESIGNER: ['overview', 'manufacturing', 'quality'],
  QUALITY: ['overview', 'manufacturing', 'quality'],
  SALES: ['overview', 'sales', 'website', 'analytics'],
  FINANCE: ['overview', 'operations', 'analytics'],
  VIEWER: ['overview', 'analytics'],
};

// Map Sidebar group titles to Access group IDs
export const SIDEBAR_GROUP_TO_ACCESS: Record<string, string> = {
  Overview: 'overview',
  'Sales & Commercial': 'sales',
  'Website Management': 'website',
  Manufacturing: 'manufacturing',
  'Quality & Engineering': 'quality',
  'Operations & Finance': 'operations',
  Analytics: 'analytics',
  System: 'system',
};

export function getGroupForPath(pathname: string): string {
  if (pathname === '/' || pathname.startsWith('/command-center')) return 'overview';
  for (const grp of ACCESS_MODULE_GROUPS) {
    if (grp.id === 'overview') continue;
    if (grp.paths.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
      return grp.id;
    }
  }
  return 'overview';
}

export function isPathAllowed(pathname: string, allowedModules?: string[], role?: string): boolean {
  if (role === 'OWNER') return true;
  if (!allowedModules || allowedModules.length === 0) return true;
  if (allowedModules.includes('ALL')) return true;
  if (pathname === '/') return allowedModules.includes('overview') || allowedModules.length > 0;
  const grp = getGroupForPath(pathname);
  return allowedModules.includes(grp);
}
