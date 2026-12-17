/** Empresa que se está viendo, según la dirección: /admin/<empresa>/<sección>. */
export function currentCompany() {
  if (typeof window === 'undefined') return '';
  const [, admin, company] = window.location.pathname.split('/');
  return admin === 'admin' && company && company !== 'login' ? company : '';
}

/** fetch del panel: avisa al servidor qué empresa se está viendo (allá se revisa el permiso). */
export async function adminFetch(url: string, init: RequestInit = {}) {
  const headers = new Headers(init.headers);
  const company = currentCompany();
  if (company) headers.set('x-empresa', company);
  const res = await fetch(url, { ...init, headers });
  if (res.status === 401) window.location.href = `/admin/login?next=${encodeURIComponent(window.location.pathname)}`;
  return res;
}

/** Llamada con JSON que devuelve los datos o lanza el mensaje de error del servidor. */
export async function api<T = Record<string, unknown>>(url: string, body?: unknown, method = body === undefined ? 'GET' : 'POST'): Promise<T> {
  const res = await adminFetch(url, body === undefined ? { method } : { method, headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || 'No se pudo completar la acción');
  return data;
}

/** Enlace directo a un archivo del servidor (descargas y documentos). */
export const adminLink = (url: string) => `${url}${url.includes('?') ? '&' : '?'}empresa=${currentCompany()}`;
