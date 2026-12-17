import type { CompanyRef } from './AdminTabContext';

// Encabezado de la empresa en facturas, recibos, contratos y vouchers.
export default function Letterhead({ company, right }: { company: CompanyRef; right: React.ReactNode }) {
  const line = [company.rnc ? `RNC ${company.rnc}` : 'RNC pendiente', company.address, company.phone, company.email].filter(Boolean).join(' · ');
  return (
    <div className="flex flex-wrap justify-between gap-4">
      <div className="flex min-w-0 items-center gap-3">
        {company.logoUrl ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={company.logoUrl} alt="" className="h-12 max-w-[120px] object-contain" />
        ) : (
          <div className="admin-display grid h-[38px] w-[38px] shrink-0 place-items-center rounded-[9px] text-[17px] font-bold" style={{ background: 'var(--a-brand)', color: '#fff' }} aria-hidden="true">
            {company.kind === 'agencia' ? 'D’' : company.kind === 'agua' ? 'AC' : 'BR'}
          </div>
        )}
        <div className="min-w-0">
          <h2 className="admin-display text-[22px] font-bold leading-tight">{company.legalName || company.name}</h2>
          <small style={{ color: 'var(--a-muted)' }}>{line}</small>
        </div>
      </div>
      <div className="text-right text-[12.5px] leading-relaxed" style={{ color: 'var(--a-muted)' }}>{right}</div>
    </div>
  );
}
