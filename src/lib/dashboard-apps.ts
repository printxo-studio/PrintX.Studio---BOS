export type AppPresetId =
  | 'instagram'
  | 'amazon'
  | 'facebook'
  | 'website'
  | 'whatsapp'
  | 'youtube'
  | 'shopify'
  | 'flipkart'
  | 'etsy'
  | 'drive'
  | 'custom';

export interface DashboardAppShortcut {
  id: string;
  preset: AppPresetId;
  label: string;
  url: string;
  accentColor?: string;
}

export const DASHBOARD_APPS_STORAGE_KEY = 'layers3d_dashboard_apps_v1';

export const APP_PRESETS: Array<{
  id: AppPresetId;
  label: string;
  placeholder: string;
  color: string;
}> = [
  { id: 'instagram', label: 'Instagram', placeholder: 'https://instagram.com/yourhandle', color: '#E1306C' },
  { id: 'amazon', label: 'Amazon', placeholder: 'https://amazon.in/shops/yourstore', color: '#2F2F2F' },
  { id: 'facebook', label: 'Facebook', placeholder: 'https://facebook.com/yourpage', color: '#1877F2' },
  { id: 'website', label: 'Website', placeholder: 'https://yourwebsite.com', color: '#2563EB' },
  { id: 'whatsapp', label: 'WhatsApp', placeholder: 'https://wa.me/919876543210', color: '#25D366' },
  { id: 'youtube', label: 'YouTube', placeholder: 'https://youtube.com/@yourchannel', color: '#FF0000' },
  { id: 'shopify', label: 'Shopify', placeholder: 'https://yourstore.myshopify.com', color: '#95BF47' },
  { id: 'flipkart', label: 'Flipkart', placeholder: 'https://flipkart.com/seller', color: '#2874F0' },
  { id: 'etsy', label: 'Etsy', placeholder: 'https://etsy.com/shop/yourshop', color: '#F1641E' },
  { id: 'drive', label: 'Google Drive', placeholder: 'https://drive.google.com/...', color: '#0F9D58' },
  { id: 'custom', label: 'Custom Link', placeholder: 'https://example.com', color: '#7C3AED' },
];

export const DEFAULT_DASHBOARD_APPS: DashboardAppShortcut[] = [
  { id: 'app-1', preset: 'instagram', label: 'Instagram', url: '' },
  { id: 'app-2', preset: 'amazon', label: 'Amazon', url: '' },
  { id: 'app-3', preset: 'whatsapp', label: 'WhatsApp', url: '' },
  { id: 'app-4', preset: 'facebook', label: 'Facebook', url: '' },
];

export function normalizeAppUrl(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}
