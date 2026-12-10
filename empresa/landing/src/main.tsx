import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import './hero-showcase.css'
import './hero-product-captures.css'
import './school-logo-marquee.css'
import './workflow-film.css'
import './reasons-carousel.css'
import './pricing-plans.css'
import './founder-quote.css'
import './frequent-questions.css'
import './contact-showcase.css'
import './site-footer.css'
import './portales-page.css'
import './rainbow-button.css'
import './whatsapp-button.css'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
