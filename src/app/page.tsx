import React from 'react';
import { getDashboardData } from '@/lib/dashboard-data';
import { DashboardLiveClient } from '@/components/dashboard/DashboardLiveClient';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const initialData = await getDashboardData();
  return <DashboardLiveClient initialData={JSON.parse(JSON.stringify(initialData))} />;
}
