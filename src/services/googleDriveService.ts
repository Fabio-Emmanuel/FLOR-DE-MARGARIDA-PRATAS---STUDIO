import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  signInWithPopup,
  GoogleAuthProvider,
  onAuthStateChanged,
  signOut,
  User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';
import { compressImageFile } from '../utils/imageCompressor';

// Inicialização segura do Firebase App
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);

// Configuração do Google Auth Provider com escopo para Google Drive
const provider = new GoogleAuthProvider();
provider.addScope('https://www.googleapis.com/auth/drive.file');

// Constantes padrão da pasta configurada pelo usuário
export const DEFAULT_DRIVE_FOLDER_ID = '1FoZ4NdcjJEQKmJBQ6GG0-i9fH2AO-ZfO';
export const DEFAULT_DRIVE_FOLDER_URL =
  'https://drive.google.com/drive/folders/1FoZ4NdcjJEQKmJBQ6GG0-i9fH2AO-ZfO?usp=drive_link';

// Cache do token em memória (NUNCA em localStorage/sessionStorage, conforme diretrizes de segurança)
let cachedAccessToken: string | null = null;
let cachedDriveUser: User | null = null;
let isSigningIn = false;

// Subscrições para reatividade na UI
type AuthListener = (user: User | null, isConnected: boolean) => void;
const listeners = new Set<AuthListener>();

function notifyListeners() {
  const isConnected = !!cachedAccessToken && !!cachedDriveUser;
  listeners.forEach((listener) => {
    try {
      listener(cachedDriveUser, isConnected);
    } catch (err) {
      console.warn('Erro ao notificar listener do Google Drive:', err);
    }
  });
}

/**
 * Inicializa o observador de autenticação do Google Drive.
 * Se o usuário já estiver autenticado no Firebase, verifica a sessão.
 */
export function initGoogleDriveAuth(
  onAuthSuccess?: (user: User, token: string) => void,
  onAuthFailure?: () => void
) {
  return onAuthStateChanged(auth, async (user: User | null) => {
    if (user) {
      cachedDriveUser = user;
      if (cachedAccessToken) {
        if (onAuthSuccess) onAuthSuccess(user, cachedAccessToken);
        notifyListeners();
      } else if (!isSigningIn) {
        // Tenta obter novo token se o usuário já tem conta logada
        notifyListeners();
        if (onAuthFailure) onAuthFailure();
      }
    } else {
      cachedDriveUser = null;
      cachedAccessToken = null;
      notifyListeners();
      if (onAuthFailure) onAuthFailure();
    }
  });
}

/**
 * Inscreve um componente para receber atualizações do estado da conexão com o Google Drive
 */
export function subscribeGoogleDriveAuth(listener: AuthListener): () => void {
  listeners.add(listener);
  listener(cachedDriveUser, !!cachedAccessToken && !!cachedDriveUser);
  return () => {
    listeners.delete(listener);
  };
}

/**
 * Realiza o login interativo com o Google solicitando permissão para salvar arquivos no Google Drive
 */
export async function connectGoogleDrive(): Promise<{ user: User; accessToken: string }> {
  try {
    isSigningIn = true;
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);

    if (!credential?.accessToken) {
      throw new Error('Não foi possível obter o token de acesso do Google Drive.');
    }

    cachedAccessToken = credential.accessToken;
    cachedDriveUser = result.user;
    notifyListeners();

    return { user: result.user, accessToken: cachedAccessToken };
  } catch (error: any) {
    console.error('Erro ao conectar Google Drive:', error);
    throw error;
  } finally {
    isSigningIn = false;
  }
}

/**
 * Desconecta a conta do Google Drive e limpa o token da memória
 */
export async function disconnectGoogleDrive(): Promise<void> {
  await signOut(auth);
  cachedAccessToken = null;
  cachedDriveUser = null;
  notifyListeners();
}

/**
 * Retorna se o app está atualmente conectado e pronto para enviar fotos ao Google Drive
 */
export function isGoogleDriveConnected(): boolean {
  return !!cachedAccessToken;
}

