import { useEffect, useRef, useState, type PointerEvent, type ReactNode } from 'react'
import { AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowUp, Check, Circle, Copy, Download, Eye, EyeOff, Grip, ImagePlus, Layers, LockKeyhole, MousePointer2, QrCode, Redo2, Square, Trash2, Type, Undo2, UnlockKeyhole, X } from 'lucide-react'
import type { CampoCredencial, DisenoCredencialQr, PiezaCredencial } from '@kooaly/api'
import { mensajeAmable } from '@kooaly/api'
import VistaCredencial from '../asistencia/VistaCredencial'
import { ALUMNO_EJEMPLO, errorDisenoCredencial, limitarPieza, piezaCredencial, plantillaCredencial } from '../asistencia/disenoCredencial'
import { generarCredencialesQr } from '../asistencia/credencialesQr'
import { prepararImagenCredencial } from './imagenCredencial'
import { BOTON_FANTASMA, BOTON_ICONO_FANTASMA, BOTON_PRIMARIO, BOTON_SECUNDARIO } from '../ui/boton'
import { Casilla } from '../ui/formulario'
import SelectMenu from '../ui/SelectMenu'
import './editor-credencial.css'

const CAMPOS: { valor: CampoCredencial; nombre: string }[] = [{ valor: 'nombre', nombre: 'Nombre del alumno' }, { valor: 'grado', nombre: 'Grado y sección' }, { valor: 'codigo', nombre: 'Código del alumno' }, { valor: 'colegio', nombre: 'Nombre del colegio' }, { valor: 'libre', nombre: 'Texto libre' }]
const numero = (n: number) => Math.round(n * 100) / 100
function Campo({ titulo, children }: { titulo: string; children: ReactNode }) { return <label className="ce-campo"><span>{titulo}</span>{children}</label> }
function Numero({ titulo, valor, cambiar, min = 0, max = 260, paso = .5 }: { titulo: string; valor: number; cambiar: (n: number) => void; min?: number; max?: number; paso?: number }) {
  return <Campo titulo={titulo}><input type="number" aria-label={titulo} min={min} max={max} step={paso} value={numero(valor)} onChange={e => { if (e.target.value !== '' && Number.isFinite(e.target.valueAsNumber)) cambiar(Math.max(min, Math.min(max, e.target.valueAsNumber))) }}/></Campo>
}
function Color({ titulo, valor, cambiar }: { titulo: string; valor: string; cambiar: (n: string) => void }) { return <Campo titulo={titulo}><span className="ce-color"><input aria-label={titulo} type="color" value={valor} onChange={e => cambiar(e.target.value)}/><span>{valor.toUpperCase()}</span></span></Campo> }

