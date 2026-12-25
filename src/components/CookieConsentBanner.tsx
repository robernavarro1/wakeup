"use client"

import { useSyncExternalStore } from "react"
import Link from "next/link"

const STORAGE_KEY = "wakeup-cookies-accepted"

const listeners = new Set<() => void>()

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

function readAccepted(): boolean {
  try {
    return Boolean(localStorage.getItem(STORAGE_KEY))
  } catch {
    return true
  }
}

export function CookieConsentBanner() {
  // En el servidor se da por aceptado para no pintar el aviso antes de tiempo.
  const accepted = useSyncExternalStore(subscribe, readAccepted, () => true)
  const visible = !accepted

  function accept() {
    try {
      localStorage.setItem(STORAGE_KEY, "true")
    } catch {}
    listeners.forEach((l) => l())
  }

  if (!visible) return null

  return (
    <div className="fixed bottom-0 left-0 right-0 z-50 border-t border-white/10 bg-[#0a0515]/95 backdrop-blur-xl">
      <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-4 px-4 py-4 sm:flex-row sm:px-6 lg:px-8">
        <p className="text-center text-xs text-white/70 sm:text-left">
          Usamos cookies técnicas necesarias para el funcionamiento de la plataforma.
          Al continuar navegando, aceptas el uso de estas cookies.
          Más información en nuestra{" "}
          <Link href="/cookies" className="text-purple-400 underline hover:text-purple-300">
            Política de Cookies
          </Link>.
        </p>
        <div className="flex items-center gap-3">
          <Link
            href="/cookies"
            className="text-xs text-purple-400 hover:text-purple-300 underline"
          >
            Más info
          </Link>
          <button
            onClick={accept}
            className="rounded-lg border border-white/10 px-4 py-2 text-xs font-medium text-purple-300/70 transition hover:bg-white/5 hover:text-purple-200"
          >
            Rechazar
          </button>
          <button
            onClick={accept}
            className="rounded-lg bg-gradient-to-r from-purple-600 to-amber-600 px-5 py-2 text-xs font-semibold text-white shadow-lg transition hover:opacity-90"
          >
            Aceptar
          </button>
        </div>
      </div>
    </div>
  )
}
