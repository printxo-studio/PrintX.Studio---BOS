import { db, withDbRetry, cachedServerRead, invalidateServerCache } from './db';
import { COMPANY_DETAILS, DEFAULT_PRICING_CONFIG } from './constants';
import { DEFAULT_APPEARANCE } from './theme-colors';
import { DEFAULT_DASHBOARD_APPS, type DashboardAppShortcut } from './dashboard-apps';

export interface DocumentSignatureConfig {
  enabled: boolean;
  imageUrl: string;
  signatoryName: string;
  designation: string;
  align: 'left' | 'center' | 'right';
  scale: number;
  offsetX: number;
  offsetY: number;
  note?: string;
}

export interface SystemSettings {
  // GST & Compliance
  gstEnabled: boolean;
  gstin: string;
  defaultGstRate: number;
  compositionScheme: boolean;
  invoicePrefix: string;
  invoiceTypeWithGst: string;
  invoiceTypeWithoutGst: string;
  taxExemptionNote: string;

  // Company Profile
  companyName: string;
  legalName: string;
  tagline: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  state: string;
  country: string;
  pincode: string;
  website: string;
  logoUrl: string;

  // Electronic Signature & Authorized Stamp Defaults
  signatureEnabled: boolean;
  signatureImage: string;
  signatureSignatoryName: string;
  signatureDesignation: string;
  signatureAlign: 'left' | 'center' | 'right';
  signatureScale: number;
  signatureOffsetX: number;
  signatureOffsetY: number;
  signatureNote: string;

  // Costing & Pricing Engine
  electricityRatePerKwh: number;
  powerConsumptionWatts: number;
  machineDepreciationPerHour: number;
  laborRatePerHour: number;
  overheadPercent: number;
  defaultMarginPercent: number;

  // Currency
  defaultCurrency: string;
  currencySymbol: string;

  // Appearance & Theme Colors
  accentColor: string;
  bgColorLight: string;
  bgColorDark: string;

  // Dashboard Quick App Links (4-app square card)
  dashboardApps: DashboardAppShortcut[];
}

export const DEFAULT_SETTINGS: SystemSettings = {
  // GST defaults to FALSE per user requirement (currently no GSTIN)
  gstEnabled: false,
  gstin: '',
  defaultGstRate: 18,
  compositionScheme: false,
  invoicePrefix: 'INV-2026-',
  invoiceTypeWithGst: 'TAX INVOICE',
  invoiceTypeWithoutGst: 'BILL OF SUPPLY / COMMERCIAL INVOICE',
  taxExemptionNote: 'Composition / Unregistered Supplier under GST Law — Not eligible to collect tax on supplies.',

  // Company Profile
  companyName: 'LAYERS 3D',
  legalName: 'LAYERS 3D',
  tagline: 'Professional 3D Printing & Additive Manufacturing',
  email: 'printxo.studio@gmail.com',
  phone: '+91 98765 43210',
  address: 'Industrial Area, Phase II',
  city: 'Bangalore',
  state: 'Karnataka',
  country: 'India',
  pincode: '560058',
  website: 'https://printx.studio',
  logoUrl: '/logo.png',

  // Electronic Signature & Authorized Stamp Defaults
  signatureEnabled: true,
  signatureImage: '',
  signatureSignatoryName: 'Authorized Signatory',
  signatureDesignation: 'Studio Director',
  signatureAlign: 'right',
  signatureScale: 1,
  signatureOffsetX: 0,
  signatureOffsetY: 0,
  signatureNote: 'Electronic signature / company stamp for commercial documentation',

  // Pricing Engine
  electricityRatePerKwh: DEFAULT_PRICING_CONFIG.electricityRatePerKwh || 9.5,
  powerConsumptionWatts: DEFAULT_PRICING_CONFIG.powerConsumptionWatts || 250,
  machineDepreciationPerHour: DEFAULT_PRICING_CONFIG.machineDepreciationPerHour || 45,
  laborRatePerHour: DEFAULT_PRICING_CONFIG.laborRatePerHour || 180,
  overheadPercent: DEFAULT_PRICING_CONFIG.overheadPercent || 15,
  defaultMarginPercent: DEFAULT_PRICING_CONFIG.defaultMarginPercent || 45,

  // Currency
  defaultCurrency: 'INR',
  currencySymbol: '₹',

  // Appearance & Theme Colors
  accentColor: DEFAULT_APPEARANCE.accentColor,
  bgColorLight: DEFAULT_APPEARANCE.bgColorLight,
  bgColorDark: DEFAULT_APPEARANCE.bgColorDark,

  // Dashboard Quick App Links
  dashboardApps: DEFAULT_DASHBOARD_APPS,
};

const SETTINGS_KEY = 'PRINTXO_SYSTEM_CONFIG';

export async function getSystemSettings(): Promise<SystemSettings> {
  try {
    return await cachedServerRead('bos:system-settings:v1', 20_000, async () => {
      const record = await withDbRetry(() =>
        db.setting.findUnique({
          where: { key: SETTINGS_KEY },
        })
      );

      if (!record || !record.value) {
        return DEFAULT_SETTINGS;
      }

      const parsed = JSON.parse(record.value);
      return { ...DEFAULT_SETTINGS, ...parsed };
    });
  } catch (error) {
    console.error('Error reading system settings:', error);
    return DEFAULT_SETTINGS;
  }
}

export async function saveSystemSettings(settings: Partial<SystemSettings>): Promise<SystemSettings> {
  try {
    const current = await getSystemSettings();
    const updated = { ...current, ...settings };

    await withDbRetry(() =>
      db.setting.upsert({
        where: { key: SETTINGS_KEY },
        create: {
          key: SETTINGS_KEY,
          value: JSON.stringify(updated),
          category: 'GENERAL',
          description: 'PRINTXO Master System Settings including GST Mode and Costing Constants',
        },
        update: {
          value: JSON.stringify(updated),
        },
      })
    );

    invalidateServerCache('bos:system-settings');
    invalidateServerCache('bos:dashboard');
    return updated;
  } catch (error) {
    console.error('Error saving system settings:', error);
    throw error;
  }
}