export default function EditorCredencialQr({ inicial, colegio, logo, onGuardar, onCerrar }: { inicial: DisenoCredencialQr; colegio: string; logo: string; onGuardar: (d: DisenoCredencialQr) => Promise<void>; onCerrar: () => void }) {
  const dialogo = useRef<HTMLDialogElement>(null)
  const lienzo = useRef<SVGSVGElement>(null)
  const arrastre = useRef<{ x: number; y: number; pieza: PiezaCredencial; modo: 'mover' | 'tamano' } | null>(null)
  const [historia, setHistoria] = useState<{ pasado: DisenoCredencialQr[]; actual: DisenoCredencialQr; futuro: DisenoCredencialQr[] }>({ pasado: [], actual: inicial, futuro: [] })
  const d = historia.actual
  const [seleccion, setSeleccion] = useState<string | null>(null)
  const [panel, setPanel] = useState<'diseno' | 'elementos' | 'propiedades'>('diseno')
  const p = d.piezas.find(v => v.id === seleccion)
  const [guardado, setGuardado] = useState(JSON.stringify(inicial))
  const [ocupado, setOcupado] = useState<'guardar' | 'pdf' | 'imagen' | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [aviso, setAviso] = useState(false)
  const [salida, setSalida] = useState(false)
  const [rejilla, setRejilla] = useState(false)
  const cambiado = JSON.stringify(d) !== guardado
  const problema = errorDisenoCredencial(d)
  useEffect(() => {
    const modal = dialogo.current!
    modal.showModal()
    const anterior = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => { document.body.style.overflow = anterior }
  }, [])

  function seleccionar(id: string | null) { setSeleccion(id); setPanel(id ? 'propiedades' : 'diseno') }

  function cambiar(siguiente: DisenoCredencialQr | ((actual: DisenoCredencialQr) => DisenoCredencialQr), recordar = true) {
    setHistoria(h => ({ pasado: recordar ? [...h.pasado.slice(-39), h.actual] : h.pasado, actual: typeof siguiente === 'function' ? siguiente(h.actual) : siguiente, futuro: [] }))
    setError(null); setAviso(false)
  }
  const editarPieza = (cambios: Partial<PiezaCredencial>) => cambiar(actual => ({ ...actual, piezas: actual.piezas.map(v => v.id === seleccion ? limitarPieza({ ...v, ...cambios }, actual) : v) }))
  function deshacer() { setHistoria(h => h.pasado.length ? { pasado: h.pasado.slice(0, -1), actual: h.pasado.at(-1)!, futuro: [h.actual, ...h.futuro] } : h) }
  function rehacer() { setHistoria(h => h.futuro.length ? { pasado: [...h.pasado, h.actual], actual: h.futuro[0], futuro: h.futuro.slice(1) } : h) }
  function agregar(pieza: PiezaCredencial, fondo = false) {
    if (d.piezas.length >= 30) { setError('Puedes añadir hasta 30 elementos.'); return }
    cambiar(actual => ({ ...actual, piezas: fondo ? [limitarPieza(pieza, actual), ...actual.piezas] : [...actual.piezas, limitarPieza(pieza, actual)] }))
    seleccionar(pieza.id)
  }
  function agregarTexto(campo: CampoCredencial) { agregar(piezaCredencial('texto', { nombre: CAMPOS.find(v => v.valor === campo)!.nombre, campo, x: 6, y: d.alto / 2, ancho: d.ancho - 12, alto: 12, texto: 'Tu texto aquí' })) }
  function eliminar() { if (!p || p.tipo === 'qr') return; cambiar({ ...d, piezas: d.piezas.filter(v => v.id !== p.id) }); seleccionar(null) }
  function ordenar(direccion: number) {
    if (!p || p.tipo === 'qr') return
    const piezas = [...d.piezas], indice = piezas.findIndex(v => v.id === p.id), destino = Math.max(0, Math.min(piezas.length - 1, indice + direccion))
    piezas.splice(indice, 1); piezas.splice(destino, 0, p); cambiar({ ...d, piezas })
  }
  function cerrar() { if (ocupado) return; if (cambiado) setSalida(true); else onCerrar() }
  async function guardar() {
    if (problema || ocupado) return
    setOcupado('guardar'); setError(null)
    try { await onGuardar(d); setGuardado(JSON.stringify(d)); setAviso(true); if (salida) onCerrar() } catch (fallo) { setError(mensajeAmable(fallo)) } finally { setOcupado(null) }
  }
  async function pdf() {
    if (problema || ocupado) return
    setOcupado('pdf'); setError(null)
    try { await generarCredencialesQr({ diseno: d, logo, institucion: colegio, alumnos: [ALUMNO_EJEMPLO], titulo: 'Vista previa del carné · Datos de ejemplo', archivo: 'Vista_previa_carne.pdf' }) } catch (fallo) { setError(mensajeAmable(fallo)) } finally { setOcupado(null) }
  }
  async function imagen(archivo: File, destino?: 'fondo' | 'pieza') {
    setOcupado('imagen'); setError(null)
    try {
      const datos = await prepararImagenCredencial(archivo)
      if (destino === 'pieza' && p) editarPieza({ imagen: datos })
      else agregar(piezaCredencial('imagen', { nombre: destino === 'fondo' ? 'Imagen de fondo' : archivo.name.slice(0, 80), imagen: datos, x: destino === 'fondo' ? 0 : 6, y: destino === 'fondo' ? 0 : 6, ancho: destino === 'fondo' ? d.ancho : Math.min(30, d.ancho), alto: destino === 'fondo' ? d.alto : Math.min(30, d.alto), ajuste: destino === 'fondo' ? 'cubrir' : 'contener' }), destino === 'fondo')
    } catch (fallo) { setError(mensajeAmable(fallo)) } finally { setOcupado(null) }
  }
  function iniciar(event: PointerEvent<SVGElement>, pieza: PiezaCredencial, modo: 'mover' | 'tamano' = 'mover') {
    event.stopPropagation(); seleccionar(pieza.id)
    if (pieza.bloqueada || ocupado) return
    event.preventDefault()
    lienzo.current?.focus()
    lienzo.current?.setPointerCapture(event.pointerId)
    const matriz = lienzo.current?.getScreenCTM()
    if (!matriz) return
    const punto = new DOMPoint(event.clientX, event.clientY).matrixTransform(matriz.inverse())
    arrastre.current = { x: punto.x, y: punto.y, pieza, modo }
    setHistoria(h => ({ ...h, pasado: [...h.pasado.slice(-39), h.actual], futuro: [] }))
  }
  function mover(event: PointerEvent<SVGSVGElement>) {
    const drag = arrastre.current, matriz = lienzo.current?.getScreenCTM()
    if (!drag || !matriz) return
    const punto = new DOMPoint(event.clientX, event.clientY).matrixTransform(matriz.inverse())
    const dx = punto.x - drag.x, dy = punto.y - drag.y
    const paso = rejilla && !event.altKey ? 1 : .1, ajustar = (v: number) => Math.round(v / paso) * paso
    const original = drag.pieza
    const cambios = drag.modo === 'mover' ? { x: ajustar(original.x + dx), y: ajustar(original.y + dy) } : { ancho: ajustar(original.ancho + dx), alto: original.tipo === 'qr' ? ajustar(original.ancho + dx) : ajustar(original.alto + dy) }
    cambiar(actual => ({ ...actual, piezas: actual.piezas.map(v => v.id === original.id ? limitarPieza({ ...original, ...cambios }, actual) : v) }), false)
  }

  return <dialog className="ce-dialogo" ref={dialogo} aria-labelledby="ce-titulo" onCancel={e => { e.preventDefault(); cerrar() }} onKeyDown={e => {
    if ((e.target as HTMLElement).matches('input,textarea,select')) return
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) rehacer(); else deshacer() }
    if (p && !p.bloqueada && e.target === lienzo.current && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(e.key)) { e.preventDefault(); const n = e.shiftKey ? 2 : .5; editarPieza({ x: p.x + (e.key === 'ArrowLeft' ? -n : e.key === 'ArrowRight' ? n : 0), y: p.y + (e.key === 'ArrowUp' ? -n : e.key === 'ArrowDown' ? n : 0) }) }
    if (e.key === 'Delete') eliminar()
  }}>
    <header className="ce-cabecera"><div><h2 id="ce-titulo">Diseño del carné</h2><p>Personaliza las credenciales de asistencia de {colegio}.</p></div><div className="ce-acciones"><button type="button" className={BOTON_SECUNDARIO} onClick={() => void pdf()} disabled={!!ocupado || !!problema}><Download size={16}/>{ocupado === 'pdf' ? 'Generando…' : 'Probar PDF'}</button><button type="button" className={BOTON_ICONO_FANTASMA} aria-label="Cerrar editor" onClick={cerrar}><X size={20} strokeWidth={1.75}/></button></div></header>
    <div className="ce-cuerpo">
      <div className="ce-panel-tabs" role="tablist" aria-label="Opciones del carné" onKeyDown={e => {
        if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(e.key)) return
        e.preventDefault(); e.stopPropagation()
        const tabs = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role=tab]:not(:disabled)')]
        const actual = tabs.indexOf(e.target as HTMLButtonElement)
        const destino = e.key === 'Home' ? 0 : e.key === 'End' ? tabs.length - 1 : (actual + (e.key === 'ArrowRight' ? 1 : -1) + tabs.length) % tabs.length
        tabs[destino].click(); tabs[destino].focus()
      }}>{([{ id: 'diseno', titulo: 'Diseño' }, { id: 'elementos', titulo: 'Elementos' }, { id: 'propiedades', titulo: 'Propiedades' }] as const).map(tab => <button type="button" role="tab" id={`ce-tab-${tab.id}`} key={tab.id} tabIndex={panel === tab.id ? 0 : -1} aria-selected={panel === tab.id} aria-controls={`ce-panel-${tab.id}`} disabled={tab.id === 'propiedades' && !p} onClick={() => { setPanel(tab.id); if (tab.id === 'diseno') setSeleccion(null) }}>{tab.titulo}</button>)}</div>
      <aside id="ce-panel-elementos" role="tabpanel" aria-labelledby="ce-tab-elementos" hidden={panel !== 'elementos'} className="ce-panel ce-elementos"><h3>Añadir elemento</h3><p className="ce-nota">Elige qué quieres incluir en el carné.</p><div className="ce-agregar">{CAMPOS.map(c => <button type="button" key={c.valor} onClick={() => agregarTexto(c.valor)}><Type size={15}/>{c.nombre}</button>)}<button type="button" onClick={() => agregar(piezaCredencial('logo', { nombre: 'Logo del colegio', ancho: 18, alto: 18 }))}><ImagePlus size={15}/>Logo del colegio</button><label><ImagePlus size={15}/>Subir imagen<input aria-label="Añadir imagen al carné" type="file" accept="image/png,image/jpeg,image/webp" disabled={!!ocupado} onChange={e => { if (e.target.files?.[0]) void imagen(e.target.files[0]); e.target.value = '' }}/></label><div className="ce-formas"><button type="button" onClick={() => agregar(piezaCredencial('rectangulo', { nombre: 'Rectángulo', ancho: 30, alto: 15, color: '#dbeafe', radio: 2 }))}><Square size={15}/>Rectángulo</button><button type="button" onClick={() => agregar(piezaCredencial('elipse', { nombre: 'Círculo', ancho: 18, alto: 18, color: '#dbeafe' }))}><Circle size={15}/>Círculo</button></div></div>
        <h3 className="ce-capas-titulo"><Layers size={15}/> Capas <span>{d.piezas.length}/30</span></h3><div className="ce-capas">{[...d.piezas].reverse().map(v => <div key={v.id} className={`ce-capa ${v.id === seleccion ? 'ce-capa-activa' : ''}`}><button type="button" className="ce-capa-nombre" onClick={() => seleccionar(v.id)}><Grip size={13}/>{v.tipo === 'qr' ? <QrCode size={14}/> : v.tipo === 'texto' ? <Type size={14}/> : null}<span>{v.nombre}</span></button><button type="button" className="ce-icono" disabled={v.tipo === 'qr'} title={v.visible ? 'Ocultar elemento' : 'Mostrar elemento'} aria-label={`${v.visible ? 'Ocultar' : 'Mostrar'} ${v.nombre}`} onClick={() => cambiar({ ...d, piezas: d.piezas.map(n => n.id === v.id ? { ...n, visible: !n.visible } : n) })}>{v.visible ? <Eye size={13}/> : <EyeOff size={13}/>}</button></div>)}</div>
      </aside>
      <main className="ce-mesa"><div className="ce-herramientas"><div><span>Vista previa</span><button type="button" className={BOTON_ICONO_FANTASMA} disabled={!historia.pasado.length} onClick={deshacer} aria-label="Deshacer"><Undo2 size={16}/></button><button type="button" className={BOTON_ICONO_FANTASMA} disabled={!historia.futuro.length} onClick={rehacer} aria-label="Rehacer"><Redo2 size={16}/></button></div><span>{numero(d.ancho)} × {numero(d.alto)} mm</span><label><input type="checkbox" checked={rejilla} onChange={e => setRejilla(e.target.checked)}/>Cuadrícula</label></div>
        <div className={`ce-area ${rejilla ? 'ce-rejilla' : ''}`} onPointerDown={() => seleccionar(null)}><div className="ce-papel" style={{ aspectRatio: `${d.ancho} / ${d.alto}`, width: `min(100%, 440px, calc(100cqh * ${d.ancho / d.alto}))` }}>
          <VistaCredencial ref={lienzo} diseno={d} alumno={ALUMNO_EJEMPLO} colegio={colegio} logo={logo} tabIndex={0} onPieza={iniciar} onPointerMove={mover} onPointerUp={() => { arrastre.current = null }} onPointerCancel={() => { arrastre.current = null }} onPointerDown={e => { if (e.target === e.currentTarget) seleccionar(null); e.stopPropagation() }}>
            {p?.visible && <g className="ce-seleccion" pointerEvents="none"><rect x={p.x} y={p.y} width={p.ancho} height={p.alto} fill="none" stroke="#2d6ef0" strokeWidth=".45" strokeDasharray={p.bloqueada ? '1 1' : undefined}/>{!p.bloqueada && <rect x={p.x + p.ancho - 1.5} y={p.y + p.alto - 1.5} width="3" height="3" rx=".4" fill="white" stroke="#2d6ef0" strokeWidth=".5" pointerEvents="all" style={{ cursor: 'nwse-resize' }} onPointerDown={e => iniciar(e, p, 'tamano')}/>}</g>}
          </VistaCredencial></div></div><div className="ce-pista"><MousePointer2 size={14}/><span>Arrastra para mover · Esquina para cambiar tamaño · Flechas para ajustar</span><span>Datos de ejemplo</span></div>
      </main>
      <aside id={`ce-panel-${panel === 'propiedades' ? 'propiedades' : 'diseno'}`} role="tabpanel" aria-labelledby={`ce-tab-${panel === 'propiedades' ? 'propiedades' : 'diseno'}`} hidden={panel === 'elementos'} className="ce-panel ce-propiedades"><h3>{p ? p.nombre : 'Fondo y tamaño'}</h3>
        {p ? <>
          <Campo titulo="Nombre de la capa"><input value={p.nombre} maxLength={80} onChange={e => editarPieza({ nombre: e.target.value || 'Elemento' })}/></Campo>
          <div className="ce-dos"><Numero titulo="X (mm)" valor={p.x} cambiar={x => editarPieza({ x })}/><Numero titulo="Y (mm)" valor={p.y} cambiar={y => editarPieza({ y })}/><Numero titulo="Ancho (mm)" valor={p.ancho} min={p.tipo === 'qr' ? 24 : 1} cambiar={ancho => editarPieza({ ancho, ...(p.tipo === 'qr' ? { alto: ancho } : {}) })}/><Numero titulo="Alto (mm)" valor={p.alto} min={p.tipo === 'qr' ? 24 : 1} cambiar={alto => editarPieza({ alto, ...(p.tipo === 'qr' ? { ancho: alto } : {}) })}/></div>
          <div className="ce-alinear"><button type="button" title="Centrar horizontalmente" onClick={() => editarPieza({ x: (d.ancho - p.ancho) / 2 })}>Centrar horizontal</button><button type="button" title="Centrar verticalmente" onClick={() => editarPieza({ y: (d.alto - p.alto) / 2 })}>Centrar vertical</button></div>
          {p.tipo === 'texto' && <><Campo titulo="Contenido"><SelectMenu etiqueta="Contenido del texto" valor={p.campo} opciones={CAMPOS.map(c => ({ valor: c.valor, etiqueta: c.nombre }))} onCambio={v => editarPieza({ campo: v as CampoCredencial })}/></Campo>{p.campo === 'libre' ? <Campo titulo="Texto"><textarea aria-label="Texto del carné" value={p.texto} maxLength={500} rows={3} onChange={e => editarPieza({ texto: e.target.value })}/></Campo> : <p className="ce-nota">Se completa automáticamente para cada alumno al imprimir.</p>}<Campo titulo="Tipografía"><SelectMenu etiqueta="Tipografía" valor={p.fuente} opciones={[{ valor: 'sans', etiqueta: 'Helvetica' }, { valor: 'serif', etiqueta: 'Times' }, { valor: 'mono', etiqueta: 'Courier' }]} onCambio={v => editarPieza({ fuente: v as PiezaCredencial['fuente'] })}/></Campo><Numero titulo="Tamaño de texto (pt)" valor={p.tamano} min={5} max={64} cambiar={tamano => editarPieza({ tamano })}/><div className="ce-formato"><button type="button" aria-label="Negrita" aria-pressed={p.negrita} onClick={() => editarPieza({ negrita: !p.negrita })}><b>B</b></button>{([{ valor: 'izquierda', Icono: AlignLeft }, { valor: 'centro', Icono: AlignCenter }, { valor: 'derecha', Icono: AlignRight }] as const).map(({ valor, Icono }) => <button key={valor} type="button" aria-label={`Alinear texto ${valor}`} aria-pressed={p.alineacion === valor} onClick={() => editarPieza({ alineacion: valor })}><Icono size={16}/></button>)}</div></>}
          {['texto', 'rectangulo', 'elipse', 'qr'].includes(p.tipo) && <Color titulo={p.tipo === 'qr' ? 'Color del QR' : 'Color del elemento'} valor={p.color} cambiar={color => editarPieza({ color })}/>}
          {p.tipo === 'qr' && <><Casilla marcada={p.fondoTransparente ?? false} onCambio={() => editarPieza({ fondoTransparente: !p.fondoTransparente })} titulo="Fondo transparente" descripcion="Quita el fondo blanco del QR y deja ver el diseño del carné."/><Casilla marcada={p.logoCentro} onCambio={() => editarPieza({ logoCentro: !p.logoCentro })} titulo="Logo del colegio en el centro" descripcion="Incluye el logo institucional dentro del QR."/>{p.fondoTransparente && <p className="ce-nota">Elige un color que contraste con el fondo para que el QR se pueda leer.</p>}</>}
          {(p.tipo === 'logo' || p.tipo === 'imagen') && <><label className="ce-boton ce-subir"><ImagePlus size={15}/>{p.imagen ? 'Cambiar imagen' : 'Usar otro logo'}<input type="file" aria-label="Cambiar imagen del elemento" accept="image/png,image/jpeg,image/webp" disabled={!!ocupado} onChange={e => { if (e.target.files?.[0]) void imagen(e.target.files[0], 'pieza'); e.target.value = '' }}/></label>{p.tipo === 'logo' && p.imagen && <button type="button" className="ce-enlace" onClick={() => editarPieza({ imagen: null })}>Usar logo institucional</button>}<Campo titulo="Ajuste de imagen"><SelectMenu etiqueta="Ajuste de imagen" valor={p.ajuste} opciones={[{ valor: 'contener', etiqueta: 'Mostrar completa' }, { valor: 'cubrir', etiqueta: 'Rellenar y recortar' }]} onCambio={v => editarPieza({ ajuste: v as PiezaCredencial['ajuste'] })}/></Campo></>}
          {['imagen', 'logo', 'rectangulo'].includes(p.tipo) && <Numero titulo="Redondeado (mm)" valor={p.radio} max={40} cambiar={radio => editarPieza({ radio })}/>}
          {p.tipo !== 'qr' && <Campo titulo={`Opacidad · ${Math.round(p.opacidad * 100)} %`}><input aria-label="Opacidad del elemento" type="range" min="0" max="100" value={p.opacidad * 100} onChange={e => editarPieza({ opacidad: Number(e.target.value) / 100 })}/></Campo>}
          <div className="ce-orden"><button type="button" className="ce-boton" onClick={() => editarPieza({ bloqueada: !p.bloqueada })}>{p.bloqueada ? <UnlockKeyhole size={14}/> : <LockKeyhole size={14}/>} {p.bloqueada ? 'Desbloquear' : 'Bloquear'}</button>{p.tipo !== 'qr' && <><button type="button" className="ce-icono" title="Subir capa" aria-label="Subir capa" onClick={() => ordenar(1)}><ArrowUp size={16}/></button><button type="button" className="ce-icono" title="Bajar capa" aria-label="Bajar capa" onClick={() => ordenar(-1)}><ArrowDown size={16}/></button><button type="button" className="ce-icono" title="Duplicar elemento" aria-label="Duplicar elemento" onClick={() => agregar({ ...p, id: crypto.randomUUID(), nombre: `${p.nombre.slice(0, 70)} (copia)`, x: p.x + 2, y: p.y + 2 })}><Copy size={16}/></button><button type="button" className="ce-icono ce-peligro" title="Eliminar elemento" aria-label="Eliminar elemento" onClick={eliminar}><Trash2 size={16}/></button></>}</div>
          <button type="button" className="ce-enlace" onClick={() => seleccionar(null)}>Editar fondo y tamaño del carné</button>
        </> : <>
          <p className="ce-nota">Selecciona un elemento en la vista previa para cambiar su posición, tamaño y apariencia.</p><Color titulo="Color de fondo" valor={d.fondo} cambiar={fondo => cambiar({ ...d, fondo })}/><div className="ce-dos"><Numero titulo="Ancho del carné (mm)" valor={d.ancho} min={45} max={190} cambiar={ancho => cambiar({ ...d, ancho, piezas: d.piezas.map(v => limitarPieza(v, { ...d, ancho })) })}/><Numero titulo="Alto del carné (mm)" valor={d.alto} min={45} max={260} cambiar={alto => cambiar({ ...d, alto, piezas: d.piezas.map(v => limitarPieza(v, { ...d, alto })) })}/></div><Numero titulo="Esquinas del carné (mm)" valor={d.radio} max={20} cambiar={radio => cambiar({ ...d, radio })}/><label className={`${BOTON_SECUNDARIO} ce-subir`}><ImagePlus size={15}/>Subir fondo<input type="file" aria-label="Subir imagen de fondo" accept="image/png,image/jpeg,image/webp" disabled={!!ocupado} onChange={e => { if (e.target.files?.[0]) void imagen(e.target.files[0], 'fondo'); e.target.value = '' }}/></label><p className="ce-nota">PNG, JPG o WebP. Puedes mover y ajustar el fondo como cualquier otra imagen.</p><h3>Plantillas</h3><div className="ce-plantillas">{([{ id: 'institucional', nombre: 'Institucional', detalle: 'Vertical · 90 × 125 mm' }, { id: 'clasico', nombre: 'Clásico', detalle: 'Vertical · 90 × 125 mm' }, { id: 'horizontal', nombre: 'Horizontal', detalle: '85,6 × 54 mm' }] as const).map(v => <button type="button" key={v.id} onClick={() => { cambiar(plantillaCredencial(v.id)); seleccionar(null) }}><span>{v.nombre}</span><small>{v.detalle}</small></button>)}</div>
        </>}
      </aside>
    </div>
    <footer className="ce-pie"><span>{problema || error ? <span role="alert" className="ce-error">{problema || error}</span> : aviso ? <span role="status" className="ce-exito"><Check size={15}/>Diseño guardado.</span> : cambiado ? 'Tienes cambios sin guardar.' : 'Los datos se completan automáticamente para cada alumno.'}</span><div className="ce-acciones"><button type="button" className={BOTON_FANTASMA} onClick={cerrar}>Cancelar</button><button type="button" className={BOTON_PRIMARIO} onClick={() => void guardar()} disabled={!cambiado || !!ocupado || !!problema}>{ocupado === 'guardar' ? 'Guardando…' : 'Guardar diseño'}</button></div></footer>
    {salida && <div className="ce-salida"><div role="alertdialog" aria-labelledby="ce-salir-titulo"><button className={`${BOTON_ICONO_FANTASMA} ce-salida-x`} type="button" aria-label="Seguir editando" onClick={() => setSalida(false)}><X size={18}/></button><h3 id="ce-salir-titulo">Tienes cambios sin guardar</h3><p>Puedes guardarlos o volver al diseño anterior.</p><div><button type="button" className={BOTON_SECUNDARIO} onClick={onCerrar}>Descartar cambios</button><button type="button" className={BOTON_PRIMARIO} disabled={!!problema || !!ocupado} onClick={() => void guardar()}>Guardar y cerrar</button></div></div></div>}
  </dialog>
}
