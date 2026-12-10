/**
 * Título de página de los portales. Copia el de «Tu Horario»
 * (`.agenda-encabezado h1` en agenda-horario.css): 36px de peso medio con el
 * tracking cerrado, y 30px por debajo de md, el mismo corte que usa la agenda.
 *
 * Vive en el paquete para que «Tus Notas», «Actividades», «Pensiones» o
 * «Cuentas» se vean iguales en los cuatro portales sin que cada uno copie las
 * clases.
 */
export const TITULO_PAGINA =
  'text-[30px] font-medium leading-[38px] tracking-[-1px] text-on-surface md:text-[36px] md:leading-[44px] md:tracking-[-1.4px]'
