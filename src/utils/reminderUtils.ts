import { Installment, Sale, ReminderSettings } from '../types';
import { formatCurrency, formatDateBR, getCurrentDateBR } from './formatters';

export const DEFAULT_REMINDER_SETTINGS: ReminderSettings = {
  enabled: true,
  daysInAdvance: 2,
  notifyOnDueDay: true,
  notifyOverdue: true,
  soundEnabled: true,
  autoCheckIntervalMinutes: 30,
};

const STORAGE_NOTIFIED_KEY = 'fmp_notified_installments_log';

/**
 * Converte data em DD/MM/AAAA ou YYYY-MM-DD para objeto Date normalizado à meia-noite (00:00:00).
 */
export function normalizeDateToMidnight(dateStr: string): Date | null {
  if (!dateStr) return null;

  try {
    if (dateStr.includes('/')) {
      const parts = dateStr.split('/');
      if (parts.length === 3) {
        const day = parseInt(parts[0], 10);
        const month = parseInt(parts[1], 10) - 1;
        const year = parseInt(parts[2], 10);
        return new Date(year, month, day, 0, 0, 0, 0);
      }
    } else if (dateStr.includes('-')) {
      const [y, m, d] = dateStr.substring(0, 10).split('-');
      return new Date(parseInt(y, 10), parseInt(m, 10) - 1, parseInt(d, 10), 0, 0, 0, 0);
    }
  } catch {
    return null;
  }
  return null;
}

/**
 * Retorna a diferença em dias entre a data de vencimento e a data de hoje.
 * - Negativo: dias em atraso (ex: -1 = venceu ontem)
 * - 0: vence hoje
 * - 1: vence amanhã
 * - Positivo: dias até o vencimento
 */
export function getDaysUntilDue(dueDateStr: string): number {
  const dueDate = normalizeDateToMidnight(dueDateStr);
  if (!dueDate) return 999;

  const today = new Date();
  today.setHours(0, 0, 0, 0);

  const diffTime = dueDate.getTime() - today.getTime();
  const diffDays = Math.round(diffTime / (1000 * 60 * 60 * 24));
  return diffDays;
}

export type DueUrgency = 'overdue' | 'today' | 'tomorrow' | 'soon' | 'future' | 'paid';

export interface InstallmentUrgencyInfo {
  daysUntilDue: number;
  urgency: DueUrgency;
  label: string;
  badgeClass: string;
  isAttentionNeeded: boolean;
}

/**
 * Avalia o status e urgência de vencimento de uma parcela
 */
export function getInstallmentUrgency(
  parcela: Installment,
  daysInAdvance: number = 2
): InstallmentUrgencyInfo {
  if (parcela.status === 'Paga') {
    return {
      daysUntilDue: 0,
      urgency: 'paid',
      label: 'Quitada',
      badgeClass: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      isAttentionNeeded: false,
    };
  }

  const days = getDaysUntilDue(parcela.dataVencimento);

  if (parcela.status === 'Vencida' || days < 0) {
    const overdueDays = Math.abs(days);
    const label = overdueDays === 1 ? 'Vencida ontem' : `Vencida há ${overdueDays} dias`;
    return {
      daysUntilDue: days,
      urgency: 'overdue',
      label,
      badgeClass: 'bg-rose-100 text-rose-800 border-rose-300 font-semibold animate-pulse-subtle',
      isAttentionNeeded: true,
    };
  }

  if (days === 0) {
    return {
      daysUntilDue: 0,
      urgency: 'today',
      label: 'Vence Hoje!',
      badgeClass: 'bg-amber-100 text-amber-900 border-amber-300 font-bold',
      isAttentionNeeded: true,
    };
  }

  if (days === 1) {
    return {
      daysUntilDue: 1,
      urgency: 'tomorrow',
      label: 'Vence Amanhã',
      badgeClass: 'bg-orange-50 text-orange-800 border-orange-200 font-medium',
      isAttentionNeeded: true,
    };
  }

  if (days <= daysInAdvance) {
    return {
      daysUntilDue: days,
      urgency: 'soon',
      label: `Vence em ${days} dias`,
      badgeClass: 'bg-blue-50 text-blue-800 border-blue-200',
      isAttentionNeeded: true,
    };
  }

  return {
    daysUntilDue: days,
    urgency: 'future',
    label: `Vence em ${days} dias`,
    badgeClass: 'bg-stone-50 text-stone-600 border-stone-200',
    isAttentionNeeded: false,
  };
}

