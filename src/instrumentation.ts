import type { Instrumentation } from "next"

export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return
  const { notifyAdmin } = await import("@/lib/notify")
  const e = err as Error & { digest?: string }
  await notifyAdmin(
    `Error del servidor en ${request.path.split("?")[0]}`,
    {
      Ruta: request.path.split("?")[0],
      Método: request.method,
      Tipo: context.routeType,
      Error: (e.message || "").slice(0, 800),
      Digest: e.digest || "",
    },
    { throttleKey: `req:${context.routePath}` }
  )
}