/**
 * Retorna o usuário Google conectado atualmente
 */
export function getDriveUser(): User | null {
  return cachedDriveUser;
}

/**
 * Retorna o access token em memória
 */
export async function getDriveAccessToken(): Promise<string | null> {
  return cachedAccessToken;
}

/**
 * Helper para extrair o ID da pasta de uma URL do Google Drive
 */
export function extractFolderIdFromUrl(urlOrId: string): string {
  if (!urlOrId) return DEFAULT_DRIVE_FOLDER_ID;
  const clean = urlOrId.trim();

  // Se já for apenas o ID (ex: 1FoZ4NdcjJEQKmJBQ6GG0-i9fH2AO-ZfO)
  if (/^[a-zA-Z0-9_-]{25,}$/.test(clean)) {
    return clean;
  }

  // Tenta extrair de URLs no formato /folders/ID ou ?id=ID
  const folderMatch = clean.match(/\/folders\/([a-zA-Z0-9_-]+)/);
  if (folderMatch && folderMatch[1]) {
    return folderMatch[1];
  }

  const idMatch = clean.match(/[?&]id=([a-zA-Z0-9_-]+)/);
  if (idMatch && idMatch[1]) {
    return idMatch[1];
  }

  return clean || DEFAULT_DRIVE_FOLDER_ID;
}

/**
 * Converte dataURL base64 ou File em Blob para upload binário multipart
 */
async function getBlobFromImageSource(imageSource: File | Blob | string): Promise<{ blob: Blob; mimeType: string }> {
  if (imageSource instanceof Blob) {
    return { blob: imageSource, mimeType: imageSource.type || 'image/jpeg' };
  }

  if (typeof imageSource === 'string') {
    if (imageSource.startsWith('data:image/')) {
      const match = imageSource.match(/^data:(image\/[a-zA-Z0-9+]+);base64,(.+)$/);
      if (match) {
        const mimeType = match[1];
        const byteCharacters = atob(match[2]);
        const byteNumbers = new Array(byteCharacters.length);
        for (let i = 0; i < byteCharacters.length; i++) {
          byteNumbers[i] = byteCharacters.charCodeAt(i);
        }
        const byteArray = new Uint8Array(byteNumbers);
        return { blob: new Blob([byteArray], { type: mimeType }), mimeType };
      }
    }

    // Se for URL remota comum, faz fetch como blob
    const res = await fetch(imageSource);
    const blob = await res.blob();
    return { blob, mimeType: blob.type || 'image/jpeg' };
  }

  // Se for File, comprime antes para otimizar tamanho e tráfego
  const compressedBase64 = await compressImageFile(imageSource);
  return getBlobFromImageSource(compressedBase64);
}

export interface DriveUploadResult {
  success: boolean;
  url: string; // URL direta utilizável em <img>
  driveFileId?: string;
  webViewLink?: string;
  folderId?: string;
  message?: string;
}

/**
 * Envia uma foto (tirada com a câmera ou anexada) diretamente para a pasta especificada no Google Drive.
 * 
 * @param imageSource Arquivo File, Blob ou string dataURL da imagem capturada
 * @param pieceName Nome ou código da joia para identificação do arquivo
 * @param targetFolderId ID da pasta no Google Drive (padrão: 1FoZ4NdcjJEQKmJBQ6GG0-i9fH2AO-ZfO)
 */
