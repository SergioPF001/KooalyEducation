import { SeccionAcademica } from '@/componentes/portal/SeccionAcademica';
import { useMemo, useState, type ReactNode } from 'react';
import { ActivityIndicator, Alert, Pressable, StyleSheet, View } from 'react-native';
import {
  Banknote,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  CreditCard,
  Hourglass,
  Landmark,
  ScrollText,
  TriangleAlert,
  type LucideIcon,
} from 'lucide-react-native';
import { compartirComprobante } from '@/api/archivos';
import { PagarCuota } from '@/componentes/apoderado/PagarCuota';
import { Boton, BotonContorno } from '@/componentes/portal/Botones';
import { Buscador } from '@/componentes/portal/Buscador';
import { EstadoCarga } from '@/componentes/portal/EstadoCarga';
import { EstadoVacio } from '@/componentes/portal/EstadoVacio';
import { OpcionesPildora } from '@/componentes/portal/OpcionesPildora';
import { Encabezado, TituloSeccion } from '@/componentes/portal/Pagina';
import { Selector } from '@/componentes/portal/Selector';
import { Esqueleto, useRefrescoVisible, ZonaEsqueleto } from '@/componentes/ui/Esqueleto';
import { Texto } from '@/componentes/ui/Texto';
import { useAhora, useFormasDePago, usePagosDe } from '@/datos/apoderado';
import { useHijo } from '@/datos/apoderado/ContextoHijo';
import { useAnioActivo } from '@/datos/periodos';
import { FUENTE, useTema, type Tema } from '@/tema/tema';

type Filtro = 'todos' | 'pendientes' | 'pagados';

const FILTROS = [
  { id: 'todos', label: 'Todos' },
  { id: 'pendientes', label: 'Pendientes' },
  { id: 'pagados', label: 'Pagados' },
] as const;

/** Estado de una cuota: define el glifo y el tono de la etiqueta. */
type EstadoCuota = 'Vencido' | 'Próximo' | 'Pendiente';

function tonoEstado(c: Tema['c'], estado: EstadoCuota): { icono: LucideIcon; color: string; fondo: string; texto: string } {
  switch (estado) {
    case 'Vencido':
      return { icono: TriangleAlert, color: c.error, fondo: c.errorContainer, texto: c.onErrorContainer };
    case 'Próximo':
      return { icono: Clock, color: c.warning, fondo: c.warningContainer, texto: c.onWarningContainer };
    case 'Pendiente':
      return { icono: Hourglass, color: c.onSurfaceVariant, fondo: c.surfaceContainer, texto: c.onSurfaceVariant };
  }
}

/** El icono depende del medio con que se pagó. */
const ICONO_POR_MEDIO: Record<string, LucideIcon> = {
  tarjeta: CreditCard,
  transferencia: Landmark,
  efectivo: Banknote,
  yape: Banknote,
};

const MESES = [
  'Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio',
  'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre',
];

