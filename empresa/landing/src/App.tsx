import LegalPage from './LegalPage'
import { useEffect, useRef, useState } from 'react'
import { ChevronDown, ChevronRight, Equal, Minus, ShoppingCart } from 'lucide-react'
import { FaFacebookF, FaInstagram, FaLinkedin, FaTiktok, FaXTwitter, FaYoutube } from 'react-icons/fa6'
import HeroShowcase from './HeroShowcase'
import SchoolLogoMarquee from './SchoolLogoMarquee'
import WorkflowFilm from './WorkflowFilm'
import ReasonsCarousel from './ReasonsCarousel'
import PricingPlans from './PricingPlans'
import FounderQuote from './FounderQuote'
import FrequentQuestions from './FrequentQuestions'
import HeroChatPrompt from './HeroChatPrompt'
import { DiaTextReveal } from './DiaTextReveal'
import ContactShowcase from './ContactShowcase'
import PortalesPage from './PortalesPage'
import CarritoPage from './CarritoPage'
import { useCarrito } from './carrito'
import WhatsappButton from './WhatsappButton'
import { contactEmail, whatsappHref } from './contact'
import { aplicarSeo } from './seo'

const MARCA_KOOALY_NEGRA = new URL('../../../colegios/packages/api/assets/kooaly-sidebar-horizontal-negro.png', import.meta.url).href
const MARCA_KOOALY_BLANCA = new URL('../../../colegios/packages/api/assets/kooaly-sidebar-horizontal-blanco.png', import.meta.url).href

const currentPath = window.location.pathname.replace(/\/+$/, '') || '/'
aplicarSeo(currentPath)
const isPortalesPage = currentPath === '/portales'
const isCarritoPage = currentPath === '/carrito'
const legalKind = currentPath === '/terminos-y-condiciones' ? 'terms' : currentPath === '/politica-de-privacidad' ? 'privacy' : null
const pageHref = (href: string) => currentPath !== '/' && href.startsWith('#') ? `/${href}` : href
const hostname = window.location.hostname || 'localhost'
// Cada colegio tiene sus portales en su propio dominio: sin uno configurado, la página que los presenta.
const acceso = import.meta.env.VITE_ACCESO_URL || (import.meta.env.DEV ? `${window.location.protocol}//${hostname}:5176/login` : '/portales')
const portals = { alumno: acceso, apoderado: acceso, docente: acceso, admin: acceso }
// «Ingresar» lleva al panel de la empresa: clientes y equipo de Kooaly, no los portales de un colegio.
const ingreso = `${import.meta.env.VITE_EMPRESA_URL || `${window.location.protocol}//${hostname}:5178`}/ingresar`
const contactLink = whatsappHref()
const socialLinks = [
  { name: 'Instagram', icon: FaInstagram, href: import.meta.env.VITE_INSTAGRAM_URL },
  { name: 'LinkedIn', icon: FaLinkedin, href: import.meta.env.VITE_LINKEDIN_URL },
  { name: 'TikTok', icon: FaTiktok, href: import.meta.env.VITE_TIKTOK_URL },
  { name: 'X', icon: FaXTwitter, href: import.meta.env.VITE_X_URL },
  { name: 'YouTube', icon: FaYoutube, href: import.meta.env.VITE_YOUTUBE_URL },
  { name: 'Facebook', icon: FaFacebookF, href: import.meta.env.VITE_FACEBOOK_URL },
]
const appStoreUrl = import.meta.env.VITE_APP_STORE_URL
const googlePlayUrl = import.meta.env.VITE_GOOGLE_PLAY_URL

const roles = [
  { title: 'Estudiantes', href: portals.alumno },
  { title: 'Docentes', href: portals.docente },
  { title: 'Familias', href: portals.apoderado },
  { title: 'Instituciones', href: portals.admin },
]

// «Portales» lleva a una página aparte que mostrará cada portal.
const navItems = [
  { label: 'Inicio', href: '#inicio' },
  { label: 'Planes', href: '#planes' },
  { label: 'Beneficios', href: '#beneficios' },
  { label: 'Preguntas', href: '#preguntas' },
  { label: 'Portales', href: '/portales' },
]

const linkTarget = (href: string) => href.startsWith('http') ? { target: '_blank', rel: 'noopener noreferrer' } : {}

type FooterLink = { label: string; href?: string; badge?: string }

