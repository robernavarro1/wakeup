import { getResend, MAIL_FROM } from "@/lib/resend"

/**
 * Avisos internos para el dueño de Wakeup: registros nuevos, suscripciones
 * activadas y errores del servidor. Destino: ADMIN_EMAIL (admite varias
 * direcciones separadas por comas), o en su defecto MAIL_REPLY_TO, o
 * robernavarrotraiding@gmail.com. Además siempre se envían a
 * robnavmer@gmail.com, el buzón que lee el informe diario de prospectos.
 * Nunca lanza: si el aviso falla, la petición del usuario sigue igual.
 */
export const ADMIN_EMAIL =
  process.env.ADMIN_EMAIL || process.env.MAIL_REPLY_TO || "robernavarrotraiding@gmail.com"

const ALWAYS_NOTIFY = "robnavmer@gmail.com"

export const ADMIN_EMAILS: string[] = Array.from(
  new Set(
    [...ADMIN_EMAIL.split(","), ALWAYS_NOTIFY]
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  )
)

const lastSent = new Map<string, number>()

function esc(s: unknown): string {
  return String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
}

export async function notifyAdmin(
  subject: string,
  rows: Record<string, unknown>,
  opts: { throttleKey?: string; throttleMs?: number } = {}
): Promise<void> {
  try {
    if (opts.throttleKey) {
      const now = Date.now()
      const prev = lastSent.get(opts.throttleKey) || 0
      if (now - prev < (opts.throttleMs ?? 10 * 60 * 1000)) return
      lastSent.set(opts.throttleKey, now)
    }
    const when = new Date().toLocaleString("es-ES", { timeZone: "Europe/Madrid" })
    const body = Object.entries({ ...rows, Hora: when })
      .map(
        ([k, v]) =>
          `<tr><td style="padding:4px 12px 4px 0;color:#6b7280;vertical-align:top">${esc(k)}</td><td style="padding:4px 0;color:#111827">${esc(v)}</td></tr>`
      )
      .join("")
    await getResend().emails.send({
      from: MAIL_FROM,
      to: ADMIN_EMAILS,
      subject: `[Wakeup] ${subject}`,
      html: `<div style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;font-size:14px"><h2 style="font-size:16px;margin:0 0 12px">${esc(subject)}</h2><table cellpadding="0" cellspacing="0">${body}</table></div>`,
    })
  } catch (e) {
    console.error("notifyAdmin failed:", e instanceof Error ? e.message : e)
  }
}

/** Aviso de error, como mucho uno cada 10 minutos por ruta. */
export async function notifyError(where: string, error: unknown): Promise<void> {
  const message = error instanceof Error ? error.message : String(error)
  await notifyAdmin(
    `Error en ${where}`,
    { Dónde: where, Error: message.slice(0, 800) },
    { throttleKey: `err:${where}` }
  )
}
