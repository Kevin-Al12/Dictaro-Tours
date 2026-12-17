import type { Tone } from '@/components/admin/base/ui';

export const LOT_STATUS: Record<string, { label: string; tone: Tone; color: string }> = {
  disponible: { label: 'Disponible', tone: 'ok', color: '#17804a' }, reservado: { label: 'Reservado', tone: 'warn', color: '#d18a00' },
  vendido: { label: 'Vendido', tone: 'info', color: '#2a5bb8' }, por_confirmar: { label: 'Por confirmar', tone: 'mute', color: '#9aa1b5' },
};