const footerColumns: { title: string; links: FooterLink[] }[] = [
  {
    title: 'Plataforma',
    links: [
      { label: 'Cómo funciona', href: '#como-funciona' },
      { label: 'Beneficios', href: '#beneficios' },
      { label: 'Planes y precios', href: '#planes' },
      { label: 'Preguntas frecuentes', href: '#preguntas' },
      { label: 'Carrito de compras', href: '/carrito' },
    ],
  },
  {
    title: 'Funciones',
    links: [
      { label: 'Cursos y tareas' },
      { label: 'Evaluaciones y notas' },
      { label: 'Horarios y asistencia' },
      { label: 'Mensajería' },
      { label: 'Pagos en línea' },
      { label: 'Asistente Nexa' },
    ],
  },
  { title: 'Portales', links: roles.map(role => ({ label: role.title, href: role.href })) },
  {
    title: 'App móvil',
    links: [
      { label: 'App Store', href: appStoreUrl, badge: appStoreUrl ? undefined : 'Pronto' },
      { label: 'Google Play', href: googlePlayUrl, badge: googlePlayUrl ? undefined : 'Pronto' },
    ],
  },
  {
    title: 'Contacto',
    links: [
      { label: 'Contáctanos', href: '#contacto' },
      { label: 'Soporte', href: `mailto:${contactEmail}` },
      { label: '+51 955 248 473', href: 'tel:+51955248473' },
    ],
  },
]

function SiteFooter() {
  return <footer className="site-footer">
    <div className="site-footer-inner">
      <div className="site-footer-columns">
        {footerColumns.map(column => <div className="site-footer-column" key={column.title}>
          <h2>{column.title}</h2>
          <ul>
            {column.links.map(link => <li key={link.label}>
              {link.href ? <a href={pageHref(link.href)} {...linkTarget(link.href)}>{link.label}</a> : <span>{link.label}</span>}
              {link.badge && <span className="site-footer-badge">{link.badge}</span>}
            </li>)}
          </ul>
        </div>)}
      </div>
      <nav className="site-footer-legal" aria-label="Información legal">
        <a href="/terminos-y-condiciones">Términos y condiciones</a>
        <a href="/politica-de-privacidad">Política de privacidad de datos</a>
      </nav>
      <div className="site-footer-platforms">
        <span className="sr-only">Disponible en:</span>
        <span>Web</span>
        <span>Android</span>
        <span>iOS</span>
      </div>
      <div className="site-footer-bottom">
        <a className="site-footer-brand" href={pageHref('#inicio')}>
          <img src="/kooaly-logo-negro.png" alt="Kooaly" />
          <span>Reúne a toda tu comunidad educativa en un solo lugar.</span>
        </a>
        <div className="site-footer-end">
          <p>© {new Date().getFullYear()} Kooaly · Perú</p>
          <div className="site-footer-social" aria-label="Redes sociales">
            {socialLinks.map(({ name, icon: Icon, href }) => href
              ? <a key={name} href={href} target="_blank" rel="noopener noreferrer" aria-label={`Kooaly en ${name}`}><Icon aria-hidden="true" /></a>
              : <span key={name} role="img" aria-label={name}><Icon aria-hidden="true" /></span>)}
          </div>
        </div>
      </div>
    </div>
  </footer>
}

