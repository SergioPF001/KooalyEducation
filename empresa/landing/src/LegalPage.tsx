import { useEffect } from 'react'
import { ArrowUpRight, FileClock } from 'lucide-react'
import { contactEmail } from './contact'
import { LEGAL_DATE, privacy, terms, type LegalKind } from './legal-content'
import './legal-page.css'

export default function LegalPage({ kind }: { kind: LegalKind }) {
  const isPrivacy = kind === 'privacy'
  const title = isPrivacy ? 'Política de privacidad de datos' : 'Términos y condiciones'
  const sections = isPrivacy ? privacy : terms

  useEffect(() => {
    const previousTitle = document.title
    document.title = `${title} | KooalyEdu`
    const existing = document.querySelector<HTMLMetaElement>('meta[name="robots"]')
    const robots = existing ?? document.createElement('meta')
    const previousRobots = robots.content
    robots.name = 'robots'
    robots.content = 'noindex, nofollow'
    if (!existing) document.head.appendChild(robots)
    return () => {
      document.title = previousTitle
      if (existing) existing.content = previousRobots
      else robots.remove()
    }
  }, [title])

  return <main className="legal-page">
    <header className="legal-hero">
      <p className="legal-eyebrow">KooalyEdu · Centro legal</p>
      <h1>{title}</h1>
      <p className="legal-description">{isPrivacy
        ? 'Conoce qué información se utiliza, para qué se necesita y cómo puedes ejercer tus derechos.'
        : 'Información clara para las instituciones que contratan Kooaly y para las personas que utilizan sus portales.'}</p>
      <p className="legal-version">Versión para revisión · {LEGAL_DATE} · Perú</p>
      <nav className="legal-tabs" aria-label="Documentos legales">
        <a href="/terminos-y-condiciones" aria-current={!isPrivacy ? 'page' : undefined}>Términos y condiciones</a>
        <a href="/politica-de-privacidad" aria-current={isPrivacy ? 'page' : undefined}>Política de privacidad</a>
      </nav>
    </header>
    <div className="legal-review-note" role="note">
      <FileClock size={22} strokeWidth={1.6} aria-hidden="true" />
      <p><strong>Documento en revisión.</strong> El RUC y domicilio legal de KooalyEdu aún no están definidos. La identificación del proveedor y las condiciones operativas pendientes deben completarse antes de publicar esta versión como definitiva.</p>
    </div>
    <div className="legal-layout">
      <aside className="legal-index">
        <nav aria-label="Índice del documento">
          <p>En esta página</p>
          <ol>{sections.map((section, index) => <li key={section.id}><a href={`#${section.id}`}><span aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>{section.title}</a></li>)}</ol>
        </nav>
      </aside>
      <article className="legal-article" aria-label={title}>
        {sections.map((section, index) => <section key={section.id} id={section.id} className="legal-section" aria-labelledby={`${section.id}-title`}>
          <span className="legal-section-number" aria-hidden="true">{String(index + 1).padStart(2, '0')}</span>
          <h2 id={`${section.id}-title`}>{section.title}</h2>
          <div className="legal-body">{section.body}</div>
        </section>)}
        <div className="legal-contact">
          <h2>Conversemos con claridad.</h2>
          <p>Para consultas sobre el servicio o la protección de tus datos, escríbenos por nuestro canal de atención.</p>
          <a href={`mailto:${contactEmail}`}>{contactEmail}<ArrowUpRight size={18} aria-hidden="true" /></a>
        </div>
      </article>
    </div>
  </main>
}
