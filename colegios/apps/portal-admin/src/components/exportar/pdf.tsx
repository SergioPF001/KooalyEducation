import { pdf } from '@react-pdf/renderer'
import DocumentoInforme from './DocumentoInforme'
import type { Contexto, Informe } from './modelo'

/** Informe → PDF. `useExportar` lo pide con `import()` al exportar. */
export async function generarPdf(informe: Informe, contexto: Contexto): Promise<Blob> {
  return pdf(<DocumentoInforme informe={informe} contexto={contexto} />).toBlob()
}
