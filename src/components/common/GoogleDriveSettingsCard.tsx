import React, { useState, useEffect } from 'react';
import {
  Cloud,
  CheckCircle,
  ExternalLink,
  Loader2,
  Folder,
  RefreshCw,
  LogOut,
  AlertCircle,
  Camera,
  Upload,
} from 'lucide-react';
import {
  isGoogleDriveConnected,
  getDriveUser,
  connectGoogleDrive,
  disconnectGoogleDrive,
  subscribeGoogleDriveAuth,
  DEFAULT_DRIVE_FOLDER_ID,
  DEFAULT_DRIVE_FOLDER_URL,
} from '../../services/googleDriveService';
import { useApp } from '../../context/AppContext';

export const GoogleDriveSettingsCard: React.FC = () => {
  const { storeSettings, updateStoreSettings } = useApp();
  const [driveConnected, setDriveConnected] = useState<boolean>(() => isGoogleDriveConnected());
  const [driveUser, setDriveUser] = useState<any>(() => getDriveUser());
  const [isConnecting, setIsConnecting] = useState(false);
  const [isDisconnecting, setIsDisconnecting] = useState(false);
  const [feedback, setFeedback] = useState<{ message: string; isError?: boolean } | null>(null);

  const driveSettings = storeSettings.googleDriveSettings || {
    enabled: true,
    folderId: DEFAULT_DRIVE_FOLDER_ID,
    folderUrl: DEFAULT_DRIVE_FOLDER_URL,
    autoUploadPhotos: true,
    fallbackToServer: true,
  };

  const [folderUrl, setFolderUrl] = useState(driveSettings.folderUrl || DEFAULT_DRIVE_FOLDER_URL);

  useEffect(() => {
    const unsubscribe = subscribeGoogleDriveAuth((user, isConnected) => {
      setDriveConnected(isConnected);
      setDriveUser(user);
    });
    return unsubscribe;
  }, []);

  const handleConnect = async () => {
    setIsConnecting(true);
    setFeedback(null);
    try {
      const res = await connectGoogleDrive();
      setFeedback({
        message: `✓ Conta Google conectada com sucesso (${res.user.displayName || res.user.email})! Suas fotos serão salvas no Google Drive.`,
      });
      setTimeout(() => setFeedback(null), 6000);
    } catch (err: any) {
      setFeedback({
        message: `Erro ao conectar: ${err?.message || 'Tente novamente.'}`,
        isError: true,
      });
    } finally {
      setIsConnecting(false);
    }
  };

  const handleDisconnect = async () => {
    setIsDisconnecting(true);
    setFeedback(null);
    try {
      await disconnectGoogleDrive();
      setFeedback({ message: 'Conta do Google Drive desconectada.' });
      setTimeout(() => setFeedback(null), 4000);
    } catch (err: any) {
      setFeedback({ message: 'Erro ao desconectar.', isError: true });
    } finally {
      setIsDisconnecting(false);
    }
  };

  const handleSaveSettings = () => {
    updateStoreSettings({
      googleDriveSettings: {
        ...driveSettings,
        folderUrl: folderUrl.trim() || DEFAULT_DRIVE_FOLDER_URL,
      },
    });
    setFeedback({ message: '✓ Configurações da pasta do Google Drive salvas com sucesso!' });
    setTimeout(() => setFeedback(null), 4000);
  };

  return (
    <div className="bg-white rounded-2xl border border-stone-200/80 shadow-2xs p-5 sm:p-6 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-100">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center text-indigo-600 shrink-0">
            <Cloud className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-bold text-stone-900 flex items-center gap-2">
              <span>Google Drive para Fotos das Joias</span>
              {driveConnected ? (
                <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 text-[10px] font-bold rounded-full">
                  Ativo & Conectado
                </span>
              ) : (
                <span className="px-2 py-0.5 bg-stone-100 text-stone-600 text-[10px] font-medium rounded-full">
                  Aguardando Conexão
                </span>
              )}
            </h3>
            <p className="text-xs text-stone-500">
              Salva automaticamente todas as fotos tiradas pela câmera e anexadas direto na sua pasta do Google Drive.
            </p>
          </div>
        </div>

        <div>
          {driveConnected ? (
            <button
              type="button"
              onClick={handleDisconnect}
              disabled={isDisconnecting}
              className="px-3 py-1.5 bg-stone-100 hover:bg-stone-200 text-stone-700 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
            >
              <LogOut className="w-3.5 h-3.5" />
              <span>Desconectar Conta</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleConnect}
              disabled={isConnecting}
              className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-bold flex items-center gap-2 shadow-xs transition-colors cursor-pointer disabled:opacity-50"
            >
              {isConnecting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-white" />
              ) : (
                <Cloud className="w-3.5 h-3.5 text-indigo-300" />
              )}
              <span>Conectar com Google Drive</span>
            </button>
          )}
        </div>
      </div>

      {feedback && (
        <div
          className={`p-3 rounded-xl border text-xs flex items-center gap-2 font-medium ${
            feedback.isError
              ? 'bg-rose-50 border-rose-200 text-rose-800'
              : 'bg-emerald-50 border-emerald-200 text-emerald-800'
          }`}
        >
          {feedback.isError ? (
            <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
          ) : (
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
          )}
          <span>{feedback.message}</span>
        </div>
      )}

      {/* Conta Conectada */}
      {driveConnected && driveUser && (
        <div className="p-3.5 bg-emerald-50/60 rounded-xl border border-emerald-200/80 flex items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 min-w-0">
            {driveUser.photoURL ? (
              <img
                src={driveUser.photoURL}
                alt={driveUser.displayName || 'Google'}
                className="w-8 h-8 rounded-full border border-emerald-300 shrink-0"
              />
            ) : (
              <div className="w-8 h-8 rounded-full bg-emerald-200 text-emerald-800 font-bold flex items-center justify-center shrink-0">
                {(driveUser.displayName || driveUser.email || 'G')[0].toUpperCase()}
              </div>
            )}
            <div className="min-w-0">
              <div className="font-bold text-emerald-950 truncate">{driveUser.displayName || 'Usuário Google'}</div>
              <div className="text-[11px] text-emerald-700 truncate">{driveUser.email}</div>
            </div>
          </div>
          <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-100/70 px-2.5 py-1 rounded-md shrink-0">
            Pronto para uploads
          </span>
        </div>
      )}

      {/* Configuração da Pasta no Google Drive */}
      <div className="space-y-3 pt-1">
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="block text-xs font-semibold text-stone-700">
              Link da Pasta no Google Drive
            </label>
            <a
              href={folderUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 text-[11px] font-semibold text-indigo-600 hover:text-indigo-800 underline"
            >
              <span>Abrir pasta no Drive</span>
              <ExternalLink className="w-3 h-3" />
            </a>
          </div>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Folder className="w-4 h-4 text-stone-400 absolute left-3 top-3" />
              <input
                type="text"
                value={folderUrl}
                onChange={(e) => setFolderUrl(e.target.value)}
                placeholder="https://drive.google.com/drive/folders/..."
                className="w-full text-xs sm:text-sm pl-9 pr-3 py-2.5 rounded-xl border border-stone-300 text-stone-900 bg-white"
              />
            </div>
            <button
              type="button"
              onClick={handleSaveSettings}
              className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-semibold cursor-pointer shrink-0 transition-colors"
            >
              Salvar Link
            </button>
          </div>
          <span className="text-[10px] text-stone-400 mt-1 block">
            ID da Pasta Oficial: <code className="bg-stone-100 px-1 py-0.5 rounded text-stone-600">{DEFAULT_DRIVE_FOLDER_ID}</code>
          </span>
        </div>

        {/* Recursos automáticos */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
          <div className="p-3 bg-stone-50 rounded-xl border border-stone-200/80 flex items-start gap-2.5">
            <Camera className="w-4 h-4 text-stone-700 mt-0.5 shrink-0" />
            <div>
              <div className="text-xs font-bold text-stone-900">Fotos Tiradas com a Câmera</div>
              <p className="text-[11px] text-stone-500 mt-0.5">
                Ao clicar em "Tirar Foto" no celular ou tablet, a imagem capturada é enviada diretamente para a pasta da Flor de Margarida no Drive.
              </p>
            </div>
          </div>

          <div className="p-3 bg-stone-50 rounded-xl border border-stone-200/80 flex items-start gap-2.5">
            <Upload className="w-4 h-4 text-stone-700 mt-0.5 shrink-0" />
            <div>
              <div className="text-xs font-bold text-stone-900">Fotos Anexadas da Galeria</div>
              <p className="text-[11px] text-stone-500 mt-0.5">
                Imagens selecionadas dos arquivos do aparelho são automaticamente organizadas e sincronizadas na pasta do Google Drive.
              </p>
            </div>
          </div>
        </div>

        {/* Instrução para Múltiplos Celulares / Contas Google */}
        <div className="p-3.5 bg-indigo-50/70 rounded-xl border border-indigo-200/80 text-xs text-indigo-950 space-y-1">
          <div className="font-bold flex items-center gap-1.5">
            <CheckCircle className="w-4 h-4 text-indigo-600 shrink-0" />
            <span>Uso em Múltiplos Celulares (Contas Google Distintas)</span>
          </div>
          <p className="text-[11px] text-indigo-900/90 leading-relaxed">
            Contas autorizadas: <strong>prof.fabioejm@gmail.com</strong> e <strong>acarolinelopes.88@gmail.com</strong>. Para que ambas salvem fotos na mesma pasta, certifique-se de que a pasta no Google Drive esteja compartilhada com <strong>acarolinelopes.88@gmail.com</strong> com permissão de <strong>Editor</strong> (ou <em>"Qualquer pessoa com o link pode editar"</em>). Além disso, todas as fotos também ficam salvas no servidor central do app, aparecendo instantaneamente nos dois celulares.
          </p>
        </div>
      </div>
    </div>
  );
};
