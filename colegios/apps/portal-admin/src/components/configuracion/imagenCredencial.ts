/** Embedded, bounded images keep a saved layout self-contained for printing. */
export async function prepararImagenCredencial(archivo: File): Promise<string> {
  if (!['image/png', 'image/jpeg', 'image/webp'].includes(archivo.type) || archivo.size > 8 * 1024 * 1024) throw new Error('Elige una imagen PNG, JPG o WebP de hasta 8 MB.')
  const url = URL.createObjectURL(archivo)
  try {
    const imagen = new Image()
    imagen.src = url
    await imagen.decode()
    if (!imagen.naturalWidth || !imagen.naturalHeight) throw new Error('No se pudo leer la imagen.')
    let factor = Math.min(1, 1600 / Math.max(imagen.naturalWidth, imagen.naturalHeight))
    const canvas = document.createElement('canvas')
    for (let intento = 0; intento < 9; intento++) {
      canvas.width = Math.max(1, Math.round(imagen.naturalWidth * factor))
      canvas.height = Math.max(1, Math.round(imagen.naturalHeight * factor))
      const ctx = canvas.getContext('2d')!
      ctx.drawImage(imagen, 0, 0, canvas.width, canvas.height)
      const datos = canvas.toDataURL(archivo.type === 'image/jpeg' ? 'image/jpeg' : 'image/png', .9)
      // Keep each embedded string below the HTTP structural limit (200 KB).
      if (datos.length <= 190000) return datos
      factor *= .78
    }
    throw new Error('Esta imagen sigue siendo muy pesada. Usa una versión más pequeña.')
  } finally { URL.revokeObjectURL(url) }
}
