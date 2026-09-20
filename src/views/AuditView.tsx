import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { AuditLog } from '../types';
import {
  ShieldCheck,
  Search,
  Filter,
  User,
  Calendar,
  AlertTriangle,
  Info,
  CheckCircle,
  Clock,
} from 'lucide-react';

export const AuditView: React.FC = () => {
  const { auditLogs } = useApp();

  const [search, setSearch] = useState('');
  const [filterAction, setFilterAction] = useState('Todas');
  const [filterUser, setFilterUser] = useState('Todos');

  // Lista única de usuários nos logs
  const usersInLogs = useMemo(() => {
    const set = new Set(auditLogs.map((l) => l.usuarioNome));
    return ['Todos', ...Array.from(set)];
  }, [auditLogs]);

  // Lista de ações para filtro
  const actionsList = useMemo(() => {
    const set = new Set(auditLogs.map((l) => l.acao));
    return ['Todas', ...Array.from(set)];
  }, [auditLogs]);

  // Filtragem
  const filteredLogs = useMemo(() => {
    return auditLogs.filter((log) => {
      if (filterAction !== 'Todas' && log.acao !== filterAction) return false;
      if (filterUser !== 'Todos' && log.usuarioNome !== filterUser) return false;

      if (search.trim()) {
        const q = search.toLowerCase();
        const matchDesc = log.descricao?.toLowerCase().includes(q) || false;
        const matchTarget = log.registroAfetado?.toLowerCase().includes(q) || false;
        const matchMotivo = log.motivo?.toLowerCase().includes(q) || false;
        if (!matchDesc && !matchTarget && !matchMotivo) return false;
      }

      return true;
    });
  }, [auditLogs, filterAction, filterUser, search]);

  const getActionBadgeClass = (acao: string) => {
    if (acao.includes('Cancelamento') || acao.includes('Inativação') || acao.includes('Devolução')) {
      return 'bg-rose-50 text-rose-700 border-rose-200';
    }
    if (acao.includes('Venda') || acao.includes('Pagamento')) {
      return 'bg-emerald-50 text-emerald-700 border-emerald-200';
    }
    if (acao.includes('Reserva')) {
      return 'bg-amber-50 text-amber-800 border-amber-200';
    }
    return 'bg-stone-100 text-stone-700 border-stone-200';
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Topo */}
      <div className="pb-2 border-b border-stone-200">
        <h1
          className="text-xl sm:text-2xl font-serif font-bold text-stone-900 tracking-tight"
          style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
        >
          Trilha de Auditoria & Segurança
        </h1>
        <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
          Histórico imutável de todas as ações operacionais, alterações de preços, baixas e cancelamentos justificados.
        </p>
      </div>

      {/* Filtros */}
      <div className="p-4 bg-white rounded-2xl border border-stone-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-3 pointer-events-none" />
            <input
              type="text"
              placeholder="Buscar por descrição, código ou motivo..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full text-xs sm:text-sm pl-9 pr-3 py-2 rounded-xl border border-stone-300 text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-900"
            />
          </div>

          <div>
            <select
              value={filterAction}
              onChange={(e) => setFilterAction(e.target.value)}
              className="w-full text-xs sm:text-sm p-2 rounded-xl border border-stone-300 bg-stone-50/50 text-stone-800 font-medium"
            >
              {actionsList.map((a) => (
                <option key={a} value={a}>
                  {a}
                </option>
              ))}
            </select>
          </div>

          <div>
            <select
              value={filterUser}
              onChange={(e) => setFilterUser(e.target.value)}
              className="w-full text-xs sm:text-sm p-2 rounded-xl border border-stone-300 bg-stone-50/50 text-stone-800"
            >
              {usersInLogs.map((u) => (
                <option key={u} value={u}>
                  {u === 'Todos' ? 'Todos os Usuários' : `Usuário: ${u}`}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Tabela de Logs */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 font-semibold uppercase text-[11px] tracking-wider">
              <tr>
                <th className="p-3.5">Data e Hora</th>
                <th className="p-3.5">Ação Realizada</th>
                <th className="p-3.5">Registro Afetado</th>
                <th className="p-3.5">Detalhes / Justificativa</th>
                <th className="p-3.5">Responsável</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-stone-800">
              {filteredLogs.map((log) => (
                <tr key={log.id} className="hover:bg-stone-50/70 transition-colors">
                  <td className="p-3.5 text-stone-500 whitespace-nowrap text-xs">
                    {log.dataHora}
                  </td>

                  <td className="p-3.5">
                    <span
                      className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${getActionBadgeClass(
                        log.acao
                      )}`}
                    >
                      {log.acao}
                    </span>
                  </td>

                  <td className="p-3.5 font-mono font-bold text-xs text-stone-900">
                    {log.registroAfetado || '-'}
                  </td>

                  <td className="p-3.5 text-xs text-stone-700 max-w-md">
                    <div>{log.descricao}</div>
                    {log.motivo && (
                      <div className="mt-1 p-1.5 rounded-lg bg-rose-50/80 border border-rose-200/60 text-[11px] text-rose-800 font-medium">
                        <strong>Motivo obrigatório:</strong> {log.motivo}
                      </div>
                    )}
                  </td>

                  <td className="p-3.5 text-stone-600 text-xs">
                    <div className="flex items-center gap-1.5 font-medium">
                      <User className="w-3.5 h-3.5 text-stone-400" />
                      <span>{log.usuarioNome}</span>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
