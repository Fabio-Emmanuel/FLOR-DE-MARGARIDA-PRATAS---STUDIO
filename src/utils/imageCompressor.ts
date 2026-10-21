/**
 * Utilitário de imagens para o sistema Flor de Margarida Pratas.
 * Inclui presets categorizados de alta resolução, compressão no cliente
 * e upload persistente para o disco do servidor via /api/upload-image.
 */

export interface JewelryImagePreset {
  label: string;
  categoria: string;
  url: string;
}

export const JEWELRY_IMAGE_PRESETS: JewelryImagePreset[] = [
  // Anéis
  {
    label: 'Anel Solitário Clássico',
    categoria: 'Anéis',
    url: 'https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=600&q=80',
  },
  {
    label: 'Anel Bali Boho Envelhecido',
    categoria: 'Anéis',
    url: 'https://images.unsplash.com/photo-1603561591411-07134e71a2a9?auto=format&fit=crop&w=600&q=80',
  },
  {
    label: 'Anel Meia Aliança Cravejada',
    categoria: 'Anéis',
    url: 'https://images.unsplash.com/photo-1603561596112-0a132b757442?auto=format&fit=crop&w=600&q=80',
  },
  {
    label: 'Anel Aparador com Zircônias',
    categoria: 'Anéis',
    url: 'https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=600&q=80',
  },

  // Brincos
  {
    label: 'Brinco Argola Articulada Click',
    categoria: 'Brincos',
    url: 'https://images.unsplash.com/photo-1630019852942-f89202989a59?auto=format&fit=crop&w=600&q=80',
  },
  {
    label: 'Brinco Ponto de Luz Zircônia',
    categoria: 'Brincos',
    url: 'https://images.unsplash.com/photo-1535632787350-4e68ef0ac584?auto=format&fit=crop&w=600&q=80',
  },
  {
    label: 'Brinco Ear Cuff Folhas',
    categoria: 'Brincos',
    url: 'https://images.unsplash.com/photo-1635767798638-3e25273a8236?auto=format&fit=crop&w=600&q=80',
  },
  {
    label: 'Brinco Argola Coração Vazado',
    categoria: 'Brincos',
    url: 'https://images.unsplash.com/photo-1596944924616-7b38e7cfac36?auto=format&fit=crop&w=600&q=80',
  },

  // Colares
  {
    label: 'Colar Veneziana Ponto de Luz',
    categoria: 'Colares',
    url: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=600&q=80',
  },
  {
    label: 'Colar Coração com Zircônia',
    categoria: 'Colares',
    url: 'https://images.unsplash.com/photo-1599643477877-530eb83abc8e?auto=format&fit=crop&w=600&q=80',
  },
  {
    label: 'Choker Fita Laminada Italiana',
    categoria: 'Colares',
    url: 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=600&q=80',
  },
  {
    label: 'Colar Elos Cartier Retangulares',
    categoria: 'Colares',
    url: 'https://images.unsplash.com/photo-1611085583191-a3b181a88401?auto=format&fit=crop&w=600&q=80',
  },

  // Pulseiras
  {
    label: 'Pulseira Riviera Cravejada Luxo',
    categoria: 'Pulseiras',
    url: 'https://images.unsplash.com/photo-1611591475883-8a3bc32b35bc?auto=format&fit=crop&w=600&q=80',
  },
  {
    label: 'Pulseira Berloqueira Estilo Pandora',
    categoria: 'Pulseiras',
    url: 'https://images.unsplash.com/photo-1573408301185-9146fe634ad0?auto=format&fit=crop&w=600&q=80',
  },
  {
    label: 'Pulseira Elo Português Grosso',
    categoria: 'Pulseiras',
    url: 'https://images.unsplash.com/photo-1617038260897-41a1f14a8ca0?auto=format&fit=crop&w=600&q=80',
  },

  // Tornozeleiras
  {
    label: 'Tornozeleira Bolinhas Lisas Regulador',
    categoria: 'Tornozeleiras',
    url: 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=600&q=80',
  },
  {
    label: 'Tornozeleira Conchas e Búzios',
    categoria: 'Tornozeleiras',
    url: 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=600&q=80',
  },

  // Pingentes
  {
    label: 'Pingente Flor de Margarida Delicada',
    categoria: 'Pingentes',
    url: 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=600&q=80',
  },
  {
    label: 'Pingente Medalha São Bento Proteção',
    categoria: 'Pingentes',
    url: 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=600&q=80',
  },

  // Conjuntos
  {
    label: 'Conjunto Gotas Zircônia Cristal',
    categoria: 'Conjuntos',
    url: 'https://images.unsplash.com/photo-1506630448388-4e683c67ddb0?auto=format&fit=crop&w=600&q=80',
  },
  {
    label: 'Conjunto Flor de Margarida Completo',
    categoria: 'Conjuntos',
    url: 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=600&q=80',
  },
];

