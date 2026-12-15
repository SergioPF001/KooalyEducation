import { Inject, Injectable, Logger } from '@nestjs/common';
import { IsNull, Raw, type EntityManager } from 'typeorm';
import { v7 as uuidv7 } from 'uuid';
import { UnidadDeTrabajo } from '../../../shared/database/unidad-de-trabajo';
import { Publicador } from '../../../shared/eventos/publicador.service';
import { EVENTOS, evento } from '../../../shared/eventos/evento-dominio';
import {
  BASE_DE_DATOS,
  type BaseDeDatos,
} from '../../../shared/database/base-de-datos';
import {
  Conflicto,
  NoEncontrado,
  ReglaViolada,
} from '../../../shared/common/errores/errores-dominio';
import {
  Beca,
  BecaAsignada,
  Cargo,
  Comprobante,
  ConceptoCobrable,
  Pago,
  PagoAplicacion,
  type EstadoCargo,
  type EstadoPago,
  type Periodicidad,
} from '../infrastructure/entities/tesoreria.entity';

/** Estado de cuenta tal como lo pinta el portal del apoderado. */
export interface FilaCobranza {
  matriculaId: string;
  alumnoId: string;
  alumno: string;
  /** Ruta protegida del avatar de la cuenta del alumno, si fue configurado. */
  avatarUrl: string | null;
  email: string;
  codigo: string;
  aula: string;
  nivel: string;
  /** Lo que falta pagar; 0 si está al día. */
  deuda: number;
  /** Vencimiento del cargo impago más antiguo; null si no hay ninguno. */
  venceMasAntiguo: string | null;
  pagado: number;
  /** Descuento de beca vigente en porcentaje; 0 si no tiene. */
  becaPct: number;
  /**
   * El alumno salió del aula pero todavía debe algo. Sigue en la lista para
   * poder cobrarle: retirarlo no salda su deuda.
   */
  retirada: boolean;
}

export interface PagoRecibido {
  id: string;
  monto: number;
  pagadoEn: string;
  referencia: string | null;
  medio: string;
  /** Código del medio; la interfaz elige el icono con él. */
  medioCodigo: string;
  concepto: string;
  /** Comprobante oficial emitido para este pago, si se solicitó al cobrar. */
  comprobanteId: string | null;
  comprobante: string | null;
}

export interface EstadoCuenta {
  deudaTotal: number;
  cargos: {
    id: string;
    concepto: string;
    periodoMes: string | null;
    /** Importe antes de la beca; es lo que se corrige al editar el cargo. */
    monto: number;
    descuento: number;
    montoNeto: number;
    pagado: number;
    saldo: number;
    venceEn: string;
    /** El vencimiento como día, «2026-08-14», sin hora ni zona: el que se edita. */
    venceDia: string;
    estado: EstadoCargo;
  }[];
}

/** Un pago tal como lo lista el panel de tesorería. */
export interface PagoDelPanel {
  id: string;
  alumnoId: string;
  alumno: string;
  aula: string;
  /** Los conceptos que saldó, separados por coma; «Adelanto» si no saldó nada. */
  concepto: string;
  medio: string;
  pagadoEn: string;
  monto: number;
  /** Parcial cuando el pago no alcanzó a cubrir un cargo entero. */
  estado: 'Pagado' | 'Parcial' | 'Anulado';
  comprobante: string | null;
}

/** Un cargo abierto, con lo que hace falta para perseguirlo. */
export interface CargoAbierto {
  id: string;
  alumnoId: string;
  alumno: string;
  aula: string;
  concepto: string;
  venceEn: string;
  /** Días desde el vencimiento; 0 o negativo si todavía no venció. */
  diasVencido: number;
  monto: number;
  saldo: number;
  estado: EstadoCargo;
}

export interface ComprobanteEmitido {
  id: string;
  serie: string;
  numero: number;
  /** «B001-000123», que es como se lo nombra en caja. */
  codigo: string;
  tipo: 'boleta' | 'factura';
  alumnoId: string;
  alumno: string;
  emitidoEn: string;
  monto: number;
  anulado: boolean;
}

/** Cuánto aporta cada concepto —o cada medio— a la recaudación del año. */
export interface AporteRecaudacion {
  id: string;
  /** Solo en los medios: el código estable, `izipay` para la pasarela. */
  codigo?: string;
  nombre: string;
  /** Cuántos alumnos en el caso de los conceptos, cuántas operaciones en los medios. */
  cuantos: number;
  recaudado: number;
}

export interface BecaDelCatalogo {
  id: string;
  nombre: string;
  descuentoPct: number;
  descripcion: string | null;
  /** A cuántas matrículas está asignada ahora mismo. */
  asignadas: number;
}

/**
 * El resultado de cobrar: el pago y, si se pidió, el comprobante emitido.
 *
 * Van juntos porque se emiten juntos: caja necesita el número para dárselo a
 * la familia en el acto, y pedirlo después sería otra consulta para un dato
 * que acaba de generarse.
 */
export interface PagoRegistrado {
  pago: Pago;
  comprobante: { id: string; serie: string; numero: number } | null;
}

export interface BecaAsignadaFila {
  id: string;
  /** La beca del catálogo: con ella se edita la asignación. */
  becaId: string;
  matriculaId: string;
  alumnoId: string;
  alumno: string;
  aula: string;
  beca: string;
  descuentoPct: number;
  desde: string;
  hasta: string | null;
  resolucion: string | null;
  /** Lo que se le ha dejado de cobrar: la suma de los descuentos de sus cargos. */
  exonerado: number;
}

/** Lo que una beca aplica: su descuento y entre qué fechas. */
interface VigenciaDeBeca {
  pct: number;
  desde: string;
  /** Sin fecha de fin, sigue hasta que la quiten. */
  hasta: string | null;
}

@Injectable()
export class TesoreriaService {
  private readonly log = new Logger('Tesoreria');

  constructor(
    @Inject(BASE_DE_DATOS) private readonly bd: BaseDeDatos,
    private readonly uow: UnidadDeTrabajo,
    /* Sin caché a propósito: el dinero en pantalla sale siempre de la base.
       Un saldo rancio genera un reclamo. */
    private readonly publicador: Publicador,
  ) {}

  /**
   * Los medios con que caja puede registrar un cobro: los del colegio y los
   * comunes a todos (`institucion_id` nulo, como Izipay).
   */
  async mediosDePago(
    institucionId: string,
  ): Promise<{ id: string; codigo: string; nombre: string }[]> {
    return this.bd.consultar(
      `SELECT id, codigo, nombre FROM medios_pago
        WHERE eliminado_en IS NULL
          AND (institucion_id = $1 OR institucion_id IS NULL)
        ORDER BY nombre`,
      [institucionId],
    );
  }

  /**
   * Da de alta un medio con que caja registra los cobros.
   *
   * El código sale del nombre —«Yape» → `yape`— y es único por colegio aun
   * después de retirado, así que volver a crear uno que se había quitado lo
   * recupera en vez de chocar con el único. Tampoco puede repetir uno común:
   * caja vería dos medios con el mismo nombre.
   */
  async crearMedio(
    nombre: string,
    actorId: string,
    institucionId: string,
  ): Promise<{ id: string }> {
    const limpio = nombre.trim();
    const codigo = codigoDeMedio(limpio);
    if (!codigo) throw new ReglaViolada('Poné un nombre para el medio de pago');

    return this.uow.ejecutar(async (gestor) => {
      const previos = await gestor.query<
        {
          id: string;
          eliminado_en: string | null;
          institucion_id: string | null;
        }[]
      >(
        `SELECT id, eliminado_en, institucion_id FROM medios_pago
          WHERE codigo = $1 AND (institucion_id = $2 OR institucion_id IS NULL)`,
        [codigo, institucionId],
      );
      if (previos.some((p) => !p.eliminado_en)) {
        throw new Conflicto('Ya existe un medio de pago con ese nombre');
      }
      const previo = previos.find((p) => p.institucion_id === institucionId);

      let id: string;
      if (previo) {
        id = previo.id;
        await gestor.query(
          `UPDATE medios_pago SET nombre = $2, eliminado_en = NULL, actualizado_en = now()
            WHERE id = $1`,
          [id, limpio],
        );
      } else {
        id = uuidv7();
        await gestor.query(
          `INSERT INTO medios_pago (id, institucion_id, codigo, nombre, creado_por)
           VALUES ($1, $2, $3, $4, $5)`,
          [id, institucionId, codigo, limpio, actorId],
        );
      }

      await this.publicador.publicar(
        evento(EVENTOS.MedioPagoActualizado, 'medio_pago', id, { id }, actorId),
      );
      return { id };
    });
  }

  /**
   * Retira un medio de pago.
   *
   * Es una baja lógica: los pagos ya registrados con él siguen diciendo cómo
   * entró el dinero. El de Izipay no se retira desde aquí porque con él se
   * registran los pagos en línea; se apaga desde Configuración. Los medios
   * comunes a todos los colegios son de solo lectura.
   */
  async eliminarMedio(
    id: string,
    actorId: string,
    institucionId: string,
  ): Promise<void> {
    await this.uow.ejecutar(async (gestor) => {
      const filas = await gestor.query<
        { codigo: string; institucion_id: string | null }[]
      >(
        `SELECT codigo, institucion_id FROM medios_pago
          WHERE id = $1 AND eliminado_en IS NULL
            AND (institucion_id = $2 OR institucion_id IS NULL)`,
        [id, institucionId],
      );
      const medio = filas[0];
      if (!medio) throw new NoEncontrado('medio de pago', id);
      if (medio.codigo === 'izipay') {
        throw new ReglaViolada(
          'Con este medio se registran los pagos en línea. Para dejar de usarlo, desactivá Izipay en Configuración.',
        );
      }
      if (!medio.institucion_id) {
        throw new ReglaViolada(
          'Este medio de pago es común a todos los colegios y no se puede quitar.',
        );
      }

      await gestor.query(
        `UPDATE medios_pago SET eliminado_en = now(), actualizado_en = now() WHERE id = $1`,
        [id],
      );
      await this.publicador.publicar(
        evento(EVENTOS.MedioPagoActualizado, 'medio_pago', id, { id }, actorId),
      );
    });
  }

  /**
   * Los conceptos que se pueden cobrar: pensión, matrícula, extras. Los del
   * colegio y los comunes, que quedaron sin dueño al separar los catálogos.
   */
  async conceptos(
    institucionId: string,
  ): Promise<
    { id: string; nombre: string; periodicidad: string; montoBase: number }[]
  > {
    return this.bd.consultar(
      `SELECT id, nombre, periodicidad, monto_base::float AS "montoBase"
         FROM conceptos_cobrables
        WHERE eliminado_en IS NULL
          AND (institucion_id = $1 OR institucion_id IS NULL)
          AND (vigente_hasta IS NULL OR vigente_hasta >= CURRENT_DATE)
        ORDER BY nombre`,
      [institucionId],
    );
  }

