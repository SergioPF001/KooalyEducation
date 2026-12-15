import PortalesQuestions from './PortalesQuestions'
import PortalAdminCarousel from './PortalAdminCarousel'
import PortalPadresCarousel from './PortalPadresCarousel'
import PortalDocentesCarousel from './PortalDocentesCarousel'
import PortalAlumnosCarousel from './PortalAlumnosCarousel'
import PortalesHighlights from './PortalesHighlights'
import HeroChatPrompt from './HeroChatPrompt'
import SchoolLogoMarquee from './SchoolLogoMarquee'
import PortalesFeatures from './PortalesFeatures'

function AdminPortalPreview() {
  return <div className="portals-device" role="img" aria-label="Vista del portal administrativo oficial de Kooaly">
    <img className="portals-device-photo" src="/portales-tablet.png" alt="" aria-hidden="true" />
    <div className="portals-admin-screen" aria-hidden="true">
      <div className="portals-admin-capture">
        <img className="portals-admin-capture-image" src="/portales-admin-oficial.png?v=20261213-logo-completo" alt="" />
      </div>
    </div>
  </div>
}

export default function PortalesPage() {
  return <main className="portals-page">
    <section className="portals-hero" aria-labelledby="portals-title">
      <div className="portals-hero-copy">
        <p className="portals-hero-kicker">Portales Kooaly</p>
        <h1 id="portals-title">Conoce los portales de tu colegio.</h1>
        <p className="portals-hero-description">Administración, docentes, estudiantes y familias tienen su propio espacio para aprender, organizarse y estar siempre conectados.</p>
        <HeroChatPrompt
          id="portals-hero-message"
          label="¿Qué portal te gustaría conocer?"
          promptText="Quiero conocer los portales de Kooaly..."
          buttonText="Consultar"
        />
      </div>
      <AdminPortalPreview />
    </section>
    <SchoolLogoMarquee />
    <PortalesFeatures />
    <PortalesHighlights />
    <PortalAlumnosCarousel />
    <PortalDocentesCarousel />
    <PortalPadresCarousel />
    <PortalAdminCarousel />
    <PortalesQuestions />
  </main>
}
