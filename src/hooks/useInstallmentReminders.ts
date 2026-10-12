import { useState, useEffect, useCallback, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { Sale, Installment, ReminderSettings } from '../types';
import {
  DEFAULT_REMINDER_SETTINGS,
  getUpcomingInstallments,
  hasBeenNotifiedToday,
  UpcomingInstallmentItem,
  clearNotifiedHistory,
} from '../utils/reminderUtils';
import {
  notificationService,
  NotificationPermissionStatus,
} from '../services/notificationService';

export function useInstallmentReminders(
  onInstallmentClick?: (saleId: string, installmentId: string) => void
) {
  const { sales, storeSettings, updateStoreSettings } = useApp();

  const [permission, setPermission] = useState<NotificationPermissionStatus>(() =>
    notificationService.getPermissionStatus()
  );
  const [isChecking, setIsChecking] = useState(false);
  const [lastCheckTime, setLastCheckTime] = useState<Date | null>(null);
  const [lastNotifiedCount, setLastNotifiedCount] = useState<number>(0);

  // Configurações consolidadas
  const settings: ReminderSettings = useMemo(() => {
    return {
      ...DEFAULT_REMINDER_SETTINGS,
      ...(storeSettings.reminderSettings || {}),
    };
  }, [storeSettings.reminderSettings]);

  // Atualiza status da permissão
  const refreshPermission = useCallback(() => {
    setPermission(notificationService.getPermissionStatus());
  }, []);

  // Solicitar permissão de notificações do navegador
  const requestPermission = useCallback(async () => {
    const res = await notificationService.requestPermission();
    setPermission(res);
    return res;
  }, []);

  // Lista de parcelas que precisam de atenção
  const upcomingItems = useMemo<UpcomingInstallmentItem[]>(() => {
    return getUpcomingInstallments(sales, settings);
  }, [sales, settings]);

  // Contagens
  const todayDueCount = useMemo(
    () => upcomingItems.filter((i) => i.urgencyInfo.urgency === 'today').length,
    [upcomingItems]
  );

  const overdueCount = useMemo(
    () => upcomingItems.filter((i) => i.urgencyInfo.urgency === 'overdue').length,
    [upcomingItems]
  );

  const soonDueCount = useMemo(
    () =>
      upcomingItems.filter(
        (i) => i.urgencyInfo.urgency === 'tomorrow' || i.urgencyInfo.urgency === 'soon'
      ).length,
    [upcomingItems]
  );

  // Executar checagem e envio de notificações automáticas
  const checkAndNotify = useCallback(
    async (forceAll: boolean = false): Promise<{ sentCount: number; totalChecked: number }> => {
      setIsChecking(true);
      refreshPermission();

      let sentCount = 0;
      const currentStatus = notificationService.getPermissionStatus();

      if (currentStatus !== 'granted' || !settings.enabled) {
        setIsChecking(false);
        setLastCheckTime(new Date());
        return { sentCount: 0, totalChecked: upcomingItems.length };
      }

      for (const item of upcomingItems) {
        // Se for forçado, ignora se já foi notificado hoje. Se for automático, envia apenas as não notificadas hoje.
        const shouldSend = forceAll || !hasBeenNotifiedToday(item.parcela.id);

        if (shouldSend) {
          const sent = await notificationService.notifyInstallment(
            item.sale,
            item.parcela,
            settings.soundEnabled
          );
          if (sent) {
            sentCount++;
            // Pequeno intervalo entre notificações para não bloquear o navegador
            await new Promise((resolve) => setTimeout(resolve, 350));
          }
        }
      }

      setLastNotifiedCount(sentCount);
      setLastCheckTime(new Date());
      setIsChecking(false);
      return { sentCount, totalChecked: upcomingItems.length };
    },
    [upcomingItems, settings, refreshPermission]
  );

  // Disparar notificação para uma única parcela
  const notifySingle = useCallback(
    async (sale: Sale, parcela: Installment) => {
      refreshPermission();
      const currentStatus = notificationService.getPermissionStatus();

      if (currentStatus !== 'granted') {
        const req = await requestPermission();
        if (req !== 'granted') {
          return false;
        }
      }

      return notificationService.notifyInstallment(sale, parcela, settings.soundEnabled);
    },
    [refreshPermission, requestPermission, settings.soundEnabled]
  );

  // Enviar notificação de teste
  const sendTestNotification = useCallback(async () => {
    refreshPermission();
    let currentStatus = notificationService.getPermissionStatus();

    if (currentStatus !== 'granted') {
      currentStatus = await requestPermission();
      if (currentStatus !== 'granted') {
        return false;
      }
    }

    return notificationService.sendTestNotification(settings.soundEnabled);
  }, [refreshPermission, requestPermission, settings.soundEnabled]);

  // Atualizar configurações no contexto
  const updateSettings = useCallback(
    (newSettings: Partial<ReminderSettings>) => {
      const merged: ReminderSettings = {
        ...settings,
        ...newSettings,
      };
      updateStoreSettings({ reminderSettings: merged });
    },
    [settings, updateStoreSettings]
  );

  // Resetar histórico diário de notificações para permitir novos testes
  const resetDailyNotifiedLog = useCallback(() => {
    clearNotifiedHistory();
  }, []);

  // Monitorar cliques nas notificações para abrir tela ou modal
  useEffect(() => {
    const unsubscribe = notificationService.onNotificationClick((payload) => {
      if (payload.saleId && payload.installmentId && onInstallmentClick) {
        onInstallmentClick(payload.saleId, payload.installmentId);
      }
    });
    return unsubscribe;
  }, [onInstallmentClick]);

  // Checagem periódica em segundo plano enquanto a aplicação estiver aberta
  useEffect(() => {
    if (!settings.enabled || permission !== 'granted') return;

    // Checagem inicial sutil após 2 segundos do carregamento
    const initialTimer = setTimeout(() => {
      checkAndNotify(false);
    }, 2000);

    // Intervalo configurado (ex: a cada 30 minutos)
    const intervalMinutes = Math.max(settings.autoCheckIntervalMinutes || 30, 5);
    const intervalMs = intervalMinutes * 60 * 1000;

    const intervalTimer = setInterval(() => {
      checkAndNotify(false);
    }, intervalMs);

    // Também verificar quando o usuário voltar para a aba
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        checkAndNotify(false);
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    return () => {
      clearTimeout(initialTimer);
      clearInterval(intervalTimer);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [settings.enabled, settings.autoCheckIntervalMinutes, permission, checkAndNotify]);

  return {
    permission,
    settings,
    upcomingItems,
    todayDueCount,
    soonDueCount,
    overdueCount,
    totalAttentionCount: upcomingItems.length,
    isChecking,
    lastCheckTime,
    lastNotifiedCount,
    requestPermission,
    refreshPermission,
    checkAndNotify,
    notifySingle,
    sendTestNotification,
    updateSettings,
    resetDailyNotifiedLog,
  };
}
