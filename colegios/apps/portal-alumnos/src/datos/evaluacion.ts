/**
 * Rendir una evaluación, de principio a fin.
 *
 * Reúne las tres cosas que hacen falta y que viven en sitios distintos: el
 * cuestionario (actividades), el intento (entregas) y lo que el alumno ya tenga
 * hecho (su entrega). La pantalla se queda con pintar.
 *
 * Decisiones que conviene tener presentes:
 *
 *  · El intento se abre **cuando el alumno lo pide**, no al montar la página.
 *    Los intentos son contados —normalmente uno— y abrirlo al entrar gastaba
 *    el único por pulsar un enlace sin querer.
 *
 *  · **Salir es enviar.** Una vez empezada, dejar la evaluación —otro enlace,
 *    el botón atrás, cerrar o recargar la pestaña— la envía con lo respondido
 *    hasta ese momento. Si el envío al salir no llegó a destino, el intento
 *    queda abierto en el servidor (`intentoEnCurso`) y se envía con lo
 *    autoguardado la próxima vez que se abra la evaluación: no se retoma,
 *    porque salir a consultar y volver a responder es justo lo que se evita.
 *
 *  · El cronómetro se mide contra `iniciadoEn`, que lo fija el servidor.
 *    Contarlo desde que la pantalla se montó dejaría el límite en manos del
 *    navegador, que es justo lo que el examinado controla. Y para que
 *    *se vea* correr hace falta un temporizador propio: `useAhora()` da la
 *    hora de cuando se montó el componente, no una que seguir tickeando.
 *
 *  · Cada respuesta se autoguarda en cuanto se da, no solo al enviar. Es lo
 *    que hace que una desconexión a mitad de examen no borre lo ya hecho: el
 *    servidor cierra solo el intento vencido con lo que tenga guardado la
 *    próxima vez que alguien lo lee, y ya no admite un intento nuevo porque
 *    el cupo se gasta al abrir, no al enviar.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  api,
  ErrorApi,
  useAccion,
  useConsulta,
  useSesion,
  type Cuestionario,
  type EntregaPropia,
  type IntentoAbierto,
  type IntentoEnCurso,
  type IntentoRevision,
} from '@kooaly/api'
import type { Pregunta, Quiz } from '../data/quiz'

/** Lo respondido en una pregunta, según su tipo. */
export type Respuesta =
  | { tipo: 'opcion'; elegidas: string[] }
  | { tipo: 'texto'; texto: string }
  | { tipo: 'archivo'; archivoIds: string[]; nombres: string[] }

/**
 * En qué punto está la pantalla. `cerrando` es el envío de un intento que
 * quedó abierto de una salida anterior.
 */
export type FaseEvaluacion = 'antes' | 'rindiendo' | 'cerrando' | 'enviada'

/** Cuánto esperar tras la última tecla antes de autoguardar una respuesta escrita. */
const DEMORA_AUTOGUARDADO_MS = 900

