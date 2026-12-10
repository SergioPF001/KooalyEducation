const schoolLogos = Array.from({ length: 10 }, (_, index) =>
  `/colegios/colegio-${String(index + 1).padStart(2, '0')}.webp`,
)

export default function SchoolLogoMarquee() {
  return <div className="school-logo-marquee" aria-label="Más de 100 colegios confían en nosotros">
    <div className="school-logo-marquee-viewport" aria-hidden="true">
      <div className="school-logo-marquee-track">
        {[0, 1].map(copy => <div className="school-logo-marquee-group" key={copy}>
          {schoolLogos.map((src, index) => <div className="school-logo-marquee-item" key={`${copy}-${src}`}>
            <img src={src} alt="" width={180} height={72} loading="eager" decoding="async" className={index === 0 || index === 9 ? 'school-logo-wide' : ''}/>
          </div>)}
        </div>)}
      </div>
    </div>
    <p className="school-logo-marquee-caption">Más de 100 colegios confían en nosotros</p>
  </div>
}
