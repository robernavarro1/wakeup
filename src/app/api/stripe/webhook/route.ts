import { NextResponse } from "next/server"
import type Stripe from "stripe"
import { stripe } from "@/lib/stripe"
import { prisma } from "@/lib/prisma"
import { getResend, MAIL_FROM, MAIL_REPLY_TO } from "@/lib/resend"
import { notifyAdmin, notifyError } from "@/lib/notify"

/**
 * Desde la versión de la API "basil", la suscripción de una factura está en
 * invoice.parent.subscription_details.subscription (invoice.subscription ya no
 * existe, así que antes estos eventos no hacían nada).
 */
function invoiceSubscriptionId(invoice: Stripe.Invoice): string | null {
  const sub = invoice.parent?.subscription_details?.subscription
  if (!sub) return null
  return typeof sub === "string" ? sub : sub.id
}

export async function POST(request: Request) {
  const body = await request.text()
  const signature = request.headers.get("stripe-signature") ?? ""

  let event
  try {
    event = stripe.webhooks.constructEvent(body, signature, process.env.STRIPE_WEBHOOK_SECRET ?? "")
  } catch {
    return NextResponse.json({ error: "Invalid signature" }, { status: 400 })
  }

  try {
    switch (event.type) {
      case "checkout.session.completed": {
        const session = event.data.object
        const { type, orderId, userId } = session.metadata ?? {}

        if (type === "cart" && orderId) {
          const order = await prisma.order.update({
            where: { id: orderId },
            data: {
              status: "COMPLETED",
              stripePaymentIntentId: session.payment_intent as string,
            },
          })

          if (userId) {
            await prisma.cartItem
              .deleteMany({ where: { userId } })
              .catch(() => {})
          }
        }

        if (type === "subscription" && userId) {
          const profile = await prisma.professionalProfile.findUnique({
            where: { userId },
          })
          if (profile) {
            const plan = (session.metadata?.plan as string) || "SEMILLA"
            const { PLANS } = await import("@/lib/plans")
            const planConfig = PLANS[plan as keyof typeof PLANS] || PLANS.SEMILLA
            const stripeSubId = session.subscription as string || (session.metadata?.stripeSubscriptionId as string)

            // Recuperar la suscripción de Stripe para verificar la tarjeta
            let hasCard = false
            let paymentMethodId: string | null = null
            let subStatus = "PENDING_CARD"
            let trialEndsAt: Date | null = null

            if (stripeSubId) {
              try {
                const stripeSub = await stripe.subscriptions.retrieve(stripeSubId)

                // Obtener el método de pago por defecto de la suscripción
                const defaultPm = stripeSub.default_payment_method
                if (typeof defaultPm === "string") {
                  paymentMethodId = defaultPm
                  hasCard = true
                } else if (defaultPm && defaultPm.id) {
                  paymentMethodId = defaultPm.id
                  hasCard = true
                }

                // También comprobar el invoice_settings del cliente
                if (!hasCard && session.customer) {
                  try {
                    const customer = await stripe.customers.retrieve(session.customer as string)
                    if (customer && !("deleted" in customer)) {
                      const custDefaultPm = customer.invoice_settings?.default_payment_method
                      if (typeof custDefaultPm === "string") {
                        paymentMethodId = custDefaultPm
                        hasCard = true
                      } else if (custDefaultPm && custDefaultPm.id) {
                        paymentMethodId = custDefaultPm.id
                        hasCard = true
                      }
                    }
                  } catch {}
                }

                // Determinar estado
                if (hasCard) {
                  if (stripeSub.status === "trialing") subStatus = "TRIALING"
                  else if (stripeSub.status === "active") subStatus = "ACTIVE"
                  else subStatus = "PENDING_CARD"
                } else {
                  subStatus = "PENDING_CARD"
                }

                if (stripeSub.trial_end) {
                  trialEndsAt = new Date(stripeSub.trial_end * 1000)
                }
              } catch (e) {
                console.error("Error al recuperar suscripción de Stripe:", e)
              }
            }

            // Solo activar si hay tarjeta. Si no, mantener PENDING_CARD.
            await prisma.professionalSubscription.upsert({
              where: { profileId: profile.id },
              update: {
                status: hasCard ? subStatus : "PENDING_CARD",
                plan,
                maxCategories: planConfig.maxCategories,
                maxDisciplines: planConfig.maxDisciplines,
                hasCard,
                paymentMethodId,
                stripeSubscriptionId: stripeSubId || null,
                ...(trialEndsAt ? { trialEndsAt } : {}),
              },
              create: {
                profileId: profile.id,
                plan,
                maxCategories: planConfig.maxCategories,
                maxDisciplines: planConfig.maxDisciplines,
                status: hasCard ? subStatus : "PENDING_CARD",
                stripeSubscriptionId: stripeSubId || null,
                hasCard,
                paymentMethodId,
                ...(trialEndsAt ? { trialEndsAt } : {}),
              },
            })

            const usedPromo = (session.metadata?.promoCode as string) || ""
            const subUser = await prisma.user.findUnique({ where: { id: userId }, select: { name: true, email: true } })
            await notifyAdmin(hasCard ? "Suscripción activada" : "Suscripción sin tarjeta (pendiente)", {
              Profesional: subUser?.name || "(sin nombre)",
              Email: subUser?.email || "",
              Plan: plan,
              Estado: hasCard ? subStatus : "PENDING_CARD",
              Código: usedPromo || "ninguno",
              "Fin de la prueba": trialEndsAt ? trialEndsAt.toLocaleDateString("es-ES") : "",
            })
            if (usedPromo) {
              const promo = await prisma.promoCode.findUnique({
                where: { code: usedPromo.toUpperCase().trim() },
              })
              if (promo) {
                const yaRegistrado = await prisma.promoCodeUsage.findUnique({
                  where: {
                    promoCodeId_userId: { promoCodeId: promo.id, userId },
                  },
                })
                if (!yaRegistrado) {
                  await prisma.promoCodeUsage.create({
                    data: { promoCodeId: promo.id, userId },
                  })
                  await prisma.promoCode.update({
                    where: { id: promo.id },
                    data: { usedCount: { increment: 1 } },
                  })
                }
              }
            }
          }
        }

        if (type === "ad_campaign" && userId) {
          const profile = await prisma.professionalProfile.findUnique({ where: { userId } })
          if (profile) {
            const { AD_PLANS } = await import("@/lib/plans")
            const adPlan = (session.metadata?.adPlan as string) || "DESTELLO"
            const planConfig = AD_PLANS[adPlan as keyof typeof AD_PLANS] || AD_PLANS.DESTELLO
            const startDate = new Date()
            const endDate = new Date(startDate.getTime() + planConfig.months * 30 * 24 * 60 * 60 * 1000)
            await prisma.adCampaign.create({
              data: {
                profileId: profile.id,
                plan: adPlan,
                startDate,
                endDate,
                price: planConfig.price,
                active: true,
              },
            })
          }
        }
        break
      }

      case "payment_intent.payment_failed": {
        const failedIntent = event.data.object
        const { orderId } = failedIntent.metadata ?? {}
        if (orderId) {
          await prisma.order.update({
            where: { id: orderId },
            data: { status: "CANCELLED" },
          })
        }
        break
      }

      case "customer.subscription.updated": {
        const sub = event.data.object
        const subMetadata = sub.metadata || {}
        if (subMetadata.profileId || subMetadata.userId) {
          const profile = subMetadata.profileId
            ? await prisma.professionalProfile.findUnique({ where: { id: subMetadata.profileId } })
            : await prisma.professionalProfile.findUnique({ where: { userId: subMetadata.userId } })
          if (profile) {
            const status = sub.status === "active" ? "ACTIVE"
              : sub.status === "past_due" ? "PAST_DUE"
              : sub.status === "canceled" ? "CANCELLED"
              : "TRIALING"
            await prisma.professionalSubscription.update({
              where: { profileId: profile.id },
              data: { status },
            }).catch(() => {})
          }
        }
        break
      }

      case "customer.subscription.deleted": {
        const deletedSub = event.data.object
        const delMeta = deletedSub.metadata || {}
        if (delMeta.profileId || delMeta.userId) {
          const profile = delMeta.profileId
            ? await prisma.professionalProfile.findUnique({ where: { id: delMeta.profileId } })
            : await prisma.professionalProfile.findUnique({ where: { userId: delMeta.userId } })
          if (profile) {
            await prisma.professionalSubscription.update({
              where: { profileId: profile.id },
              data: { status: "CANCELLED" },
            }).catch(() => {})
          }
        }
        break
      }

      case "invoice.payment_succeeded": {
        const invoice = event.data.object
        const subId = invoiceSubscriptionId(invoice)
        if (subId) {
          const existing = await prisma.professionalSubscription.findFirst({
            where: { stripeSubscriptionId: subId },
          })
          if (existing) {
            await prisma.professionalSubscription.update({
              where: { id: existing.id },
              data: { status: "ACTIVE", hasCard: true },
            })
          }
        }
        break
      }

      case "invoice.payment_failed": {
        const failedInvoice = event.data.object
        const subId = invoiceSubscriptionId(failedInvoice)
        if (subId) {
          const existing = await prisma.professionalSubscription.findFirst({
            where: { stripeSubscriptionId: subId },
          })
          if (existing) {
            await prisma.professionalSubscription.update({
              where: { id: existing.id },
              data: { status: "PAST_DUE" },
            })
            await notifyAdmin("Pago de suscripción fallido", {
              Suscripción: subId,
              Importe: failedInvoice.amount_due ? `${(failedInvoice.amount_due / 100).toFixed(2)} €` : "",
            })
          }
        }
        break
      }
    }

    return NextResponse.json({ received: true })
  } catch (error) {
    console.error("Webhook error:", error)
    await notifyError("webhook de Stripe", error)
    return NextResponse.json({ error: "Webhook error" }, { status: 500 })
  }
}
