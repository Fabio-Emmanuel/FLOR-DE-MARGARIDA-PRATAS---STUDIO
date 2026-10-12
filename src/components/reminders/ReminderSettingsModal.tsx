import React, { useState } from 'react';
import { Modal } from '../common/Modal';
import { ReminderSettings } from '../../types';
import { NotificationPermissionStatus } from '../../services/notificationService';
import {
  Bell,
  CheckCircle2,
  AlertCircle,
  Volume2,
  VolumeX,
  Clock,
  Calendar,
  Sparkles,
  Info,
  RotateCcw,
  Check,
} from 'lucide-react';

interface ReminderSettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: ReminderSettings;
  permission: NotificationPermissionStatus;
  onRequestPermission: () => Promise<NotificationPermissionStatus>;
  onUpdateSettings: (newSettings: Partial<ReminderSettings>) => void;
  onSendTest: () => Promise<boolean>;
  onResetDailyLog: () => void;
}

export const ReminderSettingsModal: React.FC<ReminderSettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  permission,
  onRequestPermission,
  onUpdateSettings,
  onSendTest,
  onResetDailyLog,
}) => {
  const [testSent, setTestSent] = useState(false);
  const [resetDone, setResetDone] = useState(false);
  const [requesting, setRequesting] = useState(false);

  const handleTestNotification = async () => {
    const success = await onSendTest();
    if (success) {
      setTestSent(true);
      setTimeout(() => setTestSent(false), 3500);
    }
  };

  const handleRequestPermission = async () => {
    setRequesting(true);
    await onRequestPermission();
    setRequesting(false);
  };

  const handleResetLog = () => {
    onResetDailyLog();
    setResetDone(true);
    setTimeout(() => setResetDone(false), 3000);
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2 text-stone-900">
          <div className="w-8 h-8 rounded-xl bg-amber-100 text-amber-800 flex items-center justify-center">
            <Bell className="w-4 h-4" />
          </div>
          <span>Configurações de Lembretes & Notificações Push</span>
        </div>
      }
      subtitle="Defina com quantos dias de antecedência o navegador deve alertar sobre vencimentos de parcelas."
      maxWidth="xl"
    >
      <div className="p-5 sm:p-6 space-y-6">
        {/* Status de Permissão do Navegador */}
        <div
          className={`p-4 rounded-2xl border transition-all ${
            permission === 'granted'
              ? 'bg-emerald-50/70 border-emerald-200 text-emerald-900'
              : permission === 'denied'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-amber-50/80 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-3">
              {permission === 'granted' ? (
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
              ) : permission === 'denied' ? (
                <AlertCircle className="w-5 h-5 text-rose-600 shrink-0 mt-0.5" />
              ) : (
                <Bell className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
              )}
              <div>
                <div className="font-semibold text-sm">
                  {permission === 'granted' && 'Notificações Push Permitidas no Navegador'}
                  {permission === 'denied' && 'Notificações Bloqueadas no Navegador'}
                  {permission === 'default' && 'Permissão de Notificação Pendente'}
                  {permission === 'unsupported' && 'Navegador Não Suporta Notificações Push'}
                </div>
                <div className="text-xs opacity-85 mt-0.5">
                  {permission === 'granted' &&
                    'Seu navegador está autorizado a exibir alertas mesmo com a aba em segundo plano.'}
                  {permission === 'denied' &&
                    'As notificações foram bloqueadas nas opções do navegador. Para reativar, clique no cadeado ao lado do link e permita notificações.'}
                  {permission === 'default' &&
                    'Clique no botão ao lado para autorizar o recebimento de lembretes automáticos na tela.'}
                  {permission === 'unsupported' &&
                    'Este navegador ou contexto não possui a API de Notificações disponível.'}
                </div>
              </div>
            </div>

            {permission !== 'granted' && permission !== 'unsupported' && (
              <button
                type="button"
                onClick={handleRequestPermission}
                disabled={requesting}
                className="px-3.5 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-semibold whitespace-nowrap shadow-xs transition-all cursor-pointer self-start sm:self-auto"
              >
                {requesting ? 'Solicitando...' : 'Ativar no Navegador'}
              </button>
            )}

            {permission === 'granted' && (
              <button
                type="button"
                onClick={handleTestNotification}
                className="px-3.5 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl text-xs font-semibold whitespace-nowrap shadow-xs flex items-center gap-1.5 transition-all cursor-pointer self-start sm:self-auto"
              >
                {testSent ? <Check className="w-3.5 h-3.5" /> : <Sparkles className="w-3.5 h-3.5" />}
                <span>{testSent ? 'Enviada com sucesso!' : 'Enviar Notificação de Teste'}</span>
              </button>
            )}
          </div>
        </div>

        {/* Chave Geral de Ativação */}
        <div className="flex items-center justify-between p-4 bg-stone-50 rounded-2xl border border-stone-200">
          <div>
            <div className="font-semibold text-sm text-stone-900">
              Lembretes Automáticos de Parcelas
            </div>
            <div className="text-xs text-stone-500 mt-0.5">
              Ativa a checagem automática e os avisos de parcelas próximas ao vencimento.
            </div>
          </div>

          <label className="relative inline-flex items-center cursor-pointer">
            <input
              type="checkbox"
              checked={settings.enabled}
              onChange={(e) => onUpdateSettings({ enabled: e.target.checked })}
              className="sr-only peer"
            />
            <div className="w-11 h-6 bg-stone-200 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-stone-300 after:border after:rounded-full after:h-5 after:w-5 after:transition-all peer-checked:bg-stone-900"></div>
          </label>
        </div>

        {/* Opções de Disparo */}
        <div className="space-y-4">
          <h4 className="text-xs font-semibold uppercase tracking-wider text-stone-500">
            Regras de Antecedência e Disparo
          </h4>

          {/* Dias de antecedência */}
          <div className="p-4 bg-white rounded-2xl border border-stone-200 space-y-2">
            <label className="block text-xs font-semibold text-stone-800">
              Avisar com quantos dias de antecedência?
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {[1, 2, 3, 5].map((days) => (
                <button
                  key={days}
                  type="button"
                  onClick={() => onUpdateSettings({ daysInAdvance: days })}
                  className={`py-2 px-3 rounded-xl text-xs font-semibold border transition-all cursor-pointer ${
                    settings.daysInAdvance === days
                      ? 'bg-stone-900 text-white border-stone-900 shadow-xs'
                      : 'bg-stone-50 hover:bg-stone-100 text-stone-700 border-stone-200'
                  }`}
                >
                  {days === 1 ? '1 dia antes' : `${days} dias antes`}
                </button>
              ))}
            </div>
            <p className="text-[11px] text-stone-400">
              O sistema disparará um lembrete no navegador {settings.daysInAdvance} dia(s) antes do vencimento da parcela.
            </p>
          </div>

          {/* Toggles secundários */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="flex items-center gap-3 p-3.5 bg-stone-50 rounded-xl border border-stone-200 cursor-pointer hover:bg-stone-100/70 transition-colors">
              <input
                type="checkbox"
                checked={settings.notifyOnDueDay}
                onChange={(e) => onUpdateSettings({ notifyOnDueDay: e.target.checked })}
                className="w-4 h-4 rounded text-stone-900 focus:ring-stone-900 border-stone-300"
              />
              <div className="text-xs">
                <span className="font-semibold text-stone-800 block">No dia do vencimento</span>
                <span className="text-stone-500 text-[11px]">Emitir alerta no dia exato</span>
              </div>
            </label>

            <label className="flex items-center gap-3 p-3.5 bg-stone-50 rounded-xl border border-stone-200 cursor-pointer hover:bg-stone-100/70 transition-colors">
              <input
                type="checkbox"
                checked={settings.notifyOverdue}
                onChange={(e) => onUpdateSettings({ notifyOverdue: e.target.checked })}
                className="w-4 h-4 rounded text-stone-900 focus:ring-stone-900 border-stone-300"
              />
              <div className="text-xs">
                <span className="font-semibold text-stone-800 block">Parcelas em atraso</span>
                <span className="text-stone-500 text-[11px]">Avisar se houver parcela vencida</span>
              </div>
            </label>

            <label className="flex items-center gap-3 p-3.5 bg-stone-50 rounded-xl border border-stone-200 cursor-pointer hover:bg-stone-100/70 transition-colors">
              <input
                type="checkbox"
                checked={settings.soundEnabled}
                onChange={(e) => onUpdateSettings({ soundEnabled: e.target.checked })}
                className="w-4 h-4 rounded text-stone-900 focus:ring-stone-900 border-stone-300"
              />
              <div className="text-xs flex items-center gap-2">
                {settings.soundEnabled ? (
                  <Volume2 className="w-4 h-4 text-emerald-600" />
                ) : (
                  <VolumeX className="w-4 h-4 text-stone-400" />
                )}
                <div>
                  <span className="font-semibold text-stone-800 block">Sinal sonoro</span>
                  <span className="text-stone-500 text-[11px]">Tocar sino discreto ao notificar</span>
                </div>
              </div>
            </label>

            {/* Frequência de Verificação */}
            <div className="p-3.5 bg-stone-50 rounded-xl border border-stone-200">
              <label className="block text-xs font-semibold text-stone-800 mb-1">
                Frequência de Checagem
              </label>
              <select
                value={settings.autoCheckIntervalMinutes || 30}
                onChange={(e) =>
                  onUpdateSettings({ autoCheckIntervalMinutes: Number(e.target.value) })
                }
                className="w-full text-xs p-1.5 rounded-lg border border-stone-300 bg-white text-stone-800"
              >
                <option value={15}>A cada 15 minutos</option>
                <option value={30}>A cada 30 minutos (Recomendado)</option>
                <option value={60}>A cada 1 hora</option>
                <option value={120}>A cada 2 horas</option>
              </select>
            </div>
          </div>
        </div>

        {/* Informações Úteis e Testes */}
        <div className="pt-2 border-t border-stone-200 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-stone-500">
          <div className="flex items-center gap-1.5">
            <Info className="w-4 h-4 text-stone-400 shrink-0" />
            <span>Notificações diárias inteligentes (máx. 1 alerta por parcela por dia).</span>
          </div>

          <button
            type="button"
            onClick={handleResetLog}
            className="text-[11px] text-stone-600 hover:text-stone-900 underline flex items-center gap-1 cursor-pointer"
            title="Permite que o sistema reenvie os alertas de hoje imediatamente para teste"
          >
            <RotateCcw className="w-3 h-3" />
            <span>{resetDone ? 'Histórico redefinido!' : 'Limpar envio de hoje p/ testar'}</span>
          </button>
        </div>

        {/* Rodapé com botão Concluir */}
        <div className="flex justify-end pt-2">
          <button
            type="button"
            onClick={onClose}
            className="px-5 py-2.5 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs transition-all cursor-pointer"
          >
            Concluir & Salvar
          </button>
        </div>
      </div>
    </Modal>
  );
};
