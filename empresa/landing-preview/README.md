# Capturas del producto para la landing

Estas páginas importan los componentes originales de los cuatro portales web y
`colegios/mobile/src`. Solo sustituyen los datos por cuentas ficticias. No inician sesión
ni leen la base de datos. No forman parte de la landing publicada.

Desde la raíz, iniciar cada servidor por separado:

```powershell
node node_modules/vite/bin/vite.js --config empresa/landing-preview/vite.web.config.mjs
node node_modules/vite/bin/vite.js --config empresa/landing-preview/vite.mobile.config.mjs
node node_modules/vite/bin/vite.js --config empresa/landing-preview/vite.teacher.config.mjs
node node_modules/vite/bin/vite.js --config empresa/landing-preview/vite.parent.config.mjs
node node_modules/vite/bin/vite.js --config empresa/landing-preview/vite.admin.config.mjs
```

Luego regenerar las ocho capturas con Edge instalado:

```powershell
node empresa/landing-preview/capturar.mjs
```

El script fija el viewport real en **1600 × 900** para web y **393 × 766** para móvil,
espera a que carguen los componentes y las fuentes, y guarda los PNG sin pérdida en
`empresa/landing/public/hero-capturas` (`web-cursos.png`, `mobile-cursos.png`, etc.).

La vista móvil usa React Native Web y la barra Android del producto. Los adaptadores
solo cubren funciones nativas no ejecutables en el navegador (teclado, permisos,
selectores nativos, imágenes y degradados); no sustituyen los componentes visuales
de las pantallas. La barra Liquid Glass de iOS requiere capturas de un dispositivo
iOS si se quiere representar específicamente esa plataforma.

Tras cambiar el producto, regenerar las capturas correspondientes. `HeroShowcase`
las presenta sin filtros ni deformaciones, dentro de los marcos originales.

Las capturas de `/portales` usan un viewport web de **1920 × 910**. Con los
servidores anteriores abiertos, se regeneran por portal con:

```powershell
node empresa/landing-preview/capturar-portales.mjs alumnos 5188 cursos foro tareas tareas-final tareas-tabla notas horario mensajeria contenido nexa
node empresa/landing-preview/capturar-portales.mjs docentes 5190 clases actividades calificaciones horario mensajeria foro materiales correccion
node empresa/landing-preview/capturar-portales.mjs padres 5191 cursos notas horario pagos mensajeria
node empresa/landing-preview/capturar-portales.mjs administracion 5192 inicio aulas cursos cuentas libretas asistencia resenas pagos reportes anuncios mensajeria configuracion
Copy-Item empresa/landing/public/portal-administracion/inicio.png empresa/landing/public/portales-admin-oficial.png -Force
```

Los componentes visuales vienen del código de cada portal. Los nombres, notas y
montos son datos de muestra para que la landing no publique información de usuarios.
