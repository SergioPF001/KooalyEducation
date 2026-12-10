/**
 * Distintivo de clase en curso. El punto late con el halo exterior, que es lo
 * que le da el pulso de radar, y se queda quieto si el sistema pide menos
 * movimiento.
 *
 * Lo comparten la tarjeta del inicio y la cabecera del curso: el estado se ve
 * igual en los dos lados.
 */
export default function TagEnVivo() {
  return (
    <span className="flex h-[26px] shrink-0 items-center gap-1.5 rounded-full bg-error px-3 text-xs font-bold leading-3 text-on-error">
      <span className="relative flex h-[7px] w-[7px] shrink-0">
        <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-on-error opacity-70 motion-reduce:animate-none" />
        <span className="relative inline-flex h-[7px] w-[7px] rounded-full bg-on-error" />
      </span>
      En vivo
    </span>
  );
}
