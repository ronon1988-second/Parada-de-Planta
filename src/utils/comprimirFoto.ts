export interface FotoComprimida {
  dataUrl: string;
  ancho: number;
  alto: number;
  bytes: number;
}

const MAX_LADO_PX = 960;
const MAX_BYTES_OBJETIVO = 200_000;
const MAX_BYTES_LIMITE = 350_000;
const MAX_DATA_URL_CHARS = 480_000;

function estimarBytesDataUrl(dataUrl: string): number {
  const idx = dataUrl.indexOf(',');
  if (idx === -1) return dataUrl.length;
  const base64Len = dataUrl.length - idx - 1;
  return Math.ceil((base64Len * 3) / 4);
}

function cargarImagenDesdeArchivo(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('No se pudo leer la imagen seleccionada.'));
    };
    img.src = url;
  });
}

function renderizarJpeg(
  img: HTMLImageElement,
  ancho: number,
  alto: number,
  calidad: number
): string {
  const canvas = document.createElement('canvas');
  canvas.width = ancho;
  canvas.height = alto;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('Tu navegador no pudo procesar la foto.');
  }
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, ancho, alto);
  ctx.drawImage(img, 0, 0, ancho, alto);
  return canvas.toDataURL('image/jpeg', calidad);
}

export async function comprimirFoto(file: File): Promise<FotoComprimida> {
  if (!file.type.startsWith('image/')) {
    throw new Error('Seleccioná un archivo de imagen válido.');
  }

  const img = await cargarImagenDesdeArchivo(file);
  const origW = img.naturalWidth || img.width;
  const origH = img.naturalHeight || img.height;
  if (!origW || !origH) {
    throw new Error('La imagen seleccionada no tiene dimensiones válidas.');
  }

  const escalas = [1, 0.8, 0.65];
  const calidades = [0.74, 0.6, 0.48];
  const ratioBase = Math.min(1, MAX_LADO_PX / Math.max(origW, origH));

  let mejor: FotoComprimida | null = null;

  for (const esc of escalas) {
    const ratio = ratioBase * esc;
    const ancho = Math.max(1, Math.round(origW * ratio));
    const alto = Math.max(1, Math.round(origH * ratio));

    for (const cal of calidades) {
      const dataUrl = renderizarJpeg(img, ancho, alto, cal);
      const bytes = estimarBytesDataUrl(dataUrl);
      const candidata: FotoComprimida = { dataUrl, ancho, alto, bytes };

      if (!mejor || bytes < mejor.bytes) {
        mejor = candidata;
      }

      if (bytes <= MAX_BYTES_OBJETIVO && dataUrl.length <= MAX_DATA_URL_CHARS) {
        return candidata;
      }
    }
  }

  if (
    mejor &&
    mejor.bytes <= MAX_BYTES_LIMITE &&
    mejor.dataUrl.length <= MAX_DATA_URL_CHARS
  ) {
    return mejor;
  }

  throw new Error(
    'La foto pesa demasiado incluso comprimida. Probá acercándote o usando otra imagen.'
  );
}

export function formatearTamanoKb(bytes: number): string {
  if (!bytes || !Number.isFinite(bytes)) return '';
  return `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
