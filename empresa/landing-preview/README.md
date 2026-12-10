# Capturas del producto para la landing

Estas páginas importan los componentes originales de `colegios/apps/portal-alumnos` y
`colegios/mobile/src`. Solo sustituyen los datos por una cuenta ficticia. No inician sesión
ni leen la base de datos. No forman parte de la landing publicada.

Desde la raíz, iniciar cada servidor por separado:

```powershell
node node_modules/vite/bin/vite.js --config empresa/landing-preview/vite.web.config.mjs
node node_modules/vite/bin/vite.js --config empresa/landing-preview/vite.mobile.config.mjs
```

- Web: `http://127.0.0.1:5188/web.html?vista=cursos`, a **1600 × 900**.
- Móvil: `http://127.0.0.1:5189/mobile.html?vista=cursos`, a **393 × 766**.
- Repetir con `vista=notas`, `vista=horario` y `vista=perfil`.
- Guardar la captura completa (`fullPage: true`, para evitar el recorte del visor) en `empresa/landing/public/hero-capturas`, como
  `web-cursos.jpg`, `mobile-cursos.jpg`, etc., una vez cargadas las fuentes e imágenes.

La vista móvil usa React Native Web y la barra Android del producto. Los adaptadores
solo cubren funciones nativas no ejecutables en el navegador (teclado, permisos,
selectores nativos, imágenes y degradados); no sustituyen los componentes visuales
de las pantallas. La barra Liquid Glass de iOS requiere capturas de un dispositivo
iOS si se quiere representar específicamente esa plataforma.

Tras cambiar el producto, regenerar las capturas correspondientes. `HeroShowcase`
las presenta sin filtros ni deformaciones, dentro de los marcos originales.
