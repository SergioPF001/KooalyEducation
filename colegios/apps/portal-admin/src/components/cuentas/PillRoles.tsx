import { ROLES, type RolCuenta, type VistaCuentas } from '../../data/cuentas'

/**
 * Píldora de roles: solo el rótulo, y el fondo blanco viaja hasta la opción
 * elegida. Las casillas miden lo mismo, así que basta con desplazar el
 * indicador un ancho completo por posición; la curva se pasa un poco de largo
 * al llegar para que el salto se lea como un movimiento y no como un corte.
 *
 * `conAdministracion` suma una cuarta casilla, la de los accesos al panel. Es
 * solo de la cuenta de dirección, así que quien la dibuja decide si va.
 */
export default function PillRoles<V extends VistaCuentas = RolCuenta>({
  rol,
  onCambio,
  /** En un formulario se elige *una* cuenta, así que el rótulo va en singular. */
  singular = false,
  conAdministracion = false,
}: {
  rol: V
  onCambio: (rol: V) => void
  singular?: boolean
  conAdministracion?: boolean
}) {
  const opciones: { key: VistaCuentas; texto: string }[] = [
    ...ROLES.map(({ key, label, singular: uno }) => ({
      key,
      texto: singular ? uno.charAt(0).toUpperCase() + uno.slice(1) : label,
    })),
    ...(conAdministracion ? [{ key: 'administracion' as const, texto: 'Administración' }] : []),
  ]
  const indice = Math.max(
    opciones.findIndex(o => o.key === rol),
    0
  )
  const n = opciones.length

  return (
    <div
      role="tablist"
      aria-label="Tipo de cuenta"
      style={{ gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))` }}
      className={`relative grid h-[34px] w-full items-center rounded-full border border-outline-variant bg-surface-container p-[3px] ${
        n > 3 ? 'min-w-[400px] max-w-[560px]' : 'min-w-[300px] max-w-[460px]'
      }`}
    >
      <span
        aria-hidden
        style={{
          width: `calc((100% - 6px) / ${n})`,
          transform: `translateX(${indice * 100}%)`,
        }}
        className="absolute inset-y-[3px] left-[3px] rounded-full border border-outline-variant bg-surface shadow-xs transition-transform duration-300 ease-[cubic-bezier(0.34,1.28,0.64,1)] motion-reduce:transition-none"
      />

      {opciones.map(({ key, texto }) => {
        const activo = key === rol

        return (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={activo}
            onClick={() => onCambio(key as V)}
            className={`relative z-10 flex h-full items-center justify-center rounded-full text-xs font-medium transition-colors duration-200 ${
              activo ? 'text-on-surface' : 'text-on-surface-variant hover:text-on-surface'
            }`}
          >
            {texto}
          </button>
        )
      })}
    </div>
  )
}