  /**
   * Da de alta un concepto cobrable.
   *
   * La vigencia arranca hoy si no dicen otra cosa, y el precio va con ella: un
   * cargo emitido el año pasado tiene que seguir explicándose con el precio de
   * entonces. Los cargos conservan su propio monto: cambiar este catálogo
   * modifica únicamente las emisiones futuras, nunca una deuda ya emitida.
   *
   * Los mensuales entran en el cronograma: desde que existe uno, generar el
   * cronograma de una matrícula lo cobra también.
   */
  async crearConcepto(
    datos: {
      nombre: string;
      periodicidad: Periodicidad;
      montoBase: number;
      vigenteDesde?: string;
      vigenteHasta?: string;
    },
    institucionId: string,
  ): Promise<{ id: string }> {
    const nombre = datos.nombre.trim();

    const repetido = await this.uow.repositorio(ConceptoCobrable).findOne({
      where: [
        { nombre, eliminadoEn: IsNull(), institucionId },
        { nombre, eliminadoEn: IsNull(), institucionId: IsNull() },
      ],
    });

    if (repetido) {
      throw new Conflicto('Ya hay un concepto con ese nombre', { nombre });
    }

    const repo = this.uow.repositorio(ConceptoCobrable);
    const concepto = repo.create({
      institucionId,
      nombre,
      periodicidad: datos.periodicidad,
      montoBase: datos.montoBase.toFixed(2),
      moneda: 'PEN',
      vigenteDesde: datos.vigenteDesde ?? new Date().toISOString().slice(0, 10),
      vigenteHasta: datos.vigenteHasta ?? null,
    });

    await repo.save(concepto);
    this.log.log(`Concepto «${nombre}» a ${datos.montoBase}`);

    return { id: concepto.id };
  }

  /**
   * Ajusta el catálogo vigente. `cargos.monto` es una fotografía del precio al
   * emitirse, por lo que una corrección aquí no reescribe deuda, pagos ni
   * comprobantes históricos. La próxima emisión mensual toma este valor.
   *
   * Solo se editan los del propio colegio: un concepto común lo comparten
   * varios y cambiarlo aquí les movería el precio a los demás.
   */
  async editarConcepto(
    conceptoId: string,
    cambios: { nombre?: string; montoBase?: number },
    institucionId: string,
  ): Promise<{ id: string }> {
    if (cambios.nombre === undefined && cambios.montoBase === undefined) {
      throw new ReglaViolada('Indica al menos un cambio para el concepto');
    }

    return this.uow.ejecutar(async (gestor) => {
      const repo = gestor.getRepository(ConceptoCobrable);
      const concepto = await repo.findOne({
        where: [
          { id: conceptoId, eliminadoEn: IsNull(), institucionId },
          { id: conceptoId, eliminadoEn: IsNull(), institucionId: IsNull() },
        ],
      });
      if (!concepto) throw new NoEncontrado('el concepto', conceptoId);
      if (!concepto.institucionId) {
        throw new ReglaViolada(
          'Este concepto es común a varios colegios y no se puede editar.',
        );
      }

      const nombre = cambios.nombre?.replace(/\s+/g, ' ').trim();
      if (cambios.nombre !== undefined && !nombre) {
        throw new ReglaViolada('El nombre del concepto no puede quedar vacío');
      }
      if (
        nombre &&
        nombre.toLocaleLowerCase() !== concepto.nombre.toLocaleLowerCase()
      ) {
        const repetido = await repo.findOne({
          where: [
            { nombre, eliminadoEn: IsNull(), institucionId },
            { nombre, eliminadoEn: IsNull(), institucionId: IsNull() },
          ],
        });
        if (repetido) {
          throw new Conflicto('Ya hay un concepto con ese nombre', { nombre });
        }
      }

      await repo.update(
        { id: conceptoId },
        {
          ...(nombre ? { nombre } : {}),
          ...(cambios.montoBase !== undefined
            ? { montoBase: cambios.montoBase.toFixed(2) }
            : {}),
        },
      );
      this.log.log(`Concepto ${conceptoId} actualizado`);
      return { id: conceptoId };
    });
  }

  /**
   * Los últimos pagos recibidos, con qué saldaron.
   *
   * El concepto sale de las aplicaciones: un pago no tiene concepto propio
   * —salda los cargos más antiguos—, así que se listan los que cubrió. Un pago
   * que no saldó nada es un adelanto y se dice así.
   */
  async pagosRecientes(
    institucionId: string,
    limite = 20,
  ): Promise<PagoDelPanel[]> {
    const filas = await this.bd.consultar<{
      id: string;
      alumno_id: string;
      alumno: string;
      aula: string;
      concepto: string | null;
      medio: string;
      pagado_en: Date;
      monto: string;
      estado: EstadoPago;
      comprobante: string | null;
      parcial: boolean;
    }>(
      `SELECT p.id,
              al.id AS alumno_id,
              u.nombres || ' ' || u.apellidos AS alumno,
              g.nombre || ' ' || au.letra AS aula,
              (SELECT string_agg(DISTINCT cc.nombre, ', ')
                 FROM pago_aplicaciones pa
                 JOIN cargos c ON c.id = pa.cargo_id
                 JOIN conceptos_cobrables cc ON cc.id = c.concepto_id
                WHERE pa.pago_id = p.id AND pa.eliminado_en IS NULL) AS concepto,
              mp.nombre AS medio,
              p.pagado_en, p.monto, p.estado,
              (SELECT cp.serie || '-' || LPAD(cp.numero::text, 6, '0')
                 FROM comprobantes cp
                WHERE cp.pago_id = p.id AND cp.eliminado_en IS NULL
                LIMIT 1) AS comprobante,
              /* Parcial: lo aplicado no llegó a cubrir por completo ningún
                 cargo. Es lo que caja necesita ver de un vistazo. */
              EXISTS (
                SELECT 1 FROM pago_aplicaciones pa
                 JOIN cargos c ON c.id = pa.cargo_id
                WHERE pa.pago_id = p.id
                  AND pa.eliminado_en IS NULL
                  AND c.estado = 'parcial') AS parcial
         FROM pagos p
         JOIN matriculas m ON m.id = p.matricula_id
         JOIN alumnos al   ON al.id = m.alumno_id
         JOIN usuarios u   ON u.id = al.usuario_id
         JOIN aulas au     ON au.id = m.aula_id
         JOIN grados g     ON g.id = au.grado_id
         JOIN medios_pago mp ON mp.id = p.medio_pago_id
        WHERE p.eliminado_en IS NULL
          AND u.institucion_id = $2
        /* El id desempata dos cobros del mismo instante: sin él, el orden
           de la lista cambiaba entre una lectura y otra. */
        ORDER BY p.pagado_en DESC, p.id DESC
        LIMIT $1`,
      [limite, institucionId],
    );

    return filas.map((f) => ({
      id: f.id,
      alumnoId: f.alumno_id,
      alumno: f.alumno,
      aula: f.aula,
      concepto: f.concepto ?? 'Adelanto',
      medio: f.medio,
      pagadoEn: f.pagado_en.toISOString(),
      monto: Number(f.monto),
      estado:
        f.estado === 'anulado' ? 'Anulado' : f.parcial ? 'Parcial' : 'Pagado',
      comprobante: f.comprobante,
    }));
  }

  /**
   * Los cargos abiertos, por estado.
   *
   * Sirve para las dos listas que persigue caja: lo que está por vencer y lo
   * que ya venció. El saldo se deriva de las aplicaciones —como en el estado
   * de cuenta— porque es la única cifra que no puede quedar desfasada.
   */
  async cargosAbiertos(
    institucionId: string,
    estados: EstadoCargo[],
    limite = 30,
  ): Promise<CargoAbierto[]> {
    const filas = await this.bd.consultar<{
      id: string;
      alumno_id: string;
      alumno: string;
      aula: string;
      concepto: string;
      vence_en: string;
      dias_vencido: number;
      monto: string;
      saldo: string;
      estado: EstadoCargo;
    }>(
      `SELECT c.id,
              al.id AS alumno_id,
              u.nombres || ' ' || u.apellidos AS alumno,
              g.nombre || ' ' || au.letra AS aula,
              cc.nombre AS concepto,
              c.vence_en::text AS vence_en,
              (CURRENT_DATE - c.vence_en)::int AS dias_vencido,
              c.monto_neto AS monto,
              (c.monto_neto - COALESCE(
                (SELECT SUM(pa.monto) FROM pago_aplicaciones pa
                  WHERE pa.cargo_id = c.id AND pa.eliminado_en IS NULL), 0)
              ) AS saldo,
              c.estado
         FROM cargos c
         JOIN conceptos_cobrables cc ON cc.id = c.concepto_id
         JOIN matriculas m ON m.id = c.matricula_id
         JOIN alumnos al   ON al.id = m.alumno_id
         JOIN usuarios u   ON u.id = al.usuario_id
         JOIN aulas au     ON au.id = m.aula_id
         JOIN grados g     ON g.id = au.grado_id
        WHERE c.estado = ANY($1)
          AND c.eliminado_en IS NULL
          AND u.institucion_id = $3
        ORDER BY c.vence_en
        LIMIT $2`,
      [estados, limite, institucionId],
    );

    return filas.map((f) => ({
      id: f.id,
      alumnoId: f.alumno_id,
      alumno: f.alumno,
      aula: f.aula,
      concepto: f.concepto,
      venceEn: f.vence_en,
      diasVencido: Number(f.dias_vencido),
      monto: Number(f.monto),
      saldo: Number(f.saldo),
      estado: f.estado,
    }));
  }

  /** Los comprobantes emitidos, del más reciente al más antiguo. */
  async comprobantesEmitidos(
    institucionId: string,
    limite = 30,
  ): Promise<ComprobanteEmitido[]> {
    const filas = await this.bd.consultar<{
      id: string;
      serie: string;
      numero: number;
      tipo: 'boleta' | 'factura';
      alumno_id: string;
      alumno: string;
      emitido_en: Date;
      monto: string;
      anulado: boolean;
    }>(
      `SELECT cp.id, cp.serie, cp.numero, cp.tipo,
              al.id AS alumno_id,
              u.nombres || ' ' || u.apellidos AS alumno,
              cp.emitido_en, p.monto,
              (p.estado = 'anulado') AS anulado
         FROM comprobantes cp
         JOIN pagos p      ON p.id = cp.pago_id
         JOIN matriculas m ON m.id = p.matricula_id
         JOIN alumnos al   ON al.id = m.alumno_id
         JOIN usuarios u   ON u.id = al.usuario_id
        WHERE cp.eliminado_en IS NULL
          AND u.institucion_id = $2
        ORDER BY cp.emitido_en DESC
        LIMIT $1`,
      [limite, institucionId],
    );

    return filas.map((f) => ({
      id: f.id,
      serie: f.serie,
      numero: f.numero,
      codigo: `${f.serie}-${String(f.numero).padStart(6, '0')}`,
      tipo: f.tipo,
      alumnoId: f.alumno_id,
      alumno: f.alumno,
      emitidoEn: f.emitido_en.toISOString(),
      monto: Number(f.monto),
      anulado: f.anulado,
    }));
  }