/**
 * Verifica se a parcela já foi notificada hoje pelo sistema automático (evita spam).
 */
export function hasBeenNotifiedToday(installmentId: string): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const raw = localStorage.getItem(STORAGE_NOTIFIED_KEY);
    if (!raw) return false;
    const records: Record<string, string> = JSON.parse(raw);
    const today = getCurrentDateBR();
    return records[installmentId] === today;
  } catch {
    return false;
  }
}

/**
 * Marca que a notificação foi enviada hoje para esta parcela.
 */
export function markAsNotifiedToday(installmentId: string): void {
  if (typeof window === 'undefined') return;
  try {
    const raw = localStorage.getItem(STORAGE_NOTIFIED_KEY);
    const records: Record<string, string> = raw ? JSON.parse(raw) : {};
    records[installmentId] = getCurrentDateBR();
    localStorage.setItem(STORAGE_NOTIFIED_KEY, JSON.stringify(records));
  } catch {
    // ignore
  }
}

/**
 * Limpa o histórico de notificações enviadas (para testes ou reset manual).
 */
export function clearNotifiedHistory(): void {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(STORAGE_NOTIFIED_KEY);
  } catch {
    // ignore
  }
}

export interface UpcomingInstallmentItem {
  sale: Sale;
  parcela: Installment;
  urgencyInfo: InstallmentUrgencyInfo;
  alreadyNotifiedToday: boolean;
}

/**
 * Filtra e retorna todas as parcelas que precisam de lembrete conforme as configurações do usuário.
 */
export function getUpcomingInstallments(
  sales: Sale[],
  settings: ReminderSettings = DEFAULT_REMINDER_SETTINGS
): UpcomingInstallmentItem[] {
  const result: UpcomingInstallmentItem[] = [];

  sales.forEach((sale) => {
    if (sale.status === 'Cancelada' || !sale.parcelas) return;

    sale.parcelas.forEach((parcela) => {
      if (parcela.status === 'Paga' || parcela.status === 'Cancelada') return;

      const urgencyInfo = getInstallmentUrgency(parcela, settings.daysInAdvance);
      let shouldInclude = false;

      if (urgencyInfo.urgency === 'today' && settings.notifyOnDueDay) {
        shouldInclude = true;
      } else if (
        (urgencyInfo.urgency === 'tomorrow' || urgencyInfo.urgency === 'soon') &&
        urgencyInfo.daysUntilDue <= settings.daysInAdvance
      ) {
        shouldInclude = true;
      } else if (urgencyInfo.urgency === 'overdue' && settings.notifyOverdue) {
        shouldInclude = true;
      }

      if (shouldInclude) {
        result.push({
          sale,
          parcela,
          urgencyInfo,
          alreadyNotifiedToday: hasBeenNotifiedToday(parcela.id),
        });
      }
    });
  });

  // Ordenar: primeiro vencidas, depois hoje, amanhã, e depois por data de vencimento
  return result.sort((a, b) => a.urgencyInfo.daysUntilDue - b.urgencyInfo.daysUntilDue);
}

/**
 * Cria título e corpo de texto rico para a notificação push do navegador.
 */
export function formatNotificationContent(sale: Sale, parcela: Installment): {
  title: string;
  body: string;
  tag: string;
} {
  const days = getDaysUntilDue(parcela.dataVencimento);
  const cliente = sale.clienteNome || 'Cliente';
  const valor = formatCurrency(parcela.valor);
  const venc = formatDateBR(parcela.dataVencimento);
  const parcelaIdx = `${parcela.numeroParcela}/${parcela.totalParcelas}`;

  let title = '🔔 Lembrete de Parcela - Flor de Margarida';
  if (days < 0) {
    const overdueDays = Math.abs(days);
    title = `⚠️ Parcela Vencida (${overdueDays}d em atraso) - ${valor}`;
  } else if (days === 0) {
    title = `🔔 Parcela Vence HOJE (${venc}) - ${valor}`;
  } else if (days === 1) {
    title = `⏰ Parcela Vence Amanhã (${venc}) - ${valor}`;
  } else {
    title = `📅 Parcela Vence em ${days} dias (${venc}) - ${valor}`;
  }

  const body = `${cliente} • Parcela ${parcelaIdx} (${valor}). Pedido ${sale.numeroVenda}. Toque para abrir e cobrar via WhatsApp.`;
  const tag = `installment-${parcela.id}`;

  return { title, body, tag };
}
