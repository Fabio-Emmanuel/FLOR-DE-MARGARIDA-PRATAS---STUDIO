import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { Sale, Installment, PaymentMethod } from '../types';
import { StatusBadge } from '../components/common/StatusBadge';
import { Modal } from '../components/common/Modal';
import { ReminderSettingsModal } from '../components/reminders/ReminderSettingsModal';
import { useInstallmentReminders } from '../hooks/useInstallmentReminders';
import { getInstallmentUrgency, getDaysUntilDue } from '../utils/reminderUtils';
import {
  formatCurrency,
  formatDateBR,
  isDateOverdue,
  getCurrentDateBR,
} from '../utils/formatters';
import {
  Receipt,
  Search,
  Filter,
  CheckCircle,
  AlertCircle,
  Clock,
  MessageSquare,
  Calendar,
  User,
  DollarSign,
  CreditCard,
  Bell,
  Sparkles,
  Settings,
  Check,
  Send,
  Volume2,
} from 'lucide-react';

interface InstallmentsViewProps {
  onOpenMessageModal: (sale: Sale, installment?: Installment) => void;
}

export const InstallmentsView: React.FC<InstallmentsViewProps> = ({
  onOpenMessageModal,
}) => {
  const { sales, payInstallment } = useApp();

  const {
    permission,
    settings,
    todayDueCount,
    soonDueCount,
    overdueCount,
    totalAttentionCount,
    isChecking,
    checkAndNotify,
    notifySingle,
    sendTestNotification,
    requestPermission,
    updateSettings,
    resetDailyNotifiedLog,
  } = useInstallmentReminders();

  const [isReminderSettingsOpen, setIsReminderSettingsOpen] = useState(false);
  const [notifyingSingleId, setNotifyingSingleId] = useState<string | null>(null);
  const [notifiedSingleSuccessId, setNotifiedSingleSuccessId] = useState<string | null>(null);
  const [bulkFeedback, setBulkFeedback] = useState<string | null>(null);

  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('Todos');
  const [filterPeriodo, setFilterPeriodo] = useState('Todos');

  // Modal para Baixa / Pagamento de Parcela
  const [payingInstallmentData, setPayingInstallmentData] = useState<{
    sale: Sale;
    parcela: Installment;
  } | null>(null);
  const [payValor, setPayValor] = useState<number>(0);
  const [payForma, setPayForma] = useState<PaymentMethod>('Pix');
  const [payData, setPayData] = useState<string>(getCurrentDateBR());

  // Consolidar todas as parcelas de todas as vendas válidas
  const allInstallments = useMemo(() => {
    const list: { sale: Sale; parcela: Installment }[] = [];
    sales.forEach((sale) => {
      if (sale.status === 'Cancelada' || !sale.parcelas) return;
      sale.parcelas.forEach((p) => {
        list.push({ sale, parcela: p });
      });
    });
    return list;
  }, [sales]);

  // Filtragem
  const filteredList = useMemo(() => {
    return allInstallments.filter(({ sale, parcela }) => {
      const isOverdue =
        parcela.status === 'Vencida' ||
        (parcela.status === 'Pendente' && isDateOverdue(parcela.dataVencimento));
      const days = getDaysUntilDue(parcela.dataVencimento);

      // Filtro de Status
      if (filterStatus === 'VenceHoje') {
        if (parcela.status === 'Paga' || days !== 0) return false;
      } else if (filterStatus === 'Proximas') {
        if (parcela.status === 'Paga' || days < 0 || days > settings.daysInAdvance) return false;
      } else if (filterStatus === 'Pendente' && (parcela.status !== 'Pendente' || isOverdue)) {
        return false;
      } else if (filterStatus === 'Vencida' && !isOverdue) {
        return false;
      } else if (filterStatus === 'Paga' && parcela.status !== 'Paga') {
        return false;
      }

      // Busca
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchCliente = sale.clienteNome?.toLowerCase().includes(q) || false;
        const matchVenda = sale.numeroVenda.toLowerCase().includes(q);
        if (!matchCliente && !matchVenda) return false;
      }

      return true;
    });
  }, [allInstallments, filterStatus, search, settings.daysInAdvance]);

  const handleTriggerBulkReminders = async () => {
    const res = await checkAndNotify(true);
    setBulkFeedback(
      res.sentCount > 0
        ? `✨ Sucesso: ${res.sentCount} notificação(ões) enviada(s) para o seu navegador!`
        : `Nenhuma parcela pendente de lembrete no momento (${res.totalChecked} analisadas).`
    );
    setTimeout(() => setBulkFeedback(null), 4000);
  };

  const handleNotifySingleInstallment = async (sale: Sale, parcela: Installment) => {
    setNotifyingSingleId(parcela.id);
    const sent = await notifySingle(sale, parcela);
    setNotifyingSingleId(null);
    if (sent) {
      setNotifiedSingleSuccessId(parcela.id);
      setTimeout(() => setNotifiedSingleSuccessId(null), 2500);
    }
  };

  // Totais Resumo
  const totalRecebido = allInstallments
    .filter((i) => i.parcela.status === 'Paga')
    .reduce((acc, i) => acc + (i.parcela.valorPago || i.parcela.valor), 0);

  const totalPendente = allInstallments
    .filter(
      (i) =>
        i.parcela.status === 'Pendente' && !isDateOverdue(i.parcela.dataVencimento)
    )
    .reduce((acc, i) => acc + i.parcela.valor, 0);

  const totalVencido = allInstallments
    .filter(
      (i) =>
        i.parcela.status === 'Vencida' ||
        (i.parcela.status === 'Pendente' && isDateOverdue(i.parcela.dataVencimento))
    )
    .reduce((acc, i) => acc + i.parcela.valor, 0);

  // Executar Baixa
  const handleConfirmPay = (e: React.FormEvent) => {
    e.preventDefault();
    if (!payingInstallmentData) return;

    payInstallment(
      payingInstallmentData.sale.id,
      payingInstallmentData.parcela.id,
      payValor,
      payData,
      payForma
    );

    setPayingInstallmentData(null);
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Topo: Título */}
      <div className="pb-2 border-b border-stone-200">
        <h1
          className="text-xl sm:text-2xl font-serif font-bold text-stone-900 tracking-tight"
          style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
        >
          Gestão de Parcelas & Carnê da Loja
        </h1>
        <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
          Controle de vencimentos, recebimentos parciais e geração de mensagens de cobrança para clientes.
        </p>
      </div>

      {/* Cards de Resumo */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="p-4 bg-white rounded-2xl border border-stone-200 shadow-xs">
          <div className="flex items-center justify-between text-emerald-600 mb-1">
            <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">Total Já Recebido</span>
            <CheckCircle className="w-4 h-4" />
          </div>
          <div className="text-xl font-bold text-emerald-700">{formatCurrency(totalRecebido)}</div>
          <div className="text-xs text-stone-400 mt-0.5">Parcelas quitadas no sistema</div>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-stone-200 shadow-xs">
          <div className="flex items-center justify-between text-blue-600 mb-1">
            <span className="text-xs font-semibold text-stone-500 uppercase tracking-wider">A Vencer (No Prazo)</span>
            <Clock className="w-4 h-4" />
          </div>
          <div className="text-xl font-bold text-blue-800">{formatCurrency(totalPendente)}</div>
          <div className="text-xs text-stone-400 mt-0.5">Saldo com vencimento futuro</div>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-rose-200 bg-rose-50/20 shadow-xs">
          <div className="flex items-center justify-between text-rose-600 mb-1">
            <span className="text-xs font-semibold text-rose-800 uppercase tracking-wider">Total em Atraso</span>
            <AlertCircle className="w-4 h-4" />
          </div>
          <div className="text-xl font-bold text-rose-700">{formatCurrency(totalVencido)}</div>
          <div className="text-xs text-rose-600 mt-0.5">Parcelas com data expirada</div>
        </div>
      </div>

      {/* Painel do Sistema de Lembretes Automáticos & Notificações Push */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-stone-900 to-stone-800 text-white rounded-2xl shadow-sm border border-stone-800 space-y-3.5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 flex items-center justify-center text-amber-300 shrink-0">
              <Bell className="w-5 h-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h3 className="font-semibold text-sm sm:text-base text-white">
                  Lembretes Automáticos de Vencimento
                </h3>
                <span
                  className={`text-[10px] px-2 py-0.5 rounded-full font-bold inline-flex items-center gap-1 ${
                    permission === 'granted'
                      ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/40'
                      : permission === 'denied'
                      ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                      : 'bg-amber-500/20 text-amber-200 border border-amber-500/40'
                  }`}
                >
                  <span
                    className={`w-1.5 h-1.5 rounded-full ${
                      permission === 'granted'
                        ? 'bg-emerald-400'
                        : permission === 'denied'
                        ? 'bg-rose-400'
                        : 'bg-amber-400'
                    }`}
                  />
                  {permission === 'granted'
                    ? 'Push Ativo no Navegador'
                    : permission === 'denied'
                    ? 'Push Bloqueado'
                    : 'Push Requer Permissão'}
                </span>
              </div>
              <p className="text-xs text-stone-300 mt-0.5">
                Envio de notificações na tela do navegador para parcelas com vencimento hoje ou com {settings.daysInAdvance} dias de antecedência.
              </p>
            </div>
          </div>

          {/* Botões de Ação de Notificação */}
          <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
            {permission !== 'granted' && (
              <button
                type="button"
                onClick={requestPermission}
                className="px-3 py-1.5 bg-amber-400 hover:bg-amber-300 text-stone-900 rounded-xl text-xs font-bold shadow-xs transition-all cursor-pointer"
              >
                Autorizar Push no Navegador
              </button>
            )}

            <button
              type="button"
              onClick={handleTriggerBulkReminders}
              disabled={isChecking}
              className="px-3.5 py-1.5 bg-white text-stone-900 hover:bg-stone-100 rounded-xl text-xs font-semibold shadow-xs flex items-center gap-1.5 transition-all cursor-pointer"
              title="Escanear todas as parcelas e enviar notificações das que estão no prazo de aviso"
            >
              <Bell className="w-3.5 h-3.5 text-stone-900" />
              <span>{isChecking ? 'Enviando...' : 'Disparar Notificações Agora'}</span>
            </button>

            <button
              type="button"
              onClick={sendTestNotification}
              className="px-3 py-1.5 bg-white/10 hover:bg-white/20 text-white rounded-xl text-xs font-medium border border-white/20 flex items-center gap-1.5 transition-all cursor-pointer"
              title="Disparar uma notificação push de teste agora"
            >
              <Sparkles className="w-3.5 h-3.5 text-amber-300" />
              <span className="hidden sm:inline">Testar Push</span>
            </button>

            <button
              type="button"
              onClick={() => setIsReminderSettingsOpen(true)}
              className="p-2 bg-white/10 hover:bg-white/20 text-white rounded-xl border border-white/20 transition-all cursor-pointer"
              title="Configurar regras de antecedência e som"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Feedback de Envio em Massa */}
        {bulkFeedback && (
          <div className="p-2.5 bg-emerald-500/20 text-emerald-200 border border-emerald-500/30 rounded-xl text-xs animate-in fade-in flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-300 shrink-0" />
            <span>{bulkFeedback}</span>
          </div>
        )}

        {/* Mini Contadores de Alerta */}
        <div className="grid grid-cols-3 gap-2 pt-1 border-t border-white/10 text-xs">
          <div className="bg-white/5 p-2 rounded-xl flex items-center justify-between">
            <span className="text-stone-300 text-[11px]">Vencem Hoje:</span>
            <span className={`font-bold ${todayDueCount > 0 ? 'text-amber-300' : 'text-stone-400'}`}>
              {todayDueCount}
            </span>
          </div>
          <div className="bg-white/5 p-2 rounded-xl flex items-center justify-between">
            <span className="text-stone-300 text-[11px]">Próximos {settings.daysInAdvance} dias:</span>
            <span className={`font-bold ${soonDueCount > 0 ? 'text-blue-300' : 'text-stone-400'}`}>
              {soonDueCount}
            </span>
          </div>
          <div className="bg-white/5 p-2 rounded-xl flex items-center justify-between">
            <span className="text-stone-300 text-[11px]">Em atraso:</span>
            <span className={`font-bold ${overdueCount > 0 ? 'text-rose-300' : 'text-stone-400'}`}>
              {overdueCount}
            </span>
          </div>
        </div>
      </div>

      {/* Filtros */}
      <div className="p-4 bg-white rounded-2xl border border-stone-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative sm:col-span-2">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-3 pointer-events-none" />
            <input
              type="text"
              placeholder="Buscar por cliente ou código da venda (VND-...)"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full text-xs sm:text-sm pl-9 pr-3 py-2 rounded-xl border border-stone-300 text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-900"
            />
          </div>

          <div>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="w-full text-xs sm:text-sm p-2 rounded-xl border border-stone-300 bg-stone-50/50 text-stone-800 font-medium"
            >
              <option value="Todos">Todas as Parcelas</option>
              <option value="VenceHoje">🔔 Vencem Hoje ({todayDueCount})</option>
              <option value="Proximas">⏰ Próximas ao Vencimento ({soonDueCount})</option>
              <option value="Vencida">⚠️ Vencidas em Atraso ({overdueCount})</option>
              <option value="Pendente">Pendentes (No Prazo)</option>
              <option value="Paga">Pagas (Quitadas)</option>
            </select>
          </div>
        </div>
      </div>

      {/* Tabela de Parcelas */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 font-semibold uppercase text-[11px] tracking-wider">
              <tr>
                <th className="p-3.5">Venda / Cliente</th>
                <th className="p-3.5">Parcela</th>
                <th className="p-3.5">Vencimento</th>
                <th className="p-3.5">Valor</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5">Pagamento</th>
                <th className="p-3.5 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-stone-800">
              {filteredList.map(({ sale, parcela }) => {
                const isOverdue =
                  parcela.status === 'Vencida' ||
                  (parcela.status === 'Pendente' && isDateOverdue(parcela.dataVencimento));
                const urgency = getInstallmentUrgency(parcela, settings.daysInAdvance);

                return (
                  <tr
                    key={parcela.id}
                    className={`hover:bg-stone-50/70 transition-colors ${
                      isOverdue ? 'bg-rose-50/30' : ''
                    }`}
                  >
                    <td className="p-3.5">
                      <div className="font-semibold text-stone-900">{sale.clienteNome}</div>
                      <div className="text-[11px] text-stone-400 font-mono">
                        {sale.numeroVenda} {sale.clienteWhatsapp ? `• ${sale.clienteWhatsapp}` : ''}
                      </div>
                    </td>

                    <td className="p-3.5 font-semibold text-stone-800">
                      {parcela.numeroParcela}/{parcela.totalParcelas}
                    </td>

                    <td className="p-3.5">
                      <div className="space-y-1">
                        <span className={`font-medium ${isOverdue ? 'text-rose-600 font-bold' : 'text-stone-700'}`}>
                          {formatDateBR(parcela.dataVencimento)}
                        </span>
                        {parcela.status !== 'Paga' && (
                          <div>
                            <span
                              className={`text-[10px] px-1.5 py-0.5 rounded-md border font-semibold inline-flex items-center gap-1 ${urgency.badgeClass}`}
                            >
                              {urgency.urgency === 'today' && <Bell className="w-2.5 h-2.5 shrink-0" />}
                              {urgency.label}
                            </span>
                          </div>
                        )}
                      </div>
                    </td>

                    <td className="p-3.5 font-bold text-stone-900">
                      {formatCurrency(parcela.valor)}
                      {parcela.valorPago && parcela.valorPago < parcela.valor && (
                        <div className="text-[10px] text-emerald-600">
                          Pago parcial: {formatCurrency(parcela.valorPago)}
                        </div>
                      )}
                    </td>

                    <td className="p-3.5">
                      <StatusBadge
                        status={isOverdue && parcela.status !== 'Paga' ? 'Vencida' : parcela.status}
                        size="sm"
                      />
                    </td>

                    <td className="p-3.5 text-stone-500 text-xs">
                      {parcela.status === 'Paga' ? (
                        <div>
                          <span className="text-emerald-700 font-medium">{parcela.formaPagamento || 'Pix'}</span>
                          <div className="text-[10px] text-stone-400">{parcela.dataPagamento}</div>
                        </div>
                      ) : (
                        <span className="text-stone-400">-</span>
                      )}
                    </td>

                    <td className="p-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        {/* Botão Notificação Push no Navegador para esta parcela */}
                        {parcela.status !== 'Paga' && (
                          <button
                            type="button"
                            onClick={() => handleNotifySingleInstallment(sale, parcela)}
                            disabled={notifyingSingleId === parcela.id}
                            className="p-1.5 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition-colors cursor-pointer"
                            title="Disparar notificação push desta parcela no navegador"
                          >
                            {notifiedSingleSuccessId === parcela.id ? (
                              <Check className="w-4 h-4 text-emerald-600" />
                            ) : (
                              <Bell className="w-4 h-4" />
                            )}
                          </button>
                        )}

                        {/* Botão Gerar Mensagem WhatsApp */}
                        <button
                          type="button"
                          onClick={() => onOpenMessageModal(sale, parcela)}
                          className="p-1.5 text-stone-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors cursor-pointer"
                          title="Gerar mensagem de lembrete ou cobrança para cliente"
                        >
                          <MessageSquare className="w-4 h-4" />
                        </button>

                        {/* Botão Dar Baixa */}
                        {parcela.status !== 'Paga' && (
                          <button
                            type="button"
                            onClick={() => {
                              setPayingInstallmentData({ sale, parcela });
                              setPayValor(parcela.valor);
                            }}
                            className="px-2.5 py-1 bg-stone-900 hover:bg-stone-800 text-white rounded-lg text-xs font-semibold cursor-pointer"
                          >
                            Dar Baixa
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredList.length === 0 && (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-xs text-stone-400">
                    Nenhuma parcela ou carnê pendente encontrado com os filtros atuais.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* MODAL: DAR BAIXA / REGISTRAR PAGAMENTO DE PARCELA */}
      <Modal
        isOpen={!!payingInstallmentData}
        onClose={() => setPayingInstallmentData(null)}
        title="Registrar Pagamento de Parcela"
        subtitle={`Venda ${payingInstallmentData?.sale.numeroVenda} • Parcela ${payingInstallmentData?.parcela.numeroParcela}/${payingInstallmentData?.parcela.totalParcelas}`}
        maxWidth="md"
      >
        {payingInstallmentData && (
          <form onSubmit={handleConfirmPay} className="space-y-4">
            <div className="p-3 bg-stone-50 rounded-xl space-y-1 text-xs">
              <div className="flex justify-between">
                <span className="text-stone-500">Cliente:</span>
                <strong className="text-stone-800">{payingInstallmentData.sale.clienteNome}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Valor Original:</span>
                <strong className="text-stone-800">{formatCurrency(payingInstallmentData.parcela.valor)}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-stone-500">Vencimento:</span>
                <span className="text-stone-700">{formatDateBR(payingInstallmentData.parcela.dataVencimento)}</span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Valor Recebido (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                value={payValor}
                onChange={(e) => setPayValor(parseFloat(e.target.value) || 0)}
                required
                className="w-full text-sm p-2.5 rounded-xl border border-stone-300 font-bold text-stone-900"
              />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Forma de Pagamento *
                </label>
                <select
                  value={payForma}
                  onChange={(e) => setPayForma(e.target.value as PaymentMethod)}
                  className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 bg-white text-stone-800 font-medium"
                >
                  <option value="Pix">Pix</option>
                  <option value="Dinheiro">Dinheiro</option>
                  <option value="Cartão de crédito">Cartão de Crédito</option>
                  <option value="Cartão de débito">Cartão de Débito</option>
                  <option value="Transferência bancária">Transferência</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Data do Recebimento *
                </label>
                <input
                  type="text"
                  value={payData}
                  onChange={(e) => setPayData(e.target.value)}
                  placeholder="DD/MM/AAAA"
                  required
                  className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
              <button
                type="button"
                onClick={() => setPayingInstallmentData(null)}
                className="px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 rounded-xl"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs"
              >
                Confirmar Pagamento
              </button>
            </div>
          </form>
        )}
      </Modal>

      {/* MODAL: CONFIGURAÇÃO DE LEMBRETES & NOTIFICAÇÕES PUSH */}
      <ReminderSettingsModal
        isOpen={isReminderSettingsOpen}
        onClose={() => setIsReminderSettingsOpen(false)}
        settings={settings}
        permission={permission}
        onRequestPermission={requestPermission}
        onUpdateSettings={updateSettings}
        onSendTest={sendTestNotification}
        onResetDailyLog={resetDailyNotifiedLog}
      />
    </div>
  );
};