  /**
   * Cuánto se ha recaudado por cada concepto.
   *
   * Se mide sobre lo aplicado y no sobre lo emitido: la pregunta es cuánto
   * entró por cada concepto, y un cargo emitido que nadie pagó no es
   * recaudación. Los alumnos son los que alguna vez pagaron ese concepto.
   */
  async recaudacionPorConcepto(
    institucionId: string,
  ): Promise<AporteRecaudacion[]> {
    const filas = await this.bd.consultar<{
      id: string;
      nombre: string;
      cuantos: string;
      recaudado: string | null;
    }>(
      `SELECT cc.id, cc.nombre,
              COUNT(DISTINCT c.matricula_id) AS cuantos,
              COALESCE(SUM(pa.monto), 0) AS recaudado
         FROM conceptos_cobrables cc
         LEFT JOIN cargos c ON c.concepto_id = cc.id AND c.eliminado_en IS NULL
           AND EXISTS (SELECT 1 FROM matriculas m JOIN anios_lectivos an ON an.id = m.anio_lectivo_id
                        WHERE m.id = c.matricula_id AND an.institucion_id = $1)
         LEFT JOIN pago_aplicaciones pa ON pa.cargo_id = c.id
                                       AND pa.eliminado_en IS NULL
         LEFT JOIN pagos p ON p.id = pa.pago_id AND p.estado = 'confirmado'
        WHERE cc.eliminado_en IS NULL AND (cc.institucion_id = $1 OR cc.institucion_id IS NULL)
        GROUP BY cc.id, cc.nombre
        ORDER BY COALESCE(SUM(pa.monto), 0) DESC, cc.nombre`,
      [institucionId],
    );

    return filas.map((f) => ({
      id: f.id,
      nombre: f.nombre,
      cuantos: Number(f.cuantos),
      recaudado: Number(f.recaudado ?? 0),
    }));
  }

  /** Por dónde entra el dinero: cuántas operaciones y cuánto por medio. */
  async recaudacionPorMedio(
    institucionId: string,
  ): Promise<AporteRecaudacion[]> {
    const filas = await this.bd.consultar<{
      id: string;
      codigo: string;
      nombre: string;
      cuantos: string;
      recaudado: string | null;
    }>(
      `SELECT mp.id, mp.codigo, mp.nombre,
              COUNT(p.id) AS cuantos,
              COALESCE(SUM(p.monto), 0) AS recaudado
         FROM medios_pago mp
         LEFT JOIN pagos p ON p.medio_pago_id = mp.id
                          AND p.estado = 'confirmado'
                          AND p.eliminado_en IS NULL
                          AND EXISTS (SELECT 1 FROM matriculas m JOIN anios_lectivos an ON an.id = m.anio_lectivo_id
                                       WHERE m.id = p.matricula_id AND an.institucion_id = $1)
        WHERE mp.eliminado_en IS NULL AND (mp.institucion_id = $1 OR mp.institucion_id IS NULL)
        GROUP BY mp.id, mp.codigo, mp.nombre
        ORDER BY COALESCE(SUM(p.monto), 0) DESC, mp.nombre`,
      [institucionId],
    );

    return filas.map((f) => ({
      id: f.id,
      codigo: f.codigo,
      nombre: f.nombre,
      cuantos: Number(f.cuantos),
      recaudado: Number(f.recaudado ?? 0),
    }));
  }

  /**
   * Carga un concepto a una matrícula.
   *
   * Es lo que hace secretaría cuando aparece algo fuera del cronograma: un
   * taller, un material, una salida. El cargo nace pendiente; cobrarlo es
   * otra operación —`registrarPago`—, porque asignar y cobrar son dos hechos
   * distintos y pueden ocurrir con días de diferencia.
   *
   * Sin descuento explícito se aplica la beca vigente, igual que en el
   * cronograma: una pensión cargada a mano no debe saltarse la beca.
   */
  async asignarCargo(datos: {
    matriculaId: string;
    institucionId: string;
    conceptoId?: string;
    conceptoManual?: string;
    monto: number;
    venceEn: string;
    descuento?: number;
    actorId?: string;
  }): Promise<{ id: string }> {
    return this.uow.ejecutar(async (gestor) => {
      const concepto = await this.conceptoParaCargo(gestor, datos);
      const pct =
        datos.descuento === undefined
          ? await this.descuentoVigente(gestor, datos.matriculaId)
          : 0;
      const descuento =
        datos.descuento ?? Number(((datos.monto * pct) / 100).toFixed(2));
      const neto = Number((datos.monto - descuento).toFixed(2));
      if (neto < 0) {
        throw new ReglaViolada('El descuento no puede superar al importe');
      }

      const id = uuidv7();
      const insertados: unknown[] = await gestor.query(
        `INSERT INTO cargos
           (id, matricula_id, concepto_id, periodo_mes, monto, descuento,
            monto_neto, moneda, vence_en, estado)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'PEN', $8, 'pendiente')
         ON CONFLICT DO NOTHING
         RETURNING id`,
        [
          id,
          datos.matriculaId,
          concepto.id,
          periodoDelCargo(concepto, datos.venceEn),
          datos.monto,
          descuento,
          neto,
          datos.venceEn,
        ],
      );
      if (insertados.length === 0) {
        throw new Conflicto(
          concepto.periodicidad === 'mensual'
            ? `El alumno ya tiene ${concepto.nombre} de ese mes. Editá ese cargo en vez de crear otro.`
            : `El alumno ya tiene el cargo ${concepto.nombre}. Editá ese cargo en vez de crear otro.`,
        );
      }

      /* El evento refresca los tableros y la cuenta del apoderado, y le deja
         el aviso de que tiene algo nuevo por pagar. */
      await this.publicador.publicar(
        evento(
          EVENTOS.CargoGenerado,
          'matricula',
          datos.matriculaId,
          {
            matriculaId: datos.matriculaId,
            cargoId: id,
            concepto: concepto.nombre,
            monto: neto,
          },
          datos.actorId ?? null,
        ),
      );

      return { id };
    });
  }

  /**
   * Carga un mismo concepto a todas las matrículas activas del año en curso.
   *
   * Es la pensión del mes, la cuota de un evento del colegio: lo que antes
   * había que cargar alumno por alumno. Va en una sola transacción —o entran
   * todos o ninguno— y respeta la beca de cada uno.
   *
   * El único `(matrícula, concepto, mes)` hace que repetir la operación no
   * cobre dos veces: quien ya tenía el cargo se salta y se informa aparte.
   */
  async asignarCargoMasivo(datos: {
    institucionId: string;
    conceptoId?: string;
    conceptoManual?: string;
    monto: number;
    venceEn: string;
    actorId: string;
  }): Promise<{ asignados: number; omitidos: number }> {
    return this.uow.ejecutar(async (gestor) => {
      const concepto = await this.conceptoParaCargo(gestor, datos);

      const destino = await gestor.query<
        { matricula_id: string; pct: string }[]
      >(
        `SELECT m.id AS matricula_id,
                COALESCE((
                  SELECT MAX(b.descuento_pct)
                    FROM becas_asignadas ba
                    JOIN becas b ON b.id = ba.beca_id
                   WHERE ba.matricula_id = m.id
                     AND ba.eliminado_en IS NULL
                     AND ba.desde <= CURRENT_DATE
                     AND (ba.hasta IS NULL OR ba.hasta >= CURRENT_DATE)
                ), 0) AS pct
           FROM matriculas m
           JOIN aulas au ON au.id = m.aula_id AND au.eliminado_en IS NULL
           JOIN anios_lectivos an ON an.id = au.anio_lectivo_id
                                AND an.estado = 'activo'
                                AND an.eliminado_en IS NULL
          WHERE an.institucion_id = $1
            AND m.estado = 'activa'
            AND m.eliminado_en IS NULL`,
        [datos.institucionId],
      );
      if (destino.length === 0) {
        throw new ReglaViolada(
          'No hay alumnos matriculados en el año en curso',
        );
      }

      const descuentos = destino.map((d) =>
        ((datos.monto * Number(d.pct)) / 100).toFixed(2),
      );
      const insertados = await gestor.query<{ matricula_id: string }[]>(
        `INSERT INTO cargos
           (id, matricula_id, concepto_id, periodo_mes, monto, descuento,
            monto_neto, moneda, vence_en, estado)
         SELECT t.id, t.matricula_id, $3, $4::date, $5::numeric, t.descuento,
                $5::numeric - t.descuento, 'PEN', $6::date, 'pendiente'
           FROM unnest($1::uuid[], $2::uuid[], $7::numeric[])
                AS t(id, matricula_id, descuento)
         ON CONFLICT DO NOTHING
         RETURNING matricula_id`,
        [
          destino.map(() => uuidv7()),
          destino.map((d) => d.matricula_id),
          concepto.id,
          periodoDelCargo(concepto, datos.venceEn),
          datos.monto.toFixed(2),
          datos.venceEn,
          descuentos,
        ],
      );

      const matriculaIds = insertados.map((f) => f.matricula_id);
      if (matriculaIds.length > 0) {
        /* Un solo evento para todo el lote: los tableros se refrescan una
           vez y cada apoderado recibe su aviso desde el mismo reparto. */
        await this.publicador.publicar(
          evento(
            EVENTOS.CargoGenerado,
            'concepto',
            concepto.id,
            {
              matriculaIds,
              concepto: concepto.nombre,
              monto: datos.monto,
              generados: matriculaIds.length,
            },
            datos.actorId,
          ),
        );
      }

      this.log.log(
        `${concepto.nombre} cargado a ${matriculaIds.length} matrícula(s); ${destino.length - matriculaIds.length} ya lo tenían`,
      );
      return {
        asignados: matriculaIds.length,
        omitidos: destino.length - matriculaIds.length,
      };
    });
  }

