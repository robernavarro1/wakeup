import { NextResponse } from "next/server"
import { prisma } from "@/lib/prisma"
import { notifyAdmin } from "@/lib/notify"

export const dynamic = "force-dynamic"

/**
 * Resumen diario para el dueño (lo lanza Vercel Cron, ver vercel.json).
 * Si CRON_SECRET está configurado, Vercel lo envía como Bearer y se exige.
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET
  const auth = request.headers.get("authorization") || ""
  const ua = request.headers.get("user-agent") || ""
  const ok = secret ? auth === `Bearer ${secret}` : ua.startsWith("vercel-cron")
  if (!ok) return NextResponse.json({ error: "unauthorized" }, { status: 401 })

  const since = new Date(Date.now() - 24 * 60 * 60 * 1000)
  try {
    const [users, pros, subs, bookings, totalPros, promo] = await Promise.all([
      prisma.user.count({ where: { createdAt: { gte: since } } }),
      prisma.user.count({ where: { createdAt: { gte: since }, role: "PROFESSIONAL" } }),
      prisma.professionalSubscription.count({
        where: { createdAt: { gte: since }, status: { in: ["TRIALING", "ACTIVE"] } },
      }),
      prisma.booking.count({ where: { createdAt: { gte: since } } }),
      prisma.professionalSubscription.count({ where: { status: { in: ["TRIALING", "ACTIVE"] } } }),
      prisma.promoCode.findUnique({ where: { code: "WAKEUPMADRID" } }),
    ])
    await notifyAdmin("Resumen de las últimas 24 h", {
      "Cuentas nuevas": users,
      "De ellas, profesionales": pros,
      "Suscripciones activadas": subs,
      "Reservas nuevas": bookings,
      "Profesionales con plan activo o en prueba (total)": totalPros,
      "Usos de WAKEUPMADRID": promo ? `${promo.usedCount} de ${promo.maxUses ?? "∞"}` : "no existe",
      "Base de datos": "ok",
    })
  } catch (e) {
    await notifyAdmin("Resumen diario: la base de datos no responde", {
      Error: (e instanceof Error ? e.message : String(e)).slice(0, 800),
    })
  }
  return NextResponse.json({ ok: true })
}
