import path from 'node:path';

// Fuera de /public: los documentos solo se abren por la ruta que revisa la sesión.
export const DOCUMENT_DIR = path.join(process.cwd(), 'storage', 'documentos');