  /**
   * Corrige un cargo todavía abierto: concepto, importe o vencimiento.
   *
   * Lo cobrado manda. Un cargo saldado o anulado no se toca —para eso está
   * anular el pago—, y uno con pagos parciales no puede quedar por debajo de
   * lo ya pagado: el dinero recibido tiene que seguir cuadrando con su cargo.
   * El estado se recalcula aquí mismo con el importe y la fecha nuevos.
   */
  async editarCargo(
    cargoId: string,
    institucionId: string,
    cambios: { conceptoId?: string; monto?: number; venceEn?: string },
    actorId: string,
  ): Promise<{ id: string }> {
    return this.uow.ejecutar(async (gestor) => {
      const filas = await gestor.query<
        {
          matricula_id: string;
          concepto_id: string;
          periodo_mes: string | null;
          monto: string;
          descuento: string;
          vence_en: string;
          estado: EstadoCargo;
        }[]
      >(
        `SELECT c.matricula_id, c.concepto_id,
                c.periodo_mes::text AS periodo_mes, c.monto, c.descuento,
                c.vence_en::text AS vence_en, c.estado
           FROM cargos c
           JOIN matriculas m ON m.id = c.matricula_id
           JOIN aulas au ON au.id = m.aula_id
           JOIN anios_lectivos an ON an.id = au.anio_lectivo_id
          WHERE c.id = $1 AND an.institucion_id = $2 AND c.eliminado_en IS NULL
          FOR UPDATE OF c`,
        [cargoId, institucionId],
      );
      const cargo = filas[0];
      if (!cargo) throw new NoEncontrado('cargo', cargoId);
      if (cargo.estado === 'pagado' || cargo.estado === 'anulado') {
        throw new ReglaViolada(
          'Un cargo ya pagado no se edita. Si hubo un error, anulá el pago primero.',
        );
      }

      const pagados = await gestor.query<{ pagado: string }[]>(
        `SELECT COALESCE(SUM(pa.monto), 0) AS pagado
           FROM pago_aplicaciones pa
          WHERE pa.cargo_id = $1 AND pa.eliminado_en IS NULL`,
        [cargoId],
      );
      const pagado = Number(pagados[0]?.pagado ?? 0);

      const venceEn = cambios.venceEn ?? cargo.vence_en;
      const conceptoId = cambios.conceptoId ?? cargo.concepto_id;
      let periodoMes = cargo.periodo_mes;
      if (conceptoId !== cargo.concepto_id) {
        const concepto = await this.conceptoVigente(gestor, conceptoId);
        periodoMes = periodoDelCargo(concepto, venceEn);
      }

      /* La beca es un porcentaje: con otro importe se conserva la proporción,
         no la cifra, o el alumno perdería parte del descuento. */
      const montoAnterior = Number(cargo.monto);
      const monto = cambios.monto ?? montoAnterior;
      const descuento =
        montoAnterior > 0
          ? Number(
              ((monto * Number(cargo.descuento)) / montoAnterior).toFixed(2),
            )
          : 0;
      const neto = Number((monto - descuento).toFixed(2));
      if (neto < pagado) {
        throw new ReglaViolada(
          `De este cargo ya se pagaron S/ ${pagado.toFixed(2)}; el importe no puede quedar por debajo.`,
        );
      }

      const hoy = new Date().toISOString().slice(0, 10);
      const estado: EstadoCargo =
        pagado > 0
          ? pagado >= neto
            ? 'pagado'
            : 'parcial'
          : venceEn < hoy
            ? 'vencido'
            : 'pendiente';

      const actualizados: unknown[] = await gestor.query(
        `UPDATE cargos
            SET concepto_id = $2, periodo_mes = $3, monto = $4, descuento = $5,
                monto_neto = $6, vence_en = $7, estado = $8,
                actualizado_en = now()
          WHERE id = $1
            AND NOT EXISTS (
              SELECT 1 FROM cargos otro
               WHERE otro.id <> $1
                 AND otro.matricula_id = $9
                 AND otro.concepto_id = $2
                 AND otro.periodo_mes IS NOT DISTINCT FROM $3::date
                 AND otro.eliminado_en IS NULL)
          RETURNING id`,
        [
          cargoId,
          conceptoId,
          periodoMes,
          monto.toFixed(2),
          descuento.toFixed(2),
          neto.toFixed(2),
          venceEn,
          estado,
          cargo.matricula_id,
        ],
      );
      if (actualizados.length === 0) {
        throw new Conflicto(
          'El alumno ya tiene otro cargo con ese concepto y periodo.',
        );
      }

      await this.publicador.publicar(
        evento(
          EVENTOS.CargoActualizado,
          'cargo',
          cargoId,
          { matriculaId: cargo.matricula_id, cargoId },
          actorId,
        ),
      );

      return { id: cargoId };
    });
  }

  /** El concepto manual y el cargo se guardan juntos, dentro de la transacción. */
  private async conceptoParaCargo(
    gestor: EntityManager,
    datos: {
      institucionId: string;
      conceptoId?: string;
      conceptoManual?: string;
      monto: number;
    },
  ): Promise<ConceptoCobrable> {
    if (
      (datos.conceptoId !== undefined) ===
      (datos.conceptoManual !== undefined)
    ) {
      throw new ReglaViolada(
        'Elegí un concepto del catálogo o escribí uno a mano.',
      );
    }
    if (datos.conceptoId !== undefined) {
      const concepto = await this.conceptoVigente(gestor, datos.conceptoId);
      if (
        concepto.institucionId &&
        concepto.institucionId !== datos.institucionId
      ) {
        throw new NoEncontrado('concepto cobrable', datos.conceptoId);
      }
      return concepto;
    }

    const nombre = datos.conceptoManual?.replace(/\s+/g, ' ').trim();
    if (!nombre || nombre.length < 2 || nombre.length > 120) {
      throw new ReglaViolada(
        'El concepto debe tener entre 2 y 120 caracteres.',
      );
    }
    // Dos asignaciones simultáneas del mismo nombre reutilizan el mismo concepto.
    await gestor.query(
      'SELECT pg_advisory_xact_lock(hashtextextended($1, 0))',
      [`concepto-manual:${datos.institucionId}:${nombre.toLowerCase()}`],
    );
    const repo = gestor.getRepository(ConceptoCobrable);
    const nombreIgual = Raw(
      (alias) =>
        `lower(regexp_replace(trim(${alias}), '\\s+', ' ', 'g')) = lower(:nombre)`,
      { nombre },
    );
    const existente = await repo.findOne({
      where: [
        {
          institucionId: datos.institucionId,
          nombre: nombreIgual,
          eliminadoEn: IsNull(),
        },
        { institucionId: IsNull(), nombre: nombreIgual, eliminadoEn: IsNull() },
      ],
      order: { institucionId: 'ASC' },
    });
    if (existente) return existente;

    return repo.save(
      repo.create({
        institucionId: datos.institucionId,
        nombre,
        periodicidad: 'unica',
        montoBase: datos.monto.toFixed(2),
        moneda: 'PEN',
        vigenteDesde: new Date().toISOString().slice(0, 10),
        vigenteHasta: null,
      }),
    );
  }

  /** Concepto del catálogo que todavía se puede cargar. */
  private async conceptoVigente(
    gestor: EntityManager,
    conceptoId: string,
  ): Promise<ConceptoCobrable> {
    const concepto = await gestor
      .getRepository(ConceptoCobrable)
      .findOne({ where: { id: conceptoId, eliminadoEn: IsNull() } });
    if (!concepto) throw new NoEncontrado('concepto cobrable', conceptoId);
    return concepto;
  }

  /**
   * Estado de cobranza de todo el colegio, una fila por matrícula.
   *
   * Sale de la vista materializada de deuda, que ya agrega cargos y pagos:
   * calcularlo al vuelo sobre miles de cargos cada vez que alguien abre la
   * pantalla de tesorería es justo lo que la vista existe para evitar.
   */
  async cobranza(institucionId: string): Promise<FilaCobranza[]> {
    return this.bd.consultar<FilaCobranza>(
      `SELECT m.id AS "matriculaId",
              al.id AS "alumnoId",
              u.nombres || ' ' || u.apellidos AS alumno,
              u.avatar_url AS "avatarUrl",
              u.email::text AS email,
              al.codigo,
              g.nombre || ' ' || au.letra AS aula,
              n.nombre AS nivel,
              COALESCE(d.deuda, 0)::float AS deuda,
              d.vence_mas_antiguo::text AS "venceMasAntiguo",
              COALESCE((
                SELECT SUM(p.monto) FROM pagos p
                 WHERE p.matricula_id = m.id
                   AND p.estado = 'confirmado'
                   AND p.eliminado_en IS NULL), 0)::float AS pagado,
              COALESCE((
                SELECT b.descuento_pct FROM becas_asignadas ba
                  JOIN becas b ON b.id = ba.beca_id
                 WHERE ba.matricula_id = m.id AND ba.eliminado_en IS NULL
                   AND ba.desde <= CURRENT_DATE
                   AND (ba.hasta IS NULL OR ba.hasta >= CURRENT_DATE)
                 LIMIT 1), 0)::float AS "becaPct",
              m.estado = 'retirada' AS retirada
         FROM matriculas m
         JOIN alumnos al  ON al.id = m.alumno_id
         JOIN usuarios u  ON u.id = al.usuario_id
         JOIN aulas au    ON au.id = m.aula_id
         JOIN grados g    ON g.id = au.grado_id
         JOIN niveles n   ON n.id = g.nivel_id
         LEFT JOIN mv_deuda_por_matricula d ON d.matricula_id = m.id
        WHERE m.eliminado_en IS NULL
          AND u.institucion_id = $1
          /* Las activas, y las retiradas que aún deben algo: al alumno que
             sale del aula se le sigue pudiendo cobrar lo pendiente. Se mira
             en los cargos y no en la vista materializada, que puede ir
             atrasada. */
          AND (m.estado = 'activa'
               OR (m.estado = 'retirada' AND EXISTS (
                     SELECT 1 FROM cargos c
                      WHERE c.matricula_id = m.id
                        AND c.eliminado_en IS NULL
                        AND c.estado IN ('pendiente', 'vencido', 'parcial')
                        AND c.monto_neto > 0)))
        ORDER BY u.apellidos, u.nombres`,
      [institucionId],
    );
  }

  /** Alumno dueño de una matrícula de esta institución, para control de alcance. */
  async alumnoDeMatricula(
    matriculaId: string,
    institucionId: string,
  ): Promise<string> {
    const fila = await this.bd.uno<{ alumnoId: string }>(
      `SELECT m.alumno_id AS "alumnoId"
         FROM matriculas m
         JOIN aulas au ON au.id = m.aula_id
         JOIN anios_lectivos an ON an.id = au.anio_lectivo_id
        WHERE m.id = $1
          AND an.institucion_id = $2
          AND m.eliminado_en IS NULL
          AND au.eliminado_en IS NULL
          AND an.eliminado_en IS NULL
        LIMIT 1`,
      [matriculaId, institucionId],
    );
    if (!fila) throw new NoEncontrado('la matrícula', matriculaId);
    return fila.alumnoId;
  }

  /** Alumno dueño del comprobante oficial, sin confiar en un id del cliente. */
  async alumnoDeComprobante(
    comprobanteId: string,
    institucionId: string,
  ): Promise<string> {
    const fila = await this.bd.uno<{ alumnoId: string }>(
      `SELECT m.alumno_id AS "alumnoId"
         FROM comprobantes cp
         JOIN pagos p ON p.id = cp.pago_id
         JOIN matriculas m ON m.id = p.matricula_id
         JOIN aulas au ON au.id = m.aula_id
         JOIN anios_lectivos an ON an.id = au.anio_lectivo_id
        WHERE cp.id = $1
          AND an.institucion_id = $2
          AND cp.eliminado_en IS NULL
          AND p.eliminado_en IS NULL
          AND m.eliminado_en IS NULL
          AND au.eliminado_en IS NULL
          AND an.eliminado_en IS NULL
        LIMIT 1`,
      [comprobanteId, institucionId],
    );
    if (!fila) throw new NoEncontrado('el comprobante', comprobanteId);
    return fila.alumnoId;
  }

