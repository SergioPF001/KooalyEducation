import { v7 as uuidv7 } from 'uuid';
import type { EntityManager } from 'typeorm';
import { cifrarDato } from '../../seguridad/cifrado-datos';
import { ServicioContrasenas } from '../../../modules/iam/application/servicio-contrasenas';

/**
 * Colegio de demostración: gente, aulas, horario, notas, asistencia y pagos.
 *
 * Existe para que los cuatro portales tengan algo que enseñar y para poder
 * probar el circuito completo de punta a punta. No es una migración —no
 * describe la forma de la base— ni una semilla de catálogo —no vale para un
 * despliegue real—: son datos de ejemplo, y por eso se corre aparte con
 * `npm run semillas:demo`.
 *
 * Idempotente por el correo del primer alumno: si ya está, no hace nada.
 */

const CONTRASENA = 'Kooaly.2026';

/** Las seis horas del turno de mañana. */
const HORAS: readonly (readonly [string, string])[] = [
  ['07:45', '08:30'],
  ['08:30', '09:15'],
  ['09:15', '10:00'],
  ['10:20', '11:05'],
  ['11:05', '11:50'],
  ['11:50', '12:35'],
];

const AREAS = [
  { nombre: 'Matemática', color: '#2D6EF0', orden: 1 },
  { nombre: 'Comunicación', color: '#E8710A', orden: 2 },
  { nombre: 'Ciencia y Tecnología', color: '#188038', orden: 3 },
  { nombre: 'Ciencias Sociales', color: '#9334E6', orden: 4 },
  { nombre: 'Arte y Cultura', color: '#D93025', orden: 5 },
  { nombre: 'Computación', color: '#0E7490', orden: 6 },
];

interface DefinicionCurso {
  area: string;
  nombre: string;
  codigo: string;
  horas: number;
  docente: number;
}

const CURSOS: DefinicionCurso[] = [
  {
    area: 'Matemática',
    nombre: 'Álgebra y Funciones',
    codigo: 'MAT5',
    horas: 6,
    docente: 0,
  },
  {
    area: 'Comunicación',
    nombre: 'Literatura Peruana',
    codigo: 'COM5',
    horas: 5,
    docente: 1,
  },
  {
    area: 'Ciencia y Tecnología',
    nombre: 'Física',
    codigo: 'CTA5',
    horas: 5,
    docente: 2,
  },
  {
    area: 'Ciencias Sociales',
    nombre: 'Historia del Perú',
    codigo: 'CCS5',
    horas: 4,
    docente: 3,
  },
  {
    area: 'Arte y Cultura',
    nombre: 'Artes Visuales',
    codigo: 'ART5',
    horas: 3,
    docente: 4,
  },
  {
    area: 'Computación',
    nombre: 'Programación',
    codigo: 'CMP5',
    horas: 3,
    docente: 5,
  },
];

/**
 * Temario de cada curso: unidades con sus lecciones y el cuerpo de cada una.
 *
 * Antes se sembraban lecciones con título y nada dentro, así que la pantalla
 * del curso salía en blanco sin que se supiera si era un fallo o si no había
 * material. Con contenido de verdad —del currículo peruano de 5.º de
 * secundaria— se puede recorrer el portal y ver qué hace cada pieza.
 */
const TEMARIO: Record<
  string,
  { titulo: string; lecciones: { titulo: string; parrafos: string[] }[] }[]
> = {
  MAT5: [
    {
      titulo: 'Funciones y sus representaciones',
      lecciones: [
        {
          titulo: 'Concepto de función',
          parrafos: [
            'Una función asocia a cada elemento del dominio un único valor del rango. Esa unicidad es lo que la distingue de una relación cualquiera: si un mismo valor de entrada admitiera dos salidas, no podríamos hablar de «la» imagen de x.',
            'La prueba de la recta vertical traduce la definición a algo que se ve: si una vertical corta la gráfica en dos puntos, esa curva no representa una función.',
          ],
        },
        {
          titulo: 'Función lineal y afín',
          parrafos: [
            'En f(x) = mx + b, la pendiente m mide cuánto cambia la salida por cada unidad de entrada, y b es el valor en x = 0. Con esos dos números la recta queda determinada.',
            'Casi todo problema de proporcionalidad del día a día —el consumo de un recibo, el costo de un servicio con cargo fijo— cae en esta forma.',
          ],
        },
        {
          titulo: 'Función cuadrática',
          parrafos: [
            'La parábola de f(x) = ax² + bx + c abre hacia arriba cuando a > 0 y hacia abajo cuando a < 0. El vértice está en x = −b/2a, y es donde la función alcanza su máximo o su mínimo.',
            'El discriminante b² − 4ac dice cuántas veces corta al eje X: dos, una o ninguna.',
          ],
        },
      ],
    },
    {
      titulo: 'Sistemas de ecuaciones',
      lecciones: [
        {
          titulo: 'Métodos de resolución',
          parrafos: [
            'Sustitución, igualación y reducción llegan al mismo sitio por caminos distintos. Conviene elegir según cómo estén escritas las ecuaciones, no por costumbre.',
            'Geométricamente, resolver un sistema de dos ecuaciones con dos incógnitas es hallar el punto donde se cortan dos rectas.',
          ],
        },
        {
          titulo: 'Sistemas sin solución y con infinitas',
          parrafos: [
            'Dos rectas paralelas no se cortan: el sistema es incompatible. Si son la misma recta escrita de dos formas, cualquier punto de ella sirve y las soluciones son infinitas.',
          ],
        },
      ],
    },
  ],
  COM5: [
    {
      titulo: 'Narrativa peruana del siglo XX',
      lecciones: [
        {
          titulo: 'El indigenismo',
          parrafos: [
            'Con «El mundo es ancho y ajeno», Ciro Alegría lleva al centro de la novela peruana el conflicto por la tierra entre la comunidad andina y el terrateniente.',
            'José María Arguedas aporta algo que Alegría no buscaba: un castellano trabajado desde dentro por la sintaxis del quechua, no un quechua traducido.',
          ],
        },
        {
          titulo: 'Vargas Llosa y la novela total',
          parrafos: [
            '«La ciudad y los perros» rompe el relato lineal: varias voces, varios tiempos y un narrador que oculta su identidad hasta el final.',
            'Leer la novela es también reconstruir su estructura, y esa reconstrucción es parte del sentido.',
          ],
        },
      ],
    },
    {
      titulo: 'Poesía peruana contemporánea',
      lecciones: [
        {
          titulo: 'Vallejo y la ruptura',
          parrafos: [
            '«Trilce» rompe la sintaxis, la ortografía y la métrica a la vez. No es un experimento formal: el lenguaje roto es el único capaz de decir lo que el poema dice.',
          ],
        },
      ],
    },
  ],
  CTA5: [
    {
      titulo: 'Cinemática',
      lecciones: [
        {
          titulo: 'Movimiento rectilíneo uniforme',
          parrafos: [
            'En el MRU la velocidad es constante y la posición avanza según x = x₀ + vt. La gráfica posición-tiempo es una recta cuya pendiente es la velocidad.',
            'Conviene fijar el sistema de referencia antes de escribir nada: el signo de v depende de hacia dónde se decidió que crece x.',
          ],
        },
        {
          titulo: 'Movimiento acelerado',
          parrafos: [
            'Con aceleración constante, v = v₀ + at y x = x₀ + v₀t + ½at². La caída libre es el caso particular con a = g ≈ 9,81 m/s².',
          ],
        },
      ],
    },
    {
      titulo: 'Dinámica',
      lecciones: [
        {
          titulo: 'Leyes de Newton',
          parrafos: [
            'La primera ley define cuándo un sistema de referencia es inercial; la segunda, F = ma, relaciona la fuerza neta con la aceleración; la tercera dice que las fuerzas vienen de a pares, sobre cuerpos distintos.',
            'El error más común es sumar acción y reacción como si se cancelaran: actúan sobre cuerpos diferentes, así que nunca se anulan entre sí.',
          ],
        },
      ],
    },
  ],
  CCS5: [
    {
      titulo: 'El Perú republicano',
      lecciones: [
        {
          titulo: 'La independencia y sus límites',
          parrafos: [
            'La proclamación de 1821 cambió la autoridad política pero dejó en pie buena parte de la estructura económica colonial: el tributo indígena siguió cobrándose y la esclavitud no se abolió hasta 1854.',
          ],
        },
        {
          titulo: 'La era del guano',
          parrafos: [
            'Entre 1845 y 1870 el guano financió al Estado y sostuvo el gasto público sin impuestos internos. Jorge Basadre llamó a eso «prosperidad falaz»: cuando el recurso se agotó, quedó la deuda.',
          ],
        },
      ],
    },
  ],
  ART5: [
    {
      titulo: 'Lenguaje visual',
      lecciones: [
        {
          titulo: 'Composición y encuadre',
          parrafos: [
            'La regla de los tercios reparte el peso visual fuera del centro. No es una norma: es un punto de partida que conviene conocer antes de decidir romperlo.',
          ],
        },
        {
          titulo: 'Color y temperatura',
          parrafos: [
            'Los colores cálidos avanzan y los fríos retroceden. Con eso solo, una imagen plana gana profundidad sin dibujar una sola línea de perspectiva.',
          ],
        },
      ],
    },
  ],
  CMP5: [
    {
      titulo: 'Fundamentos de programación',
      lecciones: [
        {
          titulo: 'Variables y tipos',
          parrafos: [
            'Una variable es un nombre para un espacio de memoria. El tipo dice qué cabe dentro y qué operaciones tienen sentido: sumar dos textos no es lo mismo que sumar dos números.',
          ],
        },
        {
          titulo: 'Estructuras de control',
          parrafos: [
            'Condicionales y bucles bastan para expresar cualquier algoritmo. Lo difícil no es la sintaxis, sino decidir cuál es la condición de salida de un bucle antes de escribirlo.',
          ],
        },
      ],
    },
  ],
};

