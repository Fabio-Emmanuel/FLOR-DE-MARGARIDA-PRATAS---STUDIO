import React from 'react';
import { useApp } from '../context/AppContext';
import { Logo } from './Logo';
import { PWAInstallButton } from './PWAInstallButton';
import { NotificationBellPopover } from './reminders/NotificationBellPopover';
import { Sale, Installment } from '../types';
import {
  Menu,
  PlusCircle,
  AlertCircle,
  Calendar,
  LogOut,
  User as UserIcon,
} from 'lucide-react';
import { isDateOverdue } from '../utils/formatters';

interface HeaderProps {
  onToggleMobileMenu: () => void;
  onOpenNewSale: () => void;
  onNavigate: (view: string) => void;
  currentView: string;
  onOpenMessageModal?: (sale: Sale, installment?: Installment) => void;
  onOpenReminderSettings?: () => void;
}

export const Header: React.FC<HeaderProps> = ({
  onToggleMobileMenu,
  onOpenNewSale,
  onNavigate,
  onOpenMessageModal,
  onOpenReminderSettings,
}) => {
  const { currentUser, logout, sales, reservations } = useApp();

  // Calcular parcelas vencidas em aberto
  const parcelasVencidasCount = sales.reduce((total, sale) => {
    if (sale.status === 'Cancelada' || !sale.parcelas) return total;
    const vencidas = sale.parcelas.filter(
      (p) =>
        (p.status === 'Vencida' || (p.status === 'Pendente' && isDateOverdue(p.dataVencimento)))
    );
    return total + vencidas.length;
  }, 0);

  // Contar reservas ativas
  const reservasAtivasCount = reservations.filter((r) => r.status === 'Ativa').length;

  return (
    <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-md border-b border-stone-200/80 px-4 sm:px-6 py-3 transition-all">
      <div className="flex items-center justify-between gap-4 max-w-7xl mx-auto">
        {/* Esquerda: Botão Menu Mobile & Logo compacta */}
        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onToggleMobileMenu}
            className="lg:hidden p-2 rounded-xl text-stone-600 hover:text-stone-900 hover:bg-stone-100 transition-colors"
            title="Abrir navegação"
          >
            <Menu className="w-5 h-5" />
          </button>

          <div className="lg:hidden">
            <Logo size="sm" showText={true} />
          </div>
        </div>

        {/* Centro/Direita: Ações Rápidas & Alertas */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Alerta de parcelas vencidas */}
          {parcelasVencidasCount > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('parcelas')}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 hover:bg-rose-100 text-xs font-semibold transition-colors"
              title={`${parcelasVencidasCount} parcela(s) vencida(s) pendente(s)`}
            >
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0" />
              <span className="hidden sm:inline">Vencidas:</span>
              <span className="bg-rose-600 text-white rounded-full px-1.5 py-0.2 text-[11px]">
                {parcelasVencidasCount}
              </span>
            </button>
          )}

          {/* Reservas ativas */}
          {reservasAtivasCount > 0 && (
            <button
              type="button"
              onClick={() => onNavigate('reservas')}
              className="hidden md:flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100 text-xs font-medium transition-colors"
              title={`${reservasAtivasCount} reserva(s) ativa(s)`}
            >
              <Calendar className="w-4 h-4 text-amber-600 shrink-0" />
              <span>Reservas:</span>
              <span className="font-semibold text-amber-900">{reservasAtivasCount}</span>
            </button>
          )}

          {/* Botão Principal: Nova Venda rápida */}
          <button
            type="button"
            onClick={onOpenNewSale}
            className="flex items-center gap-2 px-3.5 py-2 bg-stone-900 hover:bg-stone-800 active:scale-98 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs hover:shadow transition-all"
          >
            <PlusCircle className="w-4 h-4 text-stone-200" />
            <span className="whitespace-nowrap">Registrar Venda</span>
          </button>

          {/* Botão Central de Notificações Push & Lembretes */}
          <NotificationBellPopover
            onNavigateToInstallments={() => onNavigate('parcelas')}
            onOpenMessageModal={(sale, inst) => onOpenMessageModal && onOpenMessageModal(sale, inst)}
            onOpenReminderSettings={() => {
              if (onOpenReminderSettings) {
                onOpenReminderSettings();
              } else {
                onNavigate('parcelas');
              }
            }}
          />

          {/* Botão de Instalação PWA / iOS */}
          <PWAInstallButton variant="header" />

          {/* Divisor */}
          <div className="h-6 w-px bg-stone-200 mx-1 hidden sm:block" />

          {/* Usuário logado */}
          {currentUser && (
            <div className="flex items-center gap-2 pl-1">
              <div className="hidden sm:flex flex-col text-right">
                <span className="text-xs font-semibold text-stone-800 leading-tight">
                  {currentUser.nome}
                </span>
                <span className="text-[10px] text-stone-500 uppercase tracking-wider">
                  {currentUser.cargo}
                </span>
              </div>

              <div
                className="w-8 h-8 rounded-xl bg-stone-100 border border-stone-200 flex items-center justify-center text-stone-700 font-bold text-xs"
                title={`${currentUser.nome} (${currentUser.email})`}
              >
                {currentUser.nome.charAt(0)}
              </div>

              <button
                type="button"
                onClick={logout}
                className="p-1.5 text-stone-400 hover:text-stone-700 hover:bg-stone-100 rounded-lg transition-colors"
                title="Sair do sistema (Logout)"
              >
                <LogOut className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};