/** Soles con dos decimales, como los rotula el colegio. */
const soles = (monto: number) =>
  `S/ ${monto.toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

const fechaCorta = (iso: string) =>
  new Date(iso).toLocaleDateString('es-PE', { day: '2-digit', month: 'short', year: 'numeric' });

/**
 * El mes de un cargo, leído del texto «AAAA-MM-…». Convertirlo en `Date`
 * lo pasaría por la zona horaria: el 1 de setiembre a medianoche UTC todavía
 * es 31 de agosto en Lima, y la cuota saldría con el mes anterior.
 */
const mesDe = (periodoMes: string | null): string | null =>
  periodoMes ? (MESES[Number(periodoMes.slice(5, 7)) - 1] ?? null) : null;

/** El vencimiento como día del calendario («2026-08-14»), al mediodía para que ninguna zona lo mueva. */
const diaCorto = (dia: string) => fechaCorta(`${dia.slice(0, 10)}T12:00:00`);

const POR_PAGINA = 5;

/**
 * «Pensiones» (`PagosPage` de padres): lo que queda por pagar y el historial
 * del ciclo, del hijo elegido. Las tablas de la web pasan a tarjetas, una por
 * cuota y una por pago, con las mismas columnas en dos líneas.
 */
export function PagosApoderado() {
  const { c } = useTema();
  const ahora = useAhora();
  const anio = useAnioActivo();
  const anioLectivo = anio.datos?.anio.anio ?? ahora.getFullYear();
  const { hijo, cargando: cargandoHijos } = useHijo();
  const matriculaId = hijo?.matriculaId ?? null;
  const { deudaTotal, cargos, pagos, cargando, refrescando, error, recargar } = usePagosDe(matriculaId);
  const { formas } = useFormasDePago();

  /* Que tesorería registre un pago relee el estado de cuenta: el gris se
     queda en las cifras, y con una respuesta rápida no llega a verse. Al
     cambiar de hijo, todo espera sus propios cargos. */
  const releyendo = useRefrescoVisible(refrescando);
  const enGris = cargandoHijos || cargando || releyendo;

  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [busqueda, setBusqueda] = useState('');
  const [pagina, setPagina] = useState(1);
  const [pagando, setPagando] = useState<{ id: string; titulo: string; monto: string } | null>(null);
  const [descargando, setDescargando] = useState<string | null>(null);

  /* Un cargo vencido lleva la acción principal; uno que aún no vence se puede adelantar. */
  const pendientes = useMemo(
    () =>
      cargos
        .filter((cargo) => cargo.saldo > 0)
        .map((cargo) => {
          const vencido = cargo.estado === 'vencido';
          return {
            id: cargo.id,
            mes: mesDe(cargo.periodoMes) ?? cargo.concepto,
            concepto: cargo.concepto,
            monto: soles(cargo.saldo),
            vence: diaCorto(cargo.venceDia),
            estado: (vencido ? 'Vencido' : cargo.estado === 'parcial' ? 'Próximo' : 'Pendiente') as EstadoCuota,
            accion: vencido ? 'Pagar ahora' : 'Pagar',
            primaria: vencido,
          };
        }),
    [cargos],
  );

  const pagadoEnElAnio = useMemo(() => pagos.reduce((total, p) => total + p.monto, 0), [pagos]);

  /* El impago que vence antes; si no queda ninguno, la tarjeta lo dice. */
  const proximo = useMemo(() => {
    const siguiente = cargos.filter((cargo) => cargo.saldo > 0).sort((a, b) => a.venceEn.localeCompare(b.venceEn))[0];
    if (!siguiente) return null;
    return {
      concepto: siguiente.concepto,
      mes: mesDe(siguiente.periodoMes) ?? '',
      fecha: diaCorto(siguiente.venceDia),
      dias: Math.ceil((new Date(siguiente.venceEn).getTime() - ahora.getTime()) / 86_400_000),
    };
  }, [ahora, cargos]);

  const historial = useMemo(
    () =>
      pagos.map((p) => ({
        id: p.id,
        fecha: fechaCorta(p.pagadoEn),
        anio: String(new Date(p.pagadoEn).getFullYear()),
        descripcion: p.concepto,
        valor: p.monto,
        monto: soles(p.monto),
        medio: p.medio,
        Icono: ICONO_POR_MEDIO[p.medioCodigo] ?? Banknote,
        operacion: p.referencia ?? p.id.slice(0, 8).toUpperCase(),
        comprobanteId: p.comprobanteId,
        comprobante: p.comprobante,
      })),
    [pagos],
  );

  const filtrado = useMemo(() => {
    const q = busqueda.trim().toLocaleLowerCase('es-PE');
    if (!q) return historial;
    return historial.filter((p) =>
      [p.anio, p.descripcion, p.monto, String(p.valor)].join(' ').toLocaleLowerCase('es-PE').includes(q),
    );
  }, [historial, busqueda]);
  const paginas = Math.max(1, Math.ceil(filtrado.length / POR_PAGINA));
  const paginaVisible = Math.min(pagina, paginas);
  const desde = (paginaVisible - 1) * POR_PAGINA;
  const enPagina = filtrado.slice(desde, desde + POR_PAGINA);

  async function descargar(pago: (typeof historial)[number]) {
    if (!pago.comprobanteId || descargando) return;
    setDescargando(pago.id);
    try {
      await compartirComprobante(pago.comprobanteId, pago.comprobante ?? 'boleta');
    } catch {
      Alert.alert('No se pudo descargar la boleta', 'Volvé a intentarlo.');
    } finally {
      setDescargando(null);
    }
  }

  return (
    <SeccionAcademica migas={{ grupos: ['Finanzas'], actual: 'Pagos' }} alRecargar={recargar}>
      <Encabezado titulo="Pensiones" bajada="Lo que queda por pagar y el historial completo del ciclo académico." />

      {/* Solo el fallo: la espera la cuentan las cifras en gris. */}
      {error ? <EstadoCarga cargando={false} error={error} recargar={recargar} que="el estado de cuenta" /> : null}

      {!cargandoHijos && hijo && !matriculaId ? (
        <EstadoVacio
          titulo="Sin matrícula activa"
          descripcion={`${hijo.nombre} no tiene una matrícula activa este año, así que no tiene pensiones por pagar.`}
        />
      ) : (
        <>
          <View style={estilos.resumen}>
            <TarjetaResumen icono={TriangleAlert} titulo="Deuda total" detalle="Monto pendiente de regularizar">
              {enGris ? <CifraEsqueleto /> : <Cifra color={c.error}>{soles(deudaTotal)}</Cifra>}
            </TarjetaResumen>
            <TarjetaResumen icono={Banknote} titulo="Pagado en el año" detalle={`Ciclo académico ${anioLectivo}`}>
              {enGris ? <CifraEsqueleto /> : <Cifra>{soles(pagadoEnElAnio)}</Cifra>}
            </TarjetaResumen>
            <TarjetaResumen
              icono={CalendarDays}
              titulo="Próximo vencimiento"
              detalle={proximo ? `${proximo.concepto}${proximo.mes ? ` — ${proximo.mes}` : ''}` : 'Nada pendiente'}
            >
              {enGris ? (
                <CifraEsqueleto ancho={128} />
              ) : (
                <View style={{ gap: 10 }}>
                  <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 24, lineHeight: 28 }}>{proximo ? proximo.fecha : '—'}</Texto>
                  {proximo && (
                    /* Rojo si ya venció y ámbar si está por vencer: el color dice lo mismo que el texto. */
                    <View
                      style={[
                        estilos.aviso,
                        { backgroundColor: proximo.dias < 0 ? c.errorContainer : c.warningContainer },
                      ]}
                    >
                      <Texto
                        style={{
                          fontFamily: FUENTE.seminegrita,
                          fontSize: 11,
                          lineHeight: 14,
                          color: proximo.dias < 0 ? c.error : c.onWarningContainer,
                        }}
                      >
                        {proximo.dias < 0
                          ? `Venció hace ${Math.abs(proximo.dias)} día${Math.abs(proximo.dias) === 1 ? '' : 's'}`
                          : proximo.dias === 0
                            ? 'Vence hoy'
                            : `Vence en ${proximo.dias} día${proximo.dias === 1 ? '' : 's'}`}
                      </Texto>
                    </View>
                  )}
                </View>
              )}
            </TarjetaResumen>
          </View>

          <View style={estilos.filtros}>
            {/* Un solo año: el backend no guarda los cerrados como catálogo
                navegable, y ofrecer otros llevaría a pantallas vacías. */}
            <Selector
              titulo="Año académico"
              valor="actual"
              opciones={[{ valor: 'actual', rotulo: `Año académico ${anioLectivo}` }]}
              alElegir={() => undefined}
            />
            <OpcionesPildora opciones={FILTROS} valor={filtro} alCambiar={setFiltro} etiqueta="Filtrar pagos" />
          </View>

          {filtro !== 'pagados' && (
            <View style={estilos.seccion}>
              <TituloSeccion>Pagos pendientes</TituloSeccion>
              {enGris ? (
                <ListaEsqueleto filas={2} />
              ) : pendientes.length === 0 ? (
                <Vacio texto="No queda nada por pagar: las pensiones están al día." />
              ) : (
                pendientes.map((p) => (
                  <TarjetaCuota
                    key={p.id}
                    cuota={p}
                    /* El concepto ya nombra el mes («Pensión de setiembre»). */
                    alPagar={() => setPagando({ id: p.id, titulo: p.concepto, monto: p.monto })}
                  />
                ))
              )}
            </View>
          )}

          {filtro !== 'pendientes' && (
            <View style={estilos.seccion}>
              <TituloSeccion>Historial de pagos</TituloSeccion>
              <Buscador
                valor={busqueda}
                alCambiar={(valor) => {
                  setBusqueda(valor);
                  /* Una búsqueda puede dejar la página actual fuera del resultado. */
                  setPagina(1);
                }}
                placeholder="Buscar por año, descripción o monto…"
              />
              {enGris ? (
                <ListaEsqueleto filas={3} />
              ) : enPagina.length === 0 ? (
                <Vacio
                  texto={
                    busqueda.trim()
                      ? `No encontramos pagos que coincidan con «${busqueda}».`
                      : 'Todavía no hay pagos registrados en este ciclo.'
                  }
                />
              ) : (
                <>
                  {enPagina.map((p) => (
                    <TarjetaPago key={p.id} pago={p} descargando={descargando === p.id} bloqueado={Boolean(descargando)} alDescargar={() => void descargar(p)} />
                  ))}
                  <Paginacion
                    desde={filtrado.length ? desde + 1 : 0}
                    hasta={desde + enPagina.length}
                    total={filtrado.length}
                    pagina={paginaVisible}
                    paginas={paginas}
                    alIr={setPagina}
                  />
                </>
              )}
            </View>
          )}
        </>
      )}

      {matriculaId && (
        <PagarCuota
          matriculaId={matriculaId}
          cargo={pagando}
          formas={formas}
          alPagar={recargar}
          alCerrar={() => setPagando(null)}
        />
      )}
    </SeccionAcademica>
  );
}

/* ── Resumen ─────────────────────────────────────────────────────── */

function TarjetaResumen({
  icono: Icono,
  titulo,
  detalle,
  children,
}: {
  icono: LucideIcon;
  titulo: string;
  detalle: string;
  children: ReactNode;
}) {
  const { c, oscuro } = useTema();
  return (
    <View style={[estilos.tarjeta, { backgroundColor: oscuro ? c.surfaceContainerLow : c.surface }]}>
      <View>
        <View style={estilos.filaTitulo}>
          <Icono size={18} strokeWidth={2} color={c.onSurfaceVariant} />
          <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 15, lineHeight: 20 }}>{titulo}</Texto>
        </View>
        <Texto numberOfLines={2} tono="variante" style={{ marginTop: 4, fontFamily: FUENTE.media, fontSize: 13, lineHeight: 18 }}>
          {detalle}
        </Texto>
      </View>
      <View style={{ marginTop: 20 }}>{children}</View>
    </View>
  );
}

function Cifra({ children, color }: { children: string; color?: string }) {
  return (
    <Texto
      numberOfLines={1}
      adjustsFontSizeToFit
      style={[{ fontFamily: FUENTE.negrita, fontSize: 32, lineHeight: 36, letterSpacing: -0.5 }, color ? { color } : null]}
    >
      {children}
    </Texto>
  );
}

function CifraEsqueleto({ ancho = 160 }: { ancho?: number }) {
  return <Esqueleto ancho={ancho} alto={32} radio={8} />;
}

/* ── Cuotas y pagos ──────────────────────────────────────────────── */

function TarjetaCuota({
  cuota,
  alPagar,
}: {
  cuota: { mes: string; concepto: string; monto: string; vence: string; estado: EstadoCuota; accion: string; primaria: boolean };
  alPagar: () => void;
}) {
  const { c, oscuro } = useTema();
  const tono = tonoEstado(c, cuota.estado);
  const Icono = tono.icono;
  return (
    <View style={[estilos.fila, { backgroundColor: oscuro ? c.surfaceContainerLow : c.surface }]}>
      <View style={estilos.cabeceraFila}>
        <Icono size={18} strokeWidth={2} color={tono.color} />
        <View style={{ flex: 1, minWidth: 0 }}>
          <Texto numberOfLines={1} style={{ fontFamily: FUENTE.seminegrita, fontSize: 14, lineHeight: 20 }}>
            {cuota.mes}
          </Texto>
          <Texto numberOfLines={1} tono="variante" style={{ fontSize: 12, lineHeight: 16 }}>
            {cuota.concepto}
          </Texto>
        </View>
        <View style={[estilos.pastilla, { backgroundColor: tono.fondo }]}>
          <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 11, lineHeight: 14, color: tono.texto }}>{cuota.estado}</Texto>
        </View>
      </View>
      <View style={[estilos.pieFila, { borderTopColor: c.outlineVariant }]}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 17, lineHeight: 22 }}>{cuota.monto}</Texto>
          <Texto tono="variante" style={{ fontSize: 12, lineHeight: 16 }}>
            Vence el {cuota.vence}
          </Texto>
        </View>
        {cuota.primaria ? (
          <Boton rotulo={cuota.accion} onPress={alPagar} style={estilos.botonPagar} />
        ) : (
          <BotonContorno rotulo={cuota.accion} onPress={alPagar} style={estilos.botonPagar} />
        )}
      </View>
    </View>
  );
}

function TarjetaPago({
  pago,
  descargando,
  bloqueado,
  alDescargar,
}: {
  pago: {
    fecha: string;
    descripcion: string;
    monto: string;
    medio: string;
    Icono: LucideIcon;
    operacion: string;
    comprobanteId: string | null;
    comprobante: string | null;
  };
  descargando: boolean;
  bloqueado: boolean;
  alDescargar: () => void;
}) {
  const { c, oscuro } = useTema();
  const { Icono } = pago;
  return (
    <View style={[estilos.fila, { backgroundColor: oscuro ? c.surfaceContainerLow : c.surface }]}>
      <View style={estilos.cabeceraFila}>
        <View style={{ flex: 1, minWidth: 0 }}>
          <Texto numberOfLines={2} style={{ fontFamily: FUENTE.seminegrita, fontSize: 14, lineHeight: 20 }}>
            {pago.descripcion}
          </Texto>
          <Texto tono="variante" style={{ fontSize: 12, lineHeight: 16 }}>
            {pago.fecha}
          </Texto>
        </View>
        <Texto style={{ fontFamily: FUENTE.negrita, fontSize: 15, lineHeight: 20 }}>{pago.monto}</Texto>
      </View>
      <View style={[estilos.pieFila, { borderTopColor: c.outlineVariant }]}>
        <View style={{ flex: 1, minWidth: 0, gap: 2 }}>
          <View style={estilos.medio}>
            <Icono size={14} strokeWidth={2} color={c.onSurfaceVariant} />
            <Texto numberOfLines={1} tono="variante" style={{ fontSize: 12, lineHeight: 16 }}>
              {pago.medio}
            </Texto>
          </View>
          <Texto numberOfLines={1} tono="variante" style={{ fontSize: 11, lineHeight: 16, fontVariant: ['tabular-nums'] }}>
            N.º {pago.operacion}
          </Texto>
        </View>
        {pago.comprobanteId ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`Descargar boleta de ${pago.descripcion}`}
            accessibilityState={{ busy: descargando, disabled: bloqueado }}
            disabled={bloqueado}
            onPress={alDescargar}
            style={({ pressed }) => [
              estilos.boleta,
              { borderColor: c.outlineVariant, backgroundColor: pressed ? c.surfaceContainer : c.surface, opacity: bloqueado && !descargando ? 0.5 : 1 },
            ]}
          >
            {descargando ? (
              <ActivityIndicator size="small" color={c.onSurfaceVariant} />
            ) : (
              <ScrollText size={15} strokeWidth={2} color={c.onSurface} />
            )}
            <Texto style={{ fontFamily: FUENTE.media, fontSize: 12, lineHeight: 16 }}>Boleta</Texto>
          </Pressable>
        ) : (
          <Texto tono="variante" style={{ fontSize: 12 }}>
            Sin boleta
          </Texto>
        )}
      </View>
    </View>
  );
}

function Paginacion({
  desde,
  hasta,
  total,
  pagina,
  paginas,
  alIr,
}: {
  desde: number;
  hasta: number;
  total: number;
  pagina: number;
  paginas: number;
  alIr: (pagina: number) => void;
}) {
  const { c } = useTema();
  return (
    <View style={estilos.paginacion}>
      <Texto tono="variante" style={{ fontFamily: FUENTE.media, fontSize: 12 }}>
        Mostrando <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 12 }}>{desde}</Texto>–
        <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 12 }}>{hasta}</Texto> de{' '}
        <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 12 }}>{total}</Texto> pagos
      </Texto>
      {paginas > 1 && (
        <View style={estilos.paginas}>
          <BotonPagina etiqueta="Página anterior" disabled={pagina === 1} onPress={() => alIr(pagina - 1)}>
            <ChevronLeft size={16} strokeWidth={2} color={c.onSurfaceVariant} />
          </BotonPagina>
          {Array.from({ length: paginas }, (_, i) => i + 1).map((n) => (
            <BotonPagina key={n} etiqueta={`Página ${n}`} activa={n === pagina} onPress={() => alIr(n)}>
              <Texto style={{ fontFamily: FUENTE.seminegrita, fontSize: 13, color: n === pagina ? c.onAction : c.onSurfaceVariant }}>{n}</Texto>
            </BotonPagina>
          ))}
          <BotonPagina etiqueta="Página siguiente" disabled={pagina === paginas} onPress={() => alIr(pagina + 1)}>
            <ChevronRight size={16} strokeWidth={2} color={c.onSurfaceVariant} />
          </BotonPagina>
        </View>
      )}
    </View>
  );
}

function BotonPagina({
  etiqueta,
  activa = false,
  disabled = false,
  onPress,
  children,
}: {
  etiqueta: string;
  activa?: boolean;
  disabled?: boolean;
  onPress: () => void;
  children: ReactNode;
}) {
  const { c } = useTema();
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={etiqueta}
      accessibilityState={{ selected: activa, disabled }}
      disabled={disabled}
      onPress={onPress}
      hitSlop={4}
      style={({ pressed }) => [
        estilos.botonPagina,
        { backgroundColor: activa ? c.action : pressed ? c.surfaceContainer : 'transparent', opacity: disabled ? 0.3 : 1 },
      ]}
    >
      {children}
    </Pressable>
  );
}

function Vacio({ texto }: { texto: string }) {
  const { c } = useTema();
  return (
    <View style={[estilos.vacio, { borderColor: c.outlineVariant }]}>
      <Texto tono="variante" style={{ textAlign: 'center', fontFamily: FUENTE.media, fontSize: 13, lineHeight: 20 }}>
        {texto}
      </Texto>
    </View>
  );
}

function ListaEsqueleto({ filas }: { filas: number }) {
  const { c, oscuro } = useTema();
  return (
    <ZonaEsqueleto que="los pagos">
      <View style={{ gap: 12 }}>
        {Array.from({ length: filas }, (_, i) => (
          <View key={i} style={[estilos.fila, { backgroundColor: oscuro ? c.surfaceContainerLow : c.surface }]}>
            <View style={estilos.cabeceraFila}>
              <Esqueleto ancho={18} alto={18} radio={9} />
              <View style={{ flex: 1, gap: 6 }}>
                <Esqueleto ancho="45%" alto={14} />
                <Esqueleto ancho="30%" alto={10} />
              </View>
              <Esqueleto ancho={64} alto={20} radio={10} />
            </View>
            <View style={[estilos.pieFila, { borderTopColor: c.outlineVariant }]}>
              <View style={{ flex: 1, gap: 6 }}>
                <Esqueleto ancho={96} alto={16} />
                <Esqueleto ancho={120} alto={10} />
              </View>
              <Esqueleto ancho={88} alto={36} radio={8} />
            </View>
          </View>
        ))}
      </View>
    </ZonaEsqueleto>
  );
}

const estilos = StyleSheet.create({
  resumen: { gap: 16 },
  tarjeta: { borderRadius: 12, padding: 20 },
  filaTitulo: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  aviso: { alignSelf: 'flex-start', borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  filtros: { gap: 12 },
  seccion: { gap: 12 },
  fila: { borderRadius: 12, paddingHorizontal: 16, paddingTop: 14, paddingBottom: 12, gap: 12 },
  cabeceraFila: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  pieFila: { flexDirection: 'row', alignItems: 'center', gap: 12, borderTopWidth: 1, paddingTop: 12 },
  pastilla: { borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  botonPagar: { minWidth: 104 },
  medio: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  boleta: { flexDirection: 'row', alignItems: 'center', gap: 6, height: 36, paddingHorizontal: 12, borderRadius: 8, borderWidth: 1 },
  paginacion: { alignItems: 'center', gap: 10, paddingTop: 4 },
  paginas: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  botonPagina: { minWidth: 32, height: 32, borderRadius: 7, alignItems: 'center', justifyContent: 'center', paddingHorizontal: 8 },
  vacio: { borderWidth: 1, borderStyle: 'dashed', borderRadius: 12, paddingHorizontal: 24, paddingVertical: 32 },
});