const DOCENTES = [
  {
    nombres: 'Lucía',
    apellidos: 'Ramírez Vega',
    email: 'lucia.ramirez@kooaly.edu.pe',
    especialidad: 'Matemática',
  },
  {
    nombres: 'Javier',
    apellidos: 'Quispe Mamani',
    email: 'javier.quispe@kooaly.edu.pe',
    especialidad: 'Comunicación',
  },
  {
    nombres: 'Elena',
    apellidos: 'Torres Salas',
    email: 'elena.torres@kooaly.edu.pe',
    especialidad: 'Física',
  },
  {
    nombres: 'Ricardo',
    apellidos: 'Flores Ayala',
    email: 'ricardo.flores@kooaly.edu.pe',
    especialidad: 'Historia',
  },
  {
    nombres: 'Ana',
    apellidos: 'Mendoza Cruz',
    email: 'ana.mendoza@kooaly.edu.pe',
    especialidad: 'Arte',
  },
  {
    nombres: 'Diego',
    apellidos: 'Paredes Rojas',
    email: 'diego.paredes@kooaly.edu.pe',
    especialidad: 'Informática',
  },
];

/**
 * Los alumnos de 5.º B. El primero es Carlos García, la cuenta con la que se
 * entra al portal de alumnos; su hermana Sofía va en 3.º de primaria, así el
 * portal de padres tiene de verdad dos pupilos que alternar —que es el caso
 * que se rompe cuando solo se prueba con uno—.
 */
const ALUMNOS_SECUNDARIA = [
  {
    nombres: 'Carlos',
    apellidos: 'García Fernández',
    email: 'carlos.garcia@kooaly.edu.pe',
  },
  {
    nombres: 'Valeria',
    apellidos: 'Huamán Ríos',
    email: 'valeria.huaman@kooaly.edu.pe',
  },
  {
    nombres: 'Mateo',
    apellidos: 'Silva Castro',
    email: 'mateo.silva@kooaly.edu.pe',
  },
  {
    nombres: 'Camila',
    apellidos: 'Rojas Delgado',
    email: 'camila.rojas@kooaly.edu.pe',
  },
  {
    nombres: 'Sebastián',
    apellidos: 'Núñez Palma',
    email: 'sebastian.nunez@kooaly.edu.pe',
  },
  {
    nombres: 'Luciana',
    apellidos: 'Vargas Ocampo',
    email: 'luciana.vargas@kooaly.edu.pe',
  },
  {
    nombres: 'Adrián',
    apellidos: 'Chávez Luna',
    email: 'adrian.chavez@kooaly.edu.pe',
  },
  {
    nombres: 'Renata',
    apellidos: 'Ponce Aguilar',
    email: 'renata.ponce@kooaly.edu.pe',
  },
  {
    nombres: 'Joaquín',
    apellidos: 'Bravo Medina',
    email: 'joaquin.bravo@kooaly.edu.pe',
  },
  {
    nombres: 'Isabella',
    apellidos: 'Cárdenas Soto',
    email: 'isabella.cardenas@kooaly.edu.pe',
  },
  {
    nombres: 'Nicolás',
    apellidos: 'Guerrero Pinto',
    email: 'nicolas.guerrero@kooaly.edu.pe',
  },
  {
    nombres: 'Antonella',
    apellidos: 'Ríos Campos',
    email: 'antonella.rios@kooaly.edu.pe',
  },
];

/**
 * Alumnos admitidos y todavía sin aula.
 *
 * Existen para que la pantalla de matricular tenga a quién matricular: con
 * todos los alumnos ya en un aula, esa pantalla sale vacía y no se puede
 * comprobar que funcione.
 */
const ALUMNOS_SIN_AULA = [
  {
    nombres: 'Ignacio',
    apellidos: 'Barrientos Cueva',
    email: 'ignacio.barrientos@kooaly.edu.pe',
  },
  {
    nombres: 'Fernanda',
    apellidos: 'Villegas Soto',
    email: 'fernanda.villegas@kooaly.edu.pe',
  },
  {
    nombres: 'Alonso',
    apellidos: 'Cornejo Prado',
    email: 'alonso.cornejo@kooaly.edu.pe',
  },
  {
    nombres: 'Ariana',
    apellidos: 'Salcedo Vega',
    email: 'ariana.salcedo@kooaly.edu.pe',
  },
];

const ALUMNOS_PRIMARIA = [
  {
    nombres: 'Sofía',
    apellidos: 'García Fernández',
    email: 'sofia.garcia@kooaly.edu.pe',
  },
  {
    nombres: 'Thiago',
    apellidos: 'Lozano Vera',
    email: 'thiago.lozano@kooaly.edu.pe',
  },
  {
    nombres: 'Emilia',
    apellidos: 'Castillo Reyes',
    email: 'emilia.castillo@kooaly.edu.pe',
  },
  {
    nombres: 'Gabriel',
    apellidos: 'Sandoval Ibáñez',
    email: 'gabriel.sandoval@kooaly.edu.pe',
  },
  {
    nombres: 'Micaela',
    apellidos: 'Espinoza Ruiz',
    email: 'micaela.espinoza@kooaly.edu.pe',
  },
  {
    nombres: 'Facundo',
    apellidos: 'Zamora Peña',
    email: 'facundo.zamora@kooaly.edu.pe',
  },
];

interface DefinicionCompetencia {
  codigo: string;
  descripcion: string;
  criterios: string[];
}

const COMPETENCIAS: Record<string, DefinicionCompetencia[]> = {
  MAT5: [
    {
      codigo: 'M1',
      descripcion: 'Resuelve problemas de cantidad',
      criterios: [
        'Traduce cantidades a expresiones numéricas',
        'Argumenta afirmaciones sobre relaciones numéricas',
      ],
    },
    {
      codigo: 'M2',
      descripcion: 'Resuelve problemas de regularidad y cambio',
      criterios: [
        'Modela funciones y sucesiones',
        'Usa estrategias de resolución algebraica',
      ],
    },
  ],
  COM5: [
    {
      codigo: 'C1',
      descripcion: 'Lee diversos tipos de textos escritos',
      criterios: [
        'Infiere e interpreta información del texto',
        'Reflexiona sobre la forma y el contenido',
      ],
    },
    {
      codigo: 'C2',
      descripcion: 'Escribe diversos tipos de textos',
      criterios: [
        'Organiza y desarrolla las ideas',
        'Utiliza convenciones del lenguaje escrito',
      ],
    },
  ],
  CTA5: [
    {
      codigo: 'F1',
      descripcion: 'Explica el mundo físico con conocimientos científicos',
      criterios: [
        'Comprende y aplica conocimientos científicos',
        'Evalúa las implicancias del saber científico',
      ],
    },
  ],
  CCS5: [
    {
      codigo: 'H1',
      descripcion: 'Construye interpretaciones históricas',
      criterios: [
        'Interpreta críticamente fuentes diversas',
        'Elabora explicaciones sobre procesos históricos',
      ],
    },
  ],
  ART5: [
    {
      codigo: 'A1',
      descripcion: 'Crea proyectos desde los lenguajes artísticos',
      criterios: [
        'Explora y experimenta los lenguajes del arte',
        'Evalúa y comunica sus procesos creativos',
      ],
    },
  ],
  CMP5: [
    {
      codigo: 'P1',
      descripcion: 'Se desenvuelve en entornos virtuales',
      criterios: [
        'Crea objetos virtuales en diversos formatos',
        'Gestiona información del entorno virtual',
      ],
    },
  ],
};

/** Títulos por curso; se reparten entre los bimestres ya transcurridos. */
const ACTIVIDADES: Record<string, string[]> = {
  MAT5: [
    'Práctica de funciones cuadráticas',
    'Evaluación: sistemas de ecuaciones',
    'Proyecto: modelado de una trayectoria',
    'Ficha de progresiones aritméticas',
  ],
  COM5: [
    'Análisis de "Los ríos profundos"',
    'Ensayo argumentativo sobre identidad',
    'Evaluación de comprensión lectora',
    'Reseña literaria comparada',
  ],
  CTA5: [
    'Informe de laboratorio: caída libre',
    'Evaluación: leyes de Newton',
    'Problemas de trabajo y energía',
  ],
  CCS5: [
    'Línea de tiempo: el Virreinato',
    'Evaluación: procesos de independencia',
    'Análisis de fuentes primarias',
  ],
  ART5: ['Bocetos de composición', 'Proyecto: mural colectivo'],
  CMP5: ['Reto de algoritmos básicos', 'Proyecto: página personal'],
};

/** Logro a partir de la nota vigesimal peruana. */
function logroDe(nota: number): string {
  if (nota >= 18) return 'AD';
  if (nota >= 14) return 'A';
  if (nota >= 11) return 'B';
  return 'C';
}

function soloFecha(d: Date): string {
  return d.toISOString().slice(0, 10);
}

/** Hoy desplazado, para repartir lo generado alrededor de la fecha actual. */
function dia(desplazamiento: number): Date {
  const d = new Date();
  d.setDate(d.getDate() + desplazamiento);
  d.setHours(9, 0, 0, 0);
  return d;
}

/**
 * Generador determinista.
 *
 * Con `Math.random()` cada corrida daría notas distintas y una captura dejaría
 * de coincidir con la siguiente. Con semilla fija, la demo es siempre la misma
 * y un fallo se puede reproducir.
 */
function generador(semilla: number): () => number {
  let estado = semilla;
  return () => {
    estado = (estado * 1103515245 + 12345) % 2147483648;
    return estado / 2147483648;
  };
}

interface Matriculado {
  alumnoId: string;
  matriculaId: string;
  usuarioId: string;
  nombres: string;
  apellidos: string;
}

interface Contexto {
  manager: EntityManager;
  azar: () => number;
  anio: number;
  institucionId: string;
  anioLectivoId: string;
  periodos: { id: string; numero: number }[];
  asignacionId: Record<string, string>;
  cursoId: Record<string, string>;
  criteriosDeCurso: Record<string, string[]>;
  docenteIds: string[];
  docenteUsuarioIds: string[];
  secundaria: Matriculado[];
  aulaSec: string;
  martaId: string;
  adminId: string;
  contar: (clave: string, n?: number) => void;
}

export async function sembrarDemo(
  manager: EntityManager,
): Promise<{ creado: boolean; resumen: Record<string, number> }> {
  const azar = generador(20260910);
  const contrasenas = new ServicioContrasenas();
  const hash = await contrasenas.cifrar(CONTRASENA);

  const [institucion] = await manager.query<{ id: string }[]>(
    `SELECT id FROM instituciones ORDER BY creado_en LIMIT 1`,
  );
  const institucionId = institucion.id;

  const yaEstaba = await manager.query<{ id: string }[]>(
    `SELECT id FROM usuarios WHERE email = $1 AND eliminado_en IS NULL`,
    [ALUMNOS_SECUNDARIA[0].email],
  );
  if (yaEstaba.length > 0) return { creado: false, resumen: {} };

  const [lectivo] = await manager.query<{ id: string; anio: number }[]>(
    `SELECT id, anio FROM anios_lectivos
      WHERE institucion_id = $1 AND estado = 'activo' AND eliminado_en IS NULL`,
    [institucionId],
  );
  const anioLectivoId = lectivo.id;
  const anio = lectivo.anio;

  const periodos = await manager.query<{ id: string; numero: number }[]>(
    `SELECT id, numero FROM periodos WHERE anio_lectivo_id = $1 ORDER BY numero`,
    [anioLectivoId],
  );

  const rol: Record<string, string> = {};
  for (const r of await manager.query<{ codigo: string; id: string }[]>(
    `SELECT codigo, id FROM roles`,
  )) {
    rol[r.codigo] = r.id;
  }

  const [admin] = await manager.query<{ id: string }[]>(
    `SELECT id FROM usuarios WHERE email = 'admin@kooaly.edu.pe'`,
  );

  const resumen: Record<string, number> = {};
  const contar = (clave: string, n = 1) => {
    resumen[clave] = (resumen[clave] ?? 0) + n;
  };

  async function crearUsuario(
    persona: { nombres: string; apellidos: string; email: string },
    codigoRol: string,
  ): Promise<string> {
    const id = uuidv7();
    await manager.query(
      `INSERT INTO usuarios (id, institucion_id, email, hash_contrasena, nombres, apellidos, estado)
            VALUES ($1, $2, $3, $4, $5, $6, 'activo')`,
      [
        id,
        institucionId,
        persona.email,
        hash,
        persona.nombres,
        persona.apellidos,
      ],
    );
    await manager.query(
      `INSERT INTO usuario_roles (id, usuario_id, rol_id, desde)
            VALUES ($1, $2, $3, CURRENT_DATE)`,
      [uuidv7(), id, rol[codigoRol]],
    );
    contar('usuarios');
    return id;
  }

  // ── Áreas ─────────────────────────────────────────────────
  const areaId: Record<string, string> = {};
  for (const a of AREAS) {
    const id = uuidv7();
    await manager.query(
      `INSERT INTO areas (id, nombre, codigo_color, orden) VALUES ($1, $2, $3, $4)`,
      [id, a.nombre, a.color, a.orden],
    );
    areaId[a.nombre] = id;
    contar('areas');
  }

  // ── Docentes ──────────────────────────────────────────────
  /* Letra y correlativo de seis cifras, como los que da el alta de cuentas:
     caben en la cápsula «Código» de la libreta. */
  const codigoDe = (letra: 'A' | 'P', n: number) =>
    `${letra}${String(n).padStart(6, '0')}`;
  let alumnosCreados = 0;

  const docenteIds: string[] = [];
  const docenteUsuarioIds: string[] = [];
  for (const [i, d] of DOCENTES.entries()) {
    const usuarioId = await crearUsuario(d, 'docente');
    const id = uuidv7();
    await manager.query(
      `INSERT INTO docentes (id, usuario_id, codigo, especialidad, condicion, ingreso_en)
            VALUES ($1, $2, $3, $4, 'nombrado', $5)`,
      [
        id,
        usuarioId,
        codigoDe('P', i + 1),
        d.especialidad,
        `${anio - 3}-03-01`,
      ],
    );
    docenteIds.push(id);
    docenteUsuarioIds.push(usuarioId);
    contar('docentes');
  }

  // ── Aulas ─────────────────────────────────────────────────
  const [gradoSec] = await manager.query<{ id: string }[]>(
    `SELECT g.id FROM grados g JOIN niveles n ON n.id = g.nivel_id
      WHERE n.codigo = 'secundaria' AND g.numero = 5`,
  );
  const [gradoPri] = await manager.query<{ id: string }[]>(
    `SELECT g.id FROM grados g JOIN niveles n ON n.id = g.nivel_id
      WHERE n.codigo = 'primaria' AND g.numero = 3`,
  );

  const aulaSec = uuidv7();
  const aulaPri = uuidv7();
  await manager.query(
    `INSERT INTO aulas (id, anio_lectivo_id, grado_id, letra, turno, cupo, tutor_docente_id)
          VALUES ($1, $2, $3, 'B', 'mañana', 30, $4),
                 ($5, $2, $6, 'A', 'mañana', 25, $7)`,
    [
      aulaSec,
      anioLectivoId,
      gradoSec.id,
      docenteIds[0],
      aulaPri,
      gradoPri.id,
      docenteIds[1],
    ],
  );
  contar('aulas', 2);

  // ── Cursos, competencias y criterios ──────────────────────
  const cursoId: Record<string, string> = {};
  const criteriosDeCurso: Record<string, string[]> = {};

  for (const c of CURSOS) {
    const id = uuidv7();
    await manager.query(
      `INSERT INTO cursos (id, area_id, grado_id, codigo, nombre, horas_semanales)
            VALUES ($1, $2, $3, $4, $5, $6)`,
      [id, areaId[c.area], gradoSec.id, c.codigo, c.nombre, c.horas],
    );
    cursoId[c.codigo] = id;
    criteriosDeCurso[c.codigo] = [];
    contar('cursos');

    for (const [j, comp] of (COMPETENCIAS[c.codigo] ?? []).entries()) {
      const compId = uuidv7();
      await manager.query(
        `INSERT INTO competencias (id, curso_id, codigo, descripcion, orden)
              VALUES ($1, $2, $3, $4, $5)`,
        [compId, id, comp.codigo, comp.descripcion, j + 1],
      );
      contar('competencias');

      for (const [k, texto] of comp.criterios.entries()) {
        const critId = uuidv7();
        await manager.query(
          `INSERT INTO criterios (id, competencia_id, descripcion, peso, orden)
                VALUES ($1, $2, $3, $4, $5)`,
          [
            critId,
            compId,
            texto,
            (1 / comp.criterios.length).toFixed(2),
            k + 1,
          ],
        );
        criteriosDeCurso[c.codigo].push(critId);
        contar('criterios');
      }
    }
  }

  // ── Asignaciones ──────────────────────────────────────────
  const asignacionId: Record<string, string> = {};
  for (const c of CURSOS) {
    const id = uuidv7();
    await manager.query(
      `INSERT INTO asignaciones (id, curso_id, aula_id, docente_id, anio_lectivo_id)
            VALUES ($1, $2, $3, $4, $5)`,
      [id, cursoId[c.codigo], aulaSec, docenteIds[c.docente], anioLectivoId],
    );
    asignacionId[c.codigo] = id;
    contar('asignaciones');
  }

  // ── Horario ───────────────────────────────────────────────
  /* Se reparten las horas por turnos y no en bloques seguidos: con `flatMap`
     el lunes entero sería matemática. La restricción de exclusión de la base
     ya impide que un docente esté en dos sitios a la vez, así que el reparto
     solo tiene que ser sensato, no seguro. */
  const pendientes = CURSOS.map((c) => ({ codigo: c.codigo, quedan: c.horas }));
  const secuencia: string[] = [];
  while (pendientes.some((p) => p.quedan > 0)) {
    for (const p of pendientes) {
      if (p.quedan > 0) {
        secuencia.push(p.codigo);
        p.quedan -= 1;
      }
    }
  }

  let puesto = 0;
  for (
    let diaSemana = 1;
    diaSemana <= 5 && puesto < secuencia.length;
    diaSemana += 1
  ) {
    for (
      let franja = 0;
      franja < HORAS.length && puesto < secuencia.length;
      franja += 1
    ) {
      const codigo = secuencia[puesto];
      const curso = CURSOS.find((c) => c.codigo === codigo)!;
      const [inicio, fin] = HORAS[franja];
      await manager.query(
        `INSERT INTO bloques_horario
           (id, asignacion_id, aula_id, docente_id, dia_semana, hora_inicio, hora_fin, tipo, ambiente)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 'clase', $8)`,
        [
          uuidv7(),
          asignacionId[codigo],
          aulaSec,
          docenteIds[curso.docente],
          diaSemana,
          inicio,
          fin,
          'B-204',
        ],
      );
      contar('bloques_horario');
      puesto += 1;
    }
  }

  // ── Alumnos y matrículas ──────────────────────────────────
  async function matricular(
    lista: typeof ALUMNOS_SECUNDARIA,
    aula: string,
  ): Promise<Matriculado[]> {
    const salida: Matriculado[] = [];
    for (const [i, a] of lista.entries()) {
      const usuarioId = await crearUsuario(a, 'alumno');
      const alumnoId = uuidv7();
      const codigo = codigoDe('A', ++alumnosCreados);
      await manager.query(
        `INSERT INTO alumnos (id, usuario_id, codigo, fecha_nacimiento, sexo)
              VALUES ($1, $2, $3, $4, $5)`,
        [
          alumnoId,
          usuarioId,
          codigo,
          `${anio - 17}-0${(i % 9) + 1}-1${i % 9}`,
          i % 2 === 0 ? 'M' : 'F',
        ],
      );
      const matriculaId = uuidv7();
      await manager.query(
        `INSERT INTO matriculas
           (id, alumno_id, aula_id, anio_lectivo_id, codigo, estado, matriculado_en)
         VALUES ($1, $2, $3, $4, $5, 'activa', $6)`,
        [
          matriculaId,
          alumnoId,
          aula,
          anioLectivoId,
          `MAT-${codigo}`,
          `${anio}-03-01`,
        ],
      );
      contar('alumnos');
      contar('matriculas');
      salida.push({
        alumnoId,
        matriculaId,
        usuarioId,
        nombres: a.nombres,
        apellidos: a.apellidos,
      });
    }
    return salida;
  }

  const secundaria = await matricular(ALUMNOS_SECUNDARIA, aulaSec);
  const primaria = await matricular(ALUMNOS_PRIMARIA, aulaPri);

  /* Admitidos sin aula: se les crea la cuenta y la ficha, pero no la
     matrícula, que es exactamente el estado en que llegan en marzo. */
  for (const [i, a] of ALUMNOS_SIN_AULA.entries()) {
    const usuarioId = await crearUsuario(a, 'alumno');
    await manager.query(
      `INSERT INTO alumnos (id, usuario_id, codigo, fecha_nacimiento, sexo)
            VALUES ($1, $2, $3, $4, $5)`,
      [
        uuidv7(),
        usuarioId,
        codigoDe('A', ++alumnosCreados),
        `${anio - 16}-0${(i % 9) + 1}-1${i % 9}`,
        i % 2 === 0 ? 'M' : 'F',
      ],
    );
    contar('alumnos_sin_aula');
  }

  // ── Apoderados ────────────────────────────────────────────
  const martaId = await crearUsuario(
    {
      nombres: 'Marta',
      apellidos: 'Fernández Ríos',
      email: 'marta.fernandez@kooaly.edu.pe',
    },
    'apoderado',
  );
  const apoderadoMarta = uuidv7();
  await manager.query(
    `INSERT INTO apoderados (id, usuario_id, codigo, ocupacion, direccion, distrito)
          VALUES ($1, $2, 'APO-0001', 'Contadora', $3, 'Santiago de Surco')`,
    /* La dirección se guarda cifrada, como la escribe la aplicación. */
    [apoderadoMarta, martaId, cifrarDato('Av. Los Álamos 1428')],
  );
  contar('apoderados');

  for (const [i, pupilo] of [secundaria[0], primaria[0]].entries()) {
    await manager.query(
      `INSERT INTO apoderado_alumno
         (id, apoderado_id, alumno_id, parentesco, es_principal, autorizado_recoger, desde)
       VALUES ($1, $2, $3, 'madre', $4, true, $5)`,
      [uuidv7(), apoderadoMarta, pupilo.alumnoId, i === 0, `${anio}-03-01`],
    );
    contar('vinculos');
  }

  /* Un apoderado por cada alumno restante: sin esto, la nómina de contactos
     del aula saldría con una sola familia. */
  for (const [i, alumno] of secundaria.slice(1).entries()) {
    const apellido = alumno.apellidos.split(' ')[0];
    const usuarioId = await crearUsuario(
      {
        nombres: ['Rosa', 'Pedro', 'Carmen', 'Luis', 'Gloria'][i % 5],
        apellidos: `${apellido} Salinas`,
        email: `apoderado.${i + 2}@kooaly.edu.pe`,
      },
      'apoderado',
    );
    const apoId = uuidv7();
    await manager.query(
      `INSERT INTO apoderados (id, usuario_id, codigo) VALUES ($1, $2, $3)`,
      [apoId, usuarioId, `APO-${String(i + 2).padStart(4, '0')}`],
    );
    await manager.query(
      `INSERT INTO apoderado_alumno
         (id, apoderado_id, alumno_id, parentesco, es_principal, autorizado_recoger, desde)
       VALUES ($1, $2, $3, $4, true, true, $5)`,
      [
        uuidv7(),
        apoId,
        alumno.alumnoId,
        i % 2 === 0 ? 'padre' : 'madre',
        `${anio}-03-01`,
      ],
    );
    contar('apoderados');
    contar('vinculos');
  }

  const ctx: Contexto = {
    manager,
    azar,
    anio,
    institucionId,
    anioLectivoId,
    periodos,
    asignacionId,
    cursoId,
    criteriosDeCurso,
    docenteIds,
    docenteUsuarioIds,
    secundaria,
    aulaSec,
    martaId,
    adminId: admin.id,
    contar,
  };

  await sembrarAcademico(ctx);
  await sembrarAsistencia(ctx);
  await sembrarTesoreria(ctx);
  await sembrarComunicacion(ctx);

  return { creado: true, resumen };
}

/**
 * Unidades, actividades, entregas, calificaciones y notas de periodo.
 *
 * Las actividades se reparten entre los bimestres ya empezados, y solo las de
 * bimestres cerrados llevan nota consolidada: una libreta con las cuatro notas
 * puestas en marzo no se parecería a nada real.
 */
async function sembrarAcademico(ctx: Contexto): Promise<void> {
  const { manager, azar, contar, secundaria, periodos } = ctx;

  /* El bimestre en curso según la fecha de hoy; los anteriores ya tienen nota. */
  const hoy = soloFecha(new Date());
  const conFechas = await manager.query<
    { id: string; numero: number; inicia: string; termina: string }[]
  >(
    `SELECT id, numero, inicia_en::text AS inicia, termina_en::text AS termina
       FROM periodos WHERE anio_lectivo_id = $1 ORDER BY numero`,
    [ctx.anioLectivoId],
  );

  const enCurso =
    conFechas.find((p) => p.inicia <= hoy && hoy <= p.termina) ?? conFechas[0];
  const cerrados = conFechas.filter((p) => p.termina < hoy);

  for (const curso of CURSOS) {
    const asignacion = ctx.asignacionId[curso.codigo];
    const criterios = ctx.criteriosDeCurso[curso.codigo];

    /*
     * Temario con cuerpo. La última lección de cada unidad queda en borrador
     * —`publicada_en` nulo— para que el portal del docente tenga algo que
     * publicar y el del alumno demuestre que no lo enseña hasta entonces.
     */
    const unidades = TEMARIO[curso.codigo] ?? [];
    let primeraUnidadId: string | null = null;

    for (const [u, unidad] of unidades.entries()) {
      const unidadId = uuidv7();
      if (u === 0) primeraUnidadId = unidadId;

      await manager.query(
        `INSERT INTO unidades (id, asignacion_id, numero, titulo)
              VALUES ($1, $2, $3, $4)`,
        [unidadId, asignacion, u + 1, unidad.titulo],
      );
      contar('unidades');

      for (const [l, leccion] of unidad.lecciones.entries()) {
        const leccionId = uuidv7();
        const ultima = l === unidad.lecciones.length - 1;
        const borrador = ultima && unidad.lecciones.length > 1;

        await manager.query(
          `INSERT INTO lecciones (id, unidad_id, orden, titulo, publicada_en)
                VALUES ($1, $2, $3, $4, $5)`,
          [
            leccionId,
            unidadId,
            l + 1,
            leccion.titulo,
            borrador ? null : new Date(),
          ],
        );
        contar('lecciones');

        for (const [b, parrafo] of leccion.parrafos.entries()) {
          await manager.query(
            `INSERT INTO bloques_contenido (id, leccion_id, orden, tipo, contenido)
                  VALUES ($1, $2, $3, 'texto', $4::jsonb)`,
            [uuidv7(), leccionId, b + 1, JSON.stringify({ texto: parrafo })],
          );
          contar('bloques');
        }
      }
    }

    /* Las actividades cuelgan de una unidad; si un curso se quedara sin
       temario habría que crearle una, pero el catálogo los cubre todos. */
    const unidadId = primeraUnidadId ?? uuidv7();

    // Actividades
    const titulos = ACTIVIDADES[curso.codigo] ?? [];
    for (const [i, titulo] of titulos.entries()) {
      const esEvaluacion = titulo.toLowerCase().startsWith('evaluación');
      /* Las primeras caen en bimestres cerrados y las últimas en el actual,
         de modo que haya a la vez historial corregido y trabajo pendiente. */
      const periodo = i < cerrados.length ? cerrados[i] : enCurso;
      const vencida = i < titulos.length - 1;
      const cierra = vencida ? dia(-14 + i * 3) : dia(5 + i * 2);

      const actividadId = uuidv7();
      await manager.query(
        `INSERT INTO actividades
           (id, asignacion_id, periodo_id, unidad_id, tipo, titulo, consigna,
            puntaje_max, publicada_en, abre_en, cierra_en, acepta_tarde)
         VALUES ($1, $2, $3, $4, $5, $6, $7, 20, $8, $9, $10, true)`,
        [
          actividadId,
          asignacion,
          periodo.id,
          unidadId,
          esEvaluacion ? 'evaluacion' : 'tarea_calificada',
          titulo,
          /* Lista de bloques, no un objeto: la columna es `jsonb` con
             `'[]'` por defecto y la entidad la declara `unknown[]`. Guardando
             un objeto suelto, quien la recorría se encontraba con que no era
             iterable. */
          JSON.stringify([
            {
              texto: `${titulo}. Revisa el material de la unidad antes de entregar.`,
            },
          ]),
          dia(-30 + i * 4),
          dia(-30 + i * 4),
          cierra,
        ],
      );
      contar('actividades');

      /* Los criterios rotan de una actividad a la siguiente. Tomando siempre
         los dos primeros, las competencias del final del curso se quedaban sin
         una sola nota y la matriz salía medio vacía. */
      const desde = criterios.length ? (i * 2) % criterios.length : 0;
      const evaluados = criterios.length
        ? [criterios[desde], criterios[(desde + 1) % criterios.length]]
        : [];

      for (const [k, criterioId] of evaluados.entries()) {
        await manager.query(
          `INSERT INTO actividad_criterios
             (id, actividad_id, criterio_id, titulo, descripcion, peso, orden)
           VALUES ($1, $2, $3, $4, $5, 0.50, $6)`,
          [
            uuidv7(),
            actividadId,
            criterioId,
            k === 0 ? 'Desarrollo' : 'Presentación',
            k === 0
              ? 'Claridad del procedimiento y corrección del resultado'
              : 'Orden, ortografía y entrega dentro del plazo',
            k + 1,
          ],
        );
        contar('actividad_criterios');
      }

      /* Solo las vencidas tienen entregas: una actividad que aún no cierra con
         las doce entregas ya corregidas sería incoherente. */
      if (!vencida) continue;

      for (const alumno of secundaria) {
        /* Uno de cada doce no entrega: sin algún hueco, el portal de padres y
           el panel de seguimiento nunca enseñarían el caso que importa. */
        const entrego = azar() > 0.08;
        const entregaId = uuidv7();
        await manager.query(
          `INSERT INTO entregas
             (id, actividad_id, alumno_id, estado, texto, entregado_en)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            entregaId,
            actividadId,
            alumno.alumnoId,
            entrego ? 'corregida' : 'pendiente',
            entrego ? `Entrega de ${alumno.nombres} para ${titulo}.` : null,
            entrego ? cierra : null,
          ],
        );
        contar('entregas');

        if (!entrego) continue;

        const nota = Math.round(11 + azar() * 9);
        const calificacionId = uuidv7();
        await manager.query(
          `INSERT INTO calificaciones
             (id, entrega_id, calificado_por, nota, retroalimentacion, calificado_en)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [
            calificacionId,
            entregaId,
            ctx.docenteIds[curso.docente],
            nota,
            nota >= 17
              ? 'Excelente desarrollo, muy bien argumentado.'
              : nota >= 14
                ? 'Buen trabajo. Cuida la presentación.'
                : 'Revisa el procedimiento y vuelve a repasar la unidad.',
            cierra,
          ],
        );
        contar('calificaciones');

        /* La nota por criterio es lo que sostiene la pantalla de notas del
           alumno: sin esto la matriz de competencias sale vacía aunque el
           consolidado del curso esté puesto. Se reparte alrededor de la nota
           global para que el promedio de los criterios no contradiga al total. */
        const criteriosDeActividad = await manager.query<{ id: string }[]>(
          `SELECT id FROM actividad_criterios
            WHERE actividad_id = $1 AND eliminado_en IS NULL ORDER BY orden`,
          [actividadId],
        );

        for (const ac of criteriosDeActividad) {
          const desvio = Math.round((azar() - 0.5) * 4);
          const notaCriterio = Math.min(20, Math.max(0, nota + desvio));
          await manager.query(
            `INSERT INTO calificacion_criterios
               (id, calificacion_id, actividad_criterio_id, nota)
             VALUES ($1, $2, $3, $4)`,
            [uuidv7(), calificacionId, ac.id, notaCriterio],
          );
          contar('notas_de_criterio');
        }
      }
    }

    // Notas consolidadas de los bimestres ya cerrados
    for (const periodo of cerrados) {
      for (const alumno of secundaria) {
        const nota = Math.round(11 + azar() * 9);
        await manager.query(
          `INSERT INTO notas_periodo
             (id, matricula_id, curso_id, periodo_id, competencia_id, nota, logro, calculado_en)
           VALUES ($1, $2, $3, $4, NULL, $5, $6, now())`,
          [
            uuidv7(),
            alumno.matriculaId,
            ctx.cursoId[curso.codigo],
            periodo.id,
            nota,
            logroDe(nota),
          ],
        );
        contar('notas_periodo');
      }
    }
  }

  /* Si ningún bimestre ha cerrado todavía —la demo puede correrse en marzo—,
     se consolida el que está en curso para que la libreta no salga vacía. */
  if (cerrados.length === 0) {
    for (const curso of CURSOS) {
      for (const alumno of secundaria) {
        const nota = Math.round(11 + azar() * 9);
        await manager.query(
          `INSERT INTO notas_periodo
             (id, matricula_id, curso_id, periodo_id, competencia_id, nota, logro, calculado_en)
           VALUES ($1, $2, $3, $4, NULL, $5, $6, now())`,
          [
            uuidv7(),
            alumno.matriculaId,
            ctx.cursoId[curso.codigo],
            (periodos[0] ?? enCurso).id,
            nota,
            logroDe(nota),
          ],
        );
        contar('notas_periodo');
      }
    }
  }
}

/** Cuatro semanas de clases dictadas con su lista pasada. */
async function sembrarAsistencia(ctx: Contexto): Promise<void> {
  const { manager, azar, contar, secundaria } = ctx;

  const bloques = await manager.query<
    { id: string; asignacion_id: string; dia_semana: number }[]
  >(
    `SELECT b.id, b.asignacion_id, b.dia_semana
       FROM bloques_horario b
       JOIN asignaciones a ON a.id = b.asignacion_id
      WHERE a.aula_id = $1 AND b.eliminado_en IS NULL`,
    [ctx.aulaSec],
  );

  for (let atras = 28; atras >= 1; atras -= 1) {
    const fecha = dia(-atras);
    const diaSemana = fecha.getDay();
    if (diaSemana < 1 || diaSemana > 5) continue;

    for (const bloque of bloques.filter((b) => b.dia_semana === diaSemana)) {
      const sesionId = uuidv7();
      await manager.query(
        `INSERT INTO sesiones (id, asignacion_id, bloque_horario_id, fecha, tema, estado)
              VALUES ($1, $2, $3, $4, $5, 'dictada')`,
        [
          sesionId,
          bloque.asignacion_id,
          bloque.id,
          soloFecha(fecha),
          'Clase del día',
        ],
      );
      contar('sesiones');

      for (const alumno of secundaria) {
        const suerte = azar();
        const estado =
          suerte > 0.93 ? 'falta' : suerte > 0.88 ? 'tardanza' : 'asistio';
        await manager.query(
          `INSERT INTO asistencias (id, sesion_id, alumno_id, estado, hora_entrada)
                VALUES ($1, $2, $3, $4, $5)`,
          [
            uuidv7(),
            sesionId,
            alumno.alumnoId,
            estado,
            estado === 'falta'
              ? null
              : estado === 'tardanza'
                ? '08:05'
                : '07:45',
          ],
        );
        contar('asistencias');
      }
    }
  }
}

/**
 * El catálogo de tesorería: medios de pago y conceptos cobrables.
 *
 * Solo el catálogo, sin movimientos. Antes la demo inventaba también los
 * cargos del año y los pagos de cada alumno —con uno de cada seis «moroso» al
 * azar—, registrados a nombre de administración: en el panel se veían igual
 * que cobros de verdad y el tablero mostraba recaudación y deuda de un colegio
 * que todavía no había cobrado nada. Los cargos los genera el propio sistema
 * al confirmar una matrícula, y los pagos se registran desde Pagos.
 */
async function sembrarTesoreria(ctx: Contexto): Promise<void> {
  const { manager, contar, anio } = ctx;

  const medios = [
    { codigo: 'efectivo', nombre: 'Efectivo' },
    { codigo: 'transferencia', nombre: 'Transferencia bancaria' },
    { codigo: 'tarjeta', nombre: 'Tarjeta' },
    { codigo: 'yape', nombre: 'Yape / Plin' },
  ];
  for (const m of medios) {
    await manager.query(
      `INSERT INTO medios_pago (id, codigo, nombre) VALUES ($1, $2, $3)`,
      [uuidv7(), m.codigo, m.nombre],
    );
    contar('medios_pago');
  }

  await manager.query(
    `INSERT INTO conceptos_cobrables
       (id, nombre, periodicidad, monto_base, moneda, vigente_desde)
     VALUES ($1, 'Matrícula ${anio}', 'unica', 450.00, 'PEN', '${anio}-01-01'),
            ($2, 'Pensión mensual', 'mensual', 380.00, 'PEN', '${anio}-01-01')`,
    [uuidv7(), uuidv7()],
  );
  contar('conceptos', 2);
}

/** Conversaciones, avisos y foro. */
async function sembrarComunicacion(ctx: Contexto): Promise<void> {
  const { manager, contar, secundaria, docenteUsuarioIds, martaId } = ctx;

  /** Abre una conversación directa entre dos personas con su hilo. */
  async function conversar(
    unoId: string,
    otroId: string,
    turnos: { de: string; texto: string; haceDias: number }[],
  ): Promise<void> {
    const id = uuidv7();
    /* Sin título: una conversación de a dos se titula, para cada lado, con el
       nombre del otro. Guardar uno fijo haría que ambos vieran el mismo. */
    await manager.query(
      `INSERT INTO conversaciones (id, tipo, ultimo_mensaje_en)
            VALUES ($1, 'directa', $2)`,
      [id, dia(-turnos[turnos.length - 1].haceDias)],
    );
    for (const usuarioId of [unoId, otroId]) {
      await manager.query(
        `INSERT INTO conversacion_participantes (id, conversacion_id, usuario_id, leido_hasta)
              VALUES ($1, $2, $3, $4)`,
        [uuidv7(), id, usuarioId, usuarioId === unoId ? dia(0) : null],
      );
    }
    for (const t of turnos) {
      await manager.query(
        `INSERT INTO mensajes (id, conversacion_id, autor_id, cuerpo, enviado_en)
              VALUES ($1, $2, $3, $4, $5)`,
        [uuidv7(), id, t.de, t.texto, dia(-t.haceDias)],
      );
      contar('mensajes');
    }
    contar('conversaciones');
  }

  const carlos = secundaria[0];

  await conversar(carlos.usuarioId, docenteUsuarioIds[0], [
    {
      de: docenteUsuarioIds[0],
      texto: 'Carlos, revisé tu práctica de funciones. Muy buen trabajo.',
      haceDias: 3,
    },
    {
      de: carlos.usuarioId,
      texto: 'Gracias, profesora. ¿La evaluación sigue para el viernes?',
      haceDias: 2,
    },
    {
      de: docenteUsuarioIds[0],
      texto: 'Sí, viernes a primera hora. Repasa sistemas de ecuaciones.',
      haceDias: 2,
    },
  ]);

  await conversar(martaId, docenteUsuarioIds[0], [
    {
      de: martaId,
      texto:
        'Buenos días, quería consultar por el avance de Carlos en matemática.',
      haceDias: 5,
    },
    {
      de: docenteUsuarioIds[0],
      texto:
        'Buenos días, señora Fernández. Va bien; le comparto el detalle en la reunión del jueves.',
      haceDias: 4,
    },
  ]);

  await conversar(carlos.usuarioId, docenteUsuarioIds[2], [
    {
      de: docenteUsuarioIds[2],
      texto: 'Recuerden traer el informe de laboratorio impreso.',
      haceDias: 1,
    },
  ]);

  /* Un grupo por aula: es el canal que más se usa en un colegio y sin él la
     lista de chats solo tendría conversaciones de a dos. */
  const grupoId = uuidv7();
  await manager.query(
    `INSERT INTO conversaciones (id, tipo, titulo, contexto_tipo, contexto_id, ultimo_mensaje_en)
          VALUES ($1, 'grupo', $2, 'aula', $3, $4)`,
    [grupoId, '5.º de secundaria B', ctx.aulaSec, dia(-1)],
  );
  contar('conversaciones');

  for (const usuarioId of [
    ...secundaria.map((a) => a.usuarioId),
    docenteUsuarioIds[0],
  ]) {
    await manager.query(
      `INSERT INTO conversacion_participantes (id, conversacion_id, usuario_id)
            VALUES ($1, $2, $3)`,
      [uuidv7(), grupoId, usuarioId],
    );
  }

  for (const t of [
    {
      de: docenteUsuarioIds[0],
      texto: 'Buenos días. Mañana traigan la calculadora científica.',
      haceDias: 2,
    },
    {
      de: secundaria[1].usuarioId,
      texto: '¿La evaluación entra hasta sistemas de ecuaciones?',
      haceDias: 2,
    },
    {
      de: docenteUsuarioIds[0],
      texto: 'Sí, hasta ahí. Lo de matrices lo vemos la otra semana.',
      haceDias: 1,
    },
  ]) {
    await manager.query(
      `INSERT INTO mensajes (id, conversacion_id, autor_id, cuerpo, enviado_en)
            VALUES ($1, $2, $3, $4, $5)`,
      [uuidv7(), grupoId, t.de, t.texto, dia(-t.haceDias)],
    );
    contar('mensajes');
  }

  /* Un par de conversaciones más entre docentes y alumnos, para que la lista
     no dependa de una sola persona. */
  await conversar(secundaria[1].usuarioId, docenteUsuarioIds[1], [
    {
      de: secundaria[1].usuarioId,
      texto: 'Profesor, ¿puedo entregar el ensayo el lunes?',
      haceDias: 2,
    },
    {
      de: docenteUsuarioIds[1],
      texto: 'Sí, hasta el lunes a mediodía. Después ya cuenta como tardía.',
      haceDias: 2,
    },
  ]);

  await conversar(secundaria[2].usuarioId, docenteUsuarioIds[0], [
    {
      de: secundaria[2].usuarioId,
      texto: 'No entendí el ejercicio 4 de la práctica.',
      haceDias: 1,
    },
  ]);

  // Avisos
  const avisos = [
    {
      usuario: carlos.usuarioId,
      tipo: 'actividad',
      titulo: 'Nueva evaluación publicada',
      cuerpo: 'Física · Evaluación: leyes de Newton',
      haceDias: 1,
      leida: false,
    },
    {
      usuario: carlos.usuarioId,
      tipo: 'nota',
      titulo: 'Tienes una nota nueva',
      cuerpo: 'Álgebra y Funciones · Práctica de funciones cuadráticas',
      haceDias: 3,
      leida: false,
    },
    {
      usuario: carlos.usuarioId,
      tipo: 'mensaje',
      titulo: 'Mensaje de Lucía Ramírez',
      cuerpo: 'Repasa sistemas de ecuaciones para el viernes.',
      haceDias: 2,
      leida: true,
    },
    {
      usuario: martaId,
      tipo: 'pago',
      titulo: 'Pensión de este mes disponible',
      cuerpo: 'Vence el día 10. Puedes pagarla desde el portal.',
      haceDias: 2,
      leida: false,
    },
    {
      usuario: martaId,
      tipo: 'nota',
      titulo: 'Carlos tiene notas nuevas',
      cuerpo: 'Se publicaron las notas del bimestre.',
      haceDias: 6,
      leida: true,
    },
  ];

  for (const a of avisos) {
    await manager.query(
      `INSERT INTO notificaciones (id, usuario_id, tipo, titulo, cuerpo, enlace, leida_en, creado_en)
            VALUES ($1, $2, $3, $4, $5, NULL, $6, $7)`,
      [
        uuidv7(),
        a.usuario,
        a.tipo,
        a.titulo,
        a.cuerpo,
        a.leida ? dia(-a.haceDias) : null,
        dia(-a.haceDias),
      ],
    );
    contar('notificaciones');
  }

  // Foro
  /* `grupo` distingue la etiqueta de materia de la de tipo de hilo; la base
     solo admite esos dos valores. */
  const categorias = [
    { nombre: 'Matemática', grupo: 'materia', color: '#2D6EF0' },
    { nombre: 'Física', grupo: 'materia', color: '#188038' },
    { nombre: 'Duda', grupo: 'tipo', color: '#6B7280' },
    { nombre: 'Aviso', grupo: 'tipo', color: '#E8710A' },
  ];
  const categoriaId: string[] = [];
  for (const c of categorias) {
    const id = uuidv7();
    await manager.query(
      `INSERT INTO foro_categorias (id, nombre, grupo, color) VALUES ($1, $2, $3, $4)`,
      [id, c.nombre, c.grupo, c.color],
    );
    categoriaId.push(id);
    contar('foro_categorias');
  }

  const posts = [
    {
      autor: carlos.usuarioId,
      titulo: '¿Cómo resuelvo un sistema de tres incógnitas?',
      cuerpo:
        'Me trabo cuando tengo que despejar la tercera variable. ¿Alguien tiene un método que le funcione bien?',
      votos: 7,
      respuestas: 3,
      categoria: 0,
      haceDias: 4,
    },
    {
      autor: secundaria[1].usuarioId,
      titulo: 'Apuntes de caída libre',
      cuerpo:
        'Subí mis apuntes del laboratorio por si a alguien le sirven para el informe.',
      votos: 12,
      respuestas: 5,
      categoria: 1,
      haceDias: 6,
    },
    {
      autor: docenteUsuarioIds[0],
      titulo: 'Horario de asesorías de matemática',
      cuerpo:
        'Los martes y jueves de 13:00 a 14:00 en el aula B-204. No hace falta avisar antes.',
      votos: 21,
      respuestas: 2,
      categoria: 3,
      haceDias: 10,
      fijado: true,
    },
  ];

  /* Respuestas de ejemplo por hilo. Un foro con preguntas y sin una sola
     respuesta se ve roto, y es justo la pantalla que hay que poder probar. */
  const RESPUESTAS: Record<number, { de: number; texto: string }[]> = {
    0: [
      {
        de: 1,
        texto:
          'A mí me sirve despejar primero la que tenga coeficiente 1. Se reduce a dos incógnitas y de ahí sale.',
      },
      {
        de: 2,
        texto: 'Yo uso eliminación por sumas y restas. Cuestión de práctica.',
      },
      {
        de: -1,
        texto:
          'Los dos caminos valen. Lo importante es comprobar la solución en las tres ecuaciones.',
      },
    ],
    1: [
      { de: 0, texto: '¡Gracias! Me salvaste el informe.' },
      { de: 3, texto: '¿Podés subir también los datos de la tabla?' },
    ],
    2: [{ de: 4, texto: 'Perfecto, el jueves me paso.' }],
  };

  for (const [indice, p] of posts.entries()) {
    const id = uuidv7();
    const respuestas = RESPUESTAS[indice] ?? [];

    await manager.query(
      `INSERT INTO foro_posts
         (id, autor_id, aula_id, titulo, cuerpo, votos, respuestas_cuenta, fijado, cerrado, creado_en)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, false, $9)`,
      [
        id,
        p.autor,
        ctx.aulaSec,
        p.titulo,
        p.cuerpo,
        p.votos,
        respuestas.length,
        p.fijado ?? false,
        dia(-p.haceDias),
      ],
    );
    await manager.query(
      `INSERT INTO foro_post_categorias (id, post_id, categoria_id) VALUES ($1, $2, $3)`,
      [uuidv7(), id, categoriaId[p.categoria]],
    );
    contar('foro_posts');

    for (const [k, r] of respuestas.entries()) {
      /* `de: -1` es la docente del curso; el resto, alumnos por su posición. */
      const autor =
        r.de === -1 ? docenteUsuarioIds[0] : secundaria[r.de].usuarioId;

      await manager.query(
        `INSERT INTO foro_respuestas (id, post_id, autor_id, cuerpo, votos, creado_en)
              VALUES ($1, $2, $3, $4, $5, $6)`,
        [
          uuidv7(),
          id,
          autor,
          r.texto,
          (respuestas.length - k) * 2,
          dia(-p.haceDias + k + 1),
        ],
      );
      contar('foro_respuestas');
    }

    /* Votos reales: sin ellos el contador del post no se corresponde con nada
       y el botón nunca sale marcado para nadie. */
    for (const alumno of secundaria.slice(
      0,
      Math.min(p.votos, secundaria.length),
    )) {
      await manager.query(
        `INSERT INTO foro_votos (id, usuario_id, objetivo_tipo, objetivo_id, valor)
              VALUES ($1, $2, 'post', $3, 1)`,
        [uuidv7(), alumno.usuarioId, id],
      );
      contar('foro_votos');
    }
  }
}
