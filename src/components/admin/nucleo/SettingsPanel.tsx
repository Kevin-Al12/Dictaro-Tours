'use client';

import { useAdminTab } from '@/components/admin/base/AdminTabContext';
import { PageHeader } from '@/components/admin/base/ui';
import { can } from '@/lib/adminRoleConstants';
import AppearancePanel from './AppearancePanel';
import CompanySettingsPanel from './CompanySettingsPanel';
import UsersPanel from './UsersPanel';

export default function SettingsPanel() {
  const { me } = useAdminTab();
  return (
    <div className="flex flex-col gap-[18px]">
      <PageHeader title="Configuración" subtitle="Empresa, apariencia, usuarios y bitácora." />
      <AppearancePanel />
      {can(me?.role, 'config') && <><CompanySettingsPanel /><UsersPanel /></>}
    </div>
  );
}