export async function uploadPhotoToGoogleDrive(
  imageSource: File | Blob | string,
  pieceName: string = 'joia',
  targetFolderId: string = DEFAULT_DRIVE_FOLDER_ID
): Promise<DriveUploadResult> {
  // 1. Verifica token de acesso
  let token = cachedAccessToken;
  if (!token) {
    // Tenta conectar se ainda não estiver
    const authResult = await connectGoogleDrive();
    token = authResult.accessToken;
  }

  if (!token) {
    throw new Error('Acesso ao Google Drive não autorizado. Por favor, conecte sua conta Google.');
  }

  // 2. Prepara o Blob da imagem
  const { blob, mimeType } = await getBlobFromImageSource(imageSource);

  // 3. Formata o nome do arquivo no Google Drive
  const dateStr = new Date().toISOString().replace(/[:.]/g, '-');
  const safeName = pieceName.replace(/[^a-zA-Z0-9_\u00C0-\u017F\s-]/g, '').trim().replace(/\s+/g, '_');
  const ext = mimeType.includes('png') ? 'png' : 'jpg';
  const fileName = `Flor_de_Margarida_${safeName || 'peca'}_${dateStr}.${ext}`;

  const folderId = extractFolderIdFromUrl(targetFolderId);

  // 4. Monta o corpo multipart/related para a API v3 do Google Drive
  const metadata: any = {
    name: fileName,
    mimeType: mimeType,
    description: `Foto de joia em prata cadastrada no Flor de Margarida Pratas - ${new Date().toLocaleDateString('pt-BR')}`,
  };

  if (folderId) {
    metadata.parents = [folderId];
  }

  const buildMultipartBody = (metaObj: any) => {
    const boundary = '-------fmp_drive_upload_boundary_' + Date.now();
    const delimiter = `\r\n--${boundary}\r\n`;
    const closeDelimiter = `\r\n--${boundary}--`;
    const body = new Blob(
      [
        delimiter,
        'Content-Type: application/json; charset=UTF-8\r\n\r\n',
        JSON.stringify(metaObj),
        delimiter,
        `Content-Type: ${mimeType}\r\n\r\n`,
        blob,
        closeDelimiter,
      ],
      { type: `multipart/related; boundary=${boundary}` }
    );
    return body;
  };

  // 5. Faz a requisição de upload para o Google Drive (com suporte a pastas compartilhadas)
  let uploadResponse = await fetch(
    'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,webViewLink,webContentLink,thumbnailLink',
    {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
      },
      body: buildMultipartBody(metadata),
    }
  );

  // Caso a conta secundária não tenha permissão de Editor na pasta compartilhada (403/404),
  // faz fallback automático salvando no Google Drive da própria conta conectada para não perder a foto
  let savedInRootFallback = false;
  if (!uploadResponse.ok && (uploadResponse.status === 403 || uploadResponse.status === 404) && metadata.parents) {
    console.warn(
      '[Google Drive] Pasta compartilhada inacessível para esta conta (status ' +
        uploadResponse.status +
        '). Salvando no Google Drive principal da conta conectada...'
    );
    const rootMetadata = { ...metadata };
    delete rootMetadata.parents;
    uploadResponse = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name,webViewLink,webContentLink,thumbnailLink',
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: buildMultipartBody(rootMetadata),
      }
    );
    savedInRootFallback = true;
  }

  if (!uploadResponse.ok) {
    const errorBody = await uploadResponse.text();
    console.error('[Google Drive] Erro no upload:', uploadResponse.status, errorBody);

    // Se o token expirou (401), limpa o cache e solicita reconexão
    if (uploadResponse.status === 401) {
      cachedAccessToken = null;
      notifyListeners();
      throw new Error('Sua sessão do Google Drive expirou. Por favor, conecte-se novamente.');
    }

    throw new Error(`Falha no upload para o Google Drive (HTTP ${uploadResponse.status}): ${errorBody}`);
  }

  const fileData = await uploadResponse.json();
  const fileId = fileData.id;

  // 6. Define permissão pública de leitura para que a foto apareça nos dois celulares e em qualquer conta
  try {
    await fetch(`https://www.googleapis.com/drive/v3/files/${fileId}/permissions?supportsAllDrives=true`, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        role: 'reader',
        type: 'anyone',
      }),
    });
  } catch (permErr) {
    console.warn('[Google Drive] Aviso ao definir permissão pública do arquivo:', permErr);
  }

  // 7. Retorna URL de exibição de alta performance
  // https://lh3.googleusercontent.com/d/FILE_ID é o CDN direto oficial do Google Drive para fotos
  const directImageUrl = `https://lh3.googleusercontent.com/d/${fileId}`;

  return {
    success: true,
    url: directImageUrl,
    driveFileId: fileId,
    webViewLink: fileData.webViewLink || `https://drive.google.com/file/d/${fileId}/view`,
    folderId,
    message: savedInRootFallback
      ? 'Foto salva no Google Drive da conta conectada (compartilhe a pasta principal como Editor para salvar direto nela)!'
      : 'Foto enviada com sucesso para a pasta do Google Drive!',
  };
}

