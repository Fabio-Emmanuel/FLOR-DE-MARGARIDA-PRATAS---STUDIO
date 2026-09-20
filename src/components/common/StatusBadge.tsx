import React from 'react';
import { PieceStatus, InstallmentStatus, SaleStatus } from '../../types';

interface StatusBadgeProps {
  status: PieceStatus | InstallmentStatus | SaleStatus | 'Ativa' | 'Concluída em Venda' | 'Expirada' | string;
  size?: 'sm' | 'md';
}

export const StatusBadge: React.FC<StatusBadgeProps> = ({ status, size = 'md' }) => {
  const sizeClasses = size === 'sm' ? 'px-2 py-0.5 text-xs' : 'px-2.5 py-1 text-xs font-medium';

  const getStyle = () => {
    switch (status) {
      // Peças
      case 'Disponível':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200 ring-1 ring-emerald-500/20';
      case 'Reservada':
        return 'bg-amber-50 text-amber-800 border-amber-200 ring-1 ring-amber-500/20';
      case 'Vendida':
        return 'bg-stone-100 text-stone-700 border-stone-300 ring-1 ring-stone-400/20';
      case 'Devolvida':
        return 'bg-purple-50 text-purple-700 border-purple-200 ring-1 ring-purple-500/20';
      case 'Perdida ou avariada':
        return 'bg-rose-50 text-rose-700 border-rose-200 ring-1 ring-rose-500/20';
      case 'Inativa':
        return 'bg-stone-200 text-stone-600 border-stone-300 ring-1 ring-stone-400/20';

      // Parcelas
      case 'Paga':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200 ring-1 ring-emerald-500/20';
      case 'Pendente':
        return 'bg-blue-50 text-blue-700 border-blue-200 ring-1 ring-blue-500/20';
      case 'Vencida':
        return 'bg-rose-50 text-rose-800 border-rose-200 ring-1 ring-rose-600/30 animate-pulse font-semibold';
      case 'Cancelada':
        return 'bg-stone-100 text-stone-500 border-stone-200 line-through';

      // Vendas
      case 'Concluída':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Devolvida Parcialmente':
        return 'bg-orange-50 text-orange-800 border-orange-200';
      case 'Devolvida Totalmente':
        return 'bg-purple-50 text-purple-700 border-purple-200';

      // Reservas
      case 'Ativa':
        return 'bg-amber-50 text-amber-800 border-amber-200 ring-1 ring-amber-500/20';
      case 'Concluída em Venda':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'Expirada':
        return 'bg-stone-100 text-stone-600 border-stone-200';

      default:
        return 'bg-stone-100 text-stone-700 border-stone-200';
    }
  };

  const getDotColor = () => {
    switch (status) {
      case 'Disponível':
      case 'Paga':
      case 'Concluída':
      case 'Concluída em Venda':
        return 'bg-emerald-500';
      case 'Reservada':
      case 'Ativa':
        return 'bg-amber-500';
      case 'Pendente':
        return 'bg-blue-500';
      case 'Vencida':
      case 'Perdida ou avariada':
        return 'bg-rose-500';
      case 'Devolvida':
      case 'Devolvida Totalmente':
      case 'Devolvida Parcialmente':
        return 'bg-purple-500';
      default:
        return 'bg-stone-400';
    }
  };

  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border ${sizeClasses} ${getStyle()} tracking-wide whitespace-nowrap`}
    >
      <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${getDotColor()}`} />
      <span>{status}</span>
    </span>
  );
};
