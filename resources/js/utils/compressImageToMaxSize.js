const DEFAULT_QUALITY_STEPS = [0.82, 0.75, 0.68, 0.6, 0.52, 0.45, 0.38, 0.3];

const loadImageFromFile = (file) =>
  new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const image = new Image();

    image.onload = () => {
      URL.revokeObjectURL(objectUrl);
      resolve(image);
    };

    image.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('No se pudo leer la imagen seleccionada.'));
    };

    image.src = objectUrl;
  });

const canvasToBlob = (canvas, type, quality) =>
  new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) {
        resolve(blob);
        return;
      }

      reject(new Error('No se pudo optimizar la imagen.'));
    }, type, quality);
  });

/**
 * Reduce una imagen en el navegador (canvas + JPEG) hasta caber en maxBytes.
 * Por defecto, si ya es más liviana, la deja igual.
 * Con alwaysOptimize: true siempre reencoda (útil cuando van varias fotos
 * juntas y el original "pequeño" de 1–2 MB igual tumba el límite de Nginx).
 */
export async function compressImageToMaxSize(
  file,
  {
    maxBytes = 5 * 1024 * 1024,
    maxDimension = 2200,
    qualitySteps = DEFAULT_QUALITY_STEPS,
    fileNameBase = 'imagen',
    maxSizeLabel = '5 MB',
    alwaysOptimize = false,
  } = {}
) {
  if (!(file instanceof File)) {
    return file;
  }

  if (!alwaysOptimize && file.size <= maxBytes) {
    return file;
  }

  const image = await loadImageFromFile(file);
  const canvas = document.createElement('canvas');
  const context = canvas.getContext('2d');

  if (!context) {
    throw new Error('Tu navegador no pudo optimizar la imagen.');
  }

  let currentWidth = image.naturalWidth || image.width;
  let currentHeight = image.naturalHeight || image.height;

  if (currentWidth > maxDimension || currentHeight > maxDimension) {
    const scale = Math.min(maxDimension / currentWidth, maxDimension / currentHeight);
    currentWidth = Math.max(1, Math.round(currentWidth * scale));
    currentHeight = Math.max(1, Math.round(currentHeight * scale));
  }

  let lastBlob = null;
  const baseName = file.name.replace(/\.[^/.]+$/, '') || fileNameBase;

  while (true) {
    canvas.width = currentWidth;
    canvas.height = currentHeight;

    context.fillStyle = '#ffffff';
    context.fillRect(0, 0, currentWidth, currentHeight);
    context.drawImage(image, 0, 0, currentWidth, currentHeight);

    for (const quality of qualitySteps) {
      const blob = await canvasToBlob(canvas, 'image/jpeg', quality);
      lastBlob = blob;

      if (blob.size <= maxBytes) {
        return new File([blob], `${baseName}.jpg`, {
          type: 'image/jpeg',
          lastModified: Date.now(),
        });
      }
    }

    const nextWidth = Math.max(1, Math.round(currentWidth * 0.85));
    const nextHeight = Math.max(1, Math.round(currentHeight * 0.85));

    if ((currentWidth <= 400 && currentHeight <= 400) || (nextWidth === currentWidth && nextHeight === currentHeight)) {
      break;
    }

    currentWidth = nextWidth;
    currentHeight = nextHeight;
  }

  if (lastBlob && lastBlob.size <= maxBytes) {
    return new File([lastBlob], `${baseName}.jpg`, {
      type: 'image/jpeg',
      lastModified: Date.now(),
    });
  }

  throw new Error(`No se pudo reducir la imagen hasta ${maxSizeLabel}. Prueba con una foto más liviana.`);
}

export function readFileAsDataUrl(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (event) => resolve(event.target.result);
    reader.onerror = () => reject(new Error('No se pudo generar la vista previa.'));
    reader.readAsDataURL(file);
  });
}

export const VOUCHER_MAX_BYTES = 5 * 1024 * 1024;

// 3 fotos × 280 KB ≈ 840 KB. Nginx suele rechazar el POST entero si supera 1 MB.
export const EQUIPAGE_IMAGE_MAX_BYTES = 280 * 1024;
export const EQUIPAGE_IMAGE_MAX_DIMENSION = 1280;

// 1 foto de paquete. Dejamos holgura bajo el tope típico de 1 MB de Nginx.
export const PAQUETE_IMAGE_MAX_BYTES = 700 * 1024;
export const PAQUETE_IMAGE_MAX_DIMENSION = 1600;

export function optimizePaqueteImage(file) {
  return compressImageToMaxSize(file, {
    maxBytes: PAQUETE_IMAGE_MAX_BYTES,
    maxDimension: PAQUETE_IMAGE_MAX_DIMENSION,
    alwaysOptimize: true,
    fileNameBase: 'paquete',
    maxSizeLabel: 'un tamaño válido',
  });
}
