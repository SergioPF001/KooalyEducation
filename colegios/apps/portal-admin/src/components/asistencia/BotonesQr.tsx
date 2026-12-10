import { useEffect, useRef, useState } from 'react'
import { LoaderCircle, QrCode } from 'lucide-react'
import { BOTON_SECUNDARIO } from '../ui/boton'
import { useInstitucion } from '../../institucion/contexto'
import type { AlumnoDeAula } from '../academico/ExploradorAlumnos'
import { generarCredencialesQr, limpiarNombre } from './credencialesQr'

/* ────────────────────────────────────────────────────────────
   Botones de credenciales QR de Asistencia: el del alumno
   elegido y el del aula entera. Cada uno lleva su propio avance
   y su propio error, y cancela lo que esté generando si la
   pantalla se desmonta.
   ──────────────────────────────────────────────────────────── */

type Progreso = { hechas: number; total: number }

function useGeneradorQr() {
  const [progreso, setProgreso] = useState<Progreso | null>(null)
  const [error, setError] = useState<string | null>(null)
  const control = useRef<AbortController | null>(null)
  const { datos, logo } = useInstitucion()

  useEffect(() => () => control.current?.abort(), [])

  async function generar(alumnos: AlumnoDeAula[], titulo: string, archivo: string) {
    if (control.current) return
    const actual = new AbortController()
    control.current = actual
    setError(null)
    setProgreso({ hechas: 0, total: alumnos.length })
    try {
      await generarCredencialesQr({
        alumnos: alumnos.map(a => ({ alumnoId: a.alumnoId, nombre: a.nombre, codigo: a.codigo, aula: a.aula })),
        titulo,
        archivo,
        institucion: datos?.nombre ?? 'Kooaly',
        logo,
        senal: actual.signal,
        alAvanzar: setProgreso,
      })
    } catch (motivo) {
      if (!(motivo instanceof DOMException && motivo.name === 'AbortError')) {
        setError(motivo instanceof Error ? motivo.message : 'No se pudieron generar los QR.')
      }
    } finally {
      control.current = null
      if (!actual.signal.aborted) setProgreso(null)
    }
  }

  return { generar, progreso, error }
}

function Aviso({ texto }: { texto: string | null }) {
  if (!texto) return null
  return (
    <span role="alert" className="max-w-[220px] text-[11px] font-medium leading-4 text-error">
      {texto}
    </span>
  )
}

/** QR del alumno elegido: una credencial centrada en la hoja. */
export function BotonQrAlumno({ alumno }: { alumno: AlumnoDeAula | null }) {
  const { generar, progreso, error } = useGeneradorQr()
  return (
    <>
      <Aviso texto={error} />
      <button
        type="button"
        onClick={() => {
          if (alumno) void generar([alumno], `Credencial QR · ${alumno.nombre}`, `QR_Asistencia_${limpiarNombre(alumno.nombre)}.pdf`)
        }}
        disabled={!alumno || progreso !== null}
        title={alumno ? `Credencial QR de ${alumno.nombre}` : 'Elegí un alumno para generar su QR'}
        className={BOTON_SECUNDARIO}
      >
        {progreso ? (
          <LoaderCircle size={16} strokeWidth={2} className="animate-spin" />
        ) : (
          <QrCode size={16} strokeWidth={2} />
        )}
        {progreso ? 'Generando…' : 'QR del alumno'}
      </button>
    </>
  )
}

/** QR de toda el aula: cuatro credenciales por hoja, listas para recortar. */
export function BotonQrAula({
  aula,
  alumnos,
}: {
  aula: { id: string; nombre: string } | null
  alumnos: AlumnoDeAula[]
}) {
  const { generar, progreso, error } = useGeneradorQr()
  const sinAula = !aula
  const vacia = !!aula && alumnos.length === 0
  return (
    <>
      <Aviso texto={error} />
      <button
        type="button"
        onClick={() => {
          /* En el orden de la nómina, que ya viene por apellido. */
          if (aula) void generar(alumnos, `Credenciales QR · ${aula.nombre}`, `QR_Asistencia_${limpiarNombre(aula.nombre)}.pdf`)
        }}
        disabled={sinAula || vacia || progreso !== null}
        title={sinAula ? 'Elegí un aula para generar los QR de sus alumnos' : vacia ? 'El aula no tiene alumnos' : undefined}
        className={BOTON_SECUNDARIO}
      >
        {progreso ? (
          <LoaderCircle size={16} strokeWidth={2} className="animate-spin" />
        ) : (
          <QrCode size={16} strokeWidth={2} />
        )}
        {progreso ? `Generando ${progreso.hechas}/${progreso.total}` : 'QR del aula'}
      </button>
    </>
  )
}
