/**
 * Image compression and data URL utility for photo uploads
 * Compresses images client-side to stay safely under Firestore document bounds and Vercel payload limits
 */
export async function processImageUpload(
  file: File,
  maxWidth = 720,
  maxHeight = 720,
  quality = 0.82,
  maxBytes = 180_000
): Promise<string> {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith('image/')) {
      reject(new Error('File yang dipilih bukan merupakan berkas gambar.'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Gagal membaca berkas gambar.'));
    reader.onload = (e) => {
      const img = new Image();
      img.onerror = () => reject(new Error('Gagal memuat gambar untuk kompresi.'));
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const renderAt = (w: number, h: number, q: number): string => {
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round(w));
          canvas.height = Math.max(1, Math.round(h));
          const ctx = canvas.getContext('2d');
          if (!ctx) {
            throw new Error('Gagal mendapatkan konteks kanvas 2D.');
          }
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          return canvas.toDataURL('image/jpeg', q);
        };

        try {
          let currentQuality = quality;
          let currentScale = 1;
          let dataUrl = renderAt(width, height, currentQuality);

          for (let attempt = 0; attempt < 6 && dataUrl.length > maxBytes; attempt++) {
            if (currentQuality > 0.45) {
              currentQuality = Math.max(0.45, Number((currentQuality - 0.12).toFixed(2)));
            } else {
              currentScale = Number((currentScale * 0.78).toFixed(2));
            }
            dataUrl = renderAt(width * currentScale, height * currentScale, currentQuality);
          }

          resolve(dataUrl);
        } catch (err) {
          reject(err);
        }
      };
      img.src = e.target?.result as string;
    };
    reader.readAsDataURL(file);
  });
}