export const CLOUD_DB_BACKUP_FILENAME = 'flordemargarida_database_cloud.json';
let cachedBackupFileId: string | null = null;

/**
 * Salva/atualiza automaticamente uma cópia completa do banco de dados (peças, clientes, vendas, reservas)
 * na pasta do Google Drive para garantir persistência permanente mesmo se o servidor reiniciar.
 */
export async function saveDatabaseBackupToGoogleDrive(
  databasePayload: any,
  targetFolderId: string = DEFAULT_DRIVE_FOLDER_ID
): Promise<{ success: boolean; fileId?: string }> {
  const token = cachedAccessToken;
  if (!token) {
    return { success: false };
  }

  try {
    const folderId = extractFolderIdFromUrl(targetFolderId);
    const jsonString = JSON.stringify(databasePayload, null, 2);
    const jsonBlob = new Blob([jsonString], { type: 'application/json' });

    // 1. Verifica se o arquivo de backup já existe no Google Drive
    if (!cachedBackupFileId) {
      const searchUrl = `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(
        `name = '${CLOUD_DB_BACKUP_FILENAME}' and trashed = false`
      )}&fields=files(id,name)&supportsAllDrives=true&includeItemsFromAllDrives=true`;
      const searchRes = await fetch(searchUrl, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (searchRes.ok) {
        const searchData = await searchRes.json();
        if (Array.isArray(searchData.files) && searchData.files.length > 0) {
          cachedBackupFileId = searchData.files[0].id;
        }
      }
    }

    // 2. Se já existe, atualiza o conteúdo via PATCH
    if (cachedBackupFileId) {
      const patchRes = await fetch(
        `https://www.googleapis.com/upload/drive/v3/files/${cachedBackupFileId}?uploadType=media&supportsAllDrives=true`,
        {
          method: 'PATCH',
          headers: {
            Authorization: `Bearer ${token}`,
            'Content-Type': 'application/json; charset=UTF-8',
          },
          body: jsonBlob,
        }
      );
      if (patchRes.ok) {
        return { success: true, fileId: cachedBackupFileId };
      } else {
        cachedBackupFileId = null;
      }
    }

    // 3. Caso contrário, cria um novo arquivo de backup na pasta
    const buildMultipart = (meta: any) => {
      const boundary = '-------fmp_db_backup_boundary_' + Date.now();
      const delimiter = `\r\n--${boundary}\r\n`;
      const closeDelimiter = `\r\n--${boundary}--`;
      return new Blob(
        [
          delimiter,
          'Content-Type: application/json; charset=UTF-8\r\n\r\n',
          JSON.stringify(meta),
          delimiter,
          'Content-Type: application/json; charset=UTF-8\r\n\r\n',
          jsonBlob,
          closeDelimiter,
        ],
        { type: `multipart/related; boundary=${boundary}` }
      );
    };

    const metadata: any = {
      name: CLOUD_DB_BACKUP_FILENAME,
      mimeType: 'application/json',
      description: 'Backup automático em nuvem do sistema Flor de Margarida Pratas',
      parents: folderId ? [folderId] : undefined,
    };

    let createRes = await fetch(
      'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name',
      {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}` },
        body: buildMultipart(metadata),
      }
    );

    if (!createRes.ok && (createRes.status === 403 || createRes.status === 404) && metadata.parents) {
      const rootMeta = { ...metadata };
      delete rootMeta.parents;
      createRes = await fetch(
        'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&supportsAllDrives=true&fields=id,name',
        {
          method: 'POST',
          headers: { Authorization: `Bearer ${token}` },
          body: buildMultipart(rootMeta),
        }
      );
    }

    if (createRes.ok) {
      const created = await createRes.json();
      cachedBackupFileId = created.id;
      try {
        await fetch(
          `https://www.googleapis.com/drive/v3/files/${created.id}/permissions?supportsAllDrives=true`,
          {
            method: 'POST',
            headers: {
              Authorization: `Bearer ${token}`,
              'Content-Type': 'application/json',
            },
            body: JSON.stringify({ role: 'reader', type: 'anyone' }),
          }
        );
      } catch {}
      return { success: true, fileId: created.id };
    }
  } catch (err) {
    console.warn('[Google Drive Backup] Aviso ao salvar backup em nuvem:', err);
  }
  return { success: false };
}

