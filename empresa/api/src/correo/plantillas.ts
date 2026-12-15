/** Un correo ya redactado: el marco común le pone la marca y el pie. */
export interface Correo {
  asunto: string;
  titulo: string;
  /** Párrafos de texto plano; se escapan al armar el HTML. */
  parrafos: string[];
  /** Filas «etiqueta: valor» en un recuadro, para montos y fechas. */
  datos?: [string, string][];
  boton?: { texto: string; url: string };
}

const escapar = (t: string) =>
  t.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function marco(c: Correo, urlWeb: string): string {
  const datos = c.datos?.length
    ? `<table role="presentation" cellpadding="0" cellspacing="0" style="width:100%;margin:20px 0;border:1px solid #e4e7ed;border-radius:12px">
        ${c.datos
          .map(
            ([k, v]) =>
              `<tr><td style="padding:10px 16px;color:#717b8e;font-size:14px">${escapar(k)}</td><td style="padding:10px 16px;color:#191f29;font-size:14px;font-weight:600;text-align:right">${escapar(v)}</td></tr>`,
          )
          .join('')}
      </table>`
    : '';
  const boton = c.boton
    ? `<p style="margin:28px 0 8px"><a href="${escapar(c.boton.url)}" style="display:inline-block;background:#0b0d12;color:#ffffff;text-decoration:none;font-weight:600;font-size:15px;padding:13px 22px;border-radius:999px">${escapar(c.boton.texto)}</a></p>`
    : '';
  /* Plus Jakarta Sans, la tipografía de toda la plataforma. Los clientes que no
     cargan fuentes web (Gmail, Outlook de escritorio) caen en Segoe UI o Arial. */
  return `<!doctype html><html lang="es"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link href="https://fonts.googleapis.com/css2?family=Plus+Jakarta+Sans:wght@400;600;800&display=swap" rel="stylesheet"></head><body style="margin:0;background:#f4f4f5;font-family:'Plus Jakarta Sans','Segoe UI',Arial,sans-serif">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:32px 12px;font-family:'Plus Jakarta Sans','Segoe UI',Arial,sans-serif"><tr><td align="center">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e4e7ed;border-radius:20px">
      <tr><td style="padding:32px 36px 8px;font-size:22px;font-weight:800;letter-spacing:-0.03em;color:#0b0d12">Kooaly</td></tr>
      <tr><td style="padding:8px 36px 32px">
        <h1 style="margin:0 0 16px;font-size:22px;line-height:1.3;color:#191f29">${escapar(c.titulo)}</h1>
        ${c.parrafos.map((p) => `<p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#3e4656">${escapar(p)}</p>`).join('')}
        ${datos}${boton}
      </td></tr>
    </table>
    <p style="max-width:560px;margin:18px auto 0;font-size:12px;line-height:1.5;color:#9ba2b0">
      Recibes este correo por tu cuenta en <a href="${escapar(urlWeb)}" style="color:#717b8e">Kooaly</a>. Si no reconoces esta actividad, responde a este mensaje.
    </p>
  </td></tr></table></body></html>`;
}

export const soles = (monto: number | string) =>
  `S/ ${Number(monto).toLocaleString('es-PE', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

/** Fecha `AAAA-MM-DD` como «15 de enero de 2027», sin que el huso la corra un día. */
export const fechaLarga = (iso: string) =>
  new Date(`${iso.slice(0, 10)}T12:00:00Z`).toLocaleDateString('es-PE', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  });
