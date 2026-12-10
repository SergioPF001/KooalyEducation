import { useMemo, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import {
  ArrowLeft,
  AtSign,
  Eye,
  EyeOff,
  GraduationCap,
  IdCard,
  KeyRound,
  Phone,
  RefreshCw,
  UserRound,
} from 'lucide-react'
import AppShell from '../../components/layout/AppShell'
import PillRoles from '../../components/cuentas/PillRoles'
import {
  AlumnosQueRepresenta,
  ApoderadosDelAlumno,
  BuscadorApoderado,
} from '../../components/cuentas/VinculosApoderado'
import SelectMenu from '../../components/ui/SelectMenu'
import {
  Campo,
  Casilla,
  Entrada,
  IndiceFormulario,
  Seccion,
  type SeccionForm,
} from '../../components/ui/formulario'
import { useSeccionActiva } from '../../components/ui/useSeccionActiva'
import {
  EstadoCarga,
  clavesCambiadas,
  mensajeAmable,
  SelectorFecha,
  useDestello,
  type DetalleCuenta,
  type Parentesco,
  TITULO_PAGINA,
} from '@kooaly/api'
import {
  CONDICIONES,
  DOCUMENTOS,
  PAPEL_DE_ROL,
  PARENTESCOS,
  ROLES,
  type RolCuenta,
} from '../../data/cuentas'
import {
  useAccionesCuentas,
  useAreas,
  useAulasPanel,
  useDetalleCuenta,
  usePerfilesDe,
} from '../../datos'
import { BOTON_FANTASMA, BOTON_PRIMARIO, BOTON_SECUNDARIO } from '../../components/ui/boton'

/* ────────────────────────────────────────────────────────────
   Alta y edición de una cuenta.

   Solo lo que el colegio guarda de verdad: el usuario —nombre,
   correo, documento, teléfono—, los campos propios de su perfil
   y el vínculo que lo ata al colegio. Los campos que el
   formulario pedía y nadie guardaba —usuario aparte del correo,
   nota interna, país, provincia, código postal, foto, portada y
   las preferencias de avisos— ya no están: prometían un cambio
   que no ocurría.

   El vínculo académico no es un texto, es una operación: al
   alumno se lo matricula en un aula y al apoderado se lo vincula
   con un alumno. Las dos se hacen aquí, después de crear la
   cuenta, porque no hay a quién matricular hasta que existe.
   ──────────────────────────────────────────────────────────── */

const SECCIONES_FORM: SeccionForm[] = [
  {
    id: 'perfil',
    titulo: 'Perfil',
    icono: UserRound,
    descripcion: 'Qué tipo de cuenta se crea. Decide qué se pide más abajo.',
  },
  {
    id: 'personales',
    titulo: 'Datos personales',
    icono: IdCard,
    descripcion: 'Nombre, documento y contacto. Es a donde llegan los avisos del colegio.',
  },
  {
    id: 'academico',
    titulo: 'Vínculo con el colegio',
    icono: GraduationCap,
    descripcion: 'De qué depende la cuenta dentro del colegio. Cambia según el tipo elegido.',
  },
  {
    id: 'acceso',
    titulo: 'Acceso',
    icono: KeyRound,
    descripcion: 'Con qué contraseña entra la primera vez y si puede ingresar.',
  },
]

const DOMINIO = 'kooaly.edu.pe'

/** Adapta una lista de textos al formato que espera `SelectMenu`. */
const opciones = (valores: readonly string[]) => valores.map(v => ({ valor: v, etiqueta: v }))

/** Campos del formulario; los del perfil conviven y se usa el del papel. */
const VACIO = {
  nombres: '',
  apellidos: '',
  email: '',
  telefono: '',
  docTipo: '',
  docNumero: '',
  /* Alumno. */
  fechaNacimiento: '',
  sexo: '',
  aulaId: '',
  /* Docente. */
  especialidad: '',
  condicion: 'contratado',
  /* Apoderado. */
  ocupacion: '',
  direccion: '',
  distrito: '',
  /* El vínculo: con quién se ata la cuenta y en calidad de qué. */
  vinculadoA: '',
  parentesco: 'madre',
}

type Formulario = typeof VACIO
type CampoFormulario = keyof Formulario

/**
 * La cuenta como la edita el formulario. La fecha de nacimiento y la
 * dirección son de cada perfil —el alumno y el docente las pueden cambiar
 * desde su página de perfil—, pero en el formulario ocupan un solo campo.
 */
function aFormulario(cuenta: DetalleCuenta): Formulario {
  return {
    ...VACIO,
    nombres: cuenta.nombres,
    apellidos: cuenta.apellidos,
    email: cuenta.email,
    telefono: cuenta.telefono ?? '',
    docTipo: cuenta.docTipo ?? '',
    docNumero: cuenta.docNumero ?? '',
    fechaNacimiento: cuenta.alumno?.fechaNacimiento ?? cuenta.docente?.fechaNacimiento ?? '',
    sexo: cuenta.alumno?.sexo ?? '',
    aulaId: cuenta.alumno?.aulaId ?? '',
    especialidad: cuenta.docente?.especialidad ?? '',
    condicion: cuenta.docente?.condicion ?? 'contratado',
    ocupacion: cuenta.apoderado?.ocupacion ?? '',
    direccion:
      cuenta.apoderado?.direccion ?? cuenta.alumno?.direccion ?? cuenta.docente?.direccion ?? '',
    distrito: cuenta.apoderado?.distrito ?? '',
  }
}

/** Los datos del perfil que se guardan aparte de los de la cuenta. */
function datosDePerfil(rol: RolCuenta, datos: Formulario) {
  if (rol === 'alumnos') {
    return {
      fechaNacimiento: datos.fechaNacimiento || null,
      sexo: datos.sexo ? (datos.sexo as 'M' | 'F') : null,
      direccion: datos.direccion.trim(),
    }
  }
  if (rol === 'docentes') {
    return {
      especialidad: datos.especialidad.trim(),
      condicion: datos.condicion as 'nombrado' | 'contratado',
      fechaNacimiento: datos.fechaNacimiento || null,
      direccion: datos.direccion.trim(),
    }
  }
  return {
    ocupacion: datos.ocupacion.trim(),
    direccion: datos.direccion.trim(),
    distrito: datos.distrito.trim(),
  }
}

export default function CreateCuentaPage() {
  const navigate = useNavigate()
  const { id } = useParams()

  /* Con un id en la ruta la página edita esa cuenta; sin él, da de alta una
     nueva. Es el mismo formulario: cambian los rótulos y a dónde se guarda. */
  const { cuenta, cargando, error, recargar } = useDetalleCuenta(id)

  const [rol, setRol] = useState<RolCuenta>('alumnos')
  const [datos, setDatos] = useState(VACIO)
  const [activa, setActiva] = useState(true)
  const [clave, setClave] = useState('')
  const [verClave, setVerClave] = useState(false)
  const [principal, setPrincipal] = useState(true)
  const [errores, setErrores] = useState<Record<string, string>>({})
  /** Lo que devolvió el servidor: la contraseña provisional, para enseñarla. */
  const [provisional, setProvisional] = useState<string | null>(null)
  const [aviso, setAviso] = useState<string | null>(null)
  const [guardando, setGuardando] = useState(false)

  const seccionActiva = useSeccionActiva(SECCIONES_FORM)
  const acciones = useAccionesCuentas()

  const { aulas } = useAulasPanel()
  /* Los candidatos del vínculo: se vincula desde la cuenta del alumno, así
     que solo hacen falta los apoderados, para buscarlos. */
  const apoderados = usePerfilesDe('padres')
  const { areas } = useAreasDeEspecialidad()

  /* Los datos llegan por red, así que el formulario se llena cuando llegan y
     no al montar.

     Y siguen llegando: si la persona cambia su dirección desde su perfil, o
     otra sesión de administración corrige el nombre, la cuenta se relee
     sola. Entonces no se rehace el formulario entero —se perdería lo que se
     está escribiendo—: cada campo que nadie tocó acá toma el valor nuevo y
     pasa un instante por el esqueleto; el que se está editando se queda
     como está. `servidor` es la última versión recibida, y contra ella se
     sabe qué cambió y qué está tocando administración. */
  const { recientes, marcar } = useDestello<CampoFormulario>()
  const [servidor, setServidor] = useState<Formulario | null>(null)
  const [cuentaVista, setCuentaVista] = useState<DetalleCuenta | null>(null)
  if (cuenta && cuenta !== cuentaVista) {
    const nuevo = aFormulario(cuenta)
    const otraCuenta = cuentaVista?.usuarioId !== cuenta.usuarioId

    if (otraCuenta || !servidor) {
      setRol(ROLES.find(r => PAPEL_DE_ROL[r.key] === cuenta.papel)?.key ?? 'alumnos')
      setActiva(cuenta.activa)
      setDatos(nuevo)
    } else {
      const libres = clavesCambiadas(servidor, nuevo).filter(k => datos[k] === servidor[k])
      if (libres.length > 0) {
        setDatos(prev => {
          const siguiente = { ...prev }
          for (const k of libres) siguiente[k] = nuevo[k]
          return siguiente
        })
        marcar(libres)
      }
      if (cuenta.activa !== cuentaVista?.activa && activa === cuentaVista?.activa) {
        setActiva(cuenta.activa)
      }
    }

    setCuentaVista(cuenta)
    setServidor(nuevo)
  }
  /** ¿Este campo acaba de cambiar desde afuera? */
  const gris = (campo: CampoFormulario) => recientes.has(campo)

  const edicion = cuenta ?? null
  const nombre = `${datos.nombres} ${datos.apellidos}`.trim()

  const set = (campo: keyof typeof datos, valor: string) =>
    setDatos(prev => ({ ...prev, [campo]: valor }))

  const generarClave = () => {
    /* Legible y suficiente para un primer ingreso, que igual se cambia al
       entrar. Dejarla vacía también vale: entonces la genera el servidor. */
    const azar = Math.random().toString(36).slice(2, 8)
    setClave(`kooaly-${azar}`)
  }

  /** Aulas en la forma del selector, con su ocupación. */
  const opcionesAula = useMemo(
    () =>
      aulas.map(a => ({
        valor: a.id,
        etiqueta: `${a.nombre} · ${a.turno} · ${a.alumnos}/${a.cupo}`,
      })),
    [aulas]
  )

  /**
   * Restablece la contraseña de una cuenta ya creada.
   *
   * Sin nada escrito la genera el servidor y la devuelve una única vez; con
   * algo escrito, usa eso. En los dos casos se cierran sus sesiones y la
   * cuenta queda obligada a cambiarla al entrar.
   */
  const restablecer = async () => {
    if (!edicion) return

    if (clave.trim() && clave.trim().length < 8) {
      setErrores(prev => ({ ...prev, clave: 'La contraseña necesita al menos 8 caracteres' }))
      return
    }

    setGuardando(true)
    try {
      const resultado = await acciones.restablecerContrasena(
        edicion.usuarioId,
        clave.trim() || undefined
      )
      setProvisional(resultado.contrasenaProvisional)
      setAviso(
        resultado.contrasenaProvisional
          ? null
          : 'Contraseña actualizada. Se cerraron las sesiones abiertas de la cuenta.'
      )
      setClave('')
      setErrores(prev => {
        const resto = { ...prev }
        delete resto.clave
        return resto
      })
    } catch (problema) {
      setErrores(prev => ({ ...prev, clave: mensajeAmable(problema) }))
    } finally {
      setGuardando(false)
    }
  }

  const enviar = async (e: React.FormEvent) => {
    e.preventDefault()

    const faltan: Record<string, string> = {}
    if (!datos.nombres.trim()) faltan.nombres = 'Escribí el nombre'
    if (!datos.apellidos.trim()) faltan.apellidos = 'Escribí los apellidos'
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(datos.email.trim())) faltan.email = 'Revisá el correo'
    if (datos.docNumero.trim() && !datos.docTipo) {
      faltan.docNumero = 'Elegí también el tipo de documento'
    }
    if (clave.trim() && clave.trim().length < 8) {
      faltan.clave = 'La contraseña necesita al menos 8 caracteres'
    }

    setErrores(faltan)
    if (Object.keys(faltan).length > 0) {
      document
        .getElementById(`campo-${Object.keys(faltan)[0]}`)
        ?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      return
    }

    setGuardando(true)
    setAviso(null)

    try {
      if (edicion) {
        await acciones.editar(edicion.usuarioId, {
          nombres: datos.nombres.trim(),
          apellidos: datos.apellidos.trim(),
          email: datos.email.trim(),
          docTipo: datos.docTipo ? (datos.docTipo as 'DNI' | 'CE' | 'PASAPORTE') : null,
          docNumero: datos.docNumero.trim(),
          telefono: datos.telefono.trim(),
          ...datosDePerfil(rol, datos),
        })

        if (activa !== edicion.activa) {
          await acciones.cambiarEstado(edicion.usuarioId, activa)
        }

        /* El vínculo nuevo se suma al guardar. Desvincular corta un acceso y
           va aparte, con su botón en la lista de apoderados del alumno. */
        await atarVinculo(edicion.perfilId)

        /* La contraseña escrita también se guarda con «Guardar»: antes solo la
           aplicaba «Restablecer», y la que se escribía y se guardaba con el
           resto se perdía sin aviso. Va al final porque cierra las sesiones de
           la cuenta —si es la propia, también esta—. */
        if (clave.trim()) {
          await acciones.restablecerContrasena(edicion.usuarioId, clave.trim())
          setClave('')
          recargar()
          setAviso(
            'Cambios guardados. La contraseña se actualizó y se cerraron las sesiones abiertas de la cuenta.'
          )
          return
        }
      } else {
        const creada = await acciones.crear({
          nombres: datos.nombres.trim(),
          apellidos: datos.apellidos.trim(),
          email: datos.email.trim(),
          papel: PAPEL_DE_ROL[rol],
          ...(clave.trim() ? { contrasena: clave.trim() } : {}),
          ...(datos.docTipo ? { docTipo: datos.docTipo as 'DNI' | 'CE' | 'PASAPORTE' } : {}),
          ...(datos.docNumero.trim() ? { docNumero: datos.docNumero.trim() } : {}),
          ...(datos.telefono.trim() ? { telefono: datos.telefono.trim() } : {}),
          ...(rol === 'docentes' && datos.especialidad.trim()
            ? { especialidad: datos.especialidad.trim() }
            : {}),
        })

        /* Con la cuenta ya creada se ata lo que necesita su id: la matrícula
           del alumno y el vínculo del apoderado. */
        const detalle = await acciones.detalleDe(creada.usuarioId)

        /* El alta crea el perfil vacío: la fecha de nacimiento, la dirección
           o la ocupación que se cargaron en el formulario se guardan ahora.
           Antes se perdían. */
        await acciones.editar(creada.usuarioId, datosDePerfil(rol, datos))

        if (rol === 'alumnos' && datos.aulaId && detalle.perfilId) {
          await acciones.matricular(detalle.perfilId, datos.aulaId)
        }

        await atarVinculo(detalle.perfilId)

        if (!activa) await acciones.cambiarEstado(creada.usuarioId, false)

        /* La provisional solo viaja esta vez: si el servidor la generó, hay
           que enseñarla ahora y no navegar sin más. */
        if (creada.contrasenaProvisional) {
          setProvisional(creada.contrasenaProvisional)
          setAviso(`Cuenta creada${detalle.codigo ? ` · ${detalle.codigo}` : ''}.`)
          setGuardando(false)
          return
        }
      }

      navigate('/cuentas')
    } catch (problema) {
      setAviso(mensajeAmable(problema))
    } finally {
      setGuardando(false)
    }
  }

  /**
   * Ata el apoderado elegido al alumno de esta cuenta, si se eligió alguno.
   * Se vincula solo desde la cuenta del alumno: la del apoderado muestra a
   * quién representa como consecuencia.
   */
  async function atarVinculo(perfilId: string | null) {
    if (rol !== 'alumnos' || !datos.vinculadoA || !perfilId) return

    await acciones.vincular({
      apoderadoId: datos.vinculadoA,
      alumnoId: perfilId,
      parentesco: datos.parentesco as Parentesco,
      esPrincipal: principal,
    })
  }

  return (
    <AppShell title={edicion ? `Cuentas / ${edicion.nombres}` : 'Cuentas / Nueva cuenta'}>
      <form onSubmit={enviar} className="flex flex-col gap-6">
        {/* Encabezado */}
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="lg:max-w-xl">
            <button
              type="button"
              onClick={() => navigate('/cuentas')}
              className="mb-3 inline-flex items-center gap-1.5 text-sm font-semibold text-primary outline-none hover:underline"
            >
              <ArrowLeft size={16} strokeWidth={2} />
              Volver a Cuentas
            </button>
            <h1 className={TITULO_PAGINA}>
              {edicion ? 'Editar cuenta' : 'Nueva cuenta'}
            </h1>
            <p className="mt-3 text-base font-medium leading-6 text-on-surface-variant">
              {edicion
                ? `Cambiá los datos de ${nombre || 'la cuenta'}, su vínculo con el colegio o su contraseña. Lo que guardes se ve al instante en el listado.`
                : 'Creá el acceso de un alumno, un docente o un apoderado. Completá los datos y la cuenta queda disponible en el listado.'}
            </p>
          </div>

          <div className="flex items-center gap-3">
            <button type="button" onClick={() => navigate('/cuentas')} className={BOTON_FANTASMA}>
              Cancelar
            </button>
            <button type="submit" disabled={guardando} className={BOTON_PRIMARIO}>
              {guardando ? 'Guardando…' : edicion ? 'Guardar cambios' : 'Crear cuenta'}
            </button>
          </div>
        </div>

        <EstadoCarga cargando={cargando} error={error} recargar={recargar} que="la cuenta" />

        {/* Lo que devolvió el servidor: la provisional y los avisos */}
        {(provisional || aviso) && (
          <div className="rounded-2xl border border-outline-variant bg-surface-container-low p-4">
            {aviso && <p className="text-[11px] font-medium text-on-surface">{aviso}</p>}
            {provisional && (
              <>
                <p className="text-[11px] font-semibold text-on-surface">
                  Contraseña provisional: <span className="font-mono">{provisional}</span>
                </p>
                <p className="mt-1 text-[11px] leading-4 text-on-surface-variant">
                  Anotala ahora: es la única vez que se puede leer. Quien entre con ella tendrá que
                  cambiarla.
                </p>
              </>
            )}
            {provisional && !edicion && (
              <button
                type="button"
                onClick={() => navigate('/cuentas')}
                className={`${BOTON_SECUNDARIO} mt-3`}
              >
                Volver al listado
              </button>
            )}
          </div>
        )}

        <div className="h-px bg-outline-variant" />

        <div className="flex flex-col gap-8 lg:flex-row lg:gap-10">
          <div className="min-w-0 flex-1">
            {/* ── Perfil ── */}
            <Seccion id="perfil" titulo="Perfil" descripcion={SECCIONES_FORM[0].descripcion}>
              <Campo
                etiqueta="Tipo de cuenta"
                pista={
                  edicion
                    ? 'No se cambia: movería el perfil y con él la matrícula, las clases o los vínculos.'
                    : 'Define qué datos se piden más abajo.'
                }
              >
                {edicion ? (
                  <p className="flex h-11 items-center rounded-[7px] border border-outline-variant bg-surface px-4 text-xs text-on-surface-variant">
                    {ROLES.find(r => r.key === rol)?.singular ?? rol}
                    {edicion.codigo ? ` · ${edicion.codigo}` : ''}
                  </p>
                ) : (
                  <PillRoles rol={rol} onCambio={setRol} singular />
                )}
              </Campo>
            </Seccion>

            {/* ── Datos personales ── */}
            <Seccion
              id="personales"
              titulo="Datos personales"
              descripcion={SECCIONES_FORM[1].descripcion}
            >
              <div className="grid gap-4 sm:grid-cols-2">
                <Campo
                  id="campo-nombres"
                  etiqueta="Nombres"
                  error={errores.nombres}
                  actualizando={gris('nombres')}
                >
                  <Entrada
                    value={datos.nombres}
                    onChange={e => set('nombres', e.target.value)}
                    placeholder="Sofía Valeria"
                    error={!!errores.nombres}
                  />
                </Campo>

                <Campo
                  id="campo-apellidos"
                  etiqueta="Apellidos"
                  error={errores.apellidos}
                  actualizando={gris('apellidos')}
                >
                  <Entrada
                    value={datos.apellidos}
                    onChange={e => set('apellidos', e.target.value)}
                    placeholder="Ríos Quispe"
                    error={!!errores.apellidos}
                  />
                </Campo>

                <Campo
                  id="campo-email"
                  etiqueta="Correo"
                  error={errores.email}
                  actualizando={gris('email')}
                >
                  <Entrada
                    icono={AtSign}
                    type="email"
                    value={datos.email}
                    onChange={e => set('email', e.target.value)}
                    placeholder={`nombre.apellido@${DOMINIO}`}
                    error={!!errores.email}
                  />
                </Campo>

                <Campo etiqueta="Teléfono" actualizando={gris('telefono')}>
                  <Entrada
                    icono={Phone}
                    value={datos.telefono}
                    onChange={e => set('telefono', e.target.value)}
                    placeholder="+51 999 999 999"
                  />
                </Campo>

                <Campo etiqueta="Tipo de documento" actualizando={gris('docTipo')}>
                  <SelectMenu
                    etiqueta="Tipo de documento"
                    valor={datos.docTipo}
                    opciones={[{ valor: '', etiqueta: 'Sin documento' }, ...opciones(DOCUMENTOS)]}
                    onCambio={v => set('docTipo', v)}
                  />
                </Campo>

                <Campo
                  id="campo-docNumero"
                  etiqueta="Número"
                  error={errores.docNumero}
                  actualizando={gris('docNumero')}
                >
                  <Entrada
                    icono={IdCard}
                    value={datos.docNumero}
                    onChange={e => set('docNumero', e.target.value)}
                    placeholder="12345678"
                    error={!!errores.docNumero}
                  />
                </Campo>
              </div>
            </Seccion>

            {/* ── Vínculo con el colegio ── */}
            <Seccion
              id="academico"
              titulo="Vínculo con el colegio"
              descripcion={SECCIONES_FORM[2].descripcion}
            >
              {rol === 'alumnos' && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Campo etiqueta="Fecha de nacimiento" actualizando={gris('fechaNacimiento')}>
                      <SelectorFecha
                        modo="fecha"
                        valor={datos.fechaNacimiento}
                        onCambio={valor => set('fechaNacimiento', valor)}
                        etiqueta="Fecha de nacimiento"
                        placeholder="dd/mm/aaaa"
                        max={new Date().toISOString().slice(0, 10)}
                      />
                    </Campo>

                    <Campo etiqueta="Sexo" actualizando={gris('sexo')}>
                      <SelectMenu
                        etiqueta="Sexo"
                        valor={datos.sexo}
                        opciones={[
                          { valor: '', etiqueta: 'Sin registrar' },
                          { valor: 'F', etiqueta: 'Femenino' },
                          { valor: 'M', etiqueta: 'Masculino' },
                        ]}
                        onCambio={v => set('sexo', v)}
                      />
                    </Campo>

                    <Campo
                      etiqueta="Dirección"
                      className="sm:col-span-2"
                      pista="La que figura en su perfil; el alumno también la puede actualizar desde ahí."
                      actualizando={gris('direccion')}
                    >
                      <Entrada
                        value={datos.direccion}
                        onChange={e => set('direccion', e.target.value)}
                        placeholder="Calle, número y distrito"
                      />
                    </Campo>
                  </div>

                  <Campo
                    etiqueta="Aula"
                    pista="Matricularlo en un aula es lo que le da horario, cursos y pensiones."
                  >
                    {edicion ? (
                      <p className="flex h-11 items-center rounded-[7px] border border-outline-variant bg-surface px-4 text-xs text-on-surface-variant">
                        {edicion.alumno?.aula ?? 'Sin aula'}
                        {edicion.alumno?.aula ? ' · se cambia desde el aula' : ''}
                      </p>
                    ) : (
                      <SelectMenu
                        icono={GraduationCap}
                        etiqueta="Aula"
                        valor={datos.aulaId}
                        opciones={[{ valor: '', etiqueta: 'Matricular después' }, ...opcionesAula]}
                        onCambio={v => set('aulaId', v)}
                      />
                    )}
                  </Campo>

                  {/* Los apoderados que ya tiene, cada uno con su botón para
                      desvincularlo: corta el acceso en el acto, sin esperar
                      a «Guardar». */}
                  {edicion?.alumno && (
                    <Campo
                      etiqueta="Apoderados vinculados"
                      pista="Quienes responden por el alumno y ven sus datos en el portal de padres."
                    >
                      <ApoderadosDelAlumno
                        apoderados={edicion.alumno.apoderados}
                        onDesvincular={async apoderadoId => {
                          if (!edicion.perfilId) return
                          await acciones.desvincular(apoderadoId, edicion.perfilId)
                          recargar()
                        }}
                      />
                    </Campo>
                  )}

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Campo
                      etiqueta={
                        edicion?.alumno?.apoderados.length ? 'Vincular otro apoderado' : 'Vincular apoderado'
                      }
                      pista="Escribí su nombre o su correo. Se vincula al guardar."
                    >
                      <BuscadorApoderado
                        apoderados={apoderados.perfiles}
                        cargando={apoderados.cargando}
                        excluir={edicion?.alumno?.apoderados.map(a => a.apoderadoId) ?? []}
                        valor={datos.vinculadoA}
                        onCambio={v => set('vinculadoA', v)}
                      />
                    </Campo>
                    <Campo etiqueta="Parentesco">
                      <SelectMenu
                        etiqueta="Parentesco"
                        valor={datos.parentesco}
                        opciones={PARENTESCOS.map(p => ({ valor: p.valor, etiqueta: p.etiqueta }))}
                        onCambio={v => set('parentesco', v)}
                      />
                    </Campo>
                  </div>
                  {datos.vinculadoA && (
                    <Casilla
                      marcada={principal}
                      onCambio={() => setPrincipal(p => !p)}
                      titulo="Apoderado principal"
                      descripcion="Es quien recibe los avisos críticos. Solo puede haber uno por alumno."
                    />
                  )}
                </>
              )}

              {rol === 'docentes' && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <Campo
                    etiqueta="Especialidad"
                    pista="Es lo que se ve en el directorio de docentes."
                    actualizando={gris('especialidad')}
                  >
                    <SelectMenu
                      etiqueta="Especialidad"
                      valor={datos.especialidad}
                      opciones={[{ valor: '', etiqueta: 'Sin especialidad' }, ...opciones(areas)]}
                      onCambio={v => set('especialidad', v)}
                    />
                  </Campo>

                  <Campo etiqueta="Condición" actualizando={gris('condicion')}>
                    <SelectMenu
                      etiqueta="Condición"
                      valor={datos.condicion}
                      opciones={CONDICIONES.map(c => ({
                        valor: c.valor,
                        etiqueta: c.etiqueta,
                      }))}
                      onCambio={v => set('condicion', v)}
                    />
                  </Campo>

                  {/* Los dos los puede cargar también el docente desde su
                      perfil: lo que cambie uno lo ve el otro al instante. */}
                  <Campo etiqueta="Fecha de nacimiento" actualizando={gris('fechaNacimiento')}>
                    <SelectorFecha
                      modo="fecha"
                      valor={datos.fechaNacimiento}
                      onCambio={valor => set('fechaNacimiento', valor)}
                      etiqueta="Fecha de nacimiento"
                      placeholder="dd/mm/aaaa"
                      max={new Date().toISOString().slice(0, 10)}
                    />
                  </Campo>

                  <Campo etiqueta="Dirección" actualizando={gris('direccion')}>
                    <Entrada
                      value={datos.direccion}
                      onChange={e => set('direccion', e.target.value)}
                      placeholder="Calle, número y distrito"
                    />
                  </Campo>

                  {edicion?.docente && (
                    <p className="text-[11px] leading-4 text-on-surface-variant sm:col-span-2">
                      Lleva {edicion.docente.clases} clase
                      {edicion.docente.clases === 1 ? '' : 's'} asignada
                      {edicion.docente.clases === 1 ? '' : 's'}. Los cursos que dicta se ponen y se
                      retiran desde el aula.
                    </p>
                  )}
                </div>
              )}

              {rol === 'padres' && (
                <>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <Campo etiqueta="Ocupación" actualizando={gris('ocupacion')}>
                      <Entrada
                        value={datos.ocupacion}
                        onChange={e => set('ocupacion', e.target.value)}
                        placeholder="Contadora"
                      />
                    </Campo>

                    <Campo etiqueta="Distrito" actualizando={gris('distrito')}>
                      <Entrada
                        value={datos.distrito}
                        onChange={e => set('distrito', e.target.value)}
                        placeholder="Miraflores"
                      />
                    </Campo>

                    <Campo
                      etiqueta="Dirección"
                      className="sm:col-span-2"
                      pista="La del apoderado; es la que figura en la ficha del alumno."
                      actualizando={gris('direccion')}
                    >
                      <Entrada
                        value={datos.direccion}
                        onChange={e => set('direccion', e.target.value)}
                        placeholder="Av. Siempre Viva 742"
                      />
                    </Campo>
                  </div>

                  {/* A quién representa sale de lo que se vinculó desde la
                      cuenta de cada alumno: acá solo se lee. */}
                  <Campo
                    etiqueta="Representa a"
                    pista="Se vincula y se desvincula desde la cuenta de cada alumno. Es lo que decide qué ve en su portal."
                  >
                    <AlumnosQueRepresenta pupilos={edicion?.apoderado?.pupilos ?? []} />
                  </Campo>
                </>
              )}
            </Seccion>

            {/* ── Acceso ── */}
            <Seccion id="acceso" titulo="Acceso" descripcion={SECCIONES_FORM[3].descripcion}>
              <Campo
                id="campo-clave"
                etiqueta={edicion ? 'Contraseña nueva' : 'Contraseña temporal'}
                error={errores.clave}
                pista={
                  edicion
                    ? 'Se aplica al guardar y cierra en el acto las sesiones abiertas de la cuenta. Vacía, no cambia; «Restablecer» sin escribir nada genera una provisional.'
                    : 'Si se deja vacía, la genera el servidor y se enseña una única vez.'
                }
              >
                <div className="flex items-center gap-2">
                  <Entrada
                    icono={KeyRound}
                    type={verClave ? 'text' : 'password'}
                    value={clave}
                    onChange={e => setClave(e.target.value)}
                    placeholder={edicion ? 'Vacía para no cambiarla' : '••••••••'}
                    className="flex-1"
                    error={!!errores.clave}
                    accion={
                      <button
                        type="button"
                        onClick={() => setVerClave(v => !v)}
                        aria-label={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                        className="flex shrink-0 text-on-surface-variant transition-colors hover:text-on-surface"
                      >
                        {verClave ? (
                          <EyeOff size={15} strokeWidth={1.75} />
                        ) : (
                          <Eye size={15} strokeWidth={1.75} />
                        )}
                      </button>
                    }
                  />
                  <button type="button" onClick={generarClave} className={BOTON_SECUNDARIO}>
                    <RefreshCw size={14} strokeWidth={2} />
                    Generar
                  </button>

                  {edicion && (
                    <button
                      type="button"
                      onClick={restablecer}
                      disabled={guardando}
                      className={BOTON_SECUNDARIO}
                    >
                      <KeyRound size={14} strokeWidth={2} />
                      Restablecer
                    </button>
                  )}
                </div>

                {edicion?.debeCambiarContrasena && (
                  <p className="mt-2 text-[11px] font-medium text-on-surface-variant">
                    La cuenta tiene que cambiar su contraseña al entrar.
                  </p>
                )}
              </Campo>

              <Casilla
                marcada={activa}
                onCambio={() => setActiva(v => !v)}
                titulo="Cuenta activa"
                descripcion="Si se desmarca, la cuenta existe pero no puede ingresar; suspenderla cierra sus sesiones."
              />

              {edicion && (
                <p className="text-[11px] leading-4 text-on-surface-variant">
                  Alta el{' '}
                  {new Date(edicion.creadoEn).toLocaleDateString('es-PE', {
                    day: '2-digit',
                    month: 'short',
                    year: 'numeric',
                  })}
                  {' · '}
                  {edicion.ultimoAccesoEn
                    ? `último ingreso el ${new Date(edicion.ultimoAccesoEn).toLocaleDateString(
                        'es-PE',
                        { day: '2-digit', month: 'short', year: 'numeric' }
                      )}`
                    : 'nunca ingresó'}
                </p>
              )}
            </Seccion>
          </div>

          <IndiceFormulario secciones={SECCIONES_FORM} activa={seccionActiva} />
        </div>
      </form>
    </AppShell>
  )
}

/**
 * Las áreas del plan, como sugerencias de especialidad.
 *
 * La especialidad es texto libre en la base, pero ofrecer las áreas reales
 * evita que el directorio acabe con «Matemática», «Matemáticas» y «MAT» como
 * si fueran tres cosas distintas.
 */
function useAreasDeEspecialidad() {
  const { areas } = useAreas()
  return { areas: areas.map(a => a.nombre) }
}
