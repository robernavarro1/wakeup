import Link from "next/link"
import MapComponent from "@/components/MapComponentLazy"
import { ProfessionalCard } from "@/components/ProfessionalCard"
import {
  CATEGORIES,
  DEMO_PROFESSIONALS,
  DEMO_PODCASTS,
  DEMO_EVENTS,
  getDailyPhrase,
} from "@/lib/demo-data"
import { FeaturedCarousel } from "@/components/FeaturedCarousel"
import { prisma } from "@/lib/prisma"

type CategoryGroup = {
  id: string
  name: string
  icon: string
  description: string
  gradient: string
  children: string[]
}

const CATEGORY_GROUPS: CategoryGroup[] = [
  {
    id: "cuerpo",
    name: "Despertar del Cuerpo",
    icon: "☉",
    description: "Yoga, Reiki, Tai Chi, Bio-danza, Chi Kung, Ecstatic Dance, Barras de Access, nutrición consciente y medicina alternativa",
    gradient: "from-amber-900/40 via-orange-900/20 to-transparent",
    children: ["yoga", "reiki", "tai-chi", "bio-danza", "chi-kung", "ecstatic-dance", "barras-access", "nutricion", "medicina"],
  },
  {
    id: "alma",
    name: "Despertar del Alma",
    icon: "☯",
    description: "Meditación, terapias de sonido, respiración consciente, terapia con animales, constelaciones, hipnosis, crecimiento personal y limpieza energética",
    gradient: "from-purple-900/40 via-pink-900/20 to-transparent",
    children: ["meditacion", "sonido", "respiracion", "animales", "constelaciones", "hipnosis", "crecimiento", "limpieza-energetica"],
  },
  {
    id: "conocimiento",
    name: "Despertar del Conocimiento",
    icon: "◇",
    description: "Tradiciones sagradas, sabiduría ancestral, hermetismo, Cábala y numerología",
    gradient: "from-blue-900/40 via-indigo-900/20 to-transparent",
    children: ["tradiciones", "cabala", "numerologia"],
  },
  {
    id: "desconocido",
    name: "Despertar a lo Desconocido",
    icon: "☆",
    description: "Tarot, runas, mediums, astrología y todas las artes adivinatorias",
    gradient: "from-fuchsia-900/40 via-pink-900/20 to-transparent",
    children: ["tarot", "mediums", "astrologia"],
  },
  {
    id: "oculto",
    name: "Despertar de lo Oculto",
    icon: "☾",
    description: "Podcasts sobre ocultismo, satanismo, demonología, brujería y las tradiciones esotéricas de la sombra",
    gradient: "from-gray-900/60 via-zinc-900/40 to-transparent",
    children: ["ocultismo"],
  },
  {
    id: "experiencias",
    name: "Experiencias para Despertar",
    icon: "✦",
    description: "Viajes iniciáticos, retiros espirituales, ceremonias, ferias y eventos",
    gradient: "from-cyan-900/40 via-teal-900/20 to-transparent",
    children: ["viajes", "retiros", "ceremonias", "ferias-eventos"],
  },
]


function StarRating({
  rating,
  count,
}: {
  rating: number
  count?: number
}) {
  const full = Math.floor(rating)
  const half = rating % 1 >= 0.5
  return (
    <span className="inline-flex items-center gap-1 text-amber-400">
      <span className="text-sm">
        {Array.from({ length: 5 }, (_, i) => {
          if (i < full) return "★"
          if (i === full && half) return "★"
          return "☆"
        }).join("")}
      </span>
      {count !== undefined && (
        <span className="text-xs text-purple-300/70">({count})</span>
      )}
    </span>
  )
}

function GlassCard({
  children,
  className = "",
}: {
  children: React.ReactNode
  className?: string
}) {
  return (
    <div
      className={`rounded-xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xl transition hover:border-white/20 hover:bg-white/[0.07] ${className}`}
    >
      {children}
    </div>
  )
}

function SectionCard({
  children,
  title,
  icon,
}: {
  children: React.ReactNode
  title: string
  icon: string
}) {
  return (
    <div className="mb-8">
      <div className="mb-4 flex items-center gap-2">
        <span className="text-xl">{icon}</span>
        <h2 className="text-lg font-semibold text-white">{title}</h2>
      </div>
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">{children}</div>
    </div>
  )
}

function DailyPhrase() {
  const phrase = getDailyPhrase()
  return (
    <div className="relative mb-8 overflow-hidden rounded-2xl border border-amber-500/20 bg-gradient-to-br from-amber-500/10 via-purple-500/5 to-transparent p-6">
      <div className="absolute right-4 top-4 text-4xl opacity-10">☥</div>
      <p className="text-xs font-semibold uppercase tracking-widest text-amber-400/70">
        Frase del día
      </p>
      <p className="mt-3 text-lg leading-relaxed text-purple-100 italic">
        &ldquo;{phrase.text}&rdquo;
      </p>
      <p className="mt-2 text-sm text-amber-400/60">&mdash; {phrase.author}</p>
    </div>
  )
}

// La cuenta de la tienda no es un profesional: no debe aparecer en los listados.
const STORE_EMAIL = "tienda@wakeup-app.com"
const STORE_NAMES = ["Wakeup Store", "Wakeup Tienda"]

