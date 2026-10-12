import { Sale, Installment } from '../types';
import { playNotificationChime } from '../utils/sound';
import { formatNotificationContent, markAsNotifiedToday } from '../utils/reminderUtils';

export type NotificationPermissionStatus = 'granted' | 'denied' | 'default' | 'unsupported';

class NotificationService {
  private swRegistration: ServiceWorkerRegistration | null = null;
  private isSWRegistered: boolean = false;
  private clickListeners: ((payload: { saleId?: string; installmentId?: string; action?: string }) => void)[] = [];

  constructor() {
    if (typeof window !== 'undefined') {
      this.initServiceWorker();
      this.listenToSWChannel();
    }
  }

  /**
   * Registra o Service Worker para gerenciar notificações push e background sync.
   */
  public async initServiceWorker(): Promise<ServiceWorkerRegistration | null> {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
      return null;
    }

    try {
      const reg = await navigator.serviceWorker.register('/sw.js', { scope: '/' });
      this.swRegistration = reg;
      this.isSWRegistered = true;
      return reg;
    } catch (err) {
      console.warn('[NotificationService] Service Worker registration failed:', err);
      return null;
    }
  }

  /**
   * Escuta mensagens enviadas pelo Service Worker (ex: clique na notificação).
   */
  private listenToSWChannel() {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;

    navigator.serviceWorker.addEventListener('message', (event) => {
      if (event.data && event.data.type === 'NOTIFICATION_CLICKED') {
        this.clickListeners.forEach((listener) =>
          listener({
            saleId: event.data.saleId,
            installmentId: event.data.installmentId,
            action: event.data.action,
          })
        );
      }
    });
  }

  /**
   * Adiciona um ouvinte para cliques em notificações
   */
  public onNotificationClick(
    callback: (payload: { saleId?: string; installmentId?: string; action?: string }) => void
  ): () => void {
    this.clickListeners.push(callback);
    return () => {
      this.clickListeners = this.clickListeners.filter((cb) => cb !== callback);
    };
  }

  /**
   * Retorna o status atual da permissão de notificação do navegador.
   */
  public getPermissionStatus(): NotificationPermissionStatus {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }
    return Notification.permission as NotificationPermissionStatus;
  }

  /**
   * Solicita permissão ao usuário para emitir notificações no navegador.
   */
  public async requestPermission(): Promise<NotificationPermissionStatus> {
    if (typeof window === 'undefined' || !('Notification' in window)) {
      return 'unsupported';
    }

    try {
      const result = await Notification.requestPermission();
      return result as NotificationPermissionStatus;
    } catch (error) {
      console.error('[NotificationService] Error requesting permission:', error);
      return this.getPermissionStatus();
    }
  }

  /**
   * Emite uma notificação push no navegador do usuário.
   * Utiliza Service Worker showNotification sempre que disponível (padrão PWA)
   * com fallback para a API padrão new Notification().
   */
  public async showNotification(
    title: string,
    options: {
      body: string;
      tag?: string;
      data?: Record<string, unknown>;
      sound?: boolean;
    }
  ): Promise<boolean> {
    const status = this.getPermissionStatus();
    if (status !== 'granted') {
      return false;
    }

    // Tocar sinal sonoro discreto se habilitado
    if (options.sound !== false) {
      playNotificationChime();
    }

    const notificationOptions: NotificationOptions & { renotify?: boolean; vibrate?: number[] } = {
      body: options.body,
      icon: '/apple-touch-icon.png',
      badge: '/favicon-32x32.png',
      tag: options.tag || 'fmp-reminder',
      renotify: true,
      data: options.data || {},
      requireInteraction: false,
      vibrate: [200, 100, 200],
    };

    try {
      // Tentar via Service Worker
      if (this.swRegistration && this.swRegistration.active) {
        await this.swRegistration.showNotification(title, notificationOptions);
        return true;
      }

      // Se navigator.serviceWorker.ready estiver disponível
      if ('serviceWorker' in navigator) {
        try {
          const reg = await navigator.serviceWorker.ready;
          await reg.showNotification(title, notificationOptions);
          return true;
        } catch {
          // segue para fallback
        }
      }

      // Fallback para new Notification nativa
      const notification = new Notification(title, notificationOptions);
      notification.onclick = () => {
        window.focus();
        notification.close();
        if (options.data) {
          this.clickListeners.forEach((listener) =>
            listener({
              saleId: options.data?.saleId as string | undefined,
              installmentId: options.data?.installmentId as string | undefined,
            })
          );
        }
      };
      return true;
    } catch (err) {
      console.warn('[NotificationService] Notification dispatch error:', err);
      return false;
    }
  }

  /**
   * Dispara a notificação push de uma parcela individual.
   */
  public async notifyInstallment(
    sale: Sale,
    parcela: Installment,
    soundEnabled: boolean = true
  ): Promise<boolean> {
    const { title, body, tag } = formatNotificationContent(sale, parcela);
    const sent = await this.showNotification(title, {
      body,
      tag,
      sound: soundEnabled,
      data: {
        saleId: sale.id,
        installmentId: parcela.id,
        numeroVenda: sale.numeroVenda,
        clienteNome: sale.clienteNome,
        url: '/',
      },
    });

    if (sent) {
      markAsNotifiedToday(parcela.id);
    }

    return sent;
  }

  /**
   * Envia uma notificação push de teste para comprovar funcionamento imediato.
   */
  public async sendTestNotification(soundEnabled: boolean = true): Promise<boolean> {
    return this.showNotification('✨ Flor de Margarida Pratas - Notificações Ativas!', {
      body: 'O sistema de lembretes automáticos está configurado e pronto para avisar sobre parcelas no prazo e vencimentos.',
      tag: 'fmp-test-notification',
      sound: soundEnabled,
      data: {
        isTest: true,
      },
    });
  }
}

export const notificationService = new NotificationService();
