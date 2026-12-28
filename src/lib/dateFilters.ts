export type DateRangePreset = 'ALL' | 'TODAY' | '7D' | '30D' | 'THIS_MONTH' | '90D';

export const DATE_RANGE_OPTIONS: { value: DateRangePreset; label: string; tag?: string }[] = [
  { value: 'ALL', label: 'All Dates' },
  { value: 'TODAY', label: 'Today', tag: '24h' },
  { value: '7D', label: 'Last 7 Days', tag: '1W' },
  { value: '30D', label: 'Last 30 Days', tag: '1M' },
  { value: 'THIS_MONTH', label: 'This Month', tag: 'MTD' },
  { value: '90D', label: 'Last 90 Days', tag: '1Q' },
];

export function matchesDateRange(dateInput: string | Date | null | undefined, range: string): boolean {
  if (!range || range === 'ALL') return true;
  if (!dateInput) return false;
  const dt = dateInput instanceof Date ? dateInput : new Date(dateInput);
  if (Number.isNaN(dt.getTime())) return false;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());

  switch (range) {
    case 'TODAY':
      return dt >= startOfToday;
    case '7D': {
      const cutoff = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
      return dt >= cutoff;
    }
    case '30D': {
      const cutoff = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
      return dt >= cutoff;
    }
    case 'THIS_MONTH': {
      const monthStart = new Date(now.getFullYear(), now.getMonth(), 1);
      return dt >= monthStart;
    }
    case '90D': {
      const cutoff = new Date(now.getTime() - 90 * 24 * 60 * 60 * 1000);
      return dt >= cutoff;
    }
    default:
      return true;
  }
}
