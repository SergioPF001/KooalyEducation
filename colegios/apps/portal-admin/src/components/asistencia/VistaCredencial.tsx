import { useEffect, useId, useMemo, useState, type ReactNode, type SVGProps } from 'react'
import QRCode from 'qrcode'
import type { DisenoCredencialQr, PiezaCredencial } from '@kooaly/api'
import { contenidoQr, type AlumnoCredencial } from './contratoQr'
import { FUENTES, MM_POR_PT, ordenarPiezas, textoCredencial } from './disenoCredencial'
import { fuenteDePieza, fuentesVistaCredencial, lineasCredencial, type FuentesCredencial } from './textoCredencial'

function trazadoQr(contenido: string) {
  const qr = QRCode.create(contenido, { errorCorrectionLevel: 'H' })
  let path = ''
  for (let y = 0; y < qr.modules.size; y++) for (let x = 0; x < qr.modules.size; x++) if (qr.modules.get(y, x)) path += `M${x + 4} ${y + 4}h1v1h-1Z`
  return { path, lado: qr.modules.size + 8 }
}

export default function VistaCredencial({ diseno, alumno, colegio, logo, children, onPieza, ...props }: {
  diseno: DisenoCredencialQr; alumno: AlumnoCredencial; colegio: string; logo: string
  children?: ReactNode; onPieza?: (event: React.PointerEvent<SVGGElement>, pieza: PiezaCredencial) => void
} & SVGProps<SVGSVGElement>) {
  const id = useId().replace(/:/g, '')
  const [fuentes, setFuentes] = useState<FuentesCredencial | null>(null)
  useEffect(() => { let vigente = true; void fuentesVistaCredencial().then(f => { if (vigente) setFuentes(f) }); return () => { vigente = false } }, [])
  const qr = useMemo(() => trazadoQr(contenidoQr(alumno.alumnoId)), [alumno.alumnoId])
  return <svg viewBox={`0 0 ${diseno.ancho} ${diseno.alto}`} role="img" aria-label="Vista previa del carné de asistencia" {...props}>
    <defs><clipPath id={`${id}-tarjeta`}><rect width={diseno.ancho} height={diseno.alto} rx={diseno.radio}/></clipPath></defs>
    <g clipPath={`url(#${id}-tarjeta)`}>
      <rect width={diseno.ancho} height={diseno.alto} fill={diseno.fondo}/>
      {ordenarPiezas(diseno.piezas).map(p => <g key={p.id} opacity={p.opacidad} onPointerDown={event => onPieza?.(event, p)} style={{ cursor: onPieza ? p.bloqueada ? 'default' : 'move' : undefined }}>
        {p.tipo === 'texto' && fuentes && (() => {
          const { tamano, lineas, interlinea } = lineasCredencial(textoCredencial(p, alumno, colegio), p, fuenteDePieza(p, fuentes))
          return <text fill={p.color} fontSize={tamano * MM_POR_PT} fontFamily={FUENTES[p.fuente]} fontWeight={p.negrita ? 700 : 400} textAnchor={p.alineacion === 'centro' ? 'middle' : p.alineacion === 'derecha' ? 'end' : 'start'}>
            {lineas.map((linea, i) => <tspan key={i} x={p.x + (p.alineacion === 'centro' ? p.ancho / 2 : p.alineacion === 'derecha' ? p.ancho : 0)} y={p.y + Math.max(0, (p.alto - lineas.length * interlinea) / 2) + tamano * MM_POR_PT * .9 + i * interlinea}>{linea}</tspan>)}
          </text>
        })()}
        {p.tipo === 'rectangulo' && <rect x={p.x} y={p.y} width={p.ancho} height={p.alto} rx={p.radio} fill={p.color}/>}
        {p.tipo === 'elipse' && <ellipse cx={p.x + p.ancho / 2} cy={p.y + p.alto / 2} rx={p.ancho / 2} ry={p.alto / 2} fill={p.color}/>}
        {(p.tipo === 'logo' || p.tipo === 'imagen') && <>
          <defs><clipPath id={`${id}-${p.id}`}><rect x={p.x} y={p.y} width={p.ancho} height={p.alto} rx={p.radio}/></clipPath></defs>
          <image href={p.imagen ?? logo} x={p.x} y={p.y} width={p.ancho} height={p.alto} preserveAspectRatio={p.ajuste === 'cubrir' ? 'xMidYMid slice' : 'xMidYMid meet'} clipPath={`url(#${id}-${p.id})`}/>
        </>}
        {p.tipo === 'qr' && <svg x={p.x} y={p.y} width={p.ancho} height={p.alto} viewBox={`0 0 ${qr.lado} ${qr.lado}`}>
          {!p.fondoTransparente && <rect width={qr.lado} height={qr.lado} fill="#ffffff"/>}
          <path d={qr.path} fill={p.color} shapeRendering="crispEdges"/>
          {p.logoCentro && <>{!p.fondoTransparente && <rect x={qr.lado * .385} y={qr.lado * .385} width={qr.lado * .23} height={qr.lado * .23} rx="1" fill="white"/>}<image href={logo} x={qr.lado * .41} y={qr.lado * .41} width={qr.lado * .18} height={qr.lado * .18}/></>}
        </svg>}
        {onPieza && <rect x={p.x} y={p.y} width={p.ancho} height={p.alto} fill="transparent"/>}
      </g>)}
    </g>
    {children}
  </svg>
}
