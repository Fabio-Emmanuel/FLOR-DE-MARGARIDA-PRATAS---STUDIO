import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { Sale, SaleStatus } from '../types';
import { StatusBadge } from '../components/common/StatusBadge';
import { Modal } from '../components/common/Modal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import {
  formatCurrency,
  formatDateBR,
  getCurrentDateBR,
  isDateOverdue,
} from '../utils/formatters';
import {
  Search,
  Filter,
  PlusCircle,
  Eye,
  MessageSquare,
  XCircle,
  RotateCcw,
  ShoppingBag,
  Calendar,
  CreditCard,
  User,
  CheckCircle,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Receipt,
  Sparkles,
} from 'lucide-react';

interface SalesViewProps {
  onOpenNewSale: () => void;
  onOpenMessageModal: (sale: Sale) => void;
}

export const SalesView: React.FC<SalesViewProps> = ({
  onOpenNewSale,
  onOpenMessageModal,
}) => {
  const { sales, cancelSale, returnPieceFromSale, payInstallment } = useApp();

  // Filtros
  const [search, setSearch] = useState('');
  const [filterCanal, setFilterCanal] = useState('Todos');
  const [filterTipo, setFilterTipo] = useState('Todos');
  const [filterStatus, setFilterStatus] = useState('Todos');
  const [filterPagamento, setFilterPagamento] = useState('Todos');

  // Paginação
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 10;

  // Modais de Ação
  const [selectedSaleDetails, setSelectedSaleDetails] = useState<Sale | null>(null);
  const [cancellingSale, setCancellingSale] = useState<Sale | null>(null);
  const [returningItem, setReturningItem] = useState<{ sale: Sale; pecaId: string; pecaNome: string } | null>(null);

  // Filtrar Vendas
  const filteredSales = useMemo(() => {
    return sales.filter((s) => {
      // Busca
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchNum = s.numeroVenda.toLowerCase().includes(q);
        const matchCli = s.clienteNome?.toLowerCase().includes(q) || false;
        const matchPeca = s.itens.some(
          (i) => i.nome.toLowerCase().includes(q) || i.codigoInterno.toLowerCase().includes(q)
        );
        if (!matchNum && !matchCli && !matchPeca) return false;
      }

      // Canal
      if (filterCanal !== 'Todos' && s.canalVenda !== filterCanal) return false;

      // Tipo
      if (filterTipo !== 'Todos' && s.tipoVenda !== filterTipo) return false;

      // Status
      if (filterStatus !== 'Todos' && s.status !== filterStatus) return false;

      // Pagamento
      if (filterPagamento !== 'Todos' && s.formaPagamento !== filterPagamento) return false;

      return true;
    });
  }, [sales, search, filterCanal, filterTipo, filterStatus, filterPagamento]);

  // Paginação
  const totalPages = Math.ceil(filteredSales.length / itemsPerPage) || 1;
  const paginatedSales = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredSales.slice(start, start + itemsPerPage);
  }, [filteredSales, currentPage]);

  // Executar Cancelamento de Venda
  const handleConfirmCancelSale = (motivo: string) => {
    if (!cancellingSale) return;
    const res = cancelSale(cancellingSale.id, motivo);
    if (!res.success) {
      alert(res.message);
    }
    setCancellingSale(null);
    if (selectedSaleDetails?.id === cancellingSale.id) {
      setSelectedSaleDetails(null);
    }
  };

  // Executar Devolução de Peça
  const handleConfirmReturnItem = (motivo: string) => {
    if (!returningItem) return;
    const res = returnPieceFromSale(returningItem.sale.id, returningItem.pecaId, motivo, 'Disponível');
    if (!res.success) {
      alert(res.message);
    }
    setReturningItem(null);
    if (selectedSaleDetails?.id === returningItem.sale.id) {
      // Atualizar venda aberta nos detalhes
      const updated = sales.find((s) => s.id === returningItem.sale.id);
      setSelectedSaleDetails(updated || null);
    }
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Cabeçalho da Visão de Vendas */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-200">
        <div>
          <h1
            className="text-xl sm:text-2xl font-serif font-bold text-stone-900 tracking-tight"
            style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
          >
            Gestão de Vendas (Instagram & Direto)
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Registro, cancelamento com estorno automático no estoque e geração de mensagens de pós-venda.
          </p>
        </div>

        <button
          type="button"
          onClick={onOpenNewSale}
          className="px-4 py-2.5 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs flex items-center gap-2 self-start sm:self-auto cursor-pointer transition-all"
        >
          <PlusCircle className="w-4 h-4 text-stone-200" />
          <span>Registrar Nova Venda</span>
        </button>
      </div>

      {/* Filtros e Busca */}
      <div className="p-4 bg-white rounded-2xl border border-stone-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative sm:col-span-2 lg:col-span-2">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-3 pointer-events-none" />
            <input
              type="text"
              placeholder="Buscar por número (VND-...), cliente ou peça..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full text-xs sm:text-sm pl-9 pr-3 py-2 rounded-xl border border-stone-300 text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-900"
            />
          </div>

          <div>
            <select
              value={filterCanal}
              onChange={(e) => {
                setFilterCanal(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full text-xs sm:text-sm p-2 rounded-xl border border-stone-300 bg-stone-50/50 text-stone-800"
            >
              <option value="Todos">Todos os Canais</option>
              <option value="Instagram">Instagram</option>
              <option value="WhatsApp">WhatsApp</option>
              <option value="Venda direta">Venda direta</option>
              <option value="Outro">Outro</option>
            </select>
          </div>

          <div>
            <select
              value={filterTipo}
              onChange={(e) => {
                setFilterTipo(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full text-xs sm:text-sm p-2 rounded-xl border border-stone-300 bg-stone-50/50 text-stone-800"
            >
              <option value="Todos">Tipo: Todos</option>
              <option value="À vista">À vista</option>
              <option value="Parcelada">Parcelada</option>
            </select>
          </div>

          <div>
            <select
              value={filterStatus}
              onChange={(e) => {
                setFilterStatus(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full text-xs sm:text-sm p-2 rounded-xl border border-stone-300 bg-stone-50/50 text-stone-800 font-medium"
            >
              <option value="Todos">Status: Todos</option>
              <option value="Concluída">Concluída</option>
              <option value="Em aberto">Em aberto</option>
              <option value="Cancelada">Cancelada</option>
            </select>
          </div>
        </div>
      </div>

      {/* Tabela de Vendas */}
      <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs sm:text-sm">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 font-semibold uppercase text-[11px] tracking-wider">
              <tr>
                <th className="p-3.5">Número / Data</th>
                <th className="p-3.5">Cliente</th>
                <th className="p-3.5">Canal</th>
                <th className="p-3.5">Joias Vendidas</th>
                <th className="p-3.5">Tipo / Pagamento</th>
                <th className="p-3.5">Valor Final</th>
                <th className="p-3.5">Status</th>
                <th className="p-3.5 text-right">Ações</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-stone-800">
              {paginatedSales.length > 0 ? (
                paginatedSales.map((sale) => (
                  <tr key={sale.id} className="hover:bg-stone-50/70 transition-colors">
                    <td className="p-3.5">
                      <div className="font-mono font-bold text-xs text-stone-900 bg-stone-100 px-1.5 py-0.5 rounded inline-block">
                        {sale.numeroVenda}
                      </div>
                      <div className="text-[11px] text-stone-400 mt-1 flex items-center gap-1">
                        <Calendar className="w-3 h-3 text-stone-400" />
                        <span>{sale.dataHora}</span>
                      </div>
                    </td>

                    <td className="p-3.5">
                      <div className="font-semibold text-stone-900">
                        {sale.clienteNome || 'Cliente não informado'}
                      </div>
                      {sale.clienteWhatsapp && (
                        <div className="text-[11px] text-stone-400">{sale.clienteWhatsapp}</div>
                      )}
                    </td>

                    <td className="p-3.5">
                      <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-stone-100 text-stone-700">
                        {sale.canalVenda}
                      </span>
                    </td>

                    <td className="p-3.5">
                      <div className="text-xs font-medium text-stone-800">
                        {sale.itens.reduce((acc, i) => acc + (i.quantidade || 1), 0)} peça(s) ({sale.itens.length} modelo{sale.itens.length > 1 ? 's' : ''})
                      </div>
                      <div className="text-[11px] text-stone-400 truncate max-w-[200px]" title={sale.itens.map(i => `${i.quantidade && i.quantidade > 1 ? `${i.quantidade}x ` : ''}${i.nome}`).join(', ')}>
                        {sale.itens.map((i) => `${i.quantidade && i.quantidade > 1 ? `${i.quantidade}x ` : ''}${i.nome}`).join(', ')}
                      </div>
                    </td>

                    <td className="p-3.5">
                      <div className="font-medium text-stone-800">{sale.tipoVenda}</div>
                      <div className="text-[11px] text-stone-400">{sale.formaPagamento}</div>
                    </td>

                    <td className="p-3.5">
                      <div className="font-bold text-stone-900">{formatCurrency(sale.valorFinal)}</div>
                      {sale.desconto > 0 && (
                        <div className="text-[10px] text-rose-500 font-medium">
                          Desc: -{formatCurrency(sale.desconto)}
                        </div>
                      )}
                    </td>

                    <td className="p-3.5">
                      <StatusBadge status={sale.status} size="sm" />
                    </td>

                    <td className="p-3.5 text-right">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => setSelectedSaleDetails(sale)}
                          className="p-1.5 text-stone-500 hover:text-stone-900 rounded-lg hover:bg-stone-100"
                          title="Ver Detalhes da Venda"
                        >
                          <Eye className="w-4 h-4" />
                        </button>

                        <button
                          type="button"
                          onClick={() => onOpenMessageModal(sale)}
                          className="p-1.5 text-stone-500 hover:text-emerald-700 rounded-lg hover:bg-emerald-50"
                          title="Gerar Mensagem para Cliente"
                        >
                          <MessageSquare className="w-4 h-4" />
                        </button>

                        {sale.status !== 'Cancelada' && (
                          <button
                            type="button"
                            onClick={() => setCancellingSale(sale)}
                            className="p-1.5 text-stone-400 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                            title="Cancelar Venda com Motivo"
                          >
                            <XCircle className="w-4 h-4" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="p-8 text-center text-xs text-stone-400">
                    Nenhuma venda encontrada com os filtros aplicados.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Paginação */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between p-3 bg-white rounded-2xl border border-stone-200 text-xs">
          <span className="text-stone-500">
            Página <strong>{currentPage}</strong> de <strong>{totalPages}</strong> ({filteredSales.length} vendas)
          </span>
          <div className="flex items-center gap-1">
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              disabled={currentPage === 1}
              className="p-1.5 rounded-lg border border-stone-200 text-stone-600 disabled:opacity-40 hover:bg-stone-50"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              disabled={currentPage === totalPages}
              className="p-1.5 rounded-lg border border-stone-200 text-stone-600 disabled:opacity-40 hover:bg-stone-50"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* MODAL: DETALHES COMPLETOS DA VENDA */}
      <Modal
        isOpen={!!selectedSaleDetails}
        onClose={() => setSelectedSaleDetails(null)}
        title={
          <div className="flex items-center gap-2">
            <ShoppingBag className="w-5 h-5 text-stone-800" />
            <span>Venda {selectedSaleDetails?.numeroVenda}</span>
          </div>
        }
        subtitle={`Registrada em ${selectedSaleDetails?.dataHora} • Canal: ${selectedSaleDetails?.canalVenda}`}
        maxWidth="3xl"
      >
        {selectedSaleDetails && (
          <div className="space-y-5">
            {/* Linha de Status & Ações Rápidas */}
            <div className="p-3 bg-stone-50 rounded-xl flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span className="text-xs text-stone-500">Status do Pedido:</span>
                <StatusBadge status={selectedSaleDetails.status} />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => onOpenMessageModal(selectedSaleDetails)}
                  className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold flex items-center gap-1.5 shadow-xs"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Gerar Mensagem</span>
                </button>

                {selectedSaleDetails.status !== 'Cancelada' && (
                  <button
                    type="button"
                    onClick={() => setCancellingSale(selectedSaleDetails)}
                    className="px-3 py-1.5 bg-white border border-rose-200 text-rose-700 hover:bg-rose-50 rounded-lg text-xs font-semibold flex items-center gap-1"
                  >
                    <XCircle className="w-3.5 h-3.5" />
                    <span>Cancelar Venda</span>
                  </button>
                )}
              </div>
            </div>

            {/* Dados do Cliente e Pagamento */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="p-3 bg-white rounded-xl border border-stone-200 space-y-1.5">
                <div className="font-bold text-stone-800 uppercase tracking-wider text-[10px]">
                  Dados do Cliente
                </div>
                <div className="font-semibold text-stone-900 text-sm">
                  {selectedSaleDetails.clienteNome || 'Não Identificado'}
                </div>
                {selectedSaleDetails.clienteWhatsapp && (
                  <div className="text-stone-500">WhatsApp: {selectedSaleDetails.clienteWhatsapp}</div>
                )}
              </div>

              <div className="p-3 bg-white rounded-xl border border-stone-200 space-y-1.5">
                <div className="font-bold text-stone-800 uppercase tracking-wider text-[10px]">
                  Condições de Pagamento
                </div>
                <div className="text-stone-700">
                  Tipo: <strong>{selectedSaleDetails.tipoVenda}</strong>
                </div>
                <div className="text-stone-700">
                  Forma: <strong>{selectedSaleDetails.formaPagamento}</strong>
                </div>
                {selectedSaleDetails.dataPagamento && (
                  <div className="text-stone-500">Pago em: {selectedSaleDetails.dataPagamento}</div>
                )}
              </div>
            </div>

            {/* Lista de Joias da Venda */}
            <div className="space-y-2">
              <div className="font-bold text-stone-800 uppercase tracking-wider text-xs">
                Joias Adquiridas ({selectedSaleDetails.itens.reduce((acc, i) => acc + (i.quantidade || 1), 0)} un. / {selectedSaleDetails.itens.length} modelo(s))
              </div>
              <div className="border border-stone-200 rounded-xl divide-y divide-stone-100 overflow-hidden bg-white">
                {selectedSaleDetails.itens.map((item) => (
                  <div key={item.pecaId} className="p-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3">
                      {item.foto && (
                        <img
                          src={item.foto}
                          alt={item.nome}
                          className="w-10 h-10 object-cover rounded-lg border border-stone-200"
                        />
                      )}
                      <div>
                        <div className="flex items-center gap-1.5">
                          <span className="text-[10px] font-mono font-bold bg-stone-100 px-1.5 py-0.2 rounded text-stone-800">
                            {item.codigoInterno}
                          </span>
                          <span className="text-xs sm:text-sm font-semibold text-stone-900">{item.nome}</span>
                        </div>
                        <div className="text-[11px] text-stone-400 mt-0.5 flex flex-wrap items-center gap-2">
                          <span>{item.categoria} {item.tamanho ? `• Tam: ${item.tamanho}` : ''}</span>
                          <span className="text-stone-700 font-semibold bg-stone-100 px-1.5 py-0.2 rounded text-[10px]">
                            {item.quantidade || 1} {item.quantidade === 1 ? 'unidade' : 'unidades'}
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-3">
                      <div className="text-right">
                        <div className="text-xs sm:text-sm font-bold text-stone-900">
                          {formatCurrency(item.precoUnitario * (item.quantidade || 1))}
                        </div>
                        {(item.quantidade || 1) > 1 && (
                          <div className="text-[10px] text-stone-400">
                            {item.quantidade}x {formatCurrency(item.precoUnitario)}
                          </div>
                        )}
                      </div>

                      {/* Ação de Devolução Individual da Peça */}
                      {selectedSaleDetails.status !== 'Cancelada' && (
                        <button
                          type="button"
                          onClick={() =>
                            setReturningItem({
                              sale: selectedSaleDetails,
                              pecaId: item.pecaId,
                              pecaNome: item.nome,
                            })
                          }
                          className="p-1.5 text-stone-400 hover:text-amber-700 hover:bg-amber-50 rounded-lg text-xs"
                          title="Registrar devolução desta peça com motivo"
                        >
                          <RotateCcw className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Se for Parcelada: Detalhamento de Parcelas */}
            {selectedSaleDetails.tipoVenda === 'Parcelada' && selectedSaleDetails.parcelas && (
              <div className="space-y-2">
                <div className="font-bold text-stone-800 uppercase tracking-wider text-xs flex items-center justify-between">
                  <span>Detalhamento das Parcelas</span>
                  <span className="text-[11px] font-normal text-stone-500">
                    Clique em &ldquo;Dar Baixa&rdquo; para registrar pagamentos recebidos
                  </span>
                </div>
                <div className="border border-stone-200 rounded-xl divide-y divide-stone-100 overflow-hidden bg-white">
                  {selectedSaleDetails.parcelas.map((p) => {
                    const isOverdue = p.status === 'Vencida' || (p.status === 'Pendente' && isDateOverdue(p.dataVencimento));
                    return (
                      <div key={p.id} className="p-3 flex items-center justify-between text-xs hover:bg-stone-50">
                        <div className="flex items-center gap-3">
                          <span className="font-semibold text-stone-800">
                            Parcela {p.numeroParcela}/{p.totalParcelas}
                          </span>
                          <span className="text-stone-500">
                            Vencimento: <strong className={isOverdue ? 'text-rose-600' : 'text-stone-700'}>{formatDateBR(p.dataVencimento)}</strong>
                          </span>
                        </div>

                        <div className="flex items-center gap-3">
                          <span className="font-bold text-stone-900">{formatCurrency(p.valor)}</span>
                          <StatusBadge status={p.status} size="sm" />

                          {p.status !== 'Paga' && selectedSaleDetails.status !== 'Cancelada' && (
                            <button
                              type="button"
                              onClick={() => {
                                payInstallment(
                                  selectedSaleDetails.id,
                                  p.id,
                                  p.valor,
                                  getCurrentDateBR()
                                );
                                const upd = sales.find((s) => s.id === selectedSaleDetails.id);
                                setSelectedSaleDetails(upd || null);
                              }}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-xs font-semibold cursor-pointer"
                            >
                              Dar Baixa
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Totais Finais */}
            <div className="p-4 bg-stone-900 text-white rounded-xl flex items-center justify-between text-xs sm:text-sm">
              <div>
                <span>Valor dos Produtos: {formatCurrency(selectedSaleDetails.valorProdutos)}</span>
                {selectedSaleDetails.desconto > 0 && (
                  <span className="ml-3 text-rose-300">
                    Desconto: -{formatCurrency(selectedSaleDetails.desconto)}
                  </span>
                )}
              </div>
              <div className="text-base sm:text-lg font-bold">
                Total: {formatCurrency(selectedSaleDetails.valorFinal)}
              </div>
            </div>

            {/* Motivo de Cancelamento se houver */}
            {selectedSaleDetails.status === 'Cancelada' && selectedSaleDetails.motivoCancelamento && (
              <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs">
                <strong>Motivo do cancelamento:</strong> {selectedSaleDetails.motivoCancelamento}
              </div>
            )}
          </div>
        )}
      </Modal>

      {/* DIÁLOGO DE CANCELAMENTO DE VENDA COM MOTIVO OBRIGATÓRIO */}
      <ConfirmDialog
        isOpen={!!cancellingSale}
        onClose={() => setCancellingSale(null)}
        onConfirm={handleConfirmCancelSale}
        title={`Cancelar Venda ${cancellingSale?.numeroVenda}`}
        message="Ao cancelar a venda, todas as peças correspondentes retornarão automaticamente para o status 'Disponível' no estoque e quaisquer parcelas em aberto serão estornadas. Esta ação será auditada no sistema."
        requireReason={true}
        reasonPlaceholder="Informe detalhadamente o motivo do cancelamento (ex: Desistência do cliente via Direct)..."
        confirmButtonText="Confirmar Cancelamento"
        confirmButtonVariant="danger"
      />

      {/* DIÁLOGO DE DEVOLUÇÃO INDIVIDUAL DE PEÇA COM MOTIVO OBRIGATÓRIO */}
      <ConfirmDialog
        isOpen={!!returningItem}
        onClose={() => setReturningItem(null)}
        onConfirm={handleConfirmReturnItem}
        title={`Registrar Devolução: ${returningItem?.pecaNome}`}
        message="A joia será marcada como 'Devolvida' e reinserida na gestão do estoque. O valor correspondente será registrado no histórico de movimentação da peça."
        requireReason={true}
        reasonPlaceholder="Informe o motivo da devolução (ex: Tamanho do aro não serviu, cliente optou por troca)..."
        confirmButtonText="Confirmar Devolução"
        confirmButtonVariant="warning"
      />
    </div>
  );
};
