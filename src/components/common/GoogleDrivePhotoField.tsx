import React, { useState, useEffect } from 'react';
import {
  Camera,
  Upload,
  Sparkles,
  CheckCircle,
  ExternalLink,
  Loader2,
  Cloud,
  X,
  AlertCircle,
  Image as ImageIcon,
} from 'lucide-react';
import {
  isGoogleDriveConnected,
  getDriveUser,
  connectGoogleDrive,
  disconnectGoogleDrive,
  subscribeGoogleDriveAuth,
  uploadPhotoToGoogleDrive,
  DEFAULT_DRIVE_FOLDER_ID,
  DEFAULT_DRIVE_FOLDER_URL,
} from '../../services/googleDriveService';
import { uploadImageToServer, compressImageFile } from '../../utils/imageCompressor';

interface GoogleDrivePhotoFieldProps {
  value: string;
  onChange: (url: string) => void;
  pieceNameHint?: string;
  targetFolderId?: string;
  label?: string;
  onOpenGallery?: () => void;
}

export const GoogleDrivePhotoField: React.FC<GoogleDrivePhotoFieldProps> = ({
  value,
  onChange,
  pieceNameHint = 'joia',
  targetFolderId = DEFAULT_DRIVE_FOLDER_ID,
  label = 'Foto Principal da Joia',
  onOpenGallery,
}) => {
  const [driveConnected, setDriveConnected] = useState<boolean>(() => isGoogleDriveConnected());
  const [driveUser, setDriveUser] = useState<any>(() => getDriveUser());
  const [isConnecting, setIsConnecting] = useState(false);
  const [isUploading, setIsUploading] = useState(false);
  const [uploadProgressText, setUploadProgressText] = useState<string>('');
  const [successFeedback, setSuccessFeedback] = useState<{ message: string; driveLink?: string } | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [saveToDriveEnabled, setSaveToDriveEnabled] = useState(true);

  // Monitora alterações no estado da conexão Google Drive
  useEffect(() => {
    const unsubscribe = subscribeGoogleDriveAuth((user, isConnected) => {
      setDriveConnected(isConnected);
      setDriveUser(user);
    });
    return unsubscribe;
  }, []);

  const handleConnectDrive = async () => {
    setIsConnecting(true);
    setErrorMessage(null);
    try {
      const res = await connectGoogleDrive();
      setDriveConnected(true);
      setDriveUser(res.user);
      setSuccessFeedback({
        message: `✓ Conectado como ${res.user.displayName || res.user.email}! Fotos serão salvas no Google Drive.`,
      });
      setTimeout(() => setSuccessFeedback(null), 5000);
    } catch (err: any) {
      console.error('Falha ao conectar Google Drive:', err);
      setErrorMessage(err?.message || 'Não foi possível conectar com o Google Drive.');
    } finally {
      setIsConnecting(false);
    }
  };

  const processAndUploadFile = async (file: File) => {
    setIsUploading(true);
    setErrorMessage(null);
    setSuccessFeedback(null);

    try {
      let finalUrl = '';
      let driveLink = '';

      // Se o usuário deseja salvar no Google Drive
      if (saveToDriveEnabled) {
        // Se ainda não estiver conectado, solicita conexão rápida
        if (!driveConnected) {
          setUploadProgressText('Conectando ao Google Drive...');
          try {
            await connectGoogleDrive();
          } catch (connErr: any) {
            console.warn('Conexão Google Drive cancelada ou falhou, salvando no servidor local:', connErr);
          }
        }

        // Se estiver conectado (ou conectou agora)
        if (isGoogleDriveConnected()) {
          setUploadProgressText('Enviando foto para a sua pasta do Google Drive...');
          const driveResult = await uploadPhotoToGoogleDrive(file, pieceNameHint, targetFolderId);
          finalUrl = driveResult.url;
          driveLink = driveResult.webViewLink || '';

          setSuccessFeedback({
            message: 'Foto salva com sucesso na pasta Flor de Margarida no Google Drive!',
            driveLink,
          });

          // Backup redundante no servidor em segundo plano para garantia total
          uploadImageToServer(file, pieceNameHint).catch((err) =>
            console.warn('Backup redundante local falhou silenciosamente:', err)
          );
        } else {
          // Fallback para o servidor local
          setUploadProgressText('Salvando foto no servidor...');
          finalUrl = await uploadImageToServer(file, pieceNameHint);
          setSuccessFeedback({
            message: 'Foto salva no servidor local (Conecte o Google Drive para envio direto à nuvem).',
          });
        }
      } else {
        // Envio padrão para o servidor
        setUploadProgressText('Otimizando e salvando foto...');
        finalUrl = await uploadImageToServer(file, pieceNameHint);
        setSuccessFeedback({ message: 'Foto salva com sucesso!' });
      }

      if (finalUrl) {
        onChange(finalUrl);
      }
    } catch (err: any) {
      console.error('Erro no upload da foto:', err);
      // Tentativa de fallback de compressão local
      try {
        setUploadProgressText('Usando foto otimizada local...');
        const localCompressed = await compressImageFile(file);
        onChange(localCompressed);
        setErrorMessage(
          `Aviso: O Google Drive retornou um erro (${err?.message || 'verifique permissões'}), mas sua foto foi preservada no cadastro!`
        );
      } catch {
        setErrorMessage('Não foi possível processar a imagem. Tente novamente.');
      }
    } finally {
      setIsUploading(false);
      setUploadProgressText('');
    }
  };

  const handleFileInputChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processAndUploadFile(file);
    }
    e.target.value = '';
  };

  const isGoogleDriveImage = value && (value.includes('googleusercontent.com') || value.includes('drive.google.com'));

  return (
    <div className="space-y-2.5">
      {/* Cabeçalho do campo */}
      <div className="flex items-center justify-between">
        <label className="block text-xs font-semibold text-stone-700">
          {label}
        </label>
        {isUploading && (
          <span className="text-xs text-amber-700 flex items-center gap-1.5 font-medium animate-pulse">
            <Loader2 className="w-3.5 h-3.5 animate-spin text-amber-600" />
            {uploadProgressText || 'Enviando foto...'}
          </span>
        )}
      </div>

      {/* Caixa de Ações de Foto: Tirar Foto vs Anexar */}
      <div className="p-3 bg-stone-50 rounded-2xl border border-stone-200/90 space-y-2.5">
        <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
          {/* Botão 1: Tirar Foto com a Câmera */}
          <label className="p-2.5 bg-stone-900 hover:bg-stone-800 active:scale-98 text-white rounded-xl cursor-pointer flex items-center justify-center gap-2 transition-all shadow-xs text-xs font-bold text-center">
            <Camera className="w-4 h-4 text-amber-300 shrink-0" />
            <span>Tirar Foto</span>
            <input
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              disabled={isUploading}
              onChange={handleFileInputChange}
            />
          </label>

          {/* Botão 2: Anexar Arquivo / Galeria do Aparelho */}
          <label className="p-2.5 bg-white hover:bg-stone-100 active:scale-98 text-stone-800 border border-stone-300 rounded-xl cursor-pointer flex items-center justify-center gap-2 transition-all shadow-2xs text-xs font-bold text-center">
            <Upload className="w-4 h-4 text-stone-600 shrink-0" />
            <span>Anexar Foto</span>
            <input
              type="file"
              accept="image/*"
              className="hidden"
              disabled={isUploading}
              onChange={handleFileInputChange}
            />
          </label>

          {/* Botão 3: Galeria de Joias Oficial */}
          {onOpenGallery && (
            <button
              type="button"
              onClick={onOpenGallery}
              className="col-span-2 sm:col-span-1 p-2.5 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
            >
              <Sparkles className="w-4 h-4 text-amber-700 shrink-0" />
              <span>Galeria Joias</span>
            </button>
          )}
        </div>

        {/* Barra de Integração com o Google Drive */}
        <div className="pt-2 border-t border-stone-200/70 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 flex-wrap">
            {driveConnected ? (
              <div className="flex items-center gap-1.5 text-emerald-800 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-lg font-medium text-[11px]">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                <span>Google Drive Conectado</span>
                {driveUser?.email && (
                  <span className="text-emerald-600 truncate max-w-[130px] sm:max-w-[180px]">
                    ({driveUser.email})
                  </span>
                )}
              </div>
            ) : (
              <button
                type="button"
                onClick={handleConnectDrive}
                disabled={isConnecting || isUploading}
                className="flex items-center gap-1.5 px-2.5 py-1 bg-white hover:bg-stone-100 border border-stone-300 text-stone-800 rounded-lg font-semibold text-[11px] shadow-2xs transition-colors cursor-pointer disabled:opacity-50"
              >
                {isConnecting ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-stone-600" />
                ) : (
                  <Cloud className="w-3.5 h-3.5 text-indigo-600" />
                )}
                <span>Conectar Google Drive</span>
              </button>
            )}

            <label className="flex items-center gap-1.5 text-stone-600 cursor-pointer select-none text-[11px]">
              <input
                type="checkbox"
                checked={saveToDriveEnabled}
                onChange={(e) => setSaveToDriveEnabled(e.target.checked)}
                className="w-3.5 h-3.5 rounded border-stone-300 text-stone-900 focus:ring-0 cursor-pointer"
              />
              <span>Salvar no Google Drive</span>
            </label>
          </div>

          <a
            href={DEFAULT_DRIVE_FOLDER_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 underline decoration-indigo-300 hover:decoration-indigo-600 shrink-0"
            title="Abrir pasta no Google Drive em nova aba"
          >
            <span>Abrir Pasta do Drive</span>
            <ExternalLink className="w-3 h-3" />
          </a>
        </div>

        {/* Feedback de Sucesso */}
        {successFeedback && (
          <div className="p-2.5 bg-emerald-50 border border-emerald-200 text-emerald-900 rounded-xl text-xs flex items-center justify-between gap-2 animate-in fade-in">
            <div className="flex items-center gap-1.5 font-medium">
              <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
              <span>{successFeedback.message}</span>
            </div>
            {successFeedback.driveLink && (
              <a
                href={successFeedback.driveLink}
                target="_blank"
                rel="noopener noreferrer"
                className="text-xs font-bold text-emerald-800 underline flex items-center gap-1 shrink-0"
              >
                Ver no Drive <ExternalLink className="w-3 h-3" />
              </a>
            )}
          </div>
        )}

        {/* Feedback de Erro */}
        {errorMessage && (
          <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-800 rounded-xl text-xs flex items-center justify-between gap-2 animate-in fade-in">
            <div className="flex items-center gap-1.5 font-medium">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span>{errorMessage}</span>
            </div>
            <button
              type="button"
              onClick={() => setErrorMessage(null)}
              className="text-rose-500 hover:text-rose-800"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Input manual de URL ou visualização */}
        <div className="flex gap-2 items-center pt-1">
          <input
            type="text"
            placeholder="Link da foto (ou tire uma foto pelos botões acima)"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            className="flex-1 text-xs sm:text-sm p-2 rounded-xl border border-stone-300 text-stone-900 bg-white"
          />
          {value && (
            <button
              type="button"
              onClick={() => onChange('')}
              className="px-2.5 py-2 text-stone-400 hover:text-rose-600 rounded-xl text-xs font-semibold cursor-pointer"
              title="Limpar foto"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>

      {/* Miniatura de Prévia da Imagem Selecionada */}
      {value && (
        <div className="flex items-center gap-3 p-2.5 bg-stone-100 rounded-xl border border-stone-200">
          <div className="w-14 h-14 rounded-lg overflow-hidden bg-white border border-stone-200 shrink-0 relative">
            <img
              src={value}
              alt="Prévia da joia"
              className="w-full h-full object-cover"
              onError={(e) => {
                // Se a imagem falhar ao carregar, exibe placeholder discreto
                (e.target as HTMLElement).style.display = 'none';
              }}
            />
          </div>
          <div className="flex-1 min-w-0 text-xs">
            <div className="font-semibold text-stone-900 flex items-center gap-1.5">
              <span>Imagem pronta para a peça</span>
              {isGoogleDriveImage && (
                <span className="text-[10px] px-1.5 py-0.5 bg-indigo-50 border border-indigo-200 text-indigo-700 font-bold rounded-md">
                  Google Drive ✓
                </span>
              )}
            </div>
            <p className="text-[11px] text-stone-500 truncate mt-0.5">{value}</p>
          </div>
          {isGoogleDriveImage && (
            <a
              href={value}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1.5 text-stone-500 hover:text-indigo-600 rounded-lg hover:bg-stone-200 transition-colors"
              title="Abrir imagem em alta resolução"
            >
              <ExternalLink className="w-4 h-4" />
            </a>
          )}
        </div>
      )}
    </div>
  );
};
