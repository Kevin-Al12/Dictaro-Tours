// Banderas redondas para los formularios de visa. Dibujadas aquí para que se vean igual en
// todos los equipos (Windows no muestra los emojis de banderas).

export const FLAGS: { value: string; label: string }[] = [
  { value: 'us', label: 'Estados Unidos' },
  { value: 'eu', label: 'Europa (Schengen)' },
  { value: 'ca', label: 'Canadá' },
  { value: 'mx', label: 'México' },
  { value: 'gb', label: 'Reino Unido' },
  { value: 'es', label: 'España' },
];

const STAR_RING = Array.from({ length: 12 }, (_, i) => {
  const a = (i / 12) * Math.PI * 2;
  return [15 + 6 * Math.sin(a), 10 - 6 * Math.cos(a)];
});

function Art({ code }: { code: string }) {
  switch (code) {
    case 'us':
      return (
        <>
          <rect width="30" height="20" fill="#fff" />
          {Array.from({ length: 7 }, (_, i) => <rect key={i} y={i * (20 / 6.5)} width="30" height={20 / 13} fill="#b22234" />)}
          <rect width="13" height={20 * 7 / 13} fill="#3c3b6e" />
          {[[2.5, 2], [6.5, 2], [10.5, 2], [4.5, 4.5], [8.5, 4.5], [2.5, 7], [6.5, 7], [10.5, 7], [4.5, 9.5], [8.5, 9.5]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="0.7" fill="#fff" />)}
        </>
      );
    case 'eu':
      return (
        <>
          <rect width="30" height="20" fill="#003399" />
          {STAR_RING.map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="0.95" fill="#ffcc00" />)}
        </>
      );
    case 'ca':
      return (
        <>
          <rect width="30" height="20" fill="#fff" />
          <rect width="7.5" height="20" fill="#d52b1e" />
          <rect x="22.5" width="7.5" height="20" fill="#d52b1e" />
          <path fill="#d52b1e" d="M15 3.2l1.1 2.2 1.3-.7-.5 3.2 2-1.9.4 1.2 2-.4-.7 2.1.8.4-3.2 2.6.4 1.1-3.1-.4.1 3.4h-1.2l.1-3.4-3.1.4.4-1.1-3.2-2.6.8-.4-.7-2.1 2 .4.4-1.2 2 1.9-.5-3.2 1.3.7z" />
        </>
      );
    case 'mx':
      return (
        <>
          <rect width="10" height="20" fill="#006847" />
          <rect x="10" width="10" height="20" fill="#fff" />
          <rect x="20" width="10" height="20" fill="#ce1126" />
          <circle cx="15" cy="10" r="2.6" fill="#8c5a2b" />
          <path d="M12.6 11.2q2.4 2.2 4.8 0" stroke="#006847" strokeWidth="0.7" fill="none" />
        </>
      );
    case 'gb':
      return (
        <>
          <rect width="30" height="20" fill="#012169" />
          <path d="M0 0L30 20M30 0L0 20" stroke="#fff" strokeWidth="4" />
          <path d="M0 0L30 20M30 0L0 20" stroke="#c8102e" strokeWidth="1.4" />
          <path d="M15 0v20M0 10h30" stroke="#fff" strokeWidth="6" />
          <path d="M15 0v20M0 10h30" stroke="#c8102e" strokeWidth="3.4" />
        </>
      );
    case 'es':
      return (
        <>
          <rect width="30" height="20" fill="#aa151b" />
          <rect y="5" width="30" height="10" fill="#f1bf00" />
        </>
      );
    default:
      return null;
  }
}

export default function Flag({ code, size = 22 }: { code?: string | null; size?: number }) {
  if (!code || !FLAGS.some((f) => f.value === code)) return null;
  const label = FLAGS.find((f) => f.value === code)?.label;
  return (
    <span className="inline-block shrink-0 overflow-hidden rounded-full align-middle" style={{ width: size, height: size, boxShadow: '0 0 0 1px rgba(0,0,0,.12)' }} role="img" aria-label={`Bandera de ${label}`}>
      <svg viewBox="0 0 30 20" width={size} height={size} preserveAspectRatio="xMidYMid slice" aria-hidden="true"><Art code={code} /></svg>
    </span>
  );
}
