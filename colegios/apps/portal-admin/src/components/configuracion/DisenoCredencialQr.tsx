import { useState } from 'react'
import { Download, SlidersHorizontal } from 'lucide-react'
import { api, EstadoCarga, mensajeAmable, recurso, useConsulta, type DisenoCredencialQr as Diseno } from '@kooaly/api'
import { Seccion, type SeccionForm } from '../ui/formulario'
import { BOTON_PRIMARIO, BOTON_SECUNDARIO } from '../ui/boton'
import { useInstitucion } from '../../institucion/contexto'
import VistaCredencial from '../asistencia/VistaCredencial'
import { ALUMNO_EJEMPLO, plantillaCredencial } from '../asistencia/disenoCredencial'
import { generarCredencialesQr } from '../asistencia/credencialesQr'
import EditorCredencialQr from './EditorCredencialQr'

export default function DisenoCredencialQr({ seccion }: { seccion: SeccionForm }) {
  const { datos, logo } = useInstitucion()
  const consulta = useConsulta(senal => api.disenoCredencialQr(senal), [], { temas: ['institucion'] })
  const [reciente, setReciente] = useState<{ anterior: typeof consulta.datos; diseno: Diseno | null } | null>(null)
  const [editando, setEditando] = useState(false)
  const [descargando, setDescargando] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const diseno = (reciente?.anterior === consulta.datos ? reciente.diseno : consulta.datos?.diseno) ?? plantillaCredencial()
  const colegio = datos?.nombre ?? 'Tu colegio'
  const imagen = logo ?? recurso('/boleta/logo-kooaly.png')
  async function probar() {
    setDescargando(true); setError(null)
    try { await generarCredencialesQr({ diseno, logo, institucion: colegio, alumnos: [ALUMNO_EJEMPLO], titulo: 'Vista previa del carné · Datos de ejemplo', archivo: 'Vista_previa_carne.pdf' }) } catch (fallo) { setError(mensajeAmable(fallo)) } finally { setDescargando(false) }
  }
  return <Seccion {...seccion}>
    {consulta.cargando || consulta.error ? <EstadoCarga cargando={consulta.cargando} error={consulta.error} recargar={consulta.recargar} que="el diseño del carné"/> : <div className="flex flex-col items-center gap-7 xl:flex-row">
      <div className="flex w-full shrink-0 items-center justify-center rounded-xl border border-outline-variant bg-surface-container-low p-6 xl:w-52"><VistaCredencial diseno={diseno} alumno={ALUMNO_EJEMPLO} colegio={colegio} logo={imagen} className="max-h-64 w-auto max-w-full drop-shadow-md"/></div>
      <div className="flex min-w-0 flex-col gap-4"><div><span className="inline-flex rounded-full bg-primary/5 px-2.5 py-1 text-[10px] font-semibold text-primary">Diseño para impresión</span><h3 className="mt-3 text-base font-bold text-on-surface">Un carné con la identidad de tu colegio</h3><p className="mt-2 text-xs leading-5 text-on-surface-variant">Personaliza el fondo, el logo, el QR y los textos. Mueve y cambia el tamaño de cada elemento en el editor. El nombre y el grado se completan automáticamente para cada alumno.</p></div>
        <div className="flex flex-wrap gap-2"><button type="button" className={BOTON_PRIMARIO} onClick={() => setEditando(true)}><SlidersHorizontal size={15}/>Personalizar diseño</button><button type="button" className={BOTON_SECUNDARIO} disabled={descargando} onClick={() => void probar()}><Download size={15}/>{descargando ? 'Generando…' : 'Probar PDF'}</button></div><p className="text-[10px] leading-4 text-on-surface-variant">Se aplica a «QR del alumno» y «QR del aula» en Asistencia. Vista previa con datos de ejemplo.</p>{error && <p role="alert" className="text-xs text-error">{error}</p>}
      </div>
    </div>}
    {editando && <EditorCredencialQr inicial={diseno} colegio={colegio} logo={imagen} onCerrar={() => setEditando(false)} onGuardar={async d => {
      const respuesta = await api.guardarDisenoCredencialQr(d)
      setReciente({ anterior: consulta.datos, diseno: respuesta.diseno })
      consulta.recargar()
    }}/>} 
  </Seccion>
}
