import { Building2, Globe, Handshake, Phone, UsersRound } from 'lucide-react'
import type { DatosSolicitud } from '../lib/tipos'
import { NOMBRE_PLAN, NOMBRE_TIPO } from '../lib/formato'
import { Ficha, Tarjeta } from './ui'

const CANAL = { whatsapp: 'WhatsApp', correo: 'Correo electrónico', llamada: 'Llamada' }
const NIVEL: Record<string, string> = { inicial: 'Inicial', primaria: 'Primaria', secundaria: 'Secundaria' }
const ic = (I: typeof Building2) => <I size={18} strokeWidth={2} className="text-on-surface-variant" />
const siNo = (v?: boolean) => (v === undefined ? '—' : v ? 'Sí' : 'No')

/** Los datos del formulario de contratación, en fichas de solo lectura. */
export default function ResumenSolicitud({ datos }: { datos: DatosSolicitud }) {
  const i = datos.institucion ?? {}
  const ubicacion = [i.direccion, i.distrito, i.provincia, i.departamento].filter(Boolean).join(', ')
  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Tarjeta titulo="Institución" icono={ic(Building2)}>
        <Ficha
          filas={[
            ['Nombre', i.nombre],
            ['Tipo', datos.tipoInstitucion ? NOMBRE_TIPO[datos.tipoInstitucion] : '—'],
            ...(i.niveles?.length ? ([['Niveles', i.niveles.map((n) => NIVEL[n] ?? n).join(', ')]] as [string, string][]) : []),
            ['Estudiantes', i.estudiantes ? String(i.estudiantes) : '—'],
            ['Docentes', i.docentes ? String(i.docentes) : '—'],
            ['Dirección', ubicacion],
            ['Sitio web o redes', i.sitioWeb],
          ]}
        />
      </Tarjeta>
      <Tarjeta titulo="Encargados" icono={ic(UsersRound)}>
        {datos.encargados?.length ? (
          <ul className="divide-y divide-outline-variant">
            {datos.encargados.map((e, n) => (
              <li key={n} className="py-2.5 text-sm first:pt-0 last:pb-0">
                <p className="font-semibold">{e.nombre}</p>
                <p className="text-on-surface-variant">{e.cargo}</p>
                <p className="mt-0.5 text-text-secondary">{e.correo} · {e.telefono}</p>
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-sm text-on-surface-variant">Sin encargados.</p>
        )}
      </Tarjeta>
      <Tarjeta titulo="Dominio y RUC" icono={ic(Globe)}>
        <Ficha
          filas={[
            ['Dominio propio', datos.dominio?.tiene ? datos.dominio.nombre : siNo(datos.dominio?.tiene)],
            ['RUC', datos.ruc?.tiene ? datos.ruc.numero : siNo(datos.ruc?.tiene)],
            ...(datos.ruc?.tiene ? ([['Razón social', datos.ruc.razonSocial]] as [string, string | undefined][]) : []),
          ]}
        />
      </Tarjeta>
      <Tarjeta titulo="Plan y proveedor" icono={ic(Handshake)}>
        <Ficha
          filas={[
            ['Plan de interés', datos.plan ? NOMBRE_PLAN[datos.plan] : '—'],
            ['Proveedor anterior', datos.proveedorAnterior?.tiene ? datos.proveedorAnterior.nombre : siNo(datos.proveedorAnterior?.tiene)],
            ...(datos.proveedorAnterior?.motivo ? ([['Motivo del cambio', datos.proveedorAnterior.motivo]] as [string, string][]) : []),
          ]}
        />
      </Tarjeta>
      <Tarjeta titulo="Contacto" icono={ic(Phone)} className="lg:col-span-2">
        <Ficha
          filas={[
            ['Correo', datos.contacto?.correo],
            ['Teléfono', datos.contacto?.telefono],
            ['Prefiere', datos.contacto?.canal ? CANAL[datos.contacto.canal] : '—'],
            ['Horario', datos.contacto?.horario],
            ['Comentarios', datos.comentarios],
          ]}
        />
      </Tarjeta>
    </div>
  )
}
