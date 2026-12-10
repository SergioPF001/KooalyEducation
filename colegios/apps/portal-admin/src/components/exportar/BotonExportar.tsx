import { ChevronDown, Download, FileSpreadsheet, FileText, LoaderCircle, Printer } from 'lucide-react'
import { MenuOpciones } from '../ui/explorador'
import { BOTON_PRIMARIO, BOTON_SECUNDARIO } from '../ui/boton'
import { useExportar, type Formato } from './useExportar'
import type { Informe } from './modelo'

/* ────────────────────────────────────────────────────────────
   «Exportar ▾»: el botón con que cada pantalla ofrece su informe
   en Excel o en PDF —y, si se pide, para imprimir—. Mientras
   genera se deshabilita y dice «Generando…»; si algo falla, el
   motivo aparece a su lado.
   ──────────────────────────────────────────────────────────── */

export default function BotonExportar({
  informe,
  texto = 'Exportar',
  primario = false,
  formatos = ['excel', 'pdf'],
}: {
  /** El informe, o la función que lo arma al momento de exportar. */
  informe: Informe | (() => Promise<Informe>) | null
  texto?: string
  primario?: boolean
  formatos?: Formato[]
}) {
  const { exportar, ocupado, error } = useExportar()
  const rotulos: Record<Formato, { label: string; icono: typeof FileText }> = {
    excel: { label: 'Descargar Excel', icono: FileSpreadsheet },
    pdf: { label: 'Descargar PDF', icono: FileText },
    imprimir: { label: 'Imprimir', icono: Printer },
  }

  return (
    <span className="flex items-center gap-2">
      {error && (
        <span role="alert" className="max-w-[260px] text-[11px] font-medium leading-4 text-error">
          {error}
        </span>
      )}
      <MenuOpciones
        etiqueta={texto}
        flotante
        deshabilitado={!informe || ocupado !== null}
        disparador={{
          className: primario ? BOTON_PRIMARIO : BOTON_SECUNDARIO,
          contenido: (
            <>
              {ocupado ? (
                <LoaderCircle size={14} strokeWidth={2} className="animate-spin" />
              ) : (
                <Download size={14} strokeWidth={1.75} />
              )}
              {ocupado ? 'Generando…' : texto}
              {!ocupado && <ChevronDown size={14} strokeWidth={1.75} className="-mr-1" />}
            </>
          ),
        }}
        opciones={formatos.map(formato => ({
          icono: rotulos[formato].icono,
          label: rotulos[formato].label,
          onClick: () => {
            if (informe) void exportar(formato, informe)
          },
        }))}
      />
    </span>
  )
}
