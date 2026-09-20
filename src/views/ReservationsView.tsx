import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { Reservation, Piece } from '../types';
import { StatusBadge } from '../components/common/StatusBadge';
import { Modal } from '../components/common/Modal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import {
  formatCurrency,
  formatDateBR,
  isDateOverdue,
} from '../utils/formatters';
import {
  Clock,
  Plus,
  Search,
  CheckCircle,
  XCircle,
  AlertTriangle,
  User,
  ShoppingBag,
  MessageSquare,
  Calendar,
  Sparkles,
} from 'lucide-react';

interface ReservationsViewProps {
  onConvertReservationToSale: (piece: Piece, customerId?: string) => void;
  preSelectedPiece?: Piece | null;
  onClearPreSelectedPiece?: () => void;
}

export const ReservationsView: React.FC<ReservationsViewProps> = ({
  onConvertReservationToSale,
  preSelectedPiece,
  onClearPreSelectedPiece,
}) => {
  const { reservations, pieces, customers, createReservation, cancelReservation } = useApp();

  const [search, setSearch] = useState('');
  const [filterStatus, setFilterStatus] = useState('Todas');
  const [isNewReservationOpen, setIsNewReservationOpen] = useState(!!preSelectedPiece);
  const [cancellingRes, setCancellingRes] = useState<Reservation | null>(null);

  // Formulário Nova Reserva
  const [selectedPieceId, setSelectedPieceId] = useState<string>(preSelectedPiece?.id || '');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [canalOrigem, setCanalOrigem] = useState<'Instagram' | 'WhatsApp' | 'Presencial'>('Instagram');
  const [dataLimite, setDataLimite] = useState<string>(() => {
    const d = new Date();
    d.setDate(d.getDate() + 3); // padrão 3 dias de reserva
    return d.toISOString().split('T')[0];
  });
  const [observacoes, setObservacoes] = useState('');
  const [formError, setFormError] = useState('');

  // Peças disponíveis para reservar
  const availablePiecesToReserve = useMemo(() => {
    return pieces.filter((p) => p.status === 'Disponível');
  }, [pieces]);

  // Filtragem
  const filteredReservations = useMemo(() => {
    return reservations.filter((r) => {
      if (filterStatus !== 'Todas' && r.status !== filterStatus) return false;

      if (search.trim()) {
        const q = search.toLowerCase();
        const matchCli = r.clienteNome.toLowerCase().includes(q);
        const matchPeca = r.pecaNome.toLowerCase().includes(q) || r.pecaCodigo.toLowerCase().includes(q);
        if (!matchCli && !matchPeca) return false;
      }

      return true;
    });
  }, [reservations, filterStatus, search]);

  const handleCreateReservation = (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPieceId || !selectedCustomerId) {
      setFormError('Selecione uma joia e um cliente para a reserva.');
      return;
    }

    const [y, m, d] = dataLimite.split('-');
    const dataLimiteBR = `${d}/${m}/${y}`;

    const res = createReservation({
      pecaId: selectedPieceId,
      clienteId: selectedCustomerId,
      canalOrigem,
      dataLimite: dataLimiteBR,
      observacoes: observacoes.trim() || undefined,
    });

    if (!res.success) {
      setFormError(res.message);
      return;
    }

    setIsNewReservationOpen(false);
    setSelectedPieceId('');
    setSelectedCustomerId('');
    setObservacoes('');
    setFormError('');
    if (onClearPreSelectedPiece) onClearPreSelectedPiece();
  };

  const handleConfirmCancelReservation = (motivo: string) => {
    if (!cancellingRes) return;
    cancelReservation(cancellingRes.id, motivo);
    setCancellingRes(null);
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Topo: Título & Botão Nova Reserva */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-200">
        <div>
          <h1
            className="text-xl sm:text-2xl font-serif font-bold text-stone-900 tracking-tight"
            style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
          >
            Gestão de Reservas de Joias
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Bloqueie joias para clientes do Instagram com data de validade para evitar vendas duplicadas.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            setFormError('');
            setIsNewReservationOpen(true);
          }}
          className="px-4 py-2.5 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs flex items-center gap-2 self-start sm:self-auto cursor-pointer transition-all"
        >
          <Plus className="w-4 h-4" />
          <span>+ Nova Reserva</span>
        </button>
      </div>

      {/* Filtros */}
      <div className="p-4 bg-white rounded-2xl border border-stone-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="relative sm:col-span-2">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-3 pointer-events-none" />
            <input
              type="text"
              placeholder="Buscar por cliente, nome ou código da joia reservada..."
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
              <option value="Todas">Todas as Reservas</option>
              <option value="Ativa">Ativas</option>
              <option value="Concluída">Concluídas (Viraram Venda)</option>
              <option value="Cancelada">Canceladas</option>
              <option value="Expirada">Expiradas</option>
            </select>
          </div>
        </div>
      </div>

      {/* Grid de Reservas */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {filteredReservations.map((res) => {
          const isOverdue = res.status === 'Ativa' && !!res.dataLimite && isDateOverdue(res.dataLimite);
          const targetPiece = pieces.find((p) => p.id === res.pecaId);

          return (
            <div
              key={res.id}
              className={`p-4 rounded-2xl border bg-white shadow-xs flex flex-col justify-between space-y-3 transition-all ${
                isOverdue ? 'border-rose-300 bg-rose-50/20' : 'border-stone-200'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-[11px] font-mono font-bold bg-stone-100 text-stone-800 px-2 py-0.5 rounded">
                    {res.pecaCodigo}
                  </span>
                  <StatusBadge status={res.status} size="sm" />
                </div>

                <h3 className="text-sm font-semibold text-stone-900">{res.pecaNome}</h3>
                <div className="text-xs text-stone-500 font-medium mt-1 flex items-center gap-1.5">
                  <User className="w-3.5 h-3.5 text-stone-400" />
                  <span>{res.clienteNome}</span>
                  <span className="text-stone-300">•</span>
                  <span className="text-stone-400">{res.canalOrigem}</span>
                </div>

                <div className="mt-3 p-2.5 rounded-xl bg-stone-50 text-xs space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="text-stone-500">Reservado em:</span>
                    <span className="text-stone-700">{res.dataHoraReserva.split(' ')[0]}</span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className="text-stone-500">Data Limite:</span>
                    <span
                      className={`font-semibold ${
                        isOverdue ? 'text-rose-600 font-bold flex items-center gap-1' : 'text-stone-800'
                      }`}
                    >
                      {isOverdue && <AlertTriangle className="w-3 h-3" />}
                      {res.dataLimite}
                    </span>
                  </div>
                  {res.observacoes && (
                    <div className="text-[11px] text-stone-500 pt-1 border-t border-stone-200/60 truncate">
                      Obs: {res.observacoes}
                    </div>
                  )}
                </div>
              </div>

              {/* Ações da Reserva */}
              <div className="pt-2 border-t border-stone-100 flex items-center justify-between gap-2">
                {res.status === 'Ativa' ? (
                  <>
                    <button
                      type="button"
                      onClick={() => setCancellingRes(res)}
                      className="px-3 py-1.5 text-xs text-rose-700 hover:bg-rose-50 rounded-lg transition-colors"
                    >
                      Cancelar Reserva
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        if (targetPiece) {
                          onConvertReservationToSale(targetPiece, res.clienteId);
                        }
                      }}
                      className="px-3.5 py-1.5 bg-stone-900 hover:bg-stone-800 text-white rounded-lg text-xs font-bold flex items-center gap-1.5 shadow-xs"
                    >
                      <ShoppingBag className="w-3.5 h-3.5" />
                      <span>Concluir Venda</span>
                    </button>
                  </>
                ) : (
                  <div className="text-[11px] text-stone-400 italic">
                    {res.status === 'Concluída'
                      ? 'Reserva convertida em venda com sucesso.'
                      : 'Reserva finalizada.'}
                  </div>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {filteredReservations.length === 0 && (
        <div className="p-8 bg-white rounded-2xl border border-stone-200 text-center text-xs text-stone-400">
          Nenhuma reserva registrada ou encontrada para os filtros.
        </div>
      )}

      {/* MODAL: CRIAR NOVA RESERVA */}
      <Modal
        isOpen={isNewReservationOpen}
        onClose={() => {
          setIsNewReservationOpen(false);
          if (onClearPreSelectedPiece) onClearPreSelectedPiece();
        }}
        title="Reservar Joia para Cliente"
        subtitle="A peça ficará com status 'Reservada' e não poderá ser vendida para outros clientes."
        maxWidth="lg"
      >
        <form onSubmit={handleCreateReservation} className="space-y-4">
          {formError && (
            <div className="p-2.5 bg-rose-50 border border-rose-200 text-rose-700 text-xs rounded-xl">
              {formError}
            </div>
          )}

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Selecione a Joia *
            </label>
            <select
              value={selectedPieceId}
              onChange={(e) => setSelectedPieceId(e.target.value)}
              required
              className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 bg-white text-stone-800 font-medium"
            >
              <option value="">-- Escolha uma joia disponível --</option>
              {availablePiecesToReserve.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.codigoInterno} - {p.nome} ({p.tipoPrata}) - {formatCurrency(p.precoVenda)}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Selecione o Cliente *
            </label>
            <select
              value={selectedCustomerId}
              onChange={(e) => setSelectedCustomerId(e.target.value)}
              required
              className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 bg-white text-stone-800"
            >
              <option value="">-- Escolha o cliente cadastrado --</option>
              {customers.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.nomeCompleto} {c.whatsapp ? `(${c.whatsapp})` : ''}
                </option>
              ))}
            </select>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Canal da Reserva
              </label>
              <select
                value={canalOrigem}
                onChange={(e) => setCanalOrigem(e.target.value as any)}
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 bg-white text-stone-800"
              >
                <option value="Instagram">Instagram</option>
                <option value="WhatsApp">WhatsApp</option>
                <option value="Presencial">Presencial</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Data Limite da Reserva *
              </label>
              <input
                type="date"
                value={dataLimite}
                onChange={(e) => setDataLimite(e.target.value)}
                required
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 bg-white text-stone-800"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Observações da Reserva
            </label>
            <input
              type="text"
              placeholder="Ex: Cliente vai passar para buscar na sexta-feira à tarde."
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
            />
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
            <button
              type="button"
              onClick={() => setIsNewReservationOpen(false)}
              className="px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 rounded-xl"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs"
            >
              Confirmar Reserva
            </button>
          </div>
        </form>
      </Modal>

      {/* DIÁLOGO CANCELAR RESERVA COM MOTIVO */}
      <ConfirmDialog
        isOpen={!!cancellingRes}
        onClose={() => setCancellingRes(null)}
        onConfirm={handleConfirmCancelReservation}
        title="Cancelar Reserva de Joia"
        message="A peça retornará imediatamente para o status 'Disponível' para que outros clientes possam adquiri-la."
        requireReason={true}
        reasonPlaceholder="Informe o motivo do cancelamento (ex: Cliente desistiu ou não respondeu)..."
        confirmButtonText="Cancelar Reserva"
        confirmButtonVariant="warning"
      />
    </div>
  );
};