async function fetchRealProfessionals() {
  try {
    const users = await prisma.user.findMany({
      where: {
        role: "PROFESSIONAL",
        professionalProfile: { published: true },
      },
      include: { professionalProfile: true },
    })

    return users
      .filter((u) => u.professionalProfile && u.email !== STORE_EMAIL && !STORE_NAMES.includes(u.name || ""))
      .map((u) => {
        const p = u.professionalProfile!
        const specialties = p.specialties
          ? p.specialties.split(",").map((s) => s.trim()).filter(Boolean)
          : []
        // Buscar la categoría más cercana entre las que el profesional tiene en specialties
        const matchedCat = CATEGORIES.find((cat) =>
          specialties.some((s) =>
            s.toLowerCase().includes(cat.id.replace("-", " "))
          )
        )
        return {
          id: u.id,
          name: u.name || "Profesional",
          title: p.title || "",
          bio: p.bio || "",
          specialties,
          pricePerSession: p.pricePerSession,
          city: p.city || "",
          rating: 0,
          reviews: 0,
          category: matchedCat?.id || "crecimiento",
          image: u.image || undefined,
        }
      })
  } catch {
    return []
  }
}

export default async function ExplorePage({
  searchParams,
}: {
  searchParams: Promise<{ c?: string; g?: string }>
}) {
  const { c, g: rawG } = await searchParams
  const activeId = c || null
  const activeGroup = rawG || null
  const activeCat = activeId
    ? CATEGORIES.find((cat) => cat.id === activeId)
    : null
  const activeGroupDef = activeGroup
    ? CATEGORY_GROUPS.find((grp) => grp.id === activeGroup)
    : null

  // Mezclar profesionales reales de la BD con los de demostración.
  // Los reales van los primeros; se eliminan duplicados por id.
  const realPros = await fetchRealProfessionals()
  const ALL_PROS = [
    ...realPros,
    ...DEMO_PROFESSIONALS.filter((d) => !realPros.some((r) => r.id === d.id)),
  ]

  function isActiveGroup(groupId: string) {
    if (activeGroup === groupId) return true
    if (activeId && CATEGORY_GROUPS.find((g) => g.id === groupId)?.children.includes(activeId)) return true
    return false
  }

  function isActiveStandalone(catId: string) {
    return activeId === catId
  }

  return (
    <div className="flex min-h-[calc(100vh-4rem)]">
      {/* Sidebar */}
      <aside className="hidden w-64 flex-shrink-0 border-r border-white/10 bg-black/20 p-4 lg:block">
        <div className="mb-6">
          <h2 className="text-xs font-semibold uppercase tracking-widest text-purple-400/60">
            Explorar
          </h2>
        </div>
        <nav className="space-y-1">
          <Link
            href="/explore"
            scroll={false}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
              !activeId && !activeGroup
                ? "bg-purple-500/20 text-purple-200"
                : "text-white/70 hover:bg-white/5 hover:text-purple-200"
            }`}
          >
            <span className="text-lg">☥</span>
            Todas
          </Link>

          {/* Top standalone */}
          <Link
            href="/explore?c=zona"
            scroll={false}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
              activeId === "zona"
                ? "bg-purple-500/20 text-purple-200"
                : "text-white/70 hover:bg-white/5 hover:text-purple-200"
            }`}
          >
            <span className="text-lg">⊙</span>
            En tu Zona
          </Link>
          <Link
            href="/explore?c=podcasts"
            scroll={false}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
              activeId === "podcasts"
                ? "bg-purple-500/20 text-purple-200"
                : "text-white/70 hover:bg-white/5 hover:text-purple-200"
            }`}
          >
            <span className="text-lg">◈</span>
            Top Podcasts Espirituales
          </Link>

          {/* Groups */}
          {CATEGORY_GROUPS.map((group) => {
            const expanded = isActiveGroup(group.id)
            const groupActive = activeGroup === group.id
            return (
              <div key={group.id}>
                <Link
                  href={`/explore?g=${group.id}`}
                  scroll={false}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
                    groupActive
                      ? "bg-purple-500/20 text-purple-200"
                      : "text-white/70 hover:bg-white/5 hover:text-purple-200"
                  }`}
                >
                  <span className="text-lg">{group.icon}</span>
                  <span className="font-medium">{group.name}</span>
                </Link>
                {(groupActive || expanded) && (
                  <div className="ml-4 mt-0.5 space-y-0.5 border-l border-white/5 pl-2">
                    {group.children.map((childId) => {
                      const childCat = CATEGORIES.find((c) => c.id === childId)
                      if (!childCat) return null
                      return (
                        <Link
                          key={childId}
                          href={`/explore?c=${childId}`}
                          scroll={false}
                          className={`flex items-center gap-2 rounded-lg px-3 py-1.5 text-xs transition ${
                            activeId === childId
                              ? "bg-purple-500/15 text-purple-200"
                              : "text-white/50 hover:bg-white/5 hover:text-purple-200"
                          }`}
                        >
                          <span>{childCat.icon}</span>
                          {childCat.name}
                        </Link>
                      )
                    })}
                  </div>
                )}
              </div>
            )
          })}

          {/* Bottom standalone */}
          <div className="my-3 border-t border-white/5" />
          <Link
            href="/explore?c=materiales"
            scroll={false}
            className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm transition ${
              activeId === "materiales"
                ? "bg-purple-500/20 text-purple-200"
                : "text-white/70 hover:bg-white/5 hover:text-purple-200"
            }`}
          >
            <span className="text-lg">⚘</span>
            Materiales para tu Despertar
          </Link>
          <Link
            href="/products"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/70 transition hover:bg-white/5 hover:text-purple-200"
          >
            <span className="text-lg">⊞</span>
            Tienda
          </Link>
          <div className="my-3 border-t border-white/5" />
          <a
            href="https://instagram.com/eswakeup"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/70 transition hover:bg-white/5 hover:text-purple-200"
          >
            <span className="text-lg">📷</span>
            Instagram
          </a>
          <a
            href="https://www.tiktok.com/@eswakeup"
            target="_blank"
            rel="noopener noreferrer"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/70 transition hover:bg-white/5 hover:text-purple-200"
          >
            <span className="text-lg">🎵</span>
            TikTok
          </a>
          <a
            href="mailto:hola@wakeup-app.com"
            className="flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm text-white/70 transition hover:bg-white/5 hover:text-purple-200"
          >
            <span className="text-lg">✉</span>
            Email
          </a>
        </nav>

        <div className="mt-12 rounded-xl border border-white/5 bg-white/[0.02] p-4">
          <p className="text-center text-xs italic leading-relaxed text-white/50">
            &ldquo;El universo no es más que
            <br />
            un gran eco.
            <br />
            Todo lo que das, vuelve.&rdquo;
          </p>
          <div className="mt-4 border-t border-white/5 pt-3 text-center text-[10px] text-purple-300/30">
            <p>hola@wakeup-app.com</p>
            <div className="mt-2 flex flex-wrap justify-center gap-3">
              <Link href="/privacy" className="hover:text-white/60 transition">Privacidad</Link>
              <Link href="/cookies" className="hover:text-white/60 transition">Cookies</Link>
              <Link href="/terms" className="hover:text-white/60 transition">Términos</Link>
              <Link href="/data" className="hover:text-white/60 transition">Tus datos</Link>
            </div>
          </div>
        </div>
      </aside>

      {/* Mobile category nav */}
      <div className="fixed bottom-0 left-0 right-0 z-40 border-t border-white/10 bg-[#0a0515]/95 backdrop-blur-xl lg:hidden">
        <div className="flex gap-1 overflow-x-auto px-2 py-2">
          <Link
            href="/explore"
            scroll={false}
            className={`flex-shrink-0 rounded-lg px-3 py-2 text-xs font-medium transition ${
              !activeId && !activeGroup
                ? "bg-purple-500/20 text-purple-200"
                : "text-white/70"
            }`}
          >
            ☥ Todo
          </Link>
          <Link
            href="/explore?c=zona"
            scroll={false}
            className={`flex-shrink-0 rounded-lg px-3 py-2 text-xs font-medium transition ${
              activeId === "zona" ? "bg-purple-500/20 text-purple-200" : "text-white/70"
            }`}
          >
            ⊙ Zona
          </Link>
          <Link
            href="/explore?c=podcasts"
            scroll={false}
            className={`flex-shrink-0 rounded-lg px-3 py-2 text-xs font-medium transition ${
              activeId === "podcasts" ? "bg-purple-500/20 text-purple-200" : "text-white/70"
            }`}
          >
            ◈ Podcasts
          </Link>
          {CATEGORY_GROUPS.map((group) => (
            <Link
              key={group.id}
              href={`/explore?g=${group.id}`}
              scroll={false}
              className={`flex-shrink-0 rounded-lg px-3 py-2 text-xs font-medium transition ${
                isActiveGroup(group.id)
                  ? "bg-purple-500/20 text-purple-200"
                  : "text-white/70"
              }`}
            >
              {group.icon} {group.name}
            </Link>
          ))}
          <Link
            href="/explore?c=materiales"
            scroll={false}
            className={`flex-shrink-0 rounded-lg px-3 py-2 text-xs font-medium transition ${
              activeId === "materiales" ? "bg-purple-500/20 text-purple-200" : "text-white/70"
            }`}
          >
            ⚘ Materiales
          </Link>
          <Link
            href="/products"
            className="flex-shrink-0 rounded-lg px-3 py-2 text-xs font-medium text-white/70"
          >
            ⊞ Tienda
          </Link>
          <a
            href="https://instagram.com/eswakeup"
            target="_blank"
            rel="noopener noreferrer"
            className="flex-shrink-0 rounded-lg px-3 py-2 text-xs font-medium text-white/70"
          >
            📷 Instagram
          </a>
          <a
            href="https://www.tiktok.com/@eswakeup"
            target="_blank"
            rel="noopener noreferrer"
            className="flex-shrink-0 rounded-lg px-3 py-2 text-xs font-medium text-white/70"
          >
            🎵 TikTok
          </a>
          <a
            href="mailto:hola@wakeup-app.com"
            className="flex-shrink-0 rounded-lg px-3 py-2 text-xs font-medium text-white/70"
          >
            ✉ Email
          </a>
        </div>
      </div>

      {/* Main content */}
      <div className="flex-1 overflow-y-auto p-4 pb-20 sm:p-6 lg:p-8">
        {activeGroupDef ? (
          <GroupView group={activeGroupDef} allPros={ALL_PROS} />
        ) : activeId === "podcasts" ? (
          <PodcastsView />
        ) : activeId === "ocultismo" ? (
          <OcultismoPodcastsView />
        ) : activeId === "zona" ? (
          <LocalEventsView allPros={ALL_PROS} />
        ) : activeId === "materiales" ? (
          <MaterialesView allPros={ALL_PROS} />
        ) : activeCat ? (
          <CategoryView category={activeCat} allPros={ALL_PROS} />
        ) : (
          <AllView allPros={ALL_PROS} />
        )}
      </div>

      {/* CTA flotante inferior para mobile */}
      <div className="fixed bottom-16 left-0 right-0 z-30 px-4 pb-2 lg:hidden">
        <Link
          href="/auth/register"
          className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-purple-600 to-amber-600 py-3 text-sm font-bold text-white shadow-xl shadow-purple-600/40 transition hover:shadow-purple-600/60"
        >
          ✦ Regístrate gratis y reserva sin comisiones
        </Link>
      </div>
    </div>
  )
}

function AllView({ allPros }: { allPros: typeof DEMO_PROFESSIONALS }) {
  const topPodcasts = DEMO_PODCASTS.filter((p) => p.isTop && p.category !== "ocultismo").slice(0, 3)

  return (
    <div className="space-y-8">
      {/* Banner de conversión para nuevos visitantes */}
      <div className="relative overflow-hidden rounded-2xl border border-purple-500/30 bg-gradient-to-r from-purple-900/80 via-purple-800/60 to-amber-900/50 p-6 sm:p-8 shadow-xl shadow-purple-500/10">
        <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-amber-500/10 blur-3xl" />
        <div className="absolute -left-10 -bottom-10 h-32 w-32 rounded-full bg-purple-500/10 blur-3xl" />
        <style>{`
          .banner-btn-primary {
            background: linear-gradient(135deg, #7c3aed, #a855f7, #f59e0b);
            border: 1px solid rgba(168,85,247,0.4);
            box-shadow: 0 4px 14px rgba(124,58,237,0.35);
            transition: all 0.35s cubic-bezier(0.4,0,0.2,1);
          }
          .banner-btn-secondary {
            background: rgba(255,255,255,0.05);
            border: 1px solid rgba(255,255,255,0.15);
            box-shadow: 0 4px 14px rgba(0,0,0,0.25);
            transition: all 0.35s cubic-bezier(0.4,0,0.2,1);
          }
          .banner-btn-group:hover .banner-btn-primary {
            background: rgba(255,255,255,0.05);
            border-color: rgba(255,255,255,0.15);
            box-shadow: 0 4px 14px rgba(0,0,0,0.25);
          }
          .banner-btn-group .banner-btn-secondary:hover {
            background: linear-gradient(135deg, #7c3aed, #a855f7, #f59e0b);
            border-color: rgba(168,85,247,0.4);
            box-shadow: 0 0 30px rgba(124,58,237,0.45), 0 0 60px rgba(168,85,247,0.15);
            transform: scale(1.05);
          }
        `}</style>
        <div className="relative">
          <p className="text-xs font-semibold uppercase tracking-widest text-amber-400/80 mb-2">✦ Reserva directa con el profesional</p>
          <h2 className="text-2xl sm:text-3xl font-bold text-white leading-tight">
            Yoga, Reiki, Meditación, Tarot y más.
            <br />
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-purple-300 to-amber-300">Reserva al instante, sin comisiones.</span>
          </h2>
          <p className="mt-3 text-sm text-white/70 max-w-lg">Encuentra profesionales holísticos cerca de ti o en línea. Pago directo al profesional. Sin intermediarios.</p>
          <div className="banner-btn-group mt-5 flex flex-wrap gap-3">
            <Link
              href="/auth/register"
              className="banner-btn-primary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-bold text-white"
            >
              Regístrate gratis
              <span>→</span>
            </Link>
            <Link
              href="/auth/register?role=PROFESSIONAL"
              className="banner-btn-secondary inline-flex items-center gap-2 rounded-xl px-6 py-3 text-sm font-semibold text-white/80"
            >
              Soy profesional
            </Link>
          </div>
          <p className="mt-3 text-xs text-white/40">☀ Crea tu cuenta en 30 segundos. Sin tarjeta. Sin compromiso.</p>
        </div>
      </div>

      <FeaturedCarousel />
      <DailyPhrase />

      <SectionCard title="Top Podcasts Espirituales" icon="◈">
        {topPodcasts.map((pod) => (
          <a
            key={pod.id}
            href={pod.url || "#"}
            target={pod.url ? "_blank" : undefined}
            rel={pod.url ? "noopener noreferrer" : undefined}
            className="block"
          >
            <GlassCard>
              <div className="mb-2 flex items-center justify-between">
                <span className="rounded-full bg-amber-500/20 px-2 py-0.5 text-xs text-amber-300">
                  Top
                </span>
                <span className="text-xs text-white/60">
                  {pod.episodes} episodios
                </span>
              </div>
              <h3 className="font-semibold text-white">{pod.title}</h3>
              <p className="mt-1 text-sm text-white/70">por {pod.host}</p>
              <p className="mt-2 text-xs text-white/60">{pod.duration}</p>
              <p className="mt-1 line-clamp-2 text-sm text-purple-200/70">
                {pod.description}
              </p>
              {pod.url && (
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-purple-400 hover:text-purple-300">
                  Escuchar en Spotify →
                </span>
              )}
            </GlassCard>
          </a>
        ))}
      </SectionCard>

      {/* Groups */}
      {CATEGORY_GROUPS.map((group) => {
        const childrenCats = group.children
          .map((id) => CATEGORIES.find((c) => c.id === id))
          .filter((c): c is (typeof CATEGORIES)[0] => c !== undefined)
        return <GroupPreview key={group.id} group={group} categories={childrenCats} allPros={allPros} />
      })}

      {/* Standalone previews */}
      <section>
        <h2 className="mb-4 flex items-center gap-2 text-lg font-semibold text-white">
          <span>☥</span> Más secciones
        </h2>
        <div className="grid gap-4 sm:grid-cols-3">
          {["zona", "podcasts", "materiales"].map((catId) => {
            const cat = CATEGORIES.find((c) => c.id === catId)
            if (!cat) return null
            return (
              <Link key={catId} href={`/explore?c=${catId}`} scroll={false}>
                <div className="rounded-xl border border-white/10 bg-white/[0.04] p-5 backdrop-blur-xl transition hover:border-white/20 hover:bg-white/[0.07]">
                  <span className="text-2xl">{cat.icon}</span>
                  <h3 className="mt-2 font-semibold text-white">{cat.name}</h3>
                  <p className="mt-1 text-xs text-white/60">{cat.description}</p>
                </div>
              </Link>
            )
          })}
        </div>
      </section>
    </div>
  )
}

function GroupPreview({
  group,
  categories,
  allPros,
}: {
  group: CategoryGroup
  categories: (typeof CATEGORIES)[0][]
  allPros: typeof DEMO_PROFESSIONALS
}) {
  const pros = categories.flatMap((cat) =>
    allPros.filter((p) => p.category === cat.id).slice(0, 2)
  )

  return (
    <section>
      <div className="mb-4 flex items-center justify-between">
        <Link
          href={`/explore?g=${group.id}`}
          className="flex items-center gap-2 text-xl font-bold text-white hover:text-purple-200"
        >
          <span>{group.icon}</span> {group.name}
        </Link>
        <Link
          href={`/explore?g=${group.id}`}
          className="text-sm text-purple-400 hover:text-purple-300"
        >
          Ver todo &rarr;
        </Link>
      </div>

      <div className="mb-3 flex flex-wrap gap-2">
        {categories.map((cat) => (
          <Link
            key={cat.id}
            href={`/explore?c=${cat.id}`}
            className="rounded-full bg-white/5 px-3 py-1 text-xs text-white/70 transition hover:bg-white/10 hover:text-purple-200"
          >
            {cat.icon} {cat.name}
          </Link>
        ))}
      </div>

      {pros.length > 0 && (
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {pros.slice(0, 4).map((pro) => (
            <ProfessionalCard key={pro.id} pro={pro} />
          ))}
        </div>
      )}
    </section>
  )
}

function GroupView({ group, allPros }: { group: CategoryGroup; allPros: typeof DEMO_PROFESSIONALS }) {
  const childrenCats = group.children
    .map((id) => CATEGORIES.find((c) => c.id === id))
    .filter((c): c is (typeof CATEGORIES)[0] => c !== undefined)

  return (
    <div className="space-y-8">
      <div className={`relative mb-8 overflow-hidden rounded-2xl bg-gradient-to-r ${group.gradient} p-8`}>
        <div className="absolute right-4 top-4 text-6xl opacity-20">{group.icon}</div>
        <Link href="/explore" className="relative mb-4 inline-block text-sm text-white/70 hover:text-purple-200">
          &larr; Todas las categorías
        </Link>
        <h1 className="relative text-3xl font-bold text-white">
          {group.icon} {group.name}
        </h1>
        <p className="relative mt-2 text-white/70">{group.description}</p>
      </div>

      {childrenCats.map((cat) => {
        const pros = allPros.filter((p) => p.category === cat.id)
        return (
          <section key={cat.id}>
            <div className="mb-4 flex items-center justify-between">
              <h2 className="flex items-center gap-2 text-lg font-semibold text-white">
                <span>{cat.icon}</span> {cat.name}
              </h2>
              <Link href={`/explore?c=${cat.id}`} className="text-sm text-purple-400 hover:text-purple-300">
                Ver &rarr;
              </Link>
            </div>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {pros.length > 0 ? (
                pros.slice(0, 3).map((pro) => (
                  <ProfessionalCard key={pro.id} pro={pro} />
                ))
              ) : (
                <p className="col-span-full py-4 text-center text-sm text-white/50">
                  No hay profesionales en esta categoría todavía
                </p>
              )}
            </div>
          </section>
        )
      })}
    </div>
  )
}



function CategoryView({
  category,
  allPros,
}: {
  category: (typeof CATEGORIES)[0]
  allPros: typeof DEMO_PROFESSIONALS
}) {
  const pros = allPros.filter(
    (p) => p.category === category.id
  )

  return (
    <div>
      <div
        className={`relative mb-8 overflow-hidden rounded-2xl bg-gradient-to-r ${category.gradient} p-8`}
      >
        <div className="absolute right-4 top-4 text-6xl opacity-20">
          {category.icon}
        </div>
        <Link
          href="/explore"
          className="relative mb-4 inline-block text-sm text-white/70 hover:text-purple-200"
        >
          &larr; Todas las categorías
        </Link>
        <h1 className="relative text-3xl font-bold text-white">
          {category.icon} {category.name}
        </h1>
        <p className="relative mt-2 text-white/70">
          {category.description}
        </p>
        {"longDescription" in category && category.longDescription && (
          <p className="relative mt-3 max-w-2xl text-sm leading-relaxed text-white/60">
            {category.longDescription}
          </p>
        )}
      </div>

      <SectionCard title="Profesores" icon="♁">
        {pros.length > 0 ? (
          pros.map((pro) => (
            <ProfessionalCard key={pro.id} pro={pro} />
          ))
        ) : (
          <p className="col-span-full py-8 text-center text-sm text-white/50">
            No hay profesionales en esta categoría todavía
          </p>
        )}
      </SectionCard>
    </div>
  )
}

function PodcastsView() {
  const topPodcasts = DEMO_PODCASTS.filter((p) => p.isTop)
  const otherPodcasts = DEMO_PODCASTS.filter((p) => !p.isTop)

  return (
    <div className="space-y-8">
      <div className="mb-8">
        <Link
          href="/explore"
          className="mb-4 inline-block text-sm text-white/70 hover:text-purple-200"
        >
          &larr; Todas las categorías
        </Link>
        <h1 className="text-3xl font-bold text-white">
          ◈ Podcasts Espirituales
        </h1>
        <p className="mt-2 text-white/70">
          Los mejores podcasts sobre espiritualidad, yoga, meditación y crecimiento
          personal
        </p>
      </div>

      <SectionCard title="Top Podcasts" icon="☆">
        {topPodcasts.map((pod) => (
          <a
            key={pod.id}
            href={pod.url || "#"}
            target={pod.url ? "_blank" : undefined}
            rel={pod.url ? "noopener noreferrer" : undefined}
            className="block"
          >
            <GlassCard>
              <div className="mb-3 flex items-center justify-between">
                <span className="rounded-full bg-gradient-to-r from-amber-500 to-orange-500 px-2.5 py-0.5 text-xs font-semibold text-white">
                  Top Podcast
                </span>
                <span className="text-xs text-white/60">
                  {pod.episodes} ep.
                </span>
              </div>
              <h3 className="text-lg font-bold text-white">{pod.title}</h3>
              <p className="mt-1 text-sm text-white/70">
                por {pod.host} &middot; {pod.duration}
              </p>
              <p className="mt-3 line-clamp-2 text-sm text-purple-200/70">
                {pod.description}
              </p>
              <div className="mt-4 flex items-center gap-2">
                <span className="rounded-md bg-purple-500/20 px-2 py-0.5 text-xs text-purple-300">
                  {(() => {
                    const cat = CATEGORIES.find((c) => c.id === pod.category)
                    return cat ? `${cat.icon} ${cat.name}` : pod.category
                  })()}
                </span>
                {pod.url && (
                  <span className="text-xs font-medium text-purple-400">
                    Escuchar →
                  </span>
                )}
              </div>
            </GlassCard>
          </a>
        ))}
      </SectionCard>

      <SectionCard title="Más Podcasts Recomendados" icon="♪">
        {otherPodcasts.map((pod) => (
          <a
            key={pod.id}
            href={pod.url || "#"}
            target={pod.url ? "_blank" : undefined}
            rel={pod.url ? "noopener noreferrer" : undefined}
            className="block"
          >
            <GlassCard>
              <h3 className="font-semibold text-white">{pod.title}</h3>
              <p className="mt-1 text-sm text-white/70">
                por {pod.host} &middot; {pod.duration}
              </p>
              <p className="mt-2 line-clamp-2 text-sm text-purple-200/70">
                {pod.description}
              </p>
              <div className="mt-3 flex items-center gap-2">
                <span className="text-xs text-white/60">
                  {pod.episodes} episodios
                </span>
                {pod.url && (
                  <span className="text-xs font-medium text-purple-400">
                    Escuchar →
                  </span>
                )}
              </div>
            </GlassCard>
          </a>
        ))}
      </SectionCard>
    </div>
  )
}

function OcultismoPodcastsView() {
  const topOculto = DEMO_PODCASTS.filter(
    (p) => p.isTop && p.category === "ocultismo"
  )
  const otherOculto = DEMO_PODCASTS.filter(
    (p) => !p.isTop && p.category === "ocultismo"
  )

  return (
    <div className="space-y-8">
      <div className="mb-8">
        <Link
          href="/explore"
          className="mb-4 inline-block text-sm text-white/70 hover:text-purple-200"
        >
          &larr; Todas las categorías
        </Link>
        <h1 className="text-3xl font-bold text-white">
          ◐ Ocultismo
        </h1>
        <p className="mt-2 text-white/70">
          Podcasts sobre ocultismo, satanismo, demonología, brujería, grimorios y
          las tradiciones esotéricas de la sombra
        </p>
      </div>

      <SectionCard title="Podcasts Destacados" icon="☆">
        {topOculto.map((pod) => (
          <a
            key={pod.id}
            href={pod.url || "#"}
            target={pod.url ? "_blank" : undefined}
            rel={pod.url ? "noopener noreferrer" : undefined}
            className="block"
          >
            <GlassCard>
              <div className="mb-3 flex items-center justify-between">
                <span className="rounded-full bg-gradient-to-r from-gray-700 to-zinc-700 px-2.5 py-0.5 text-xs font-semibold text-gray-200">
                  Top Ocultismo
                </span>
                <span className="text-xs text-white/60">
                  {pod.episodes} ep.
                </span>
              </div>
              <h3 className="text-lg font-bold text-white">{pod.title}</h3>
              <p className="mt-1 text-sm text-white/70">
                por {pod.host} &middot; {pod.duration}
              </p>
              <p className="mt-3 line-clamp-2 text-sm text-purple-200/70">
                {pod.description}
              </p>
              {pod.url && (
                <span className="mt-3 inline-flex items-center gap-1 text-xs font-medium text-purple-400 hover:text-purple-300">
                  Escuchar →
                </span>
              )}
            </GlassCard>
          </a>
        ))}
      </SectionCard>

      <SectionCard title="Más Podcasts Recomendados" icon="♪">
        {otherOculto.map((pod) => (
          <a
            key={pod.id}
            href={pod.url || "#"}
            target={pod.url ? "_blank" : undefined}
            rel={pod.url ? "noopener noreferrer" : undefined}
            className="block"
          >
            <GlassCard>
              <h3 className="font-semibold text-white">{pod.title}</h3>
              <p className="mt-1 text-sm text-white/70">
                por {pod.host} &middot; {pod.duration}
              </p>
              <p className="mt-2 line-clamp-2 text-sm text-purple-200/70">
                {pod.description}
              </p>
              <div className="mt-3 flex items-center gap-2">
                <span className="text-xs text-white/60">
                  {pod.episodes} episodios
                </span>
                {pod.url && (
                  <span className="text-xs font-medium text-purple-400">
                    Escuchar →
                  </span>
                )}
              </div>
            </GlassCard>
          </a>
        ))}
      </SectionCard>
    </div>
  )
}



function LocalEventsView({ allPros }: { allPros: typeof DEMO_PROFESSIONALS }) {
  const localEvents = DEMO_EVENTS.filter((e) => e.category === "zona")
  const cities = [...new Set(allPros.map((p) => p.city).filter(Boolean))].sort()

  const eventTypeIcon: Record<string, string> = {
    feria: "🏪",
    mercado: "🛍️",
    circulo: "🔄",
    encuentro: "🤝",
    charla: "🎤",
    taller: "🔧",
    retiro: "🌄",
    ceremonia: "🌙",
    formacion: "📜",
  }

  const thisWeek = localEvents.filter((e) =>
    e.date.toLowerCase().includes("mayo")
  )
  const thisMonth = localEvents.filter(
    (e) => !thisWeek.includes(e)
  )

  return (
    <div className="space-y-8">
      <div className="mb-8">
        <Link
          href="/explore"
          className="mb-4 inline-block text-sm text-white/70 hover:text-purple-200"
        >
          &larr; Todas las categorías
        </Link>
        <h1 className="text-3xl font-bold text-white">
          ⊙ En tu Zona
        </h1>
        <p className="mt-2 text-white/70">
          Ferias holísticas, mercados esotéricos, charlas, círculos y encuentros
          espirituales. Además, descubre los profesionales de la app que están
          cerca de ti.
        </p>
      </div>

      {/* Mini map */}
      <div className="overflow-hidden rounded-2xl border border-white/10 bg-white/[0.02]">
        <MapComponent
          items={[
            ...allPros.filter((p) => p.city && p.city !== "Online").map((p) => ({
              id: p.id,
              name: p.name,
              subtitle: p.title,
              city: p.city,
              href: `/professionals/${p.id}`,
              type: "professional" as const,
            })),
            ...localEvents
              .filter((e) => e.city)
              .map((e) => ({
                id: e.id,
                name: e.title,
                subtitle: e.organizer,
                city: e.city!,
                type: "event" as const,
              })),
          ]}
          className="h-[300px] sm:h-[400px]"
          zoom={5}
        />
      </div>

      <SectionCard title="Esta Semana" icon="◇">
        {thisWeek.length > 0 ? (
          thisWeek.map((ev) => (
            <GlassCard key={ev.id}>
              <div className="mb-2 flex items-center justify-between">
                <span className="rounded-md bg-green-500/20 px-2 py-0.5 text-xs text-green-300">
                  {eventTypeIcon[ev.type] || "📌"}{" "}
                  {ev.type.charAt(0).toUpperCase() + ev.type.slice(1)}
                </span>
                <span
                  className={`text-xs font-medium ${ev.price === 0 ? "text-green-400" : "text-amber-300"}`}
                >
                  {ev.price === 0 ? "Gratuito" : `${ev.price / 100} €`}
                </span>
              </div>
              <h3 className="font-semibold text-white">{ev.title}</h3>
              <p className="mt-1 text-xs text-white/70">
                por {ev.organizer}
              </p>
              <div className="mt-2 flex items-center gap-3 text-xs text-white/60">
                <span>📅 {ev.date}</span>
                <span>📍 {ev.location}</span>
              </div>
              <p className="mt-2 line-clamp-2 text-sm text-purple-200/70">
                {ev.description}
              </p>
            </GlassCard>
          ))
        ) : (
          <GlassCard>
            <p className="text-center text-sm text-white/50">
              No hay eventos programados para esta semana
            </p>
          </GlassCard>
        )}
      </SectionCard>

      <SectionCard title="Este Mes" icon="◇">
        {thisMonth.map((ev) => (
          <GlassCard key={ev.id}>
            <div className="mb-2 flex items-center justify-between">
              <span className="rounded-md bg-green-500/20 px-2 py-0.5 text-xs text-green-300">
                {eventTypeIcon[ev.type] || "📌"}{" "}
                {ev.type.charAt(0).toUpperCase() + ev.type.slice(1)}
              </span>
              <span
                className={`text-xs font-medium ${ev.price === 0 ? "text-green-400" : "text-amber-300"}`}
              >
                {ev.price === 0 ? "Gratuito" : `${ev.price / 100} €`}
              </span>
            </div>
            <h3 className="font-semibold text-white">{ev.title}</h3>
            <p className="mt-1 text-xs text-white/70">
              por {ev.organizer}
            </p>
            <div className="mt-2 flex items-center gap-3 text-xs text-white/60">
              <span>📅 {ev.date}</span>
              <span>📍 {ev.location}</span>
            </div>
            <p className="mt-2 line-clamp-2 text-sm text-purple-200/70">
              {ev.description}
            </p>
          </GlassCard>
        ))}
      </SectionCard>

      <SectionCard title="Profesionales Cerca de Ti" icon="⊙">
        {cities.slice(0, 6).map((city) => {
          const prosInCity = allPros.filter(
            (p) => p.city === city
          ).slice(0, 3)
          if (prosInCity.length === 0) return null
          return (
            <div key={city}>
              <h4 className="mb-3 flex items-center gap-2 text-sm font-semibold text-purple-200">
                📍 {city}
              </h4>
              <div className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                {prosInCity.map((pro) => (
                  <Link
                    key={pro.id}
                    href={`/professionals/${pro.id}`}
                    className="rounded-xl border border-white/10 bg-white/[0.04] p-4 backdrop-blur-xl transition hover:border-white/20 hover:bg-white/[0.07]"
                  >
                    <div className="flex items-center gap-3">
                      <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-purple-500 to-amber-500 text-sm font-bold text-white">
                        {pro.name[0]}
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-sm font-semibold text-white">
                          {pro.name}
                        </p>
                        <p className="truncate text-xs text-white/70">
                          {pro.title}
                        </p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            </div>
          )
        })}
      </SectionCard>
    </div>
  )
}

function MaterialesView({ allPros }: { allPros: typeof DEMO_PROFESSIONALS }) {
  const sellers = allPros.filter(
    (p) => p.category === "materiales"
  )

  function typeIcon(specialty: string) {
    const lower = specialty.toLowerCase()
    if (lower.includes("cuenco") || lower.includes("sonido") || lower.includes("gong"))
      return "🔔"
    if (lower.includes("cristal") || lower.includes("piedra") || lower.includes("mineral") || lower.includes("gemo"))
      return "💎"
    if (lower.includes("incienso") || lower.includes("vela") || lower.includes("sahumerio") || lower.includes("aceite"))
      return "🕯️"
    if (lower.includes("mandala") || lower.includes("arte") || lower.includes("yantra"))
      return "🎨"
    if (lower.includes("hierba") || lower.includes("herbolaria") || lower.includes("resina") || lower.includes("botánica"))
      return "🌿"
    if (lower.includes("libro") || lower.includes("librería") || lower.includes("libreria"))
      return "📚"
    return "✨"
  }

  return (
    <div className="space-y-8">
      <div className="mb-8">
        <Link
          href="/explore"
          className="mb-4 inline-block text-sm text-white/70 hover:text-purple-200"
        >
          &larr; Todas las categorías
        </Link>
        <h1 className="text-3xl font-bold text-white">
          ◆ Materiales Espirituales
        </h1>
        <p className="mt-2 text-white/70">
          Cristales, cuencos, inciensos, velas, libros, herbolaria y todo lo
          necesario para tu práctica y tu altar espiritual
        </p>
      </div>

      <SectionCard title="Tiendas y Artesanos" icon="⊞">
        {sellers.map((pro) => {
          const firstSpecialty = pro.specialties[0] || ""
          const icon = typeIcon(firstSpecialty)
          return (
            <GlassCard key={pro.id}>
              <div className="flex items-start gap-3">
                <div className="flex h-14 w-14 flex-shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-yellow-500/30 to-amber-500/10 text-2xl shadow-lg">
                  {icon}
                </div>
                <div className="min-w-0 flex-1">
                  <h3 className="font-semibold text-white">{pro.name}</h3>
                  <p className="text-sm text-purple-300/80">{pro.title}</p>
                  <p className="mt-1 text-xs text-white/60">{pro.city}</p>
                </div>
              </div>
              <p className="mt-3 line-clamp-2 text-sm text-purple-200/70">
                {pro.bio}
              </p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {pro.specialties.slice(0, 4).map((s) => (
                  <span
                    key={s}
                    className="rounded-full bg-yellow-500/15 px-2.5 py-0.5 text-xs text-yellow-300"
                  >
                    {typeIcon(s)} {s}
                  </span>
                ))}
              </div>
            </GlassCard>
          )
        })}
      </SectionCard>
    </div>
  )
}