export function useEvaluacion(actividadId: string | undefined) {
  const { actor } = useSesion()

  const consulta = useConsulta(
    senal =>
      actividadId ? api.cuestionario(actividadId, senal) : Promise.resolve(null),
    [actividadId],
    { temas: ['actividades'] }
  )

  /* Lo que ya haya entregado. Es lo que distingue «no la rendiste» de «la
     rendiste y estás viendo el resultado»: sin esto, volver a la evaluación
     después de enviarla la ofrecía otra vez como si nada. */
  const entrega = useConsulta(
    senal =>
      actividadId
        ? api.miEntrega(actividadId, senal)
        : Promise.resolve(null as EntregaPropia | null),
    [actividadId],
    { temas: ['entregas', 'calificacion'] }
  )

  /* El último intento enviado aporta los datos del cierre: cuánto tardó y
     cuántas preguntas respondió. Es una lectura auxiliar; si falla no impide
     abrir ni rendir la evaluación. */
  const intentoGuardado = useConsulta(
    senal =>
      actividadId && actor?.alumnoId
        ? api.intentoDe(actividadId, actor.alumnoId, senal)
        : Promise.resolve(null as IntentoRevision | null),
    [actividadId, actor?.alumnoId],
    { temas: ['entregas', 'calificacion'] }
  )

  /* El que quedó a medio rendir, si lo hay: un refresco de página no debe
     ofrecer «empezar» cuando en realidad hay un examen en curso. */
  const intentoEnCurso = useConsulta(
    senal =>
      actividadId
        ? api.intentoEnCurso(actividadId, senal)
        : Promise.resolve(null as IntentoEnCurso | null),
    [actividadId],
    { temas: ['entregas'] }
  )

  const [intento, setIntento] = useState<IntentoAbierto | null>(null)
  const [respuestas, setRespuestas] = useState<Record<string, Respuesta>>({})
  const [enviada, setEnviada] = useState(false)
  const [restante, setRestante] = useState<number | null>(null)

  const quiz: Quiz | null = useMemo(() => aQuiz(consulta.datos), [consulta.datos])

  /* Se refleja el cierre tanto si el envío explícito tuvo éxito como si el
     servidor ya lo había cerrado solo por autoguardado vencido: en los dos
     casos el intento terminó y lo que corresponde es leer el resultado. */
  const cerrar = useCallback(() => {
    setEnviada(true)
    entrega.recargar()
    intentoGuardado.recargar()
    intentoEnCurso.recargar()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  /*
   * Un intento que sigue abierto al entrar es de una salida anterior —una
   * pestaña cerrada, una recarga, un corte— cuyo envío al salir no llegó.
   * Salir de la evaluación es enviarla, así que se envía acá con lo que el
   * servidor tenga autoguardado, y la pantalla pasa al cierre.
   *
   * `atendido` marca el que ya se mandó: sin la marca, cada recarga de
   * `intentoEnCurso` —por ejemplo, la que sigue al envío— lo volvería a
   * intentar. El que se abrió en esta misma pantalla no se toca.
   */
  const [atendido, setAtendido] = useState<string | null>(null)
  const [cerrandoAbierto, setCerrandoAbierto] = useState(false)
  const [errorCierre, setErrorCierre] = useState<ErrorApi | null>(null)
  const quedoAbierto = intentoEnCurso.datos
  const pendienteDeCerrar =
    !enviada &&
    !!quedoAbierto &&
    quedoAbierto.intentoId !== intento?.id &&
    (quedoAbierto.intentoId !== atendido || cerrandoAbierto)

  useEffect(() => {
    if (!quedoAbierto || enviada) return
    if (quedoAbierto.intentoId === atendido || quedoAbierto.intentoId === intento?.id) return

    setAtendido(quedoAbierto.intentoId)
    setCerrandoAbierto(true)
    setErrorCierre(null)
    api
      .enviarIntento(quedoAbierto.intentoId, [])
      .then(
        enviado => {
          setIntento(enviado)
          cerrar()
        },
        problema => {
          /* Ya cerrado: el envío al salir sí había llegado, o el servidor lo
             cerró por vencido. Cualquier otro fallo deja el aviso y la
             recarga lo vuelve a intentar. */
          if (problema instanceof ErrorApi && problema.codigo === 'REGLA_VIOLADA') {
            cerrar()
          } else {
            setAtendido(null)
            setErrorCierre(problema instanceof ErrorApi ? problema : ErrorApi.sinConexion())
          }
        }
      )
      .finally(() => setCerrandoAbierto(false))
  }, [quedoAbierto, enviada, atendido, intento?.id, cerrar])

  const abrir = useAccion(async () => {
    if (!actividadId) return
    const nuevo = await api.iniciarIntento(actividadId)
    setIntento(nuevo)
    setEnviada(false)
    setRespuestas({})
    return nuevo
  })

  const enviar = useAccion(async () => {
    if (!intento || !quiz) return
    try {
      const enviado = await api.enviarIntento(
        intento.id,
        quiz.preguntas.map(p => aEntrada(p.id, respuestas[p.id]))
      )
      setIntento(enviado)
    } catch (problema) {
      /* «Ya fue enviado» solo puede significar que el autoguardado lo cerró
         primero al notar que el tiempo se había acabado: no es un fallo, es
         la misma evaluación llegando a su fin por otro camino. */
      if (!(problema instanceof ErrorApi) || problema.codigo !== 'REGLA_VIOLADA') {
        throw problema
      }
    }
    cerrar()
    /* Quien espera el envío para seguir —el aviso de salida— necesita saber
       que llegó: `ejecutar` devuelve vacío cuando falla. */
    return true
  })

  /* Cada pregunta autoguarda por su cuenta y con su propia demora: una de
     texto espera a que el alumno deje de teclear, las demás van al toque. */
  const temporizadores = useRef<Record<string, ReturnType<typeof setTimeout>>>({})
  useEffect(() => {
    const pendientes = temporizadores.current
    return () => {
      for (const t of Object.values(pendientes)) clearTimeout(t)
    }
  }, [])

  const autoguardar = useCallback(
    (intentoId: string, preguntaId: string, respuesta: Respuesta) => {
      api.guardarRespuesta(intentoId, aEntrada(preguntaId, respuesta)).catch(problema => {
        if (problema instanceof ErrorApi && problema.codigo === 'REGLA_VIOLADA') {
          cerrar()
          return
        }
        /* Cualquier otro fallo —una red que va y viene— se queda callado: es
           un autoguardado, y el envío final vuelve a mandar lo mismo. */
      })
    },
    [cerrar]
  )

  const responder = useCallback(
    (preguntaId: string, respuesta: Respuesta) => {
      setRespuestas(previas => ({ ...previas, [preguntaId]: respuesta }))

      const intentoId = intento?.id
      if (!intentoId) return

      if (respuesta.tipo === 'texto') {
        clearTimeout(temporizadores.current[preguntaId])
        temporizadores.current[preguntaId] = setTimeout(() => {
          delete temporizadores.current[preguntaId]
          autoguardar(intentoId, preguntaId, respuesta)
        }, DEMORA_AUTOGUARDADO_MS)
        return
      }

      clearTimeout(temporizadores.current[preguntaId])
      autoguardar(intentoId, preguntaId, respuesta)
    },
    [intento?.id, autoguardar]
  )

  /*
   * El cronómetro de verdad: tickea cada segundo mientras se está rindiendo,
   * medido siempre contra `iniciadoEn` del servidor y no contra cuántas
   * veces tocó el intervalo. Sin límite, se apaga: la pantalla esconde el
   * reloj en vez de enseñar una cuenta que no significa nada.
   */
  useEffect(() => {
    if (!intento || enviada || !quiz?.limiteSegundos) {
      setRestante(null)
      return
    }

    const limite = quiz.limiteSegundos
    const inicio = new Date(intento.iniciadoEn).getTime()
    const calcular = () => Math.max(0, Math.round(limite - (Date.now() - inicio) / 1000))

    setRestante(calcular())
    const id = setInterval(() => setRestante(calcular()), 1000)
    return () => clearInterval(id)
  }, [intento, enviada, quiz?.limiteSegundos])

  const fase: FaseEvaluacion = enviada
    ? 'enviada'
    : pendienteDeCerrar
      ? 'cerrando'
      : intento && !intento.enviadoEn
        ? 'rindiendo'
        : /* Ya la rindió en otro momento: se abre directamente en el cierre. */
          entrega.datos && entrega.datos.estado !== 'pendiente'
          ? 'enviada'
          : 'antes'

  /*
   * Cerrar o recargar la pestaña a mitad de examen. El navegador pregunta
   * con su propio aviso —no deja poner uno a medida— y, si el alumno sale
   * igual, `pagehide` manda el intento con lo que hay en pantalla, incluida
   * la respuesta escrita que todavía no llegó a autoguardarse.
   *
   * Lo que se envía se lee de una referencia: el escuchador se registra una
   * sola vez por examen y tiene que mandar las respuestas del último momento,
   * no las del render en que se registró.
   */
  const alSalir = useRef<() => void>(() => {})
  useEffect(() => {
    alSalir.current = () => {
      if (!intento || !quiz) return
      api.enviarIntentoAlSalir(
        intento.id,
        quiz.preguntas.map(p => aEntrada(p.id, respuestas[p.id]))
      )
    }
  }, [intento, quiz, respuestas])

  const rindiendo = fase === 'rindiendo'
  useEffect(() => {
    if (!rindiendo) return
    const avisar = (e: BeforeUnloadEvent) => {
      e.preventDefault()
      /* Navegadores viejos solo preguntan si además se asigna esto. */
      e.returnValue = ''
    }
    const enviarAlSalir = () => alSalir.current()
    window.addEventListener('beforeunload', avisar)
    window.addEventListener('pagehide', enviarAlSalir)
    return () => {
      window.removeEventListener('beforeunload', avisar)
      window.removeEventListener('pagehide', enviarAlSalir)
    }
  }, [rindiendo])

  const resumenIntento = useMemo(() => {
    if (intentoGuardado.datos) return resumirIntento(intentoGuardado.datos)
    if (!intento?.enviadoEn) return null

    return {
      duracionSegundos: segundosEntre(intento.iniciadoEn, intento.enviadoEn),
      respondidas: quiz
        ? quiz.preguntas.filter(p => estaRespondida(p, respuestas)).length
        : 0,
    }
  }, [intentoGuardado.datos, intento, quiz, respuestas])

  const recargar = () => {
    consulta.recargar()
    entrega.recargar()
    intentoGuardado.recargar()
    setErrorCierre(null)
    intentoEnCurso.recargar()
  }

  return {
    quiz,
    fase,
    intento,
    respuestas,
    restante,
    entrega: entrega.datos,
    resumenIntento,
    intentosUsados: intento?.numero ?? quiz?.intentosUsados ?? 0,
    responder,
    abrir,
    enviar,
    cargando: consulta.cargando || entrega.cargando || intentoEnCurso.cargando,
    refrescando:
      consulta.refrescando || entrega.refrescando || intentoEnCurso.refrescando,
    error: consulta.error ?? entrega.error ?? errorCierre,
    recargar,
  }
}

function resumirIntento(intento: IntentoRevision): {
  duracionSegundos: number | null
  respondidas: number
} {
  return {
    duracionSegundos: intento.enviadoEn
      ? segundosEntre(intento.iniciadoEn, intento.enviadoEn)
      : null,
    respondidas: intento.preguntas.filter(p => {
      if (p.tipo === 'opcion') return p.opciones.some(o => o.marcada)
      if (p.tipo === 'texto') return Boolean(p.texto?.trim())
      return p.archivos.length > 0
    }).length,
  }
}

function segundosEntre(inicio: string, fin: string): number {
  return Math.max(
    0,
    Math.round((new Date(fin).getTime() - new Date(inicio).getTime()) / 1000)
  )
}

/** ¿Tiene contenido de verdad, o está marcada pero vacía? */
export function estaRespondida(
  pregunta: Pregunta,
  respuestas: Record<string, Respuesta>
): boolean {
  const r = respuestas[pregunta.id]
  if (!r) return false
  if (r.tipo === 'opcion') return r.elegidas.length > 0
  if (r.tipo === 'texto') return r.texto.trim().length > 0
  return r.archivoIds.length > 0
}

function aQuiz(cuestionario: Cuestionario | null): Quiz | null {
  if (!cuestionario) return null

  return {
    actividadId: cuestionario.actividadId,
    titulo: cuestionario.titulo,
    limiteSegundos: cuestionario.limiteSegundos,
    intentosMax: cuestionario.intentosMax,
    intentosUsados: cuestionario.intentosUsados,
    puntajeTotal: cuestionario.puntajeTotal,
    preguntas: cuestionario.preguntas.map(p => ({
      id: p.id,
      tipo: p.tipo,
      enunciado: p.enunciado,
      puntaje: p.puntaje,
      ...(p.ayuda ? { ayuda: p.ayuda } : {}),
      archivos: p.archivos ?? [],
      ...(p.tipo === 'opcion'
        ? { opciones: p.opciones, multiple: p.multiple }
        : {}),
    })),
  }
}

/**
 * Una respuesta en la forma que espera el servidor, sea para autoguardar una
 * sola o para mandarlas todas juntas al enviar.
 *
 * Las preguntas sin responder viajan igual, vacías: así el intento queda con
 * una fila por pregunta y la revisión del docente enseña la que se dejó en
 * blanco en lugar de omitirla.
 */
function aEntrada(preguntaId: string, respuesta: Respuesta | undefined) {
  if (!respuesta) return { preguntaId }

  if (respuesta.tipo === 'opcion') {
    return { preguntaId, opcionesIds: respuesta.elegidas }
  }
  if (respuesta.tipo === 'texto') {
    return { preguntaId, texto: respuesta.texto }
  }
  return { preguntaId, archivoIds: respuesta.archivoIds }
}
