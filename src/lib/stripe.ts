import Stripe from "stripe"

let client: Stripe | null = null

function getStripe(): Stripe {
  if (!client) {
    client = new Stripe(process.env.STRIPE_SECRET_KEY ?? "", { typescript: true })
  }
  return client
}

/**
 * Cliente de Stripe creado la primera vez que se usa. Crearlo al importar el
 * módulo rompía la compilación cuando no hay STRIPE_SECRET_KEY (CI y vistas
 * previas): "Neither apiKey nor config.authenticator provided".
 */
export const stripe: Stripe = new Proxy({} as Stripe, {
  get(_target, prop) {
    return Reflect.get(getStripe(), prop)
  },
})

/**
 * Comisión que retiene la plataforma en reservas y ventas de la tienda.
 *
 * Con un 0 se transfiere el importe íntegro al profesional, pero la comisión
 * que cobra Stripe (en torno al 1,5% + 0,25 € por cobro en tarjetas europeas)
 * la asume la plataforma, de modo que cada transacción sale a pérdidas.
 *
 * Se configura con PLATFORM_FEE_PERCENT para poder ajustarla sin desplegar.
 */
export const PLATFORM_FEE_PERCENT = Number(process.env.PLATFORM_FEE_PERCENT ?? 10)
