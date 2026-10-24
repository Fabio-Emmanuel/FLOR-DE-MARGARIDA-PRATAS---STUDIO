import React, { useState } from 'react';
import { useApp } from '../context/AppContext';
import { Logo } from '../components/Logo';
import { DEFAULT_REMINDER_SETTINGS } from '../utils/reminderUtils';
import { notificationService, NotificationPermissionStatus } from '../services/notificationService';
import {
  Settings,
  Save,
  Instagram,
  Phone,
  CreditCard,
  MessageSquare,
  Plus,
  Trash2,
  Download,
  Upload,
  RotateCcw,
  Sparkles,
  CheckCircle,
  Bell,
  Volume2,
  VolumeX,
  Check,
  RefreshCw,
  Cloud,
  Database,
  Users as UsersIcon,
  CheckCircle2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import { GoogleDriveSettingsCard } from '../components/common/GoogleDriveSettingsCard';

export const SettingsView: React.FC = () => {
  const {
    storeSettings,
    updateStoreSettings,
    categories,
    addCategory,
    removeCategory,
    exportSystemBackup,
    importSystemBackup,
    resetToInitialData,
    syncStatus,
    lastSyncTime,
    serverPiecesCount,
    syncWithServer,
    forceCloudUpload,
    pieces,
    users,
  } = useApp();

  const [syncLoading, setSyncLoading] = useState(false);
  const [syncMsg, setSyncMsg] = useState<{ text: string; isError?: boolean } | null>(null);

  const [nomeLoja, setNomeLoja] = useState(storeSettings.nomeLoja);
  const [instagram, setInstagram] = useState(storeSettings.instagram);
  const [whatsapp, setWhatsapp] = useState(storeSettings.whatsapp || storeSettings.telefoneWhatsapp || '');
  const [chavePix, setChavePix] = useState(storeSettings.chavePix || '');
  const [bancoPix, setBancoPix] = useState(storeSettings.bancoPix || '');
  const [titularPix, setTitularPix] = useState(storeSettings.titularPix || '');
  const [mensagemAgradecimento, setMensagemAgradecimento] = useState(
    storeSettings.mensagemPadraoAgradecimento
  );
  const [mensagemLembrete, setMensagemLembrete] = useState(
    storeSettings.mensagemPadraoLembrete || ''
  );
  const [diasReserva, setDiasReserva] = useState<number>(storeSettings.diasPadraoReserva ?? 3);

  // Lembretes & Notificações Push
  const initialReminder = storeSettings.reminderSettings || DEFAULT_REMINDER_SETTINGS;
  const [reminderEnabled, setReminderEnabled] = useState(initialReminder.enabled);
  const [reminderDaysInAdvance, setReminderDaysInAdvance] = useState(initialReminder.daysInAdvance);
  const [reminderOnDueDay, setReminderOnDueDay] = useState(initialReminder.notifyOnDueDay);
  const [reminderOverdue, setReminderOverdue] = useState(initialReminder.notifyOverdue);
  const [reminderSound, setReminderSound] = useState(initialReminder.soundEnabled);
  const [reminderInterval, setReminderInterval] = useState(initialReminder.autoCheckIntervalMinutes || 30);

  const [permission, setPermission] = useState<NotificationPermissionStatus>(() =>
    notificationService.getPermissionStatus()
  );
  const [testSent, setTestSent] = useState(false);

  const [savedSuccess, setSavedSuccess] = useState(false);
  const [novaCategoria, setNovaCategoria] = useState('');
  const [isResetConfirmOpen, setIsResetConfirmOpen] = useState(false);

  const handleRequestPermission = async () => {
    const res = await notificationService.requestPermission();
    setPermission(res);
  };

  const handleTestNotification = async () => {
    const sent = await notificationService.sendTestNotification(reminderSound);
    if (sent) {
      setTestSent(true);
      setTimeout(() => setTestSent(false), 3500);
    }
  };

  const handleTriggerSync = async () => {
    setSyncLoading(true);
    setSyncMsg(null);
    try {
      const res = await syncWithServer(true);
      setSyncMsg({ text: res.message, isError: !res.success });
    } catch {
      setSyncMsg({ text: 'Falha ao sincronizar com o servidor.', isError: true });
    } finally {
      setSyncLoading(false);
    }
  };

  const handleForceUpload = async () => {
    setSyncLoading(true);
    setSyncMsg(null);
    try {
      const res = await forceCloudUpload();
      setSyncMsg({ text: res.message, isError: !res.success });
    } catch {
      setSyncMsg({ text: 'Falha ao replicar joias locais.', isError: true });
    } finally {
      setSyncLoading(false);
    }
  };

  const handleSaveSettings = (e: React.FormEvent) => {
    e.preventDefault();
    updateStoreSettings({
      nomeLoja: nomeLoja.trim(),
      instagram: instagram.trim(),
      whatsapp: (whatsapp || '').trim(),
      chavePix: chavePix.trim(),
      bancoPix: bancoPix.trim(),
      titularPix: titularPix.trim(),
      mensagemPadraoAgradecimento: mensagemAgradecimento.trim(),
      mensagemPadraoLembrete: (mensagemLembrete || '').trim(),
      diasPadraoReserva: Number(diasReserva) || 3,
      reminderSettings: {
        enabled: reminderEnabled,
        daysInAdvance: Number(reminderDaysInAdvance) || 2,
        notifyOnDueDay: reminderOnDueDay,
        notifyOverdue: reminderOverdue,
        soundEnabled: reminderSound,
        autoCheckIntervalMinutes: Number(reminderInterval) || 30,
      },
    });

    setSavedSuccess(true);
    setTimeout(() => setSavedSuccess(false), 3000);
  };

  const handleAddCategory = (e: React.FormEvent) => {
    e.preventDefault();
    if (!novaCategoria.trim()) return;
    addCategory(novaCategoria.trim());
    setNovaCategoria('');
  };

  const handleFileImport = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onload = (event) => {
        const content = event.target?.result;
        if (typeof content === 'string') {
          const res = importSystemBackup(content);
          if (res.success) {
            alert('Backup restaurado com sucesso!');
          } else {
            alert(`Erro ao restaurar backup: ${res.message}`);
          }
        }
      };
      reader.readAsText(file);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto">
      {/* Topo */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-200">
        <div>
          <h1
            className="text-xl sm:text-2xl font-serif font-bold text-stone-900 tracking-tight"
            style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
          >
            Configurações da Loja
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Dados da marca, chaves de pagamento Pix, mensagens de atendimento e backup de dados.
          </p>
        </div>

        {savedSuccess && (
          <div className="px-3.5 py-2 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs font-bold flex items-center gap-1.5 animate-in fade-in">
            <CheckCircle className="w-4 h-4" />
            <span>Configurações salvas!</span>
          </div>
        )}
      </div>

      {/* Formulário de Configurações */}
      <form onSubmit={handleSaveSettings} className="space-y-6">
        {/* Bloco 1: Identidade da Loja */}
        <div className="p-5 bg-white rounded-2xl border border-stone-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-stone-900">
            <Logo size="sm" showText={false} />
            <span>Dados da Loja & Canais de Atendimento</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Nome da Marca / Loja *
              </label>
              <input
                type="text"
                value={nomeLoja}
                onChange={(e) => setNomeLoja(e.target.value)}
                required
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900 font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1 flex items-center gap-1">
                <Instagram className="w-3.5 h-3.5 text-pink-600" />
                <span>Instagram Oficial *</span>
              </label>
              <input
                type="text"
                value={instagram}
                onChange={(e) => setInstagram(e.target.value)}
                required
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1 flex items-center gap-1">
                <Phone className="w-3.5 h-3.5 text-emerald-600" />
                <span>WhatsApp de Atendimento *</span>
              </label>
              <input
                type="text"
                value={whatsapp}
                onChange={(e) => setWhatsapp(e.target.value)}
                required
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Prazo Padrão de Reserva (em dias)
              </label>
              <input
                type="number"
                min="1"
                max="30"
                value={diasReserva}
                onChange={(e) => setDiasReserva(parseInt(e.target.value, 10) || 3)}
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>
          </div>
        </div>

        {/* Bloco 2: Chave Pix para Recebimentos */}
        <div className="p-5 bg-white rounded-2xl border border-stone-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-stone-900">
            <CreditCard className="w-4 h-4 text-stone-700" />
            <span>Dados de Recebimento via Pix</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Chave Pix Principal
              </label>
              <input
                type="text"
                value={chavePix}
                onChange={(e) => setChavePix(e.target.value)}
                placeholder="CNPJ, E-mail, Celular ou Aleatória"
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900 font-mono"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Banco / Instituição
              </label>
              <input
                type="text"
                value={bancoPix}
                onChange={(e) => setBancoPix(e.target.value)}
                placeholder="Ex: Nubank, Itaú, Inter"
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Nome do Titular
              </label>
              <input
                type="text"
                value={titularPix}
                onChange={(e) => setTitularPix(e.target.value)}
                placeholder="Flor de Margarida Joias"
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>
          </div>
        </div>

        {/* Bloco 3: Modelos de Mensagens para Clientes */}
        <div className="p-5 bg-white rounded-2xl border border-stone-200 shadow-xs space-y-4">
          <div className="flex items-center gap-2 text-sm font-bold text-stone-900">
            <MessageSquare className="w-4 h-4 text-stone-700" />
            <span>Modelos de Mensagens Padrão</span>
          </div>

          <div className="space-y-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Frase de Agradecimento Pós-Venda
              </label>
              <input
                type="text"
                value={mensagemAgradecimento}
                onChange={(e) => setMensagemAgradecimento(e.target.value)}
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Texto Padrão de Lembrete de Parcela
              </label>
              <input
                type="text"
                value={mensagemLembrete}
                onChange={(e) => setMensagemLembrete(e.target.value)}
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>
          </div>
        </div>

        {/* Bloco 4: Lembretes Automáticos & Notificações Push */}
        <div className="p-5 bg-white rounded-2xl border border-stone-200 shadow-xs space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-sm font-bold text-stone-900">
              <Bell className="w-4 h-4 text-amber-700" />
              <span>Lembretes Automáticos & Notificações Push no Navegador</span>
            </div>

            <div className="flex items-center gap-2">
              <span className="text-xs font-semibold text-stone-600">Ativar Lembretes:</span>
              <label className="relative inline-flex items-center cursor-pointer">
                <input
                  type="checkbox"
                  checked={reminderEnabled}
                  onChange={(e) => setReminderEnabled(e.target.checked)}
                  className="sr-only peer"
                />
                <div className="w-10 h-5 bg-stone-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-stone-900"></div>
              </label>
            </div>
          </div>

          {/* Status da Permissão do Navegador */}
          <div
            className={`p-3.5 rounded-xl border flex flex-col sm:flex-row sm:items-center justify-between gap-3 ${
              permission === 'granted'
                ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
                : permission === 'denied'
                ? 'bg-rose-50 border-rose-200 text-rose-900'
                : 'bg-amber-50 border-amber-200 text-amber-900'
            }`}
          >
            <div className="text-xs">
              <strong className="block font-semibold">
                Status no Navegador: {permission === 'granted' ? '🟢 Notificações Permitidas' : permission === 'denied' ? '🔴 Notificações Bloqueadas' : '🟡 Permissão Pendente'}
              </strong>
              <span className="text-[11px] opacity-85">
                {permission === 'granted'
                  ? 'O navegador enviará pop-ups na tela com o valor e vencimento de cada parcela.'
                  : permission === 'denied'
                  ? 'Notificações foram negadas pelo navegador. Acesse as permissões do site para desbloquear.'
                  : 'Clique para autorizar o navegador a exibir alertas na sua área de trabalho/celular.'}
              </span>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {permission !== 'granted' ? (
                <button
                  type="button"
                  onClick={handleRequestPermission}
                  className="px-3 py-1.5 bg-stone-900 hover:bg-stone-800 text-white rounded-lg text-xs font-semibold cursor-pointer whitespace-nowrap shadow-xs"
                >
                  Autorizar Notificações
                </button>
              ) : (
                <button
                  type="button"
                  onClick={handleTestNotification}
                  className="px-3 py-1.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-lg text-xs font-semibold flex items-center gap-1 cursor-pointer whitespace-nowrap shadow-xs"
                >
                  {testSent ? <Check className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                  <span>{testSent ? 'Notificação enviada!' : 'Testar Notificação Push'}</span>
                </button>
              )}
            </div>
          </div>

          {/* Configurações de Regra */}
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-1">
            <div className="p-3 bg-stone-50 rounded-xl border border-stone-200">
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Dias de Antecedência
              </label>
              <select
                value={reminderDaysInAdvance}
                onChange={(e) => setReminderDaysInAdvance(Number(e.target.value))}
                className="w-full text-xs p-2 rounded-lg border border-stone-300 bg-white text-stone-800 font-medium"
              >
                <option value={1}>1 dia antes do vencimento</option>
                <option value={2}>2 dias antes (Padrão)</option>
                <option value={3}>3 dias antes</option>
                <option value={5}>5 dias antes</option>
                <option value={7}>7 dias antes (1 semana)</option>
              </select>
            </div>

            <div className="p-3 bg-stone-50 rounded-xl border border-stone-200">
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Checagem Automática
              </label>
              <select
                value={reminderInterval}
                onChange={(e) => setReminderInterval(Number(e.target.value))}
                className="w-full text-xs p-2 rounded-lg border border-stone-300 bg-white text-stone-800 font-medium"
              >
                <option value={15}>A cada 15 minutos</option>
                <option value={30}>A cada 30 minutos</option>
                <option value={60}>A cada 1 hora</option>
                <option value={120}>A cada 2 horas</option>
              </select>
            </div>

            <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 flex flex-col justify-center space-y-2">
              <label className="flex items-center gap-2 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={reminderOnDueDay}
                  onChange={(e) => setReminderOnDueDay(e.target.checked)}
                  className="rounded text-stone-900 border-stone-300"
                />
                <span className="font-semibold text-stone-800">Alertar no dia do vencimento</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={reminderOverdue}
                  onChange={(e) => setReminderOverdue(e.target.checked)}
                  className="rounded text-stone-900 border-stone-300"
                />
                <span className="font-semibold text-stone-800">Alertar parcelas vencidas</span>
              </label>

              <label className="flex items-center gap-2 cursor-pointer text-xs">
                <input
                  type="checkbox"
                  checked={reminderSound}
                  onChange={(e) => setReminderSound(e.target.checked)}
                  className="rounded text-stone-900 border-stone-300"
                />
                <span className="font-semibold text-stone-800">Tocar sinal sonoro discreto</span>
              </label>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            className="px-6 py-2.5 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs flex items-center gap-2 cursor-pointer transition-all"
          >
            <Save className="w-4 h-4" />
            <span>Salvar Configurações</span>
          </button>
        </div>
      </form>

      {/* Bloco 4: Categorias de Joias em Prata */}
      <div className="p-5 bg-white rounded-2xl border border-stone-200 shadow-xs space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="text-sm font-bold text-stone-900">Categorias de Joias em Prata</h3>
          <span className="text-xs text-stone-500">{categories.length} cadastradas</span>
        </div>

        <form onSubmit={handleAddCategory} className="flex gap-2">
          <input
            type="text"
            placeholder="Nova Categoria (ex: Tornozeleiras, Braceletes...)"
            value={novaCategoria}
            onChange={(e) => setNovaCategoria(e.target.value)}
            className="flex-1 text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
          />
          <button
            type="submit"
            className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1"
          >
            <Plus className="w-4 h-4" />
            <span>Adicionar</span>
          </button>
        </form>

        <div className="flex flex-wrap gap-2 pt-2">
          {categories.map((cat) => (
            <div
              key={cat}
              className="flex items-center gap-2 px-3 py-1.5 rounded-xl bg-stone-100 text-stone-800 text-xs font-medium border border-stone-200"
            >
              <span>{cat}</span>
              {categories.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeCategory(cat)}
                  className="text-stone-400 hover:text-rose-600"
                  title="Remover categoria"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
            </div>
          ))}
        </div>
      </div>

      {/* Bloco: Integração com o Google Drive para Fotos das Joias */}
      <GoogleDriveSettingsCard />

      {/* Bloco: Sincronização em Nuvem & Atualização do App (Replicação entre Administradores) */}
      <div className="p-5 bg-gradient-to-br from-stone-50 to-emerald-50/40 rounded-2xl border border-emerald-200/80 shadow-xs space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-emerald-600 text-white flex items-center justify-center shadow-xs">
              <Cloud className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-stone-900">
                Sincronização em Nuvem & Atualização do App
              </h3>
              <p className="text-xs text-stone-600">
                Replicação automática do estoque de joias e vendas para todos os administradores
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-center">
            <span
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold ${
                syncStatus === 'syncing'
                  ? 'bg-amber-100 text-amber-800'
                  : syncStatus === 'error'
                  ? 'bg-rose-100 text-rose-800'
                  : 'bg-emerald-100 text-emerald-800'
              }`}
            >
              <span
                className={`w-2 h-2 rounded-full ${
                  syncStatus === 'syncing'
                    ? 'bg-amber-500 animate-pulse'
                    : syncStatus === 'error'
                    ? 'bg-rose-500'
                    : 'bg-emerald-500'
                }`}
              />
              {syncStatus === 'syncing'
                ? 'Sincronizando...'
                : syncStatus === 'error'
                ? 'Offline / Erro de Rede'
                : 'Servidor Conectado'}
            </span>
          </div>
        </div>

        {/* Informações de Status */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
          <div className="p-3 bg-white rounded-xl border border-stone-200/80 shadow-2xs">
            <span className="text-[11px] text-stone-500 font-medium block">Última Sincronização</span>
            <span className="text-sm font-bold text-stone-800">
              {lastSyncTime || 'Sincronizado recentemente'}
            </span>
          </div>
          <div className="p-3 bg-white rounded-xl border border-stone-200/80 shadow-2xs">
            <span className="text-[11px] text-stone-500 font-medium block">Joias no Estoque Central</span>
            <span className="text-sm font-bold text-stone-800">
              {serverPiecesCount || pieces.length} peça(s) ativas
            </span>
          </div>
          <div className="p-3 bg-white rounded-xl border border-stone-200/80 shadow-2xs">
            <span className="text-[11px] text-stone-500 font-medium block">Administradores Sincronizados</span>
            <span className="text-sm font-bold text-stone-800">
              {users.filter((u) => u.ativo).length} ativos (Camila & Fernanda)
            </span>
          </div>
        </div>

        {/* Feedback visual */}
        {syncMsg && (
          <div
            className={`p-3 rounded-xl border text-xs flex items-center gap-2 ${
              syncMsg.isError
                ? 'bg-rose-50 border-rose-200 text-rose-800'
                : 'bg-emerald-50 border-emerald-200 text-emerald-800'
            }`}
          >
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span className="font-medium">{syncMsg.text}</span>
          </div>
        )}

        {/* Botões de Ação */}
        <div className="flex flex-wrap items-center gap-3 pt-1">
          <button
            type="button"
            onClick={handleTriggerSync}
            disabled={syncLoading || syncStatus === 'syncing'}
            className="px-4 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 shadow-xs cursor-pointer transition-all active:scale-98 disabled:opacity-50"
          >
            <RefreshCw
              className={`w-4 h-4 ${syncLoading || syncStatus === 'syncing' ? 'animate-spin' : ''}`}
            />
            <span>
              {syncLoading || syncStatus === 'syncing'
                ? 'Atualizando Sistema...'
                : 'Gerar Atualização Geral do App'}
            </span>
          </button>

          <button
            type="button"
            onClick={handleForceUpload}
            disabled={syncLoading || syncStatus === 'syncing'}
            className="px-4 py-2.5 bg-white hover:bg-stone-50 text-stone-800 border border-stone-300 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 shadow-xs cursor-pointer transition-colors"
            title="Garante que quaisquer joias cadastradas neste navegador sejam enviadas ao servidor central"
          >
            <Database className="w-4 h-4 text-emerald-700" />
            <span>Replicar Joias Deste Navegador para a Nuvem</span>
          </button>
        </div>
      </div>

      {/* Bloco 5: Backup & Segurança dos Dados */}
      <div className="p-5 bg-white rounded-2xl border border-stone-200 shadow-xs space-y-4">
        <h3 className="text-sm font-bold text-stone-900">Backup & Restauração dos Dados</h3>
        <p className="text-xs text-stone-500 leading-relaxed">
          Os dados do sistema ficam salvos com segurança no armazenamento local. Você pode exportar uma cópia completa de segurança em arquivo JSON a qualquer momento para guardar em seu computador ou nuvem.
        </p>

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={exportSystemBackup}
            className="px-4 py-2.5 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 shadow-xs cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Fazer Download do Backup (JSON)</span>
          </button>

          <label className="px-4 py-2.5 bg-white hover:bg-stone-50 text-stone-800 border border-stone-300 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-2 cursor-pointer transition-colors">
            <Upload className="w-4 h-4 text-stone-600" />
            <span>Restaurar Backup de Arquivo</span>
            <input
              type="file"
              accept=".json"
              className="hidden"
              onChange={handleFileImport}
            />
          </label>

          <button
            type="button"
            onClick={() => setIsResetConfirmOpen(true)}
            className="px-4 py-2.5 text-rose-700 hover:bg-rose-50 border border-rose-200 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <RotateCcw className="w-4 h-4" />
            <span>Restaurar Dados Iniciais de Demonstração</span>
          </button>
        </div>
      </div>

      {/* Confirmação de Reset de Dados */}
      <ConfirmDialog
        isOpen={isResetConfirmOpen}
        onClose={() => setIsResetConfirmOpen(false)}
        onConfirm={() => {
          resetToInitialData();
          setIsResetConfirmOpen(false);
          alert('Dados originais de demonstração restaurados com sucesso.');
        }}
        title="Restaurar Dados de Demonstração"
        message="Esta ação substituirá os dados atuais pelo conjunto de testes inicial de joias em prata. Certifique-se de ter feito backup caso deseje guardar os dados atuais."
        confirmButtonText="Restaurar Demonstração"
        confirmButtonVariant="danger"
      />
    </div>
  );
};