export interface DriveDiscoveredPhoto {
  id: string;
  name: string;
  directUrl: string;
  createdTime?: string;
  description?: string;
}

/**
 * Busca no Google Drive da conta conectada todos os backups e fotos de joias enviadas pelo app
 */
export async function recoverFromGoogleDrive(
  connectIfNeeded: boolean = false
): Promise<{
  success: boolean;
  backupDatabase?: any;
  photos: DriveDiscoveredPhoto[];
  message?: string;
}> {
  let token = cachedAccessToken;
  if (!token && connectIfNeeded) {
    try {
      const authRes = await connectGoogleDrive();
      token = authRes.accessToken;
    } catch (err: any) {
      return {
        success: false,
        photos: [],
        message: err?.message || 'Não foi possível conectar ao Google Drive.',
      };
    }
  }

  if (!token) {
    return {
      success: false,
      photos: [],
      message: 'Google Drive não está conectado nesta sessão.',
    };
  }

  try {
    const listUrl =
      'https://www.googleapis.com/drive/v3/files?pageSize=200&q=trashed=false&fields=files(id,name,mimeType,createdTime,description,webViewLink)&supportsAllDrives=true&includeItemsFromAllDrives=true&orderBy=createdTime desc';
    const res = await fetch(listUrl, {
      headers: { Authorization: `Bearer ${token}` },
    });

    if (!res.ok) {
      if (res.status === 401) {
        cachedAccessToken = null;
        notifyListeners();
      }
      return {
        success: false,
        photos: [],
        message: `Erro ao consultar arquivos no Google Drive (HTTP ${res.status}).`,
      };
    }

    const data = await res.json();
    const files: any[] = Array.isArray(data.files) ? data.files : [];

    let backupDatabase: any = null;
    const backupFile = files.find((f) => f.name === CLOUD_DB_BACKUP_FILENAME);
    if (backupFile) {
      cachedBackupFileId = backupFile.id;
      try {
        const dlRes = await fetch(
          `https://www.googleapis.com/drive/v3/files/${backupFile.id}?alt=media&supportsAllDrives=true`,
          {
            headers: { Authorization: `Bearer ${token}` },
          }
        );
        if (dlRes.ok) {
          backupDatabase = await dlRes.json();
        }
      } catch (e) {
        console.warn('Erro ao baixar backup JSON do Google Drive:', e);
      }
    }

    const photos: DriveDiscoveredPhoto[] = files
      .filter(
        (f) =>
          f.id &&
          f.name !== CLOUD_DB_BACKUP_FILENAME &&
          ((f.mimeType && f.mimeType.startsWith('image/')) ||
            /\.(jpg|jpeg|png|webp)$/i.test(f.name || ''))
      )
      .map((f) => ({
        id: f.id,
        name: f.name,
        directUrl: `https://lh3.googleusercontent.com/d/${f.id}`,
        createdTime: f.createdTime,
        description: f.description,
      }));

    return {
      success: true,
      backupDatabase,
      photos,
      message: `Encontradas ${photos.length} foto(s) no Google Drive${
        backupDatabase ? ' e 1 arquivo de backup completo' : ''
      }.`,
    };
  } catch (err: any) {
    console.warn('Erro ao recuperar dados do Google Drive:', err);
    return {
      success: false,
      photos: [],
      message: err?.message || 'Erro ao buscar dados no Google Drive.',
    };
  }
}