export function getDefaultImageForCategory(categoria: string = ''): string {
  const norm = categoria.trim().toLowerCase();
  const found = JEWELRY_IMAGE_PRESETS.find((p) => p.categoria.toLowerCase() === norm);
  return found ? found.url : JEWELRY_IMAGE_PRESETS[0].url;
}

/**
 * Comprime uma foto no navegador mantendo alta nitidez para exibição de joias
 * sem travar a interface e sem estourar memória.
 */
export async function compressImageFile(
  file: File,
  maxWidth: number = 640,
  maxHeight: number = 640,
  quality: number = 0.75
): Promise<string> {
  const timeoutPromise = new Promise<string>((_, reject) => {
    setTimeout(() => reject(new Error('Tempo limite excedido ao processar imagem.')), 20000);
  });

  const compressionPromise = new Promise<string>((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (event) => {
      const dataUrl = event.target?.result as string;
      if (!dataUrl) {
        reject(new Error('Falha ao ler arquivo.'));
        return;
      }

      // Se for muito pequena (ex: SVG ou < 30KB), resolve direto
      if (file.size < 30 * 1024) {
        resolve(dataUrl);
        return;
      }

      const img = new Image();
      img.onload = () => {
        try {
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

          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, width);
          canvas.height = Math.max(1, height);

          const ctx = canvas.getContext('2d');
          if (!ctx) {
            resolve(dataUrl);
            return;
          }

          // Fundo branco caso haja transparência para salvar em JPEG nítido
          ctx.fillStyle = '#FFFFFF';
          ctx.fillRect(0, 0, canvas.width, canvas.height);
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);

          let compressed = canvas.toDataURL('image/jpeg', quality);
          // Se ainda ficou maior que ~150KB, reduz levemente a qualidade
          if (compressed.length > 200000) {
            compressed = canvas.toDataURL('image/jpeg', 0.6);
          }
          resolve(compressed);
        } catch (err) {
          console.warn('[compressImageFile] Erro em canvas, usando dataURL original:', err);
          resolve(dataUrl);
        }
      };

      img.onerror = () => {
        resolve(dataUrl);
      };

      img.src = dataUrl;
    };

    reader.onerror = (err) => reject(err);
    reader.readAsDataURL(file);
  });

  return Promise.race([compressionPromise, timeoutPromise]);
}

/**
 * Envia uma foto (base64 ou arquivo) para ser salva permanentemente no disco
 * do servidor em /data/uploads/ e retorna a URL permanente /api/uploads/joia_...jpg.
 * Se houver erro de rede, retorna o próprio base64 como fallback seguro.
 */
export async function uploadImageToServer(
  imageSource: File | string,
  suggestedName?: string
): Promise<string> {
  try {
    let base64String: string;
    if (typeof imageSource === 'string') {
      base64String = imageSource;
    } else {
      base64String = await compressImageFile(imageSource);
    }

    // Se já é uma URL remota ou interna, não precisa de re-upload
    if (
      base64String.startsWith('http://') ||
      base64String.startsWith('https://') ||
      base64String.startsWith('/api/uploads/') ||
      base64String.startsWith('/uploads/')
    ) {
      return base64String;
    }

    const res = await fetch('/api/upload-image', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        image: base64String,
        filename: suggestedName || 'joia',
      }),
    });

    if (res.ok) {
      const data = await res.json();
      if (data && data.success && data.url) {
        return data.url;
      }
    }
    return base64String;
  } catch (err) {
    console.warn('[uploadImageToServer] Fallback para imagem local:', err);
    return typeof imageSource === 'string' ? imageSource : await compressImageFile(imageSource);
  }
}