  /**
   * Los pagos ya recibidos de una matrícula.
   *
   * Aparte del estado de cuenta porque responden a preguntas distintas: aquél
   * dice qué se debe, éste qué se pagó. Juntarlos obligaría a traer el
   * historial completo cada vez que alguien mira el saldo.
   */
  async historialDe(matriculaId: string): Promise<PagoRecibido[]> {
    const filas: {
      id: string;
      monto: string;
      pagado_en: Date;
      referencia: string | null;
      medio: string;
      medio_codigo: string;
      conceptos: string | null;
      comprobante_id: string | null;
      comprobante: string | null;
    }[] = await this.bd.consultar(
      `SELECT p.id, p.monto, p.pagado_en, p.referencia,
              mp.nombre AS medio, mp.codigo AS medio_codigo,
              (SELECT cp.id FROM comprobantes cp
                WHERE cp.pago_id = p.id AND cp.eliminado_en IS NULL
                LIMIT 1) AS comprobante_id,
              (SELECT cp.serie || '-' || LPAD(cp.numero::text, 6, '0') FROM comprobantes cp
                WHERE cp.pago_id = p.id AND cp.eliminado_en IS NULL
                LIMIT 1) AS comprobante,
              (SELECT string_agg(DISTINCT cc.nombre, ', ')
                 FROM pago_aplicaciones pa
                 JOIN cargos c ON c.id = pa.cargo_id
                 JOIN conceptos_cobrables cc ON cc.id = c.concepto_id
                WHERE pa.pago_id = p.id AND pa.eliminado_en IS NULL) AS conceptos
         FROM pagos p
         JOIN medios_pago mp ON mp.id = p.medio_pago_id
        WHERE p.matricula_id = $1
          AND p.estado = 'confirmado'
          AND p.eliminado_en IS NULL
        /* Desempate estable para cobros del mismo instante (el orden que
           ya mostraba esta lista). */
        ORDER BY p.pagado_en DESC, p.id
        LIMIT 200`,
      [matriculaId],
    );

    return filas.map((f) => ({
      id: f.id,
      monto: Number(f.monto),
      pagadoEn: f.pagado_en.toISOString(),
      referencia: f.referencia,
      medio: f.medio,
      medioCodigo: f.medio_codigo,
      concepto: f.conceptos ?? 'Pago',
      comprobanteId: f.comprobante_id,
      comprobante: f.comprobante,
    }));
  }

  /**
   * Estado de cuenta de una matrícula.
   *
   * El saldo se deriva de las aplicaciones de pago, no se guarda en el cargo.
   * Guardarlo obligaría a mantenerlo al día en cada operación y bastaría un
   * camino que lo olvidase para que la deuda dejara de cuadrar.
   *
   * Y por eso mismo no se cachea: dinero en pantalla siempre desde la base.
   */
  async estadoDeCuenta(matriculaId: string): Promise<EstadoCuenta> {
    const filas: {
      id: string;
      concepto: string;
      periodo_mes: string | null;
      monto: string;
      descuento: string;
      monto_neto: string;
      pagado: string;
      vence_en: string;
      vence_dia: string;
      estado: EstadoCargo;
    }[] = await this.bd.consultar(
      `SELECT c.id, cc.nombre AS concepto, c.periodo_mes, c.monto, c.descuento,
              c.monto_neto, c.vence_en, c.vence_en::text AS vence_dia, c.estado,
              COALESCE(SUM(pa.monto) FILTER (WHERE p.estado = 'confirmado'), 0) AS pagado
         FROM cargos c
         JOIN conceptos_cobrables cc ON cc.id = c.concepto_id
         LEFT JOIN pago_aplicaciones pa ON pa.cargo_id = c.id AND pa.eliminado_en IS NULL
         LEFT JOIN pagos p ON p.id = pa.pago_id
        WHERE c.matricula_id = $1
          AND c.estado <> 'anulado'
          AND c.eliminado_en IS NULL
        GROUP BY c.id, cc.nombre
        ORDER BY c.vence_en`,
      [matriculaId],
    );

    const cargos = filas.map((f) => {
      const montoNeto = Number(f.monto_neto);
      const pagado = Number(f.pagado);
      return {
        id: f.id,
        concepto: f.concepto,
        periodoMes: f.periodo_mes,
        monto: Number(f.monto),
        descuento: Number(f.descuento),
        montoNeto,
        pagado,
        saldo: Number((montoNeto - pagado).toFixed(2)),
        venceEn: f.vence_en,
        venceDia: f.vence_dia,
        estado: f.estado,
      };
    });

    const deudaTotal = Number(
      cargos.reduce((t, c) => t + c.saldo, 0).toFixed(2),
    );
    return { deudaTotal, cargos };
  }

  /**
   * Genera el cronograma de un año para una matrícula.
   *
   * Idempotente por el único `(matricula, concepto, mes)`: si el proceso
   * mensual se dispara dos veces —o si llega dos veces el evento de matrícula,
   * cosa que la bandeja de salida permite—, el segundo intento no cobra otra
   * vez.
   *
   * Se cobra desde el mes en que se matriculó: quien entra en octubre no debe
   * las pensiones de marzo a septiembre. Antes se emitía el año entero, y una
   * matrícula tardía nacía con meses ya vencidos de clases que no tuvo. El año
   * es el del año lectivo de la matrícula, no el del calendario: matricular en
   * diciembre para el año siguiente no puede cobrar pensiones del que termina.
   */
  async generarCronograma(datos: {
    matriculaId: string;
    /** Por defecto, el del año lectivo de la matrícula. */
    anio?: number;
    mesesLectivos?: number[];
  }): Promise<{ generados: number }> {
    const mesesDelAnio = datos.mesesLectivos ?? [
      3, 4, 5, 6, 7, 8, 9, 10, 11, 12,
    ];

    return this.uow.ejecutar(async (gestor) => {
      const [matricula]: {
        institucion_id: string;
        anio: number;
        matriculado: string;
      }[] = await gestor.query(
        `SELECT an.institucion_id, an.anio,
                to_char(m.matriculado_en, 'YYYY-MM') AS matriculado
           FROM matriculas m
           JOIN anios_lectivos an ON an.id = m.anio_lectivo_id
          WHERE m.id = $1`,
        [datos.matriculaId],
      );
      if (!matricula) throw new NoEncontrado('la matrícula', datos.matriculaId);
      const anio = datos.anio ?? Number(matricula.anio);
      const [anioMatricula, mesMatricula] = matricula.matriculado
        .split('-')
        .map(Number);
      /* Matriculado antes de que empiece el año: se cobra el año entero. En
         el mismo año: desde su mes. Después de terminado: nada. */
      const primerMes =
        anioMatricula < anio ? 1 : anioMatricula > anio ? 13 : mesMatricula;
      const meses = mesesDelAnio.filter((mes) => mes >= primerMes);
      if (meses.length === 0) return { generados: 0 };
      const conceptos = await gestor.getRepository(ConceptoCobrable).find({
        where: [
          {
            periodicidad: 'mensual',
            institucionId: matricula.institucion_id,
            eliminadoEn: IsNull(),
          },
          {
            periodicidad: 'mensual',
            institucionId: IsNull(),
            eliminadoEn: IsNull(),
          },
        ],
      });
      if (conceptos.length === 0) return { generados: 0 };

      const descuentoPct = await this.descuentoVigente(
        gestor,
        datos.matriculaId,
      );
      let generados = 0;

      for (const concepto of conceptos) {
        for (const mes of meses) {
          const periodoMes = `${anio}-${String(mes).padStart(2, '0')}-01`;
          const monto = Number(concepto.montoBase);
          const descuento = Number(((monto * descuentoPct) / 100).toFixed(2));

          /* `ON CONFLICT DO NOTHING` sobre el único: es lo que hace idempotente
             al proceso sin tener que consultar antes cada cargo.

             El único es por matrícula, y quien cambia de sección estrena una:
             el `NOT EXISTS` mira las demás del mismo alumno en ese año, para
             no cobrarle otra vez el mes que ya pagó o que ya debe en la
             anterior. Lo anulado no cuenta: es lo que se anuló al retirarlo. */
          const resultado: unknown[] = await gestor.query(
            `INSERT INTO cargos
               (id, matricula_id, concepto_id, periodo_mes, monto, descuento, monto_neto,
                moneda, vence_en, estado)
             SELECT $1::uuid, $2::uuid, $3::uuid, $4::date, $5::numeric,
                    $6::numeric, $7::numeric, $8, $9::date, 'pendiente'
              WHERE NOT EXISTS (
                SELECT 1
                  FROM matriculas esta
                  JOIN matriculas otra ON otra.alumno_id = esta.alumno_id
                                      AND otra.anio_lectivo_id = esta.anio_lectivo_id
                                      AND otra.id <> esta.id
                  JOIN cargos previo ON previo.matricula_id = otra.id
                 WHERE esta.id = $2::uuid
                   AND previo.concepto_id = $3::uuid
                   AND previo.periodo_mes = $4::date
                   AND previo.estado <> 'anulado'
                   AND previo.eliminado_en IS NULL
              )
             ON CONFLICT DO NOTHING
             RETURNING id`,
            [
              uuidv7(),
              datos.matriculaId,
              concepto.id,
              periodoMes,
              monto.toFixed(2),
              descuento.toFixed(2),
              (monto - descuento).toFixed(2),
              concepto.moneda,
              `${anio}-${String(mes).padStart(2, '0')}-15`,
            ],
          );

          if (resultado.length > 0) generados += 1;
        }
      }

      if (generados > 0) {
        await this.publicador.publicar(
          evento(EVENTOS.CargoGenerado, 'matricula', datos.matriculaId, {
            matriculaId: datos.matriculaId,
            anio,
            generados,
          }),
        );
      }

      return { generados };
    });
  }

