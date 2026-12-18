const CLOUD_NAME = 'sat6mztj';
const UPLOAD_PRESET = 'aqari_unsigned';
const MAX_DIMENSION = 1280;
const WEBP_QUALITY = 0.8;

/**
 * ضغط الصورة في المتصفح وتحويلها إلى WebP خفيف (~120KB) قبل الرفع
 * لحماية باقة Cloudinary المجانية وتسريع التحميل على الهواتف
 */
const compressImageToWebP = (file: File): Promise<Blob> => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const objectUrl = URL.createObjectURL(file);

    img.onload = () => {
      URL.revokeObjectURL(objectUrl);

      let { width, height } = img;
      if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
        if (width > height) {
          height = Math.round((height * MAX_DIMENSION) / width);
          width = MAX_DIMENSION;
        } else {
          width = Math.round((width * MAX_DIMENSION) / height);
          height = MAX_DIMENSION;
        }
      }

      const canvas = document.createElement('canvas');
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');

      if (!ctx) {
        reject(new Error('تعذر تهيئة معالج الصور في المتصفح.'));
        return;
      }

      ctx.drawImage(img, 0, 0, width, height);
      canvas.toBlob(
        (blob) => {
          if (blob) resolve(blob);
          else reject(new Error('فشل ضغط الصورة.'));
        },
        'image/webp',
        WEBP_QUALITY
      );
    };

    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('ملف الصورة غير صالح أو تالف.'));
    };

    img.src = objectUrl;
  });
};

/**
 * ضغط ورفع صورة واحدة إلى Cloudinary وإرجاع الرابط المباشر الآمن (secure_url)
 */
export const uploadPropertyImage = async (file: File): Promise<string> => {
  if (!file.type.startsWith('image/')) {
    throw new Error('يرجى اختيار ملف صورة صالح فقط.');
  }

  const compressedBlob = await compressImageToWebP(file);
  const formData = new FormData();
  formData.append('file', compressedBlob, `${Date.now()}.webp`);
  formData.append('upload_preset', UPLOAD_PRESET);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${CLOUD_NAME}/image/upload`, {
    method: 'POST',
    body: formData,
  });

  if (!response.ok) {
    throw new Error('فشل رفع الصورة إلى السحابة، يرجى المحاولة مرة أخرى.');
  }

  const data = (await response.json()) as { secure_url?: string };
  if (!data.secure_url) {
    throw new Error('لم يتم استلام رابط الصورة من السحابة.');
  }

  return data.secure_url;
};
