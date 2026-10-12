/**
 * Utilitário para redimensionamento e compressão de imagens no navegador.
 * Evita sobrecarga de memória e estouro de cota do LocalStorage (QuotaExceededError)
 * ao fazer upload de fotos pesadas da câmera do iPhone/celular ou computador.
 */

export const JEWELRY_IMAGE_PRESETS: { label: string; url: string; categoria: string }[] = [
  {
    label: 'Anel Solitário',
    categoria: 'Anéis',
    url: 'https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=600&q=80',
  },
  {
    label: 'Anel Bali Trabalhado',
    categoria: 'Anéis',
    url: 'https://images.unsplash.com/photo-1603561591411-07134e71a2a9?auto=format&fit=crop&w=600&q=80',
  },
  {
    label: 'Brinco Argola Clássica',
    categoria: 'Brincos',
    url: 'https://images.unsplash.com/photo-1630019852942-f89202989a59?auto=format&fit=crop&w=600&q=80',
  },
  {
    label: 'Brinco Ponto de Luz',
    categoria: 'Brincos',
    url: 'https://images.unsplash.com/photo-1535632787350-4e68ef0ac584?auto=format&fit=crop&w=600&q=80',
  },
  {
    label: 'Colar Gargantilha',
    categoria: 'Colares',
    url: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=600&q=80',
  },
  {
    label: 'Colar Coração',
    categoria: 'Colares',
    url: 'https://images.unsplash.com/photo-1599643477877-530eb83abc8e?auto=format&fit=crop&w=600&q=80',
  },
  {
    label: 'Pulseira Riviera',
    categoria: 'Pulseiras',
    url: 'https://images.unsplash.com/photo-1611591475883-8a3bc32b35bc?auto=format&fit=crop&w=600&q=80',
  },
  {
    label: 'Tornozeleira Delicada',
    categoria: 'Tornozeleiras',
    url: 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=600&q=80',
  },
  {
    label: 'Pingente Flor Prata',
    categoria: 'Pingentes',
    url: 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=600&q=80',
  },
  {
    label: 'Conjunto Gota Elegante',
    categoria: 'Conjuntos',
    url: 'https://images.unsplash.com/photo-1506630448388-4e683c67ddb0?auto=format&fit=crop&w=600&q=80',
  },
];

export async function compressImageFile(
  file: File,
  maxWidth: number = 480,
  maxHeight: number = 480,
  quality: number = 0.65
): Promise<string> {
  const timeoutPromise = new Promise<string>((_, reject) => {
    setTimeout(() => reject(new Error('Tempo limite de processamento da imagem excedido.')), 3500);
  });

  const compressionPromise = new Promise<string>((resolve) => {
    // Se o arquivo for muito pequeno (ex: SVG ou < 25KB), podemos ler diretamente
    if (file.size < 25 * 1024 && !file.type.includes('image/heic')) {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => resolve(JEWELRY_IMAGE_PRESETS[0].url);
      reader.readAsDataURL(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        try {
          let width = img.width;
          let height = img.height;

          // Redimensionamento proporcional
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

          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(JEWELRY_IMAGE_PRESETS[0].url);
            return;
          }

          // Fundo branco caso a imagem original tenha transparência para JPEG
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          // Converte para JPEG otimizado
          let compressedDataUrl = canvas.toDataURL('image/jpeg', quality);

          // Se ainda for maior que ~90KB, comprime um pouco mais
          if (compressedDataUrl.length > 120000) {
            compressedDataUrl = canvas.toDataURL('image/jpeg', 0.5);
          }

          resolve(compressedDataUrl);
        } catch {
          resolve(JEWELRY_IMAGE_PRESETS[0].url);
        }
      };

      img.onerror = () => {
        resolve(JEWELRY_IMAGE_PRESETS[0].url);
      };

      img.src = event.target?.result as string;
    };

    reader.onerror = () => resolve(JEWELRY_IMAGE_PRESETS[0].url);
    reader.readAsDataURL(file);
  });

  try {
    return await Promise.race([compressionPromise, timeoutPromise]);
  } catch {
    return JEWELRY_IMAGE_PRESETS[0].url;
  }
}