function SiteHeader() {
  const [isScrolled, setIsScrolled] = useState(false)
  const [brandOpen, setBrandOpen] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)
  const header = useRef<HTMLElement>(null)
  const pointer = useRef('')
  const enCarrito = useCarrito() ? 1 : 0

  useEffect(() => {
    const updateScroll = () => setIsScrolled(window.scrollY > 36)
    updateScroll()
    window.addEventListener('scroll', updateScroll, { passive: true })
    return () => window.removeEventListener('scroll', updateScroll)
  }, [])

  useEffect(() => {
    if (!mobileOpen && !brandOpen) return
    const close = () => { setMobileOpen(false); setBrandOpen(false) }
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== 'Escape') return
      header.current?.querySelector<HTMLElement>('[aria-expanded="true"]')?.focus()
      close()
    }
    const closeOutside = (event: PointerEvent) => {
      if (!header.current?.contains(event.target as Node)) close()
    }
    document.addEventListener('keydown', closeOnEscape)
    document.addEventListener('pointerdown', closeOutside)
    return () => {
      document.removeEventListener('keydown', closeOnEscape)
      document.removeEventListener('pointerdown', closeOutside)
    }
  }, [mobileOpen, brandOpen])

  function closeAll() {
    setMobileOpen(false)
    setBrandOpen(false)
  }
  const closeOnHover = (event: React.PointerEvent) => { if (event.pointerType === 'mouse') setBrandOpen(false) }

  return <header
    className={`site-nav${isScrolled ? ' is-scrolled' : ''}${mobileOpen ? ' is-mobile-open' : ''}`}
    ref={header}
    onPointerLeave={closeOnHover}
    onBlur={event => { if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget)) setBrandOpen(false) }}
  >
    <div className="nav-bar">
      <div className="nav-brand-wrap" onPointerLeave={event => { if (event.pointerType === 'mouse') setBrandOpen(false) }}>
        <button className="nav-brand" type="button" aria-label="Explorar Kooaly" aria-expanded={brandOpen} aria-controls="nav-brand-panel" onPointerEnter={event => { if (event.pointerType === 'mouse') setBrandOpen(true) }} onPointerDown={event => { pointer.current = event.pointerType }} onClick={() => { setBrandOpen(pointer.current === 'mouse' ? true : !brandOpen); pointer.current = '' }}>
          <img src={MARCA_KOOALY_NEGRA} alt="Kooaly Educación" />
          <ChevronDown size={14} strokeWidth={1.75} aria-hidden="true" />
        </button>
        <div className={`nav-brand-panel${brandOpen ? ' is-open' : ''}`} id="nav-brand-panel" inert={!brandOpen}>
          <a className="nav-brand-card is-selected" href={pageHref('#inicio')} onClick={closeAll}>
            <span className="nav-brand-selected">Actual</span>
            <img src={MARCA_KOOALY_BLANCA} alt="" />
            <span>Una comunidad educativa conectada.</span>
          </a>
          <a className="nav-brand-card" href={pageHref('#accesos')} onClick={closeAll}>
            <span className="nav-brand-card-top">Explorar</span>
            <img src={MARCA_KOOALY_NEGRA} alt="" />
            <span>Encuentra tu portal y empieza a aprender.</span>
          </a>
        </div>
      </div>
      <nav className="nav-links" aria-label="Navegación principal">
        <ul>
          {navItems.map(item => <li key={item.label}>
            <a className="nav-link" href={pageHref(item.href)} aria-current={isPortalesPage && item.href === '/portales' ? 'page' : undefined} onPointerEnter={closeOnHover} onClick={closeAll}>{item.label}</a>
          </li>)}
        </ul>
      </nav>
      <div className="nav-actions" onPointerEnter={closeOnHover}>
        <a className="nav-link nav-login" href={ingreso} onClick={closeAll}>Ingresar</a>
        <a className="nav-contact rainbow-button rainbow-button-outline" href={contactLink} target="_blank" rel="noopener noreferrer" onClick={closeAll}>Contáctanos</a>
        <a className="nav-cta" href="/portales" onClick={closeAll}>Conoce Kooaly</a>
        <a className="nav-cart" href="/carrito" aria-current={isCarritoPage ? 'page' : undefined} aria-label={enCarrito ? 'Carrito de compras: 1 plan' : 'Carrito de compras, vacío'} onClick={closeAll}>
          <ShoppingCart size={21} strokeWidth={2} aria-hidden="true" />
          {enCarrito > 0 && <span aria-hidden="true">{enCarrito}</span>}
        </a>
        <button
          className="nav-burger"
          type="button"
          onClick={() => setMobileOpen(!mobileOpen)}
          aria-label={mobileOpen ? 'Cerrar menú' : 'Abrir menú'}
          aria-expanded={mobileOpen}
          aria-controls="nav-mobile"
        >{mobileOpen ? <Minus size={24} strokeWidth={2} /> : <Equal size={24} strokeWidth={2} />}</button>
      </div>
    </div>

    <div className="nav-mobile" id="nav-mobile" inert={!mobileOpen}>
      <div className="nav-mobile-content">
        <ul className="nav-mobile-list">
          {navItems.map(item => <li key={item.label}>
            <a className="nav-mobile-link" href={pageHref(item.href)} onClick={closeAll}>{item.label}<ChevronRight size={20} strokeWidth={2} aria-hidden="true" /></a>
          </li>)}
          <li><a className="nav-mobile-link" href={ingreso} onClick={closeAll}>Ingresar<ChevronRight size={20} strokeWidth={2} aria-hidden="true" /></a></li>
        </ul>
        <a className="nav-mobile-cta rainbow-button" href={contactLink} target="_blank" rel="noopener noreferrer" onClick={closeAll}>Contáctanos</a>
      </div>
    </div>
  </header>
}

function App() {
  return <>
    <SiteHeader />

    {legalKind ? <LegalPage kind={legalKind} /> : isCarritoPage ? <CarritoPage /> : isPortalesPage ? <PortalesPage /> : <main>
      <section className="sky-hero" id="inicio">
        <div className="container sky-hero-content">
          <div className="sky-hero-intro">
            <span className="sky-hero-eyebrow">
              <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M9.5 6.5Q10.6 13.4 17.5 14.5Q10.6 15.6 9.5 22.5Q8.4 15.6 1.5 14.5Q8.4 13.4 9.5 6.5Z"/><path d="M18.5 1.5Q19 5.5 23 6Q19 6.5 18.5 10.5Q18 6.5 14 6Q18 5.5 18.5 1.5Z"/></svg>
              <span>Nexa IA - Asistente de IA del portal</span>
              <em>Nuevo</em>
            </span>
            <h1><DiaTextReveal className="sky-hero-titulo" colorTexto="#0b0d12" lineas={['Transforma tu colegio con Kooaly.', 'Conecta a todos en un solo lugar.']} /></h1>
            <p>Kooaly reúne cursos, tareas, notas y mensajes en una sola plataforma web y móvil. Simplifica la gestión de tu colegio y acerca a estudiantes, docentes y familias cada día.</p>
            <HeroChatPrompt />
          </div>
          <HeroShowcase />
        </div>
        <SchoolLogoMarquee />
      </section>

      <WorkflowFilm />

      <ReasonsCarousel />

      <PricingPlans />

      <FounderQuote />

      <FrequentQuestions />

      <ContactShowcase />

    </main>}

    <SiteFooter />

    <WhatsappButton />
  </>
}

export default App