  /**
   * Registra un pago y lo aplica a los cargos abiertos.
   *
   * Dos garantías que importan porque hay dinero de por medio:
   *
   *  · `Idempotency-Key`: si la red falla tras cobrar pero antes de responder,
   *    el reintento del portal trae la misma clave y se devuelve el pago
   *    original en vez de cobrar otra vez.
   *  · La aplicación va del cargo más antiguo al más nuevo, y el disparador de
   *    la base impide que la suma supere el neto. Dos cajeros cobrando a la vez
   *    el mismo cargo no pueden dejar un saldo negativo.
   */
  async registrarPago(datos: {
    matriculaId: string;
    monto: number;
    medioPagoId: string;
    referencia?: string;
    /** Cuándo se recibió; hoy si no lo dicen. Nunca en el futuro. */
    pagadoEn?: string;
    registradoPor: string;
    idempotencyKey: string;
    /** Solo la pasarela envía esto; nunca viene del encabezado del cliente. */
    ordenIzipay?: string;
  }): Promise<PagoRegistrado> {
    if (datos.monto <= 0)
      throw new ReglaViolada('El monto debe ser mayor que cero');
    if (
      datos.ordenIzipay &&
      datos.idempotencyKey !== `izipay:${datos.ordenIzipay}`
    ) {
      throw new ReglaViolada(
        'La clave del cobro en línea no coincide con la orden',
      );
    }

    /* La fecha la puede poner caja —una transferencia de ayer que se registra
       hoy—, pero no adelantarla: un cobro con fecha futura desplazaría la
       recaudación del mes y no habría forma de cuadrarla. */
    const pagadoEn = datos.pagadoEn ? new Date(datos.pagadoEn) : new Date();
    if (Number.isNaN(pagadoEn.getTime())) {
      throw new ReglaViolada('La fecha del pago no es válida');
    }
    if (pagadoEn.getTime() > Date.now()) {
      throw new ReglaViolada('El pago no puede tener fecha futura');
    }

    return this.uow.ejecutar(async (gestor) => {
      /* Serializa únicamente los reintentos de esta intención. Consultar antes
         de insertar no alcanza: dos réplicas podrían no verla aún y chocar en
         el único. El cerrojo transaccional deja que la segunda espere, lea el
         pago recién confirmado y devuelva exactamente el mismo resultado. */
      await gestor.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [
        `pago:idempotencia:${datos.idempotencyKey}`,
      ]);
      const previo = await gestor
        .getRepository(Pago)
        .findOne({ where: { idempotencyKey: datos.idempotencyKey } });
      if (previo) {
        if (
          previo.matriculaId !== datos.matriculaId ||
          previo.registradoPor !== datos.registradoPor ||
          Number(previo.monto) !== datos.monto ||
          previo.medioPagoId !== datos.medioPagoId
        ) {
          throw new ReglaViolada(
            'La clave de idempotencia ya se utilizó para otra operación',
          );
        }
        this.log.log(
          `Pago repetido con la misma clave; se devuelve el original ${previo.id}`,
        );
        /* El reintento devuelve también su boleta: caja la necesita para
           dictarle el número a la familia aunque la primera respuesta se
           haya perdido. */
        const boleta = await gestor
          .getRepository(Comprobante)
          .findOne({ where: { pagoId: previo.id } });
        return {
          pago: previo,
          comprobante: boleta
            ? { id: boleta.id, serie: boleta.serie, numero: boleta.numero }
            : null,
        };
      }

      // Caja y la creación de órdenes en línea comparten este cerrojo. Un
      // pago manual no puede modificar el saldo mientras existe un formulario
      // que todavía podría cobrar el importe anterior.
      await gestor.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [
        `izipay:matricula:${datos.matriculaId}`,
      ]);
      if (!datos.ordenIzipay) {
        const online: { orden_id: string }[] = await gestor.query(
          `SELECT orden_id FROM pagos_en_linea
            WHERE matricula_id = $1 AND estado = 'pendiente'
            LIMIT 1`,
          [datos.matriculaId],
        );
        if (online.length) {
          throw new ReglaViolada(
            'Hay un cobro en línea pendiente. Verifique el resultado con Izipay antes de registrar otro pago.',
          );
        }
      }

      const pago = new Pago();
      pago.id = uuidv7();
      pago.matriculaId = datos.matriculaId;
      pago.monto = datos.monto.toFixed(2);
      pago.moneda = 'PEN';
      pago.medioPagoId = datos.medioPagoId;
      pago.referencia = datos.referencia ?? null;
      pago.pagadoEn = pagadoEn;
      pago.registradoPor = datos.registradoPor;
      pago.estado = 'confirmado';
      pago.idempotencyKey = datos.idempotencyKey;

      await gestor.getRepository(Pago).save(pago);

      /*
       * Del más antiguo al más nuevo: es lo que espera el apoderado y lo que
       * evita que queden meses viejos abiertos mientras se saldan los nuevos.
       * `FOR UPDATE` bloquea los cargos para que otro cajero no aplique sobre
       * los mismos importes a la vez.
       *
       * El saldo sale de una subconsulta correlacionada y no de un `GROUP BY`
       * con `HAVING`: PostgreSQL no admite `FOR UPDATE` junto a `GROUP BY`, y
       * con la agrupación esta consulta fallaba siempre —el cobro entero se
       * caía con un 500 antes de aplicar nada—.
       */
      const cargos: { id: string; saldo: string }[] = await gestor.query(
        `SELECT c.id,
                (c.monto_neto - COALESCE(
                  (SELECT SUM(pa.monto) FROM pago_aplicaciones pa
                    WHERE pa.cargo_id = c.id AND pa.eliminado_en IS NULL), 0)
                ) AS saldo
           FROM cargos c
          WHERE c.matricula_id = $1
            AND c.estado IN ('pendiente','parcial','vencido')
            AND c.eliminado_en IS NULL
            AND (c.monto_neto - COALESCE(
                  (SELECT SUM(pa.monto) FROM pago_aplicaciones pa
                    WHERE pa.cargo_id = c.id AND pa.eliminado_en IS NULL), 0)) > 0
          ORDER BY c.vence_en, c.id
          FOR UPDATE OF c`,
        [datos.matriculaId],
      );

      let restante = datos.monto;
      const repoAplicacion = gestor.getRepository(PagoAplicacion);

      for (const cargo of cargos) {
        if (restante <= 0) break;

        const saldo = Number(cargo.saldo);
        const aplicar = Math.min(restante, saldo);

        const aplicacion = new PagoAplicacion();
        aplicacion.id = uuidv7();
        aplicacion.pagoId = pago.id;
        aplicacion.cargoId = cargo.id;
        aplicacion.monto = aplicar.toFixed(2);
        await repoAplicacion.save(aplicacion);

        const nuevoEstado: EstadoCargo =
          aplicar >= saldo ? 'pagado' : 'parcial';
        await gestor
          .getRepository(Cargo)
          .update({ id: cargo.id }, { estado: nuevoEstado });

        restante = Number((restante - aplicar).toFixed(2));
      }

      /* Un cobro de caja no puede pasar de lo que se debe. Antes el sobrante
         quedaba «a favor», pero nada lo aplicaba después: el dinero quedaba
         suelto y la familia seguía viendo deuda en los cargos nuevos. El
         portal ya cobra exactamente lo marcado; esto cierra el resto de
         caminos. La excepción revierte la transacción entera. Un cobro en
         línea ya ocurrió en la pasarela y se registra igual, para no perderlo. */
      if (restante > 0) {
        if (!datos.ordenIzipay) {
          throw new ReglaViolada(
            `El monto supera la deuda pendiente por S/ ${restante.toFixed(2)}. Registra solo lo que se debe.`,
            { excedente: restante },
          );
        }
        this.log.warn(
          `Pago en línea ${pago.id} deja ${restante} sin aplicar en la matrícula`,
        );
      }

      /* Todo cobro emite su boleta, sin excepción, y aquí y no después: si se
         cobró, el documento tiene que existir, y con dos operaciones separadas
         basta un fallo de red en medio para que quede un cobro sin boleta. */
      const comprobante = await this.emitirComprobante(
        gestor,
        pago.id,
        'boleta',
      );

      await this.publicador.publicar(
        evento(EVENTOS.PagoRegistrado, 'pago', pago.id, {
          pagoId: pago.id,
          matriculaId: datos.matriculaId,
          monto: datos.monto,
          aFavor: restante,
        }),
      );

      return { pago, comprobante };
    });
  }

  /**
   * Emite el comprobante de un pago, numerándolo dentro de su serie.
   *
   * El correlativo no puede tener huecos ni repetirse —es lo que pide un
   * comprobante—, así que el número se saca con la serie bloqueada: un cerrojo
   * de transacción por serie. Con solo `MAX(numero) + 1`, dos cajeros cobrando
   * a la vez sacan el mismo número y el único de la tabla tira uno de los dos
   * cobros entero.
   *
   * No emite un documento fiscal: numera y guarda el comprobante del colegio.
   * Declararlo ante la SUNAT es otra cosa y necesita su propia integración.
   */
  private async emitirComprobante(
    gestor: EntityManager,
    pagoId: string,
    tipo: 'boleta' | 'factura',
  ): Promise<{ id: string; serie: string; numero: number }> {
    const serie = tipo === 'factura' ? 'F001' : 'B001';

    await gestor.query(`SELECT pg_advisory_xact_lock(hashtext($1))`, [serie]);

    const filas = await gestor.query<{ siguiente: string | number }[]>(
      `SELECT COALESCE(MAX(numero), 0) + 1 AS siguiente
         FROM comprobantes WHERE serie = $1`,
      [serie],
    );

    const numero = Number(filas[0]?.siguiente ?? 1);

    const comprobante = gestor.getRepository(Comprobante).create({
      pagoId,
      tipo,
      serie,
      numero,
      emitidoEn: new Date(),
      archivoId: null,
    });

    await gestor.getRepository(Comprobante).save(comprobante);
    this.log.log(`Comprobante ${serie}-${numero} del pago ${pagoId}`);

    return { id: comprobante.id, serie, numero };
  }

  /** Anula un pago y devuelve los cargos a su estado anterior. */
  async anularPago(pagoId: string): Promise<void> {
    await this.uow.ejecutar(async (gestor) => {
      const pago = await gestor
        .getRepository(Pago)
        .findOne({ where: { id: pagoId } });
      if (!pago) throw new NoEncontrado('el pago', pagoId);
      if (pago.estado === 'anulado')
        throw new Conflicto('Ese pago ya estaba anulado');

      const aplicaciones = await gestor
        .getRepository(PagoAplicacion)
        .find({ where: { pagoId, eliminadoEn: IsNull() } });

      pago.estado = 'anulado';
      await gestor.getRepository(Pago).save(pago);

      /* Las aplicaciones se retiran lógicamente y cada cargo recalcula su
         estado desde lo que le queda aplicado: así no hay que adivinar en qué
         estado estaba antes. Un cargo con el plazo ya cumplido vuelve como
         vencido —antes volvía «pendiente» y salía de la lista de vencidos—,
         y uno anulado se queda anulado. */
      await gestor.getRepository(PagoAplicacion).softDelete({ pagoId });

      if (aplicaciones.length > 0) {
        await gestor.query(
          `UPDATE cargos c
              SET estado = CASE
                    WHEN COALESCE(ap.total, 0) >= c.monto_neto THEN 'pagado'
                    WHEN c.vence_en < CURRENT_DATE THEN 'vencido'
                    WHEN COALESCE(ap.total, 0) = 0 THEN 'pendiente'
                    ELSE 'parcial'
                  END,
                  actualizado_en = now()
             FROM (
               SELECT c2.id AS cargo_id, COALESCE(SUM(pa.monto), 0) AS total
                 FROM cargos c2
                 LEFT JOIN pago_aplicaciones pa
                        ON pa.cargo_id = c2.id AND pa.eliminado_en IS NULL
                WHERE c2.id = ANY($1)
                GROUP BY c2.id
             ) ap
            WHERE c.id = ap.cargo_id
              AND c.estado <> 'anulado'`,
          [[...new Set(aplicaciones.map((a) => a.cargoId))]],
        );
      }

      await this.publicador.publicar(
        evento(EVENTOS.PagoAnulado, 'pago', pagoId, {
          pagoId,
          matriculaId: pago.matriculaId,
        }),
      );
    });
  }

  /**
   * Las becas que ofrece la institución.
   *
   * Es un catálogo: la beca existe con su descuento, y aparte se le asigna a
   * matrículas concretas por un periodo. Separarlo es lo que permite cambiar
   * quién la tiene sin tocar cuánto descuenta. Van las del colegio y las
   * comunes.
   */
  async becas(institucionId: string): Promise<BecaDelCatalogo[]> {
    const filas = await this.bd.consultar<{
      id: string;
      nombre: string;
      descuento_pct: string;
      descripcion: string | null;
      asignadas: string;
    }>(
      `SELECT b.id, b.nombre, b.descuento_pct, b.descripcion,
              (SELECT COUNT(*) FROM becas_asignadas ba
                JOIN matriculas m ON m.id = ba.matricula_id
                JOIN anios_lectivos an ON an.id = m.anio_lectivo_id
                WHERE ba.beca_id = b.id
                  AND an.institucion_id = $1
                  AND ba.eliminado_en IS NULL
                  AND ba.desde <= CURRENT_DATE
                  AND (ba.hasta IS NULL OR ba.hasta >= CURRENT_DATE)) AS asignadas
         FROM becas b
        WHERE b.eliminado_en IS NULL
          AND (b.institucion_id = $1 OR b.institucion_id IS NULL)
        ORDER BY b.descuento_pct DESC, b.nombre`,
      [institucionId],
    );

    return filas.map((f) => ({
      id: f.id,
      nombre: f.nombre,
      descuentoPct: Number(f.descuento_pct),
      descripcion: f.descripcion,
      asignadas: Number(f.asignadas),
    }));
  }

  /** Da de alta una beca del catálogo. */
  async crearBeca(
    datos: {
      nombre: string;
      descuentoPct: number;
      descripcion?: string;
    },
    institucionId: string,
  ): Promise<{ id: string }> {
    const nombre = datos.nombre.trim();

    const repetida = await this.uow.repositorio(Beca).findOne({
      where: [
        { nombre, eliminadoEn: IsNull(), institucionId },
        { nombre, eliminadoEn: IsNull(), institucionId: IsNull() },
      ],
    });

    if (repetida)
      throw new Conflicto('Ya hay una beca con ese nombre', { nombre });

    const repo = this.uow.repositorio(Beca);
    const beca = repo.create({
      institucionId,
      nombre,
      descuentoPct: datos.descuentoPct.toFixed(2),
      descripcion: datos.descripcion?.trim() || null,
    });

    await repo.save(beca);
    this.log.log(`Beca «${nombre}» al ${datos.descuentoPct} %`);

    return { id: beca.id };
  }

  /** Las becas vigentes con a quién se le asignaron y cuánto lleva exonerado. */
  async becasAsignadas(institucionId: string): Promise<BecaAsignadaFila[]> {
    const filas = await this.bd.consultar<{
      id: string;
      beca_id: string;
      matricula_id: string;
      alumno_id: string;
      alumno: string;
      aula: string;
      beca: string;
      descuento_pct: string;
      desde: string;
      hasta: string | null;
      resolucion: string | null;
      exonerado: string | null;
    }>(
      `SELECT ba.id, ba.beca_id, ba.matricula_id,
              al.id AS alumno_id,
              u.nombres || ' ' || u.apellidos AS alumno,
              g.nombre || ' ' || au.letra AS aula,
              b.nombre AS beca, b.descuento_pct,
              ba.desde::text AS desde, ba.hasta::text AS hasta, ba.resolucion,
              /* Lo exonerado de verdad: la suma de los descuentos que llevan
                 sus cargos. No se calcula con la pensión por el porcentaje,
                 porque un mes puede haberse emitido sin la beca puesta. */
              (SELECT COALESCE(SUM(c.descuento), 0) FROM cargos c
                WHERE c.matricula_id = ba.matricula_id
                  AND c.eliminado_en IS NULL) AS exonerado
         FROM becas_asignadas ba
         JOIN becas b      ON b.id = ba.beca_id
         JOIN matriculas m ON m.id = ba.matricula_id
         JOIN alumnos al   ON al.id = m.alumno_id
         JOIN usuarios u   ON u.id = al.usuario_id
         JOIN aulas au     ON au.id = m.aula_id
         JOIN grados g     ON g.id = au.grado_id
        WHERE ba.eliminado_en IS NULL
          AND u.institucion_id = $1
          /* Las vigentes y las que todavía no empiezan; una beca que ya
             terminó no es una exoneración «vigente». */
          AND (ba.hasta IS NULL OR ba.hasta >= CURRENT_DATE)
        ORDER BY u.apellidos, u.nombres`,
      [institucionId],
    );

    return filas.map((f) => ({
      id: f.id,
      becaId: f.beca_id,
      matriculaId: f.matricula_id,
      alumnoId: f.alumno_id,
      alumno: f.alumno,
      aula: f.aula,
      beca: f.beca,
      descuentoPct: Number(f.descuento_pct),
      desde: f.desde,
      hasta: f.hasta,
      resolucion: f.resolucion,
      exonerado: Number(f.exonerado ?? 0),
    }));
  }

  /**
   * Le asigna una beca a una matrícula y la aplica a lo que aún no se cobró.
   *
   * Las dos cosas van juntas porque el cronograma del año se emite al
   * matricular: sin reaplicar, una beca dada en agosto no descontaría nada
   * hasta el año siguiente y la pantalla diría que está vigente mientras la
   * familia sigue pagando la pensión entera.
   *
   * Solo se rehacen los cargos de su vigencia que nadie pagó todavía. Los que
   * tienen algún pago aplicado se dejan como están: bajarles el neto por
   * debajo de lo ya cobrado dejaría un saldo a favor sin explicación, y lo que
   * corresponde ahí es devolver o compensar, que es otra operación.
   */
  async asignarBeca(datos: {
    matriculaId: string;
    becaId: string;
    desde: string;
    hasta?: string;
    resolucion?: string;
  }): Promise<{ id: string; cargosAjustados: number }> {
    return this.uow.ejecutar(async (gestor) => {
      const beca = await gestor
        .getRepository(Beca)
        .findOne({ where: { id: datos.becaId, eliminadoEn: IsNull() } });

      if (!beca) throw new NoEncontrado('la beca', datos.becaId);

      if (datos.hasta && datos.hasta < datos.desde) {
        throw new ReglaViolada('La vigencia termina antes de empezar');
      }

      /*
       * Una beca vigente por matrícula: dos descuentos a la vez sobre la misma
       * pensión no es algo que un colegio quiera resolver por acumulación.
       *
       * Vigente es «sin fecha de fin o con una que no ha pasado», no solo la
       * abierta: mirando únicamente `hasta IS NULL`, a un alumno con beca
       * hasta diciembre se le podía encimar otra en agosto, y la segunda
       * reescribía los descuentos de la primera.
       */
      const [previa] = await gestor.query<{ id: string }[]>(
        `SELECT id FROM becas_asignadas
          WHERE matricula_id = $1
            AND eliminado_en IS NULL
            AND (hasta IS NULL OR hasta >= CURRENT_DATE)
          LIMIT 1`,
        [datos.matriculaId],
      );

      if (previa) {
        throw new Conflicto(
          'Esa matrícula ya tiene una beca vigente; quitá la anterior primero',
          { becaAsignadaId: previa.id },
        );
      }

      const asignada = gestor.getRepository(BecaAsignada).create({
        matriculaId: datos.matriculaId,
        becaId: datos.becaId,
        desde: datos.desde,
        hasta: datos.hasta ?? null,
        resolucion: datos.resolucion?.trim() || null,
      });
      await gestor.getRepository(BecaAsignada).save(asignada);

      const cargosAjustados = await this.rehacerDescuentos(
        gestor,
        datos.matriculaId,
        null,
        {
          pct: Number(beca.descuentoPct),
          desde: datos.desde,
          hasta: datos.hasta ?? null,
        },
      );

      await this.publicador.publicar(
        evento(EVENTOS.BecaAsignada, 'matricula', datos.matriculaId, {
          matriculaId: datos.matriculaId,
          becaId: datos.becaId,
          cargosAjustados,
        }),
      );

      this.log.log(
        `Beca ${beca.nombre} a la matrícula ${datos.matriculaId}: ${cargosAjustados} cargo(s) ajustados`,
      );

      return { id: asignada.id, cargosAjustados };
    });
  }

  /**
   * Cambia una beca ya asignada: cuál es —y con eso su descuento—, su
   * vigencia o su resolución.
   *
   * Los cargos sin cobrar se rehacen como si la beca siempre hubiera sido la
   * nueva: lo que quedó fuera de la vigencia vuelve a su importe completo y lo
   * que entra en ella toma el descuento nuevo. Lo cobrado no se toca, por la
   * misma razón que al asignarla.
   */
  async editarBeca(
    becaAsignadaId: string,
    datos: {
      becaId: string;
      desde: string;
      hasta?: string;
      resolucion?: string;
    },
  ): Promise<{ cargosAjustados: number }> {
    if (datos.hasta && datos.hasta < datos.desde) {
      throw new ReglaViolada('La vigencia termina antes de empezar');
    }

    return this.uow.ejecutar(async (gestor) => {
      const asignada = await this.asignadaVigente(gestor, becaAsignadaId);
      const anterior = await this.becaDelCatalogo(gestor, asignada.becaId);
      const nueva =
        datos.becaId === asignada.becaId
          ? anterior
          : await gestor
              .getRepository(Beca)
              .findOne({ where: { id: datos.becaId, eliminadoEn: IsNull() } });
      if (!nueva) throw new NoEncontrado('la beca', datos.becaId);

      /* La misma regla que al asignar: otra beca vigente de la matrícula,
         sin contar esta, haría dos descuentos sobre la misma pensión. */
      const [otra] = await gestor.query<{ id: string }[]>(
        `SELECT id FROM becas_asignadas
          WHERE matricula_id = $1 AND id <> $2
            AND eliminado_en IS NULL
            AND (hasta IS NULL OR hasta >= CURRENT_DATE)
          LIMIT 1`,
        [asignada.matriculaId, asignada.id],
      );
      if (otra) {
        throw new Conflicto('Esa matrícula ya tiene otra beca vigente', {
          becaAsignadaId: otra.id,
        });
      }

      const cargosAjustados = await this.rehacerDescuentos(
        gestor,
        asignada.matriculaId,
        {
          pct: Number(anterior.descuentoPct),
          desde: asignada.desde,
          hasta: asignada.hasta,
        },
        {
          pct: Number(nueva.descuentoPct),
          desde: datos.desde,
          hasta: datos.hasta ?? null,
        },
      );

      await gestor.getRepository(BecaAsignada).update(
        { id: asignada.id },
        {
          becaId: nueva.id,
          desde: datos.desde,
          hasta: datos.hasta ?? null,
          resolucion: datos.resolucion?.trim() || null,
        },
      );

      await this.publicador.publicar(
        evento(EVENTOS.BecaActualizada, 'beca_asignada', asignada.id, {
          matriculaId: asignada.matriculaId,
          becaAsignadaId: asignada.id,
          cargosAjustados,
        }),
      );
      this.log.log(
        `Beca asignada ${asignada.id} editada: ${cargosAjustados} cargo(s) ajustados`,
      );
      return { cargosAjustados };
    });
  }

  /**
   * Le quita la beca a un alumno: deja de aplicarse desde hoy.
   *
   * Los meses que ya pasaron conservan su exoneración —también los que no se
   * pagaron porque la beca los cubría entera—, y las cuotas de hoy en
   * adelante que nadie pagó vuelven a su importe completo. Antes solo se
   * ponía la fecha de fin: la beca seguía vigente hasta la medianoche y las
   * cuotas futuras quedaban descontadas, así que la familia seguía sin pagar
   * lo que ya le correspondía.
   *
   * La fila se conserva con su fecha de fin, para explicar los cargos de esos
   * meses. Solo se borra la que todavía no había empezado: no exoneró nada.
   */
  async quitarBeca(
    becaAsignadaId: string,
  ): Promise<{ eliminada: boolean; cargosAjustados: number }> {
    return this.uow.ejecutar(async (gestor) => {
      const asignada = await this.asignadaVigente(gestor, becaAsignadaId);
      const beca = await this.becaDelCatalogo(gestor, asignada.becaId);
      /* La fecha de la base y no la del proceso: la vigencia se compara con
         `CURRENT_DATE` en todas las consultas, y a las 7 de la noche en Lima
         el reloj UTC del servidor ya está en el día siguiente. */
      const [{ hoy, ayer }] = await gestor.query<
        { hoy: string; ayer: string }[]
      >(`SELECT CURRENT_DATE::text AS hoy, (CURRENT_DATE - 1)::text AS ayer`);

      const pct = Number(beca.descuentoPct);
      const eliminada = asignada.desde >= hoy;
      const cargosAjustados = await this.rehacerDescuentos(
        gestor,
        asignada.matriculaId,
        { pct, desde: asignada.desde, hasta: asignada.hasta },
        eliminada ? null : { pct, desde: asignada.desde, hasta: ayer },
      );

      const repo = gestor.getRepository(BecaAsignada);
      if (eliminada) await repo.softDelete(asignada.id);
      else await repo.update({ id: asignada.id }, { hasta: ayer });

      await this.publicador.publicar(
        evento(EVENTOS.BecaCerrada, 'beca_asignada', asignada.id, {
          matriculaId: asignada.matriculaId,
          becaAsignadaId,
          cargosAjustados,
        }),
      );
      this.log.log(
        `Beca asignada ${asignada.id} quitada: ${cargosAjustados} cargo(s) vuelven a su importe`,
      );
      return { eliminada, cargosAjustados };
    });
  }

  /** Una beca asignada que todavía aplica, o que empieza más adelante. */
  private async asignadaVigente(
    gestor: EntityManager,
    becaAsignadaId: string,
  ): Promise<BecaAsignada> {
    const asignada = await gestor.getRepository(BecaAsignada).findOne({
      where: { id: becaAsignadaId, eliminadoEn: IsNull() },
      lock: { mode: 'pessimistic_write' },
    });
    if (!asignada) throw new NoEncontrado('la beca asignada', becaAsignadaId);
    const [{ terminada }] = await gestor.query<{ terminada: boolean }[]>(
      `SELECT ($1::date IS NOT NULL AND $1::date < CURRENT_DATE) AS terminada`,
      [asignada.hasta],
    );
    if (terminada) {
      throw new ReglaViolada('Esa beca ya terminó; no se puede cambiar');
    }
    return asignada;
  }

  /**
   * La beca del catálogo de una asignación, aunque después la hayan dado de
   * baja: su porcentaje es el que se aplicó a los cargos.
   */
  private async becaDelCatalogo(
    gestor: EntityManager,
    becaId: string,
  ): Promise<Beca> {
    const beca = await gestor
      .getRepository(Beca)
      .findOne({ where: { id: becaId }, withDeleted: true });
    if (!beca) throw new NoEncontrado('la beca', becaId);
    return beca;
  }

  /**
   * Rehace el descuento de beca de los cargos sin cobrar de una matrícula al
   * pasar de una vigencia a otra. `antes` es lo que la beca aplicaba —nada,
   * si es nueva— y `despues`, lo que debe aplicar —nada, si se quita—.
   *
   * Un cargo dentro de `despues` toma su descuento. Uno que solo estaba en
   * `antes` vuelve a su importe completo, pero únicamente si el descuento que
   * lleva es el que puso la beca: uno distinto lo cargó alguien a mano y no
   * le toca a la beca deshacerlo.
   *
   * Solo cargos pendientes o vencidos sin ningún pago aplicado: bajarle el
   * neto a uno cobrado dejaría un saldo a favor sin explicación. El
   * porcentaje se aplica sobre `monto` y no sobre el neto, o descontaría dos
   * veces. Devuelve cuántos cargos cambiaron de verdad.
   */
  private async rehacerDescuentos(
    gestor: EntityManager,
    matriculaId: string,
    antes: VigenciaDeBeca | null,
    despues: VigenciaDeBeca | null,
  ): Promise<number> {
    /* Los importes se comparan como los escribe Postgres —`numeric` con dos
       decimales, en texto— para no arrastrar redondeos de coma flotante. */
    const filas = await gestor.query<
      {
        id: string;
        descuento: string;
        de_antes: string | null;
        de_despues: string | null;
        en_antes: boolean;
        en_despues: boolean;
      }[]
    >(
      `SELECT c.id, c.descuento::text AS descuento,
              ROUND(c.monto * $2::numeric / 100, 2)::text AS de_antes,
              ROUND(c.monto * $5::numeric / 100, 2)::text AS de_despues,
              COALESCE($2::numeric IS NOT NULL
                AND COALESCE(c.periodo_mes, c.vence_en) >= $3::date
                AND ($4::date IS NULL
                     OR COALESCE(c.periodo_mes, c.vence_en) <= $4::date),
                false) AS en_antes,
              COALESCE($5::numeric IS NOT NULL
                AND COALESCE(c.periodo_mes, c.vence_en) >= $6::date
                AND ($7::date IS NULL
                     OR COALESCE(c.periodo_mes, c.vence_en) <= $7::date),
                false) AS en_despues
         FROM cargos c
        WHERE c.matricula_id = $1
          AND c.eliminado_en IS NULL
          AND c.estado IN ('pendiente', 'vencido')
          AND NOT EXISTS (
            SELECT 1 FROM pago_aplicaciones pa
             WHERE pa.cargo_id = c.id AND pa.eliminado_en IS NULL)
        FOR UPDATE OF c`,
      [
        matriculaId,
        antes?.pct ?? null,
        antes?.desde ?? null,
        antes?.hasta ?? null,
        despues?.pct ?? null,
        despues?.desde ?? null,
        despues?.hasta ?? null,
      ],
    );

    const cambios: { id: string; descuento: string }[] = [];
    for (const fila of filas) {
      const nuevo =
        fila.en_despues && fila.de_despues !== null
          ? fila.de_despues
          : fila.en_antes && fila.descuento === fila.de_antes
            ? '0.00'
            : fila.descuento;
      if (nuevo !== fila.descuento) {
        cambios.push({ id: fila.id, descuento: nuevo });
      }
    }

    if (cambios.length > 0) {
      await gestor.query(
        `UPDATE cargos c
            SET descuento = v.descuento,
                monto_neto = c.monto - v.descuento,
                actualizado_en = now()
           FROM unnest($1::uuid[], $2::numeric[]) AS v(id, descuento)
          WHERE c.id = v.id`,
        [cambios.map((c) => c.id), cambios.map((c) => c.descuento)],
      );
    }
    return cambios.length;
  }

  /**
   * Marca como vencidos los cargos cuyo plazo pasó. Lo corre una tarea diaria.
   *
   * Por `ejecutar` y no por `consultar`: lo que hace falta es cuántas filas se
   * tocaron, y de un `UPDATE` TypeORM devuelve las filas y el recuento en la
   * misma tupla. Contando sobre eso, esto informaba «2 cargos vencidos» tanto
   * si venció uno como si vencieron cuarenta.
   */
  async marcarVencidos(): Promise<number> {
    return this.uow.ejecutar(async (gestor) => {
      /* De un `UPDATE … RETURNING` el driver de PostgreSQL devuelve la tupla
         `[filas, recuento]`, no las filas: tomarla por filas daba siempre
         «2» y una lista de matrículas nulas. */
      const resultado: unknown = await gestor.query(
        `UPDATE cargos
            SET estado = 'vencido', actualizado_en = now()
          WHERE estado IN ('pendiente','parcial')
            AND vence_en < CURRENT_DATE
            AND eliminado_en IS NULL
        RETURNING matricula_id`,
      );
      const filas = (
        Array.isArray(resultado) && Array.isArray(resultado[0])
          ? resultado[0]
          : resultado
      ) as { matricula_id: string }[];
      if (filas.length > 0) {
        /* El agregado de un lote no tiene id propio y la bandeja de salida
           exige un UUID: con «lote» la inserción fallaba y revertía el
           marcado entero. */
        await this.publicador.publicar(
          evento(EVENTOS.CargosVencidosMarcados, 'cargo', uuidv7(), {
            matriculaIds: [...new Set(filas.map((fila) => fila.matricula_id))],
          }),
        );
      }
      return filas.length;
    });
  }

  /** Descuento de beca vigente de una matrícula; 0 si no tiene. */
  private async descuentoVigente(
    gestor: { query: (sql: string, params?: unknown[]) => Promise<unknown> },
    matriculaId: string,
  ): Promise<number> {
    const filas = (await gestor.query(
      `SELECT COALESCE(MAX(b.descuento_pct), 0) AS pct
         FROM becas_asignadas ba
         JOIN becas b ON b.id = ba.beca_id
        WHERE ba.matricula_id = $1
          AND ba.eliminado_en IS NULL
          AND ba.desde <= CURRENT_DATE
          AND (ba.hasta IS NULL OR ba.hasta >= CURRENT_DATE)`,
      [matriculaId],
    )) as { pct: string }[];

    return Number(filas[0]?.pct ?? 0);
  }
}

/** «Transferencia BCP» → `transferencia_bcp`: el código estable del medio. */
function codigoDeMedio(nombre: string): string {
  return nombre
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 30);
}

/**
 * Mes al que corresponde un cargo nuevo.
 *
 * Un concepto mensual —la pensión— es de un mes concreto, el de su
 * vencimiento: así el único `(matrícula, concepto, mes)` impide cobrar dos
 * veces la pensión de octubre. Los demás no llevan mes.
 */
function periodoDelCargo(
  concepto: { periodicidad: Periodicidad },
  venceEn: string,
): string | null {
  return concepto.periodicidad === 'mensual'
    ? `${venceEn.slice(0, 7)}-01`
    : null;
}
