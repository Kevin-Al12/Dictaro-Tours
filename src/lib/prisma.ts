import { PrismaClient } from '@prisma/client';

// La contraseña de los clientes nunca sale en una consulta salvo que se pida a propósito.
const create = () => new PrismaClient({ omit: { client: { passwordHash: true } } });

const globalForPrisma = globalThis as unknown as { prisma?: ReturnType<typeof create> };

export const prisma = globalForPrisma.prisma ?? create();

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;
