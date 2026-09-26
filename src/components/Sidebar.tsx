import React from 'react';
import { useApp } from '../context/AppContext';
import { Logo } from './Logo';
import { PWAInstallButton } from './PWAInstallButton';
import {
  LayoutDashboard,
  ShoppingBag,
  Clock,
  Receipt,
  Gem,
  Users,
  FileBarChart,
  UserCheck,
  ShieldCheck,
  Settings,
  X,
  Sparkles,
} from 'lucide-react';
import { isDateOverdue } from '../utils/formatters';

interface SidebarProps {
  currentView: string;
  onNavigate: (view: string) => void;
  isMobileOpen: boolean;
  onCloseMobile: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentView,
  onNavigate,
  isMobileOpen,
  onCloseMobile,
}) => {
  const { pieces, reservations, sales, storeSettings } = useApp();

  // Contadores dinâmicos para badges
  const disponiveisCount = pieces.filter((p) => p.status === 'Disponível').length;
  const reservasCount = reservations.filter((r) => r.status === 'Ativa').length;

  const parcelasVencidasCount = sales.reduce((total, sale) => {
    if (sale.status === 'Cancelada' || !sale.parcelas) return total;
    const vencidas = sale.parcelas.filter(
      (p) =>
        p.status === 'Vencida' ||
        (p.status === 'Pendente' && isDateOverdue(p.dataVencimento))
    );
    return total + vencidas.length;
  }, 0);

  const navItems = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: LayoutDashboard,
    },
    {
      id: 'vendas',
      label: 'Vendas',
      icon: ShoppingBag,
    },
    {
      id: 'reservas',
      label: 'Reservas',
      icon: Clock,
      badge: reservasCount > 0 ? reservasCount : null,
      badgeColor: 'bg-amber-100 text-amber-800 border-amber-200',
    },
    {
      id: 'parcelas',
      label: 'Parcelas',
      icon: Receipt,
      badge: parcelasVencidasCount > 0 ? parcelasVencidasCount : null,
      badgeColor: 'bg-rose-100 text-rose-800 border-rose-200 font-bold',
    },
    {
      id: 'estoque',
      label: 'Peças em estoque',
      icon: Gem,
      badge: disponiveisCount > 0 ? disponiveisCount : null,
      badgeColor: 'bg-stone-100 text-stone-700 border-stone-200',
    },
    {
      id: 'clientes',
      label: 'Clientes',
      icon: Users,
    },
    {
      id: 'relatorios',
      label: 'Relatórios',
      icon: FileBarChart,
    },
    {
      id: 'usuarios',
      label: 'Usuários',
      icon: UserCheck,
    },
    {
      id: 'auditoria',
      label: 'Auditoria',
      icon: ShieldCheck,
    },
    {
      id: 'configuracoes',
      label: 'Configurações',
      icon: Settings,
    },
  ];

  const handleItemClick = (viewId: string) => {
    onNavigate(viewId);
    onCloseMobile();
  };

  const content = (
    <div className="flex flex-col h-full bg-white border-r border-stone-200/90 text-stone-800 select-none">
      {/* Topo: Marca e Identidade */}
      <div className="p-5 border-b border-stone-100 flex items-center justify-between">
        <Logo size="md" showText={true} />
        {isMobileOpen && (
          <button
            type="button"
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 text-stone-400 hover:text-stone-700 rounded-lg hover:bg-stone-100"
          >
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      {/* Tag de Prata 925 */}
      <div className="px-5 py-2.5 bg-stone-50 border-b border-stone-100 flex items-center justify-between text-xs text-stone-600">
        <span className="flex items-center gap-1.5 font-medium text-stone-700">
          <Sparkles className="w-3.5 h-3.5 text-stone-500" />
          Joalheria em Prata
        </span>
        <span className="px-2 py-0.5 rounded-full bg-stone-200/80 text-[10px] font-bold text-stone-700 tracking-wider">
          925 / 950
        </span>
      </div>

      {/* Lista de Navegação */}
      <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = currentView === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => handleItemClick(item.id)}
              className={`w-full flex items-center justify-between px-3.5 py-2.5 rounded-xl text-sm font-medium transition-all group ${
                isActive
                  ? 'bg-stone-900 text-white shadow-xs font-semibold'
                  : 'text-stone-600 hover:text-stone-900 hover:bg-stone-100/80'
              }`}
            >
              <div className="flex items-center gap-3">
                <Icon
                  className={`w-4 h-4 transition-transform group-hover:scale-110 ${
                    isActive ? 'text-stone-100' : 'text-stone-500'
                  }`}
                />
                <span className="truncate">{item.label}</span>
              </div>

              {item.badge !== null && item.badge !== undefined && (
                <span
                  className={`px-2 py-0.5 text-xs rounded-full border ${
                    isActive
                      ? 'bg-stone-800 text-white border-stone-700'
                      : item.badgeColor || 'bg-stone-100 text-stone-700'
                  }`}
                >
                  {item.badge}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {/* Instalação do App / Guia iOS */}
      <div className="px-3 py-2 border-t border-stone-100">
        <PWAInstallButton variant="sidebar" />
      </div>

      {/* Rodapé do Menu: Informações da Loja */}
      <div className="p-4 border-t border-stone-100 bg-stone-50/60">
        <div className="text-xs font-semibold text-stone-800 truncate">
          {storeSettings.nomeLoja}
        </div>
        <div className="text-[11px] text-stone-500 truncate mt-0.5">
          {storeSettings.instagram}
        </div>
      </div>
    </div>
  );

  return (
    <>
      {/* Sidebar Desktop Fixa */}
      <aside className="hidden lg:block w-64 shrink-0 h-screen sticky top-0">
        {content}
      </aside>

      {/* Drawer Mobile */}
      {isMobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-stone-900/40 backdrop-blur-xs transition-opacity"
            onClick={onCloseMobile}
          />
          <div className="relative w-72 max-w-[85vw] h-full shadow-2xl z-10 animate-in slide-in-from-left duration-200">
            {content}
          </div>
        </div>
      )}
    </>
  );
};
