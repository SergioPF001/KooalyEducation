const founderPhoto = 'https://www.glideapps.com/_next/image?url=%2Fimages%2Fcustomers%2Fweb-blocks%2Fconstantin-thierry.jpg&w=96&q=75'

export default function FounderQuote() {
  return (
    <section className="founder-quote" aria-label="Mensaje de nuestro CEO">
      <figure>
        <blockquote>
          <p>“Un gran colegio no se mide por las herramientas que usa, sino por el tiempo que dedica a sus alumnos. Creamos Kooaly para devolverle ese tiempo a cada director.”</p>
        </blockquote>
        <figcaption>
          <img src={founderPhoto} alt="" width={52} height={52} loading="lazy" />
          <strong>Sergio Piñas</strong>
          <span>CEO Kooaly</span>
        </figcaption>
      </figure>
    </section>
  )
}
