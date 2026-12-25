import "dotenv/config"
import { defineConfig } from "prisma/config"

export default defineConfig({
  schema: "prisma/schema.prisma",
  // `prisma generate` no necesita base de datos: sin DATABASE_URL (CI, vistas
  // previas de Vercel) la URL queda sin definir en vez de romper la compilación.
  // Las migraciones sí la necesitan y fallarán con un error claro si falta.
  datasource: {
    url: process.env.DATABASE_URL,
  },
})
