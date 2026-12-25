import { PrismaClient } from "../../generated/prisma/client"
import { PrismaPg } from "@prisma/adapter-pg"

const globalForPrisma = globalThis as unknown as { prisma: PrismaClient }

/**
 * pg ya trata sslmode=require/prefer/verify-ca como verify-full y lo avisa en
 * cada arranque. Lo dejamos explícito: mismo comportamiento, sin el aviso.
 */
function withExplicitSslMode(url: string | undefined): string | undefined {
  if (!url) return url
  return url.replace(/([?&]sslmode=)(require|prefer|verify-ca)(?=&|$)/, "$1verify-full")
}

function createPrisma() {
  const adapter = new PrismaPg({ connectionString: withExplicitSslMode(process.env.DATABASE_URL) })
  return new PrismaClient({ adapter })
}

export const prisma = globalForPrisma.prisma ?? createPrisma()

if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma
