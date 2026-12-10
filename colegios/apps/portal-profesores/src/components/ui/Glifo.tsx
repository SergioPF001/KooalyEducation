import {
  Book,
  BookOpen,
  Calculator,
  CalendarDays,
  Check,
  ChevronDown,
  ChevronRight,
  ChevronUp,
  Circle,
  CircleCheck,
  CirclePlus,
  ClipboardCheck,
  EllipsisVertical,
  Eye,
  FlaskConical,
  ListFilter,
  MessageSquareMore,
  MessagesSquare,
  Pencil,
  PenTool,
  Plus,
  Reply,
  Save,
  Search,
  Sparkles,
  SquareCheckBig,
  Table,
  ThumbsUp,
  Timer,
  Trash,
  Trash2,
  TrendingUp,
  X,
  type LucideIcon,
  type LucideProps,
} from "lucide-react";

/**
 * Puente entre los nombres de Material Symbols que rotulaban el portal y los
 * glifos de lucide, que son los que usa el sistema de diseño.
 *
 * Existe como mapa —y no como import suelto en cada página— porque muchos
 * iconos se eligen en tiempo de ejecución: vienen de los datos (`btn.icon`,
 * `curso.icon`) o de un condicional. Con el mapa esas páginas siguen pasando
 * la misma cadena y no hay que reescribir sus estructuras.
 */
const GLIFOS: Record<string, LucideIcon> = {
  add: Plus,
  add_circle: CirclePlus,
  assignment_turned_in: ClipboardCheck,
  auto_awesome: Sparkles,
  book: Book,
  calculate: Calculator,
  calendar_today: CalendarDays,
  check: Check,
  check_circle: CircleCheck,
  chevron_right: ChevronRight,
  close: X,
  delete: Trash2,
  delete_forever: Trash2,
  delete_outline: Trash,
  draw: PenTool,
  edit: Pencil,
  expand_less: ChevronUp,
  expand_more: ChevronDown,
  filter_list: ListFilter,
  forum: MessagesSquare,
  insights: TrendingUp,
  mark_chat_unread: MessageSquareMore,
  menu_book: BookOpen,
  more_vert: EllipsisVertical,
  reply: Reply,
  save: Save,
  science: FlaskConical,
  search: Search,
  table_chart: Table,
  task: SquareCheckBig,
  thumb_up: ThumbsUp,
  timer: Timer,
  visibility: Eye,
};

export type GlifoProps = Omit<LucideProps, "ref"> & {
  /** Nombre del icono, en la nomenclatura de Material Symbols. */
  nombre: string;
};

/**
 * Un nombre desconocido cae en el círculo vacío: deja ver que falta un mapeo
 * sin romper la fila donde iba el icono.
 */
export default function Glifo({
  nombre,
  size = 20,
  strokeWidth = 1.75,
  ...rest
}: GlifoProps) {
  const Icono = GLIFOS[nombre] ?? Circle;
  return <Icono size={size} strokeWidth={strokeWidth} {...rest} />;
}
