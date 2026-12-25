/**
 * Google solo se activa si sus credenciales están configuradas en el entorno.
 * Sin ellas, el botón de Google daba error al pulsarlo
 * ("client.client_id must be a string").
 */
export const googleAuthEnabled = Boolean(
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
)
