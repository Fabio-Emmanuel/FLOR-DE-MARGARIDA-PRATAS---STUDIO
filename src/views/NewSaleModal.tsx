import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { Piece, Customer, SalesChannel, PaymentMethod, SaleType, Sale } from '../types';
import { Modal } from '../components/common/Modal';
import { StatusBadge } from '../components/common/StatusBadge';
import {
  formatCurrency,
  formatDateBR,
  getCurrentDateBR,
  parseBRDateToISO,
} from '../utils/formatters';
import {
  Search,
  Plus,
  Trash2,
  CheckCircle,
  UserPlus,
  ShoppingBag,
  CreditCard,
  Percent,
  Calendar,
  Sparkles,
  MessageSquare,
} from 'lucide-react';

interface NewSaleModalProps {
  isOpen: boolean;
  onClose: () => void;
  preSelectedPiece?: Piece | null;
  onSaleCreated?: (sale: Sale) => void;
}

export const NewSaleModal: React.FC<NewSaleModalProps> = ({
  isOpen,
  onClose,
  preSelectedPiece,
  onSaleCreated,
}) => {
  const { pieces, customers, addCustomer, createSale, reservations, syncWithServer } = useApp();

  // Estado do Carrinho / Peças com Quantidade
  const [cartItems, setCartItems] = useState<{ piece: Piece; quantidade: number }[]>([]);
  const [searchPieceQuery, setSearchPieceQuery] = useState('');
  const [filterCategory, setFilterCategory] = useState('Todas');
  const [showAllRegistered, setShowAllRegistered] = useState(false);

  // Estado do Cliente
  const [selectedCustomerId, setSelectedCustomerId] = useState<string>('');
  const [isAddingNewCustomer, setIsAddingNewCustomer] = useState(false);
  const [newCustomerName, setNewCustomerName] = useState('');
  const [newCustomerPhone, setNewCustomerPhone] = useState('');
  const [newCustomerInstagram, setNewCustomerInstagram] = useState('');

  // Dados da Venda
  const [canalVenda, setCanalVenda] = useState<SalesChannel>('Instagram');
  const [tipoVenda, setTipoVenda] = useState<SaleType>('À vista');
  const [formaPagamento, setFormaPagamento] = useState<PaymentMethod>('Pix');
  const [descontoTipo, setDescontoTipo] = useState<'reais' | 'porcento'>('reais');
  const [descontoValor, setDescontoValor] = useState<number>(0);
  const [observacoes, setObservacoes] = useState('');
  const [dataPagamento, setDataPagamento] = useState<string>(getCurrentDateBR());

  // Venda Parcelada
  const [numeroParcelas, setNumeroParcelas] = useState<number>(3);
  const [valorEntrada, setValorEntrada] = useState<number>(0);
  const [primeiroVencimento, setPrimeiroVencimento] = useState<string>(() => {
    const nextMonth = new Date();
    nextMonth.setDate(nextMonth.getDate() + 30);
    const d = String(nextMonth.getDate()).padStart(2, '0');
    const m = String(nextMonth.getMonth() + 1).padStart(2, '0');
    const y = nextMonth.getFullYear();
    return `${d}/${m}/${y}`;
  });

  const [errorMessage, setErrorMessage] = useState('');

  // Sincronizar estoque com o servidor sempre que abrir o modal de venda
  React.useEffect(() => {
    if (isOpen) {
      syncWithServer(false, false).catch(() => {});
    }
  }, [isOpen]);

  // Inicializar com peça pré-selecionada (ex: vindo do botão "Vender" no estoque ou reserva)
  React.useEffect(() => {
    if (preSelectedPiece && isOpen) {
      setCartItems((prev) => {
        if (!prev.some((item) => item.piece.id === preSelectedPiece.id)) {
          return [{ piece: preSelectedPiece, quantidade: 1 }, ...prev];
        }
        return prev;
      });
    }
  }, [preSelectedPiece, isOpen]);

  // Peças disponíveis para adicionar (sem limite de 8 itens)
  const availablePieces = useMemo(() => {
    return pieces.filter((p) => {
      const saldoDisponivel = Number(p.quantidade ?? 1);
      const inCart = cartItems.find((item) => item.piece.id === p.id);

      if (!showAllRegistered) {
        // Já está no carrinho e esgotou a quantidade disponível?
        if (inCart && inCart.quantidade >= Math.max(1, saldoDisponivel)) return false;

        // Se o saldo for <= 0 e não for reservada, não está disponível para venda
        if (saldoDisponivel <= 0 && p.status !== 'Reservada') return false;

        // Mostrar peças Disponíveis e Reservadas (ocultar apenas Vendida, Devolvida ou Inativa no modo padrão)
        if (p.status === 'Vendida' || p.status === 'Devolvida' || p.status === 'Inativa') {
          return false;
        }
      }

      // Filtro por Categoria
      if (filterCategory !== 'Todas' && p.categoria !== filterCategory) return false;

      // Filtro de Busca
      if (searchPieceQuery.trim()) {
        const q = searchPieceQuery.toLowerCase().trim();
        const matchName = (p.nome || '').toLowerCase().includes(q);
        const matchCode = (p.codigoInterno || '').toLowerCase().includes(q);
        const matchModel = (p.colecaoModelo || '').toLowerCase().includes(q);
        const matchCategory = (p.categoria || '').toLowerCase().includes(q);
        const matchSize = (p.tamanho || '').toLowerCase().includes(q);
        const matchSilver = (p.tipoPrata || '').toLowerCase().includes(q);
        return matchName || matchCode || matchModel || matchCategory || matchSize || matchSilver;
      }

      return true;
    });
  }, [pieces, cartItems, showAllRegistered, filterCategory, searchPieceQuery]);

  // Categorias para filtro
  const categoriesList = useMemo(() => {
    const set = new Set(pieces.map((p) => p.categoria).filter(Boolean));
    return ['Todas', ...Array.from(set)];
  }, [pieces]);

  // Cálculos de Totais
  const totalBruto = cartItems.reduce((acc, item) => acc + item.piece.precoVenda * item.quantidade, 0);

  const valorDescontoCalculado = useMemo(() => {
    if (!descontoValor || descontoValor <= 0) return 0;
    if (descontoTipo === 'porcento') {
      return Number(((totalBruto * descontoValor) / 100).toFixed(2));
    }
    return Math.min(totalBruto, descontoValor);
  }, [totalBruto, descontoValor, descontoTipo]);

  const totalLiquido = Math.max(0, totalBruto - valorDescontoCalculado);

  // Manipular Adição de Peça ao Carrinho
  const handleAddPiece = (piece: Piece) => {
    // Se a peça estiver reservada e nenhum cliente estiver selecionado, vincula automaticamente o cliente da reserva
    if (piece.status === 'Reservada' && !selectedCustomerId) {
      const activeRes = reservations.find(
        (r) => r.pecaId === piece.id && r.status === 'Ativa'
      );
      if (activeRes?.clienteId) {
        setSelectedCustomerId(activeRes.clienteId);
      }
    }

    setCartItems((prev) => {
      const existing = prev.find((item) => item.piece.id === piece.id);
      const saldoMaximo = Math.max(1, Number(piece.quantidade ?? 1));

      if (existing) {
        if (existing.quantidade < saldoMaximo) {
          return prev.map((item) =>
            item.piece.id === piece.id
              ? { ...item, quantidade: item.quantidade + 1 }
              : item
          );
        } else {
          setErrorMessage(`Estoque máximo atingido para ${piece.nome} (${saldoMaximo} un.).`);
          return prev;
        }
      }
      return [...prev, { piece, quantidade: 1 }];
    });
    setErrorMessage('');
  };

  // Alterar Quantidade do Item no Carrinho
  const handleUpdateQuantity = (pieceId: string, novaQtd: number) => {
    setCartItems((prev) =>
      prev.map((item) => {
        if (item.piece.id !== pieceId) return item;
        const saldoMaximo = Math.max(1, item.piece.quantidade ?? 1);
        const qtdAjustada = Math.max(1, Math.min(saldoMaximo, novaQtd));
        return { ...item, quantidade: qtdAjustada };
      })
    );
  };

  // Remover Item do Carrinho
  const handleRemovePiece = (pieceId: string) => {
    setCartItems((prev) => prev.filter((item) => item.piece.id !== pieceId));
  };

  // Cadastrar Cliente Rápido sem sair da tela
  const handleQuickAddCustomer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCustomerName.trim()) return;

    const created = addCustomer({
      nomeCompleto: newCustomerName.trim(),
      telefone: newCustomerPhone.trim() || '-',
      whatsapp: newCustomerPhone.trim() || '',
      observacoes: newCustomerInstagram ? `Instagram: ${newCustomerInstagram}` : undefined,
    });

    setSelectedCustomerId(created.id);
    setIsAddingNewCustomer(false);
    setNewCustomerName('');
    setNewCustomerPhone('');
    setNewCustomerInstagram('');
  };

  // Finalizar e Confirmar Venda
  const handleConfirmSale = () => {
    if (cartItems.length === 0) {
      setErrorMessage('Selecione pelo menos uma joia para registrar a venda.');
      return;
    }

    const customer = customers.find((c) => c.id === selectedCustomerId);

    const result = createSale({
      clienteId: customer?.id,
      clienteNome: customer?.nomeCompleto,
      clienteWhatsapp: customer?.whatsapp,
      canalVenda,
      tipoVenda,
      itensVenda: cartItems.map((item) => ({ peca: item.piece, quantidade: item.quantidade })),
      pecasSelecionadas: cartItems.map((item) => item.piece),
      desconto: valorDescontoCalculado,
      formaPagamento,
      observacoes: observacoes.trim() || undefined,
      dataPagamento: tipoVenda === 'À vista' ? dataPagamento : undefined,
      numeroParcelas: tipoVenda === 'Parcelada' ? numeroParcelas : undefined,
      valorEntrada: tipoVenda === 'Parcelada' ? valorEntrada : undefined,
      primeiroVencimento: tipoVenda === 'Parcelada' ? primeiroVencimento : undefined,
    });

    if (!result.success) {
      setErrorMessage(result.message);
      return;
    }

    if (result.sale && onSaleCreated) {
      onSaleCreated(result.sale);
    }

    // Limpar e Fechar
    setCartItems([]);
    setSelectedCustomerId('');
    setDescontoValor(0);
    setObservacoes('');
    setErrorMessage('');
    onClose();
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2.5">
          <ShoppingBag className="w-5 h-5 text-stone-800" />
          <span>Registrar Venda (Instagram / Balcão)</span>
        </div>
      }
      subtitle="Lance pedidos rapidamente e dê baixa individual no estoque de joias"
      maxWidth="4xl"
    >
      <div className="space-y-6">
        {/* Mensagem de Erro Geral */}
        {errorMessage && (
          <div className="p-3 bg-rose-50 border border-rose-200 text-rose-700 text-xs sm:text-sm rounded-xl">
            {errorMessage}
          </div>
        )}

        {/* 1. SELEÇÃO DO CLIENTE */}
        <div className="p-4 bg-stone-50/80 rounded-2xl border border-stone-200/80 space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-stone-800 uppercase tracking-wider flex items-center gap-1.5">
              <span>1. Cliente da Venda</span>
            </label>
            {!isAddingNewCustomer && (
              <button
                type="button"
                onClick={() => setIsAddingNewCustomer(true)}
                className="text-xs font-semibold text-stone-700 hover:text-stone-900 flex items-center gap-1 hover:underline"
              >
                <UserPlus className="w-3.5 h-3.5" />
                <span>+ Novo Cliente</span>
              </button>
            )}
          </div>

          {isAddingNewCustomer ? (
            <form onSubmit={handleQuickAddCustomer} className="p-3.5 bg-white rounded-xl border border-stone-200 space-y-3">
              <div className="text-xs font-semibold text-stone-700">Cadastrar Cliente Rapidamente:</div>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                <input
                  type="text"
                  placeholder="Nome Completo *"
                  value={newCustomerName}
                  onChange={(e) => setNewCustomerName(e.target.value)}
                  required
                  className="text-xs p-2.5 rounded-lg border border-stone-300 text-stone-800 focus:ring-1 focus:ring-stone-900"
                />
                <input
                  type="text"
                  placeholder="WhatsApp (ex: 11987654321)"
                  value={newCustomerPhone}
                  onChange={(e) => setNewCustomerPhone(e.target.value)}
                  className="text-xs p-2.5 rounded-lg border border-stone-300 text-stone-800 focus:ring-1 focus:ring-stone-900"
                />
                <input
                  type="text"
                  placeholder="@ Instagram do cliente"
                  value={newCustomerInstagram}
                  onChange={(e) => setNewCustomerInstagram(e.target.value)}
                  className="text-xs p-2.5 rounded-lg border border-stone-300 text-stone-800 focus:ring-1 focus:ring-stone-900"
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsAddingNewCustomer(false)}
                  className="text-xs px-3 py-1.5 text-stone-600 hover:bg-stone-100 rounded-lg"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="text-xs px-3.5 py-1.5 bg-stone-900 text-white rounded-lg font-semibold hover:bg-stone-800"
                >
                  Salvar Cliente
                </button>
              </div>
            </form>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <select
                value={selectedCustomerId}
                onChange={(e) => setSelectedCustomerId(e.target.value)}
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 bg-white text-stone-800 focus:outline-none focus:ring-2 focus:ring-stone-900"
              >
                <option value="">-- Venda sem cliente identificado (Balcão/Anônimo) --</option>
                {customers.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.nomeCompleto} {c.whatsapp ? `(${c.whatsapp})` : ''}
                  </option>
                ))}
              </select>

              <div className="flex items-center gap-2">
                <span className="text-xs text-stone-500 font-medium whitespace-nowrap">Canal:</span>
                <select
                  value={canalVenda}
                  onChange={(e) => setCanalVenda(e.target.value as SalesChannel)}
                  className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 bg-white text-stone-800 font-medium focus:ring-2 focus:ring-stone-900"
                >
                  <option value="Instagram">📸 Instagram (Direct/Stories/Feed)</option>
                  <option value="WhatsApp">💬 WhatsApp</option>
                  <option value="Venda direta">🏪 Venda direta / Presencial</option>
                  <option value="Outro">🌐 Outro Canal</option>
                </select>
              </div>
            </div>
          )}
        </div>

        {/* 2. SELEÇÃO DE PEÇAS INDIVIDUAIS DO ESTOQUE */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <label className="text-xs font-bold text-stone-800 uppercase tracking-wider">
              2. Joias no Pedido ({cartItems.reduce((acc, it) => acc + it.quantidade, 0)} peça(s) no total)
            </label>
            <span className="text-xs text-stone-500">
              Subtotal: <strong className="text-stone-900">{formatCurrency(totalBruto)}</strong>
            </span>
          </div>

          {/* Peças no Carrinho */}
          {cartItems.length > 0 ? (
            <div className="border border-stone-200 rounded-2xl overflow-hidden divide-y divide-stone-100 bg-white">
              {cartItems.map(({ piece, quantidade }) => {
                const maxDisponivel = Math.max(1, piece.quantidade ?? 1);
                return (
                  <div key={piece.id} className="p-3 sm:p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-stone-50/50">
                    <div className="flex items-center gap-3">
                      <img
                        src={piece.fotoPrincipal}
                        alt={piece.nome}
                        className="w-12 h-12 object-cover rounded-xl border border-stone-200 shrink-0"
                      />
                      <div>
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-mono font-bold text-stone-700 bg-stone-100 px-1.5 py-0.5 rounded">
                            {piece.codigoInterno}
                          </span>
                          <h4 className="text-xs sm:text-sm font-semibold text-stone-900">{piece.nome}</h4>
                        </div>
                        <div className="text-[11px] text-stone-500 mt-0.5 flex flex-wrap items-center gap-2">
                          <span>{piece.tipoPrata}</span>
                          {piece.tamanho && <span>• Tam: {piece.tamanho}</span>}
                          <span>• Unid: {formatCurrency(piece.precoVenda)}</span>
                          <span className="text-emerald-700 font-medium bg-emerald-50 px-1.5 py-0.2 rounded border border-emerald-100 text-[10px]">
                            Disponível: {maxDisponivel} un.
                          </span>
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-3 self-end sm:self-center">
                      {/* Seletor de Quantidade */}
                      <div className="flex items-center gap-1 bg-stone-100 p-1 rounded-xl border border-stone-200">
                        <button
                          type="button"
                          onClick={() => handleUpdateQuantity(piece.id, quantidade - 1)}
                          disabled={quantidade <= 1}
                          className="w-6 h-6 flex items-center justify-center rounded-lg bg-white border border-stone-200 text-stone-700 font-bold hover:bg-stone-50 disabled:opacity-30 disabled:cursor-not-allowed transition-all text-xs"
                          title="Diminuir quantidade"
                        >
                          -
                        </button>
                        <input
                          type="number"
                          min="1"
                          max={maxDisponivel}
                          value={quantidade}
                          onChange={(e) => {
                            const val = parseInt(e.target.value, 10);
                            handleUpdateQuantity(piece.id, isNaN(val) ? 1 : val);
                          }}
                          className="w-8 text-center text-xs font-bold text-stone-900 bg-transparent focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleUpdateQuantity(piece.id, quantidade + 1)}
                          disabled={quantidade >= maxDisponivel}
                          className="w-6 h-6 flex items-center justify-center rounded-lg bg-white border border-stone-200 text-stone-700 font-bold hover:bg-stone-50 disabled:opacity-30 disabled:cursor-not-allowed transition-all text-xs"
                          title="Aumentar quantidade"
                        >
                          +
                        </button>
                      </div>

                      {/* Subtotal do Item */}
                      <div className="text-right min-w-[75px]">
                        <div className="text-xs sm:text-sm font-bold text-stone-900">
                          {formatCurrency(piece.precoVenda * quantidade)}
                        </div>
                        {quantidade > 1 && (
                          <div className="text-[10px] text-stone-400">
                            {quantidade}x {formatCurrency(piece.precoVenda)}
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => handleRemovePiece(piece.id)}
                        className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                        title="Remover peça da venda"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="p-5 border-2 border-dashed border-stone-200 rounded-2xl text-center bg-stone-50/50 text-stone-500 text-xs">
              Nenhuma joia adicionada ainda. Pesquise e adicione peças disponíveis abaixo.
            </div>
          )}

          {/* Busca e Adição de Peças */}
          <div className="pt-2 space-y-2">
            <div className="flex flex-col sm:flex-row gap-2">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-stone-400 absolute left-3 top-3 pointer-events-none" />
                <input
                  type="text"
                  placeholder="Pesquisar por código (ex: FMP-0001), nome, categoria ou modelo..."
                  value={searchPieceQuery}
                  onChange={(e) => setSearchPieceQuery(e.target.value)}
                  className="w-full text-xs pl-9 pr-3 py-2 rounded-xl border border-stone-300 bg-white text-stone-900 focus:outline-none focus:ring-1 focus:ring-stone-900"
                />
              </div>
              <select
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value)}
                className="text-xs px-3 py-2 rounded-xl border border-stone-300 bg-white text-stone-700"
              >
                {categoriesList.map((cat) => (
                  <option key={cat} value={cat}>{cat}</option>
                ))}
              </select>
            </div>

            {/* Contador de joias cadastradas e filtro de visualização */}
            <div className="flex flex-wrap items-center justify-between gap-2 px-1 text-[11px] text-stone-500">
              <span>
                Exibindo <strong className="text-stone-800">{availablePieces.length}</strong> de{' '}
                <strong className="text-stone-800">{pieces.length}</strong> joia(s) cadastrada(s)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setShowAllRegistered((prev) => !prev)}
                  className={`px-2.5 py-1 rounded-lg border text-[11px] font-semibold transition-colors cursor-pointer ${
                    showAllRegistered
                      ? 'bg-stone-800 text-white border-stone-800'
                      : 'bg-white text-stone-700 border-stone-300 hover:bg-stone-100'
                  }`}
                >
                  {showAllRegistered
                    ? 'Mostrando todas as cadastradas (filtrar disponíveis)'
                    : `Ver todas as cadastradas (${pieces.length})`}
                </button>
              </div>
            </div>

            {/* Lista completa de peças para adicionar (sem limite de 8 itens) */}
            <div className="max-h-72 overflow-y-auto border border-stone-200 rounded-xl divide-y divide-stone-100 bg-white">
              {availablePieces.length > 0 ? (
                availablePieces.map((piece) => {
                  const saldoDisponivel = Number(piece.quantidade ?? 1);
                  const inCart = cartItems.find((item) => item.piece.id === piece.id);
                  const esgotadoNoCarrinho = Boolean(inCart && inCart.quantidade >= Math.max(1, saldoDisponivel));
                  const indisponivelStatus =
                    piece.status === 'Vendida' ||
                    piece.status === 'Devolvida' ||
                    piece.status === 'Inativa' ||
                    (saldoDisponivel <= 0 && piece.status !== 'Reservada');
                  const activeRes =
                    piece.status === 'Reservada'
                      ? reservations.find((r) => r.pecaId === piece.id && r.status === 'Ativa')
                      : undefined;

                  return (
                    <div
                      key={piece.id}
                      className={`p-2.5 flex items-center justify-between gap-2 transition-colors ${
                        esgotadoNoCarrinho || indisponivelStatus
                          ? 'bg-stone-50/70 opacity-75'
                          : 'hover:bg-stone-50'
                      }`}
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <img
                          src={piece.fotoPrincipal}
                          alt={piece.nome}
                          className="w-10 h-10 object-cover rounded-lg border border-stone-200 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="flex items-center gap-1.5 flex-wrap">
                            <span className="text-[10px] font-mono font-bold text-stone-700 bg-stone-100 px-1.5 py-0.5 rounded">
                              {piece.codigoInterno}
                            </span>
                            <span className="text-xs font-medium text-stone-800 truncate">{piece.nome}</span>
                            {piece.status === 'Reservada' && (
                              <span className="text-[10px] font-semibold bg-amber-100 text-amber-800 px-1.5 py-0.5 rounded">
                                Reservada{activeRes?.clienteNome ? ` (${activeRes.clienteNome})` : ''}
                              </span>
                            )}
                            {piece.status !== 'Disponível' && piece.status !== 'Reservada' && (
                              <StatusBadge status={piece.status} />
                            )}
                          </div>
                          <div className="text-[11px] text-stone-400 flex flex-wrap items-center gap-1.5 mt-0.5">
                            <span>{piece.categoria}</span>
                            {piece.tamanho && <span>• {piece.tamanho}</span>}
                            <span>• {piece.tipoPrata}</span>
                            <span
                              className={`font-semibold px-1.5 rounded text-[10px] ${
                                saldoDisponivel > 0
                                  ? 'text-emerald-700 bg-emerald-50'
                                  : 'text-rose-700 bg-rose-50'
                              }`}
                            >
                              Estoque: {saldoDisponivel} un.
                            </span>
                            {inCart && (
                              <span className="text-[10px] font-semibold text-sky-700 bg-sky-50 px-1.5 rounded">
                                No pedido: {inCart.quantidade} un.
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-xs font-bold text-stone-900">
                          {formatCurrency(piece.precoVenda)}
                        </span>
                        <button
                          type="button"
                          disabled={esgotadoNoCarrinho || indisponivelStatus}
                          onClick={() => handleAddPiece(piece)}
                          className={`px-2.5 py-1.5 rounded-lg text-xs font-semibold flex items-center gap-1 transition-all ${
                            esgotadoNoCarrinho || indisponivelStatus
                              ? 'bg-stone-200 text-stone-500 cursor-not-allowed'
                              : 'bg-stone-900 hover:bg-stone-800 text-white cursor-pointer active:scale-95'
                          }`}
                        >
                          <Plus className="w-3.5 h-3.5" />
                          <span>
                            {esgotadoNoCarrinho
                              ? 'No pedido'
                              : indisponivelStatus
                              ? piece.status
                              : 'Adicionar'}
                          </span>
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="p-4 text-center text-xs text-stone-400 space-y-2">
                  <p>Nenhuma peça encontrada para os filtros aplicados.</p>
                  {!showAllRegistered && pieces.length > 0 && (
                    <button
                      type="button"
                      onClick={() => setShowAllRegistered(true)}
                      className="text-xs font-semibold text-stone-800 underline cursor-pointer"
                    >
                      Ver todas as {pieces.length} joias cadastradas (incluindo já adicionadas ou vendidas)
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 3. CONDIÇÕES FINANCEIRAS & PAGAMENTO */}
        <div className="p-4 bg-stone-50/80 rounded-2xl border border-stone-200/80 space-y-4">
          <label className="text-xs font-bold text-stone-800 uppercase tracking-wider block">
            3. Pagamento e Condições
          </label>

          {/* Abas: À Vista vs Parcelada */}
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setTipoVenda('À vista')}
              className={`py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-semibold transition-all cursor-pointer flex items-center justify-center gap-2 ${
                tipoVenda === 'À vista'
                  ? 'bg-stone-900 text-white border-stone-900 shadow-xs'
                  : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
              }`}
            >
              <CreditCard className="w-4 h-4" />
              <span>Venda À Vista</span>
            </button>
            <button
              type="button"
              onClick={() => setTipoVenda('Parcelada')}
              className={`py-2.5 px-3 rounded-xl border text-xs sm:text-sm font-semibold transition-all cursor-pointer flex items-center justify-center gap-2 ${
                tipoVenda === 'Parcelada'
                  ? 'bg-stone-900 text-white border-stone-900 shadow-xs'
                  : 'bg-white text-stone-700 border-stone-200 hover:bg-stone-100'
              }`}
            >
              <Calendar className="w-4 h-4" />
              <span>Venda Parcelada (Carnê / Loja)</span>
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* Forma de Pagamento */}
            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Forma de Pagamento
              </label>
              <select
                value={formaPagamento}
                onChange={(e) => setFormaPagamento(e.target.value as PaymentMethod)}
                className="w-full text-xs sm:text-sm p-2 rounded-xl border border-stone-300 bg-white text-stone-800 font-medium"
              >
                <option value="Pix">Pix</option>
                <option value="Dinheiro">Dinheiro</option>
                <option value="Cartão de crédito">Cartão de Crédito</option>
                <option value="Cartão de débito">Cartão de Débito</option>
                <option value="Transferência bancária">Transferência Bancária</option>
                <option value="Outra forma personalizada">Outra forma</option>
              </select>
            </div>

            {/* Desconto */}
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-xs font-semibold text-stone-700">Desconto</label>
                <div className="flex items-center gap-1 text-[10px]">
                  <button
                    type="button"
                    onClick={() => setDescontoTipo('reais')}
                    className={`px-1.5 py-0.5 rounded font-bold ${
                      descontoTipo === 'reais' ? 'bg-stone-900 text-white' : 'bg-stone-200 text-stone-600'
                    }`}
                  >
                    R$
                  </button>
                  <button
                    type="button"
                    onClick={() => setDescontoTipo('porcento')}
                    className={`px-1.5 py-0.5 rounded font-bold ${
                      descontoTipo === 'porcento' ? 'bg-stone-900 text-white' : 'bg-stone-200 text-stone-600'
                    }`}
                  >
                    %
                  </button>
                </div>
              </div>
              <input
                type="number"
                min="0"
                step="0.01"
                value={descontoValor || ''}
                onChange={(e) => setDescontoValor(parseFloat(e.target.value) || 0)}
                placeholder="0,00"
                className="w-full text-xs sm:text-sm p-2 rounded-xl border border-stone-300 bg-white text-stone-800"
              />
            </div>

            {/* Se À vista: Data do Pagamento */}
            {tipoVenda === 'À vista' && (
              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Data do Pagamento
                </label>
                <input
                  type="date"
                  value={parseBRDateToISO(dataPagamento)}
                  onChange={(e) => {
                    const [y, m, d] = e.target.value.split('-');
                    setDataPagamento(`${d}/${m}/${y}`);
                  }}
                  className="w-full text-xs sm:text-sm p-2 rounded-xl border border-stone-300 bg-white text-stone-800"
                />
              </div>
            )}
          </div>

          {/* Configurações de Parcelamento */}
          {tipoVenda === 'Parcelada' && (
            <div className="p-3.5 bg-stone-100/70 rounded-xl border border-stone-200/80 space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Número de Parcelas
                  </label>
                  <select
                    value={numeroParcelas}
                    onChange={(e) => setNumeroParcelas(parseInt(e.target.value, 10))}
                    className="w-full text-xs p-2 rounded-lg border border-stone-300 bg-white text-stone-800 font-semibold"
                  >
                    {[2, 3, 4, 5, 6, 8, 10, 12].map((n) => (
                      <option key={n} value={n}>
                        {n}x de {formatCurrency(totalLiquido / n)}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    Valor da Entrada (opcional)
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={valorEntrada || ''}
                    onChange={(e) => setValorEntrada(parseFloat(e.target.value) || 0)}
                    placeholder="R$ 0,00"
                    className="w-full text-xs p-2 rounded-lg border border-stone-300 bg-white text-stone-800"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-stone-700 mb-1">
                    1º Vencimento
                  </label>
                  <input
                    type="text"
                    value={primeiroVencimento}
                    onChange={(e) => setPrimeiroVencimento(e.target.value)}
                    placeholder="DD/MM/AAAA"
                    className="w-full text-xs p-2 rounded-lg border border-stone-300 bg-white text-stone-800"
                  />
                </div>
              </div>
            </div>
          )}

          {/* Observações da Venda */}
          <div>
            <label className="block text-xs font-semibold text-stone-700 mb-1">
              Observações do Pedido (opcional)
            </label>
            <input
              type="text"
              placeholder="Ex: Pedido fechado pelo Direct do Instagram; entregar com embalagem de presente."
              value={observacoes}
              onChange={(e) => setObservacoes(e.target.value)}
              className="w-full text-xs p-2 rounded-xl border border-stone-300 bg-white text-stone-800"
            />
          </div>
        </div>

        {/* Resumo Final & Confirmação */}
        <div className="p-4 bg-stone-900 text-white rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
          <div className="space-y-0.5 text-center sm:text-left">
            <div className="text-xs text-stone-400">
              Total ({cartItems.reduce((acc, it) => acc + it.quantidade, 0)} peça(s) no total):
              {valorDescontoCalculado > 0 && (
                <span className="ml-2 text-rose-300">
                  (Desconto: -{formatCurrency(valorDescontoCalculado)})
                </span>
              )}
            </div>
            <div className="text-2xl font-bold tracking-tight text-white">
              {formatCurrency(totalLiquido)}
            </div>
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 sm:flex-none px-4 py-2.5 text-xs sm:text-sm font-medium text-stone-300 hover:text-white hover:bg-stone-800 rounded-xl transition-colors"
            >
              Cancelar
            </button>

            <button
              type="button"
              onClick={handleConfirmSale}
              disabled={cartItems.length === 0}
              className="flex-1 sm:flex-none px-6 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:opacity-50 text-white rounded-xl text-xs sm:text-sm font-bold shadow-md shadow-emerald-950/30 transition-all flex items-center justify-center gap-2 cursor-pointer"
            >
              <CheckCircle className="w-4 h-4" />
              <span>Confirmar Venda</span>
            </button>
          </div>
        </div>
      </div>
    </Modal>
  );
};
