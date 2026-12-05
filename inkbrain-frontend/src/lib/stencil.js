// Convierte una imagen subida en un diseño estilo stencil / plantilla de tatuaje usando Canvas.
// Movida sin cambios desde App.jsx.
export const convertImageToTattooStencil = (imageSrc, estilo, colorMode) => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const maxDim = 768;
      let width = img.width;
      let height = img.height;
      if (width > maxDim || height > maxDim) {
        if (width > height) {
          height = Math.round((height * maxDim) / width);
          width = maxDim;
        } else {
          width = Math.round((width * maxDim) / height);
          height = maxDim;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, width, height);

      const imageData = ctx.getImageData(0, 0, width, height);
      const data = imageData.data;
      const gray = new Float32Array(width * height);

      for (let i = 0; i < width * height; i++) {
        const idx = i * 4;
        gray[i] = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      }

      const output = ctx.createImageData(width, height);
      const outData = output.data;

      // Ajustar grosor y detalle de línea según el estilo elegido
      const edgeSensitivity =
        estilo === 'Fine Line' ? 2.4 :
        estilo === 'Blackwork' ? 1.5 :
        estilo === 'Realismo' ? 1.8 : 2.0;

      for (let y = 1; y < height - 1; y++) {
        for (let x = 1; x < width - 1; x++) {
          const i = y * width + x;

          // Detección de bordes Sobel para trazar las líneas del tatuaje
          const gx =
            -gray[(y - 1) * width + (x - 1)] + gray[(y - 1) * width + (x + 1)] +
            -2 * gray[y * width + (x - 1)] + 2 * gray[y * width + (x + 1)] +
            -gray[(y + 1) * width + (x - 1)] + gray[(y + 1) * width + (x + 1)];

          const gy =
            -gray[(y - 1) * width + (x - 1)] - 2 * gray[(y - 1) * width + x] - gray[(y - 1) * width + (x + 1)] +
            gray[(y + 1) * width + (x - 1)] + 2 * gray[(y + 1) * width + x] + gray[(y + 1) * width + (x + 1)];

          const mag = Math.sqrt(gx * gx + gy * gy) * edgeSensitivity;
          const edgeVal = Math.max(0, Math.min(255, 255 - mag));

          const idx = i * 4;

          if (colorMode === 'Full Color') {
            // Estilo ilustración / flash a color con líneas marcadas
            const lineFactor = edgeVal / 255;
            const posterize = (v) => Math.round(v / 42) * 42;
            outData[idx] = Math.min(255, posterize(data[idx]) * lineFactor + 20 * (1 - lineFactor));
            outData[idx + 1] = Math.min(255, posterize(data[idx + 1]) * lineFactor + 20 * (1 - lineFactor));
            outData[idx + 2] = Math.min(255, posterize(data[idx + 2]) * lineFactor + 25 * (1 - lineFactor));
            outData[idx + 3] = 255;
          } else if (estilo === 'Blackwork') {
            // Alto contraste tinta negra pura sobre papel blanco
            const bw = gray[i] < 105 || edgeVal < 130 ? 15 : 248;
            outData[idx] = bw;
            outData[idx + 1] = bw;
            outData[idx + 2] = bw;
            outData[idx + 3] = 255;
          } else {
            // Stencil / Lineart con sombreado suave
            const shade = gray[i] < 95 ? gray[i] * 0.75 : 250;
            const finalTone = Math.min(edgeVal, shade);
            outData[idx] = finalTone;
            outData[idx + 1] = finalTone;
            outData[idx + 2] = finalTone;
            outData[idx + 3] = 255;
          }
        }
      }

      ctx.putImageData(output, 0, 0);
      resolve(canvas.toDataURL('image/png'));
    };
    img.onerror = reject;
    img.src = imageSrc;
  });
};
