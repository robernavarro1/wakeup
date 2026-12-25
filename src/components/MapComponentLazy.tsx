"use client"

import dynamic from "next/dynamic"
import type { ComponentProps } from "react"
import type MapComponentType from "./MapComponent"

/**
 * Leaflet usa `window` al cargarse, así que el mapa solo se carga en el
 * navegador. Renderizarlo en el servidor rompía /explore
 * ("ReferenceError: window is not defined").
 */
const MapComponent = dynamic(() => import("./MapComponent"), {
  ssr: false,
  loading: () => (
    <div className="flex h-[300px] w-full items-center justify-center text-sm text-white/40">
      Cargando mapa…
    </div>
  ),
})

export default function MapComponentLazy(props: ComponentProps<typeof MapComponentType>) {
  return <MapComponent {...props} />
}
