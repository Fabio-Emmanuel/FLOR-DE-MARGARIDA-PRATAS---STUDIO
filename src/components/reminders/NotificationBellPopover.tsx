import React, { useState, useRef, useEffect } from 'react';
import { useInstallmentReminders } from '../../hooks/useInstallmentReminders';
import { Sale, Installment } from '../../types';
import { formatCurrency, formatDateBR } from '../../utils/formatters';
import {
  Bell,
  AlertCircle,
  Clock,
  CheckCircle,
  Sparkles,
  Settings,
  ArrowRight,
  ExternalLink,
  MessageSquare,
  Check,
} from 'lucide-react';

interface NotificationBellPopoverProps {
  onNavigateToInstallments: () => void;
  onOpenMessageModal: (sale: Sale, installment?: Installment) => void;
  onOpenReminderSettings: () => void;
}

export const NotificationBellPopover: React.FC<NotificationBellPopoverProps> = ({
  onNavigateToInstallments,
  onOpenMessageModal,
  onOpenReminderSettings,
}) => {
  const {
    permission,
    upcomingItems,
    todayDueCount,
    overdueCount,
    soonDueCount,
    totalAttentionCount,
    isChecking,
    checkAndNotify,
    notifySingle,
    requestPermission,
  } = useInstallmentReminders();

  const [isOpen, setIsOpen] = useState(false);
  const [notifyingId, setNotifyingId] = useState<string | null>(null);
  const [notifiedSuccessId, setNotifiedSuccessId] = useState<string | null>(null);
  const [checkResult, setCheckResult] = useState<string | null>(null);

  const popoverRef = useRef<HTMLDivElement>(null);

  // Fechar ao clicar fora
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      if (popoverRef.current && !popoverRef.current.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };
    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isOpen]);

  const handleNotifySingle = async (sale: Sale, parcela: Installment) => {
    setNotifyingId(parcela.id);
    const sent = await notifySingle(sale, parcela);
    setNotifyingId(null);
    if (sent) {
      setNotifiedSuccessId(parcela.id);
      setTimeout(() => setNotifiedSuccessId(null), 2500);
    }
  };

  const handleCheckAndNotifyAll = async () => {
    const res = await checkAndNotify(true);
    setCheckResult(`${res.sentCount} notificação(ões) enviada(s) ao navegador!`);
    setTimeout(() => setCheckResult(null), 3500);
  };

  // Badge count: número de parcelas que requerem atenção
  const badgeCount = totalAttentionCount;

  return (
    <div className="relative" ref={popoverRef}>
      {/* Botão Sino com Badge */}
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        className={`relative p-2 rounded-xl border transition-all cursor-pointer ${
          badgeCount > 0
            ? 'bg-amber-50/70 border-amber-200 text-stone-800 hover:bg-amber-100/70'
            : 'bg-white border-stone-200 text-stone-600 hover:bg-stone-50 hover:text-stone-900'
        }`}
        title="Lembretes automáticos e notificações push de parcelas"
      >
        <Bell className="w-4 h-4 text-stone-700" />
        {badgeCount > 0 && (
          <span className="absolute -top-1 -right-1 flex h-4 min-w-4 px-1 items-center justify-center rounded-full bg-rose-600 text-[10px] font-bold text-white shadow-xs animate-in fade-in">
            {badgeCount}
          </span>
        )}
      </button>

      {/* Janela Dropdown Flutuante */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-xl border border-stone-200 z-50 overflow-hidden animate-in fade-in slide-in-from-top-2 duration-150">
          {/* Cabeçalho do Popover */}
          <div className="p-3.5 bg-stone-50/80 border-b border-stone-200 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-amber-100 text-amber-800 flex items-center justify-center">
                <Bell className="w-3.5 h-3.5" />
              </div>
              <div>
                <span className="text-xs font-bold text-stone-900 block leading-tight">
                  Lembretes de Parcelas
                </span>
                <span className="text-[10px] text-stone-500">
                  {permission === 'granted'
                    ? '🟢 Push ativo no navegador'
                    : '🟡 Push precisa de autorização'}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onOpenReminderSettings();
              }}
              className="p-1.5 text-stone-500 hover:text-stone-800 hover:bg-stone-200/50 rounded-lg transition-colors cursor-pointer"
              title="Configurar Lembretes"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>

          {/* Aviso se a permissão não foi concedida */}
          {permission !== 'granted' && (
            <div className="p-3 bg-amber-50 border-b border-amber-200 flex items-center justify-between gap-2">
              <div className="text-[11px] text-amber-900 leading-tight">
                Receba alertas no navegador mesmo com a aba minimizada.
              </div>
              <button
                type="button"
                onClick={requestPermission}
                className="px-2.5 py-1 bg-stone-900 hover:bg-stone-800 text-white rounded-lg text-[10px] font-semibold whitespace-nowrap cursor-pointer"
              >
                Ativar Push
              </button>
            </div>
          )}

          {/* Resultado de Disparo Rápido */}
          {checkResult && (
            <div className="p-2.5 bg-emerald-50 text-emerald-800 text-xs text-center border-b border-emerald-200 font-medium">
              {checkResult}
            </div>
          )}

          {/* Resumo Rápido */}
          <div className="px-3.5 py-2 bg-white border-b border-stone-100 flex items-center justify-between text-[11px]">
            <div className="flex gap-2">
              {todayDueCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 font-bold">
                  {todayDueCount} hoje
                </span>
              )}
              {soonDueCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-blue-50 text-blue-800 font-medium">
                  {soonDueCount} em breve
                </span>
              )}
              {overdueCount > 0 && (
                <span className="px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-semibold">
                  {overdueCount} atrasada(s)
                </span>
              )}
            </div>

            <button
              type="button"
              onClick={handleCheckAndNotifyAll}
              disabled={isChecking}
              className="text-[11px] text-stone-700 hover:text-stone-950 font-semibold underline cursor-pointer"
              title="Verificar todas e emitir notificações push agora"
            >
              {isChecking ? 'Enviando...' : 'Disparar Notificações'}
            </button>
          </div>

          {/* Lista de Parcelas Próximas */}
          <div className="max-h-72 overflow-y-auto divide-y divide-stone-100">
            {upcomingItems.length === 0 ? (
              <div className="p-6 text-center text-stone-400">
                <CheckCircle className="w-8 h-8 text-emerald-500 mx-auto mb-2 opacity-80" />
                <p className="text-xs font-semibold text-stone-700">Tudo em dia!</p>
                <p className="text-[11px] text-stone-400 mt-0.5">
                  Nenhuma parcela próxima ao vencimento ou atrasada no momento.
                </p>
              </div>
            ) : (
              upcomingItems.slice(0, 6).map(({ sale, parcela, urgencyInfo }) => (
                <div
                  key={parcela.id}
                  className="p-3 hover:bg-stone-50/70 transition-colors flex items-center justify-between gap-3"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="font-semibold text-xs text-stone-900 truncate">
                        {sale.clienteNome || 'Cliente'}
                      </span>
                      <span
                        className={`text-[9px] px-1.5 py-0.2 rounded-md border font-semibold ${urgencyInfo.badgeClass}`}
                      >
                        {urgencyInfo.label}
                      </span>
                    </div>

                    <div className="text-[11px] text-stone-500 mt-0.5 flex items-center gap-2">
                      <span className="font-bold text-stone-800">
                        {formatCurrency(parcela.valor)}
                      </span>
                      <span>•</span>
                      <span>
                        Parc. {parcela.numeroParcela}/{parcela.totalParcelas}
                      </span>
                      <span>•</span>
                      <span>Venc: {formatDateBR(parcela.dataVencimento)}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {/* Botão Disparar Push desta parcela */}
                    <button
                      type="button"
                      onClick={() => handleNotifySingle(sale, parcela)}
                      disabled={notifyingId === parcela.id}
                      className="p-1.5 text-stone-500 hover:text-stone-900 hover:bg-stone-200/60 rounded-lg transition-colors cursor-pointer"
                      title="Enviar notificação push desta parcela para o navegador"
                    >
                      {notifiedSuccessId === parcela.id ? (
                        <Check className="w-3.5 h-3.5 text-emerald-600" />
                      ) : (
                        <Bell className="w-3.5 h-3.5" />
                      )}
                    </button>

                    {/* Botão Mensagem WhatsApp */}
                    <button
                      type="button"
                      onClick={() => {
                        setIsOpen(false);
                        onOpenMessageModal(sale, parcela);
                      }}
                      className="p-1.5 text-emerald-600 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                      title="Enviar lembrete para WhatsApp do cliente"
                    >
                      <MessageSquare className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>

          {/* Rodapé do Popover */}
          <div className="p-2.5 bg-stone-50 border-t border-stone-200 flex items-center justify-between text-xs">
            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onNavigateToInstallments();
              }}
              className="text-stone-700 hover:text-stone-950 font-semibold flex items-center gap-1 cursor-pointer"
            >
              <span>Ver todas as parcelas</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>

            <button
              type="button"
              onClick={() => {
                setIsOpen(false);
                onOpenReminderSettings();
              }}
              className="text-[11px] text-stone-500 hover:text-stone-800 underline cursor-pointer"
            >
              Ajustar regras
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
