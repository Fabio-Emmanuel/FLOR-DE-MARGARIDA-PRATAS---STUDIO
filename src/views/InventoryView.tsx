import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { Piece, PieceStatus, SilverType } from '../types';
import { StatusBadge } from '../components/common/StatusBadge';
import { Modal } from '../components/common/Modal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import {
  formatCurrency,
  formatDateBR,
  getCurrentDateBR,
} from '../utils/formatters';
import {
  Search,
  Filter,
  Plus,
  Minus,
  Layers,
  LayoutGrid,
  Table as TableIcon,
  Eye,
  Edit,
  Trash2,
  Calendar,
  History,
  ShoppingBag,
  Sparkles,
  AlertTriangle,
  Upload,
  ChevronLeft,
  ChevronRight,
  ArrowUpDown,
  Tag,
} from 'lucide-react';

interface InventoryViewProps {
  onSellPiece: (piece: Piece) => void;
  onReservePiece: (piece: Piece) => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  onSellPiece,
  onReservePiece,
}) => {
  const { pieces, categories, addPiece, addBatchPieces, updatePiece, deleteOrInactivatePiece, currentUser } = useApp();

  // Visualização Cards vs Tabela
  const [viewMode, setViewMode] = useState<'cards' | 'table'>('cards');

  // Filtros e Busca
  const [search, setSearch] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('Todas');
  const [selectedSilverType, setSelectedSilverType] = useState('Todos');
  const [selectedStatus, setSelectedStatus] = useState('Todos');
  const [selectedTamanho, setSelectedTamanho] = useState('Todos');
  const [priceRange, setPriceRange] = useState<'todos' | 'ate100' | '100a200' | 'acima200'>('todos');
  const [sortBy, setSortBy] = useState<'codigoDesc' | 'codigoAsc' | 'precoAsc' | 'precoDesc' | 'nome'>('codigoDesc');

  // Paginação
  const [currentPage, setCurrentPage] = useState(1);
  const itemsPerPage = 12;

  // Modais
  const [isSingleAddOpen, setIsSingleAddOpen] = useState(false);
  const [isBatchAddOpen, setIsBatchAddOpen] = useState(false);
  const [viewHistoryPiece, setViewHistoryPiece] = useState<Piece | null>(null);
  const [editingPiece, setEditingPiece] = useState<Piece | null>(null);
  const [inactivatingPiece, setInactivatingPiece] = useState<Piece | null>(null);

  // Formulário Peça Única
  const [formNome, setFormNome] = useState('');
  const [formCategoria, setFormCategoria] = useState('Anéis');
  const [formTipoPrata, setFormTipoPrata] = useState<SilverType>('Prata 925');
  const [formTamanho, setFormTamanho] = useState('');
  const [formQuantidade, setFormQuantidade] = useState<number | ''>(1);
  const [formFotoPrincipal, setFormFotoPrincipal] = useState('');
  const [formDescricao, setFormDescricao] = useState('');
  const [formColecao, setFormColecao] = useState('');
  const [formCusto, setFormCusto] = useState<number | ''>('');
  const [formPreco, setFormPreco] = useState<number | ''>('');
  const [formLocalizacao, setFormLocalizacao] = useState('');
  const [formObservacoes, setFormObservacoes] = useState('');

  // Formulário Modelo com Lote de Peças Individuais
  const [batchModeloNome, setBatchModeloNome] = useState('');
  const [batchCategoria, setBatchCategoria] = useState('Anéis');
  const [batchTipoPrata, setBatchTipoPrata] = useState<SilverType>('Prata 925');
  const [batchColecao, setBatchColecao] = useState('');
  const [batchCusto, setBatchCusto] = useState<number | ''>('');
  const [batchPreco, setBatchPreco] = useState<number | ''>('');
  const [batchQuantidadePorTamanho, setBatchQuantidadePorTamanho] = useState<number | ''>(1);
  const [batchFoto, setBatchFoto] = useState('');
  const [batchDescricao, setBatchDescricao] = useState('');
  const [batchTamanhosInput, setBatchTamanhosInput] = useState('Aro 14, Aro 16, Aro 18, Aro 20');

  // Lista única de tamanhos para filtro
  const allTamanhos = useMemo(() => {
    const list = pieces.map((p) => p.tamanho).filter(Boolean) as string[];
    return ['Todos', ...Array.from(new Set(list))];
  }, [pieces]);

  // Filtragem e Ordenação
  const filteredPieces = useMemo(() => {
    return pieces
      .filter((p) => {
        // Busca texto
        if (search.trim()) {
          const q = search.toLowerCase();
          const matchName = p.nome.toLowerCase().includes(q);
          const matchCode = p.codigoInterno.toLowerCase().includes(q);
          const matchDesc = p.descricao?.toLowerCase().includes(q) || false;
          const matchModel = p.colecaoModelo?.toLowerCase().includes(q) || false;
          if (!matchName && !matchCode && !matchDesc && !matchModel) return false;
        }

        // Categoria
        if (selectedCategory !== 'Todas' && p.categoria !== selectedCategory) return false;

        // Tipo de Prata
        if (selectedSilverType !== 'Todos' && p.tipoPrata !== selectedSilverType) return false;

        // Status
        if (selectedStatus !== 'Todos' && p.status !== selectedStatus) return false;

        // Tamanho
        if (selectedTamanho !== 'Todos' && p.tamanho !== selectedTamanho) return false;

        // Faixa de Preço
        if (priceRange === 'ate100' && p.precoVenda > 100) return false;
        if (priceRange === '100a200' && (p.precoVenda < 100 || p.precoVenda > 200)) return false;
        if (priceRange === 'acima200' && p.precoVenda < 200) return false;

        return true;
      })
      .sort((a, b) => {
        if (sortBy === 'codigoDesc') return b.codigoInterno.localeCompare(a.codigoInterno);
        if (sortBy === 'codigoAsc') return a.codigoInterno.localeCompare(b.codigoInterno);
        if (sortBy === 'precoAsc') return a.precoVenda - b.precoVenda;
        if (sortBy === 'precoDesc') return b.precoVenda - a.precoVenda;
        if (sortBy === 'nome') return a.nome.localeCompare(b.nome);
        return 0;
      });
  }, [pieces, search, selectedCategory, selectedSilverType, selectedStatus, selectedTamanho, priceRange, sortBy]);

  // Itens paginados
  const totalPages = Math.ceil(filteredPieces.length / itemsPerPage) || 1;
  const paginatedPieces = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredPieces.slice(start, start + itemsPerPage);
  }, [filteredPieces, currentPage]);

  // Upload de Imagem auxiliar (suporta arquivo ou URL)
  const handleImageFileChange = (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string) => void
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        if (typeof reader.result === 'string') {
          setter(reader.result);
        }
      };
      reader.readAsDataURL(file);
    }
  };

  // Salvar Peça Única
  const handleCreateSinglePiece = (e: React.FormEvent) => {
    e.preventDefault();
    if (!formNome.trim() || !formCusto || !formPreco) return;

    addPiece({
      nome: formNome.trim(),
      categoria: formCategoria,
      tipoPrata: formTipoPrata,
      tamanho: formTamanho.trim() || undefined,
      quantidade: formQuantidade ? Math.max(1, Number(formQuantidade)) : 1,
      fotoPrincipal: formFotoPrincipal.trim() || 'https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=600&q=80',
      descricao: formDescricao.trim() || 'Joia legítima em prata.',
      colecaoModelo: formColecao.trim() || undefined,
      custoAquisicao: Number(formCusto),
      precoVenda: Number(formPreco),
      localizacaoFisica: formLocalizacao.trim() || undefined,
      dataEntrada: getCurrentDateBR(),
      observacoes: formObservacoes.trim() || undefined,
      status: 'Disponível',
    });

    setIsSingleAddOpen(false);
    resetFormSingle();
  };

  const resetFormSingle = () => {
    setFormNome('');
    setFormCategoria('Anéis');
    setFormTipoPrata('Prata 925');
    setFormTamanho('');
    setFormQuantidade(1);
    setFormFotoPrincipal('');
    setFormDescricao('');
    setFormColecao('');
    setFormCusto('');
    setFormPreco('');
    setFormLocalizacao('');
    setFormObservacoes('');
  };

  // Salvar Lote por Modelo
  const handleCreateBatchPieces = (e: React.FormEvent) => {
    e.preventDefault();
    if (!batchModeloNome.trim() || !batchCusto || !batchPreco) return;

    const tamanhos = batchTamanhosInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    if (tamanhos.length === 0) {
      alert('Informe ao menos um tamanho para gerar as peças individuais.');
      return;
    }

    const variations = tamanhos.map((tam) => ({
      tamanho: tam,
      quantidade: batchQuantidadePorTamanho ? Math.max(1, Number(batchQuantidadePorTamanho)) : 1,
      precoVenda: Number(batchPreco),
      custoAquisicao: Number(batchCusto),
    }));

    addBatchPieces(
      {
        nome: batchModeloNome.trim(),
        categoria: batchCategoria,
        tipoPrata: batchTipoPrata,
        quantidade: batchQuantidadePorTamanho ? Math.max(1, Number(batchQuantidadePorTamanho)) : 1,
        fotoPrincipal: batchFoto.trim() || 'https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=600&q=80',
        descricao: batchDescricao.trim() || `Modelo de ${batchModeloNome.trim()} em Prata.`,
        colecaoModelo: batchColecao.trim() || batchModeloNome.trim(),
        custoAquisicao: Number(batchCusto),
        precoVenda: Number(batchPreco),
        dataEntrada: getCurrentDateBR(),
        status: 'Disponível',
      },
      variations
    );

    setIsBatchAddOpen(false);
    setBatchModeloNome('');
    setBatchTamanhosInput('Aro 14, Aro 16, Aro 18, Aro 20');
    setBatchQuantidadePorTamanho(1);
    setBatchCusto('');
    setBatchPreco('');
    setBatchFoto('');
  };

  // Salvar Edição de Peça
  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPiece) return;

    updatePiece(editingPiece.id, {
      nome: editingPiece.nome,
      categoria: editingPiece.categoria,
      tipoPrata: editingPiece.tipoPrata,
      tamanho: editingPiece.tamanho,
      quantidade: editingPiece.quantidade !== undefined ? Number(editingPiece.quantidade) : 1,
      precoVenda: editingPiece.precoVenda,
      custoAquisicao: editingPiece.custoAquisicao,
      localizacaoFisica: editingPiece.localizacaoFisica,
      status: editingPiece.status,
      descricao: editingPiece.descricao,
      observacoes: editingPiece.observacoes,
    });

    setEditingPiece(null);
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Topo: Título & Botões de Ação */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-200">
        <div>
          <h1
            className="text-xl sm:text-2xl font-serif font-bold text-stone-900 tracking-tight"
            style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
          >
            Controle Individual de Joias em Prata
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Gerenciamento individualizado peça por peça, histórico de movimentações e controle de estoque.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {/* Botão Modelo em Lote */}
          <button
            type="button"
            onClick={() => setIsBatchAddOpen(true)}
            className="px-3.5 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs sm:text-sm font-semibold border border-stone-300 flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Cadastrar um modelo com múltiplos tamanhos"
          >
            <Layers className="w-4 h-4 text-stone-600" />
            <span>Cadastrar Modelo / Lote</span>
          </button>

          {/* Botão Peça Individual */}
          <button
            type="button"
            onClick={() => setIsSingleAddOpen(true)}
            className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ Nova Peça</span>
          </button>
        </div>
      </div>

      {/* Barra de Filtros e Busca */}
      <div className="p-4 bg-white rounded-2xl border border-stone-200 shadow-xs space-y-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {/* Campo de Busca Geral */}
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-stone-400 absolute left-3 top-3 pointer-events-none" />
            <input
              type="text"
              placeholder="Buscar por código (FMP-0001), nome da joia, modelo..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full text-xs sm:text-sm pl-9 pr-3 py-2 rounded-xl border border-stone-300 text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-900"
            />
          </div>

          {/* Filtro Categoria */}
          <div>
            <select
              value={selectedCategory}
              onChange={(e) => {
                setSelectedCategory(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full text-xs sm:text-sm p-2 rounded-xl border border-stone-300 bg-stone-50/50 text-stone-800"
            >
              <option value="Todas">Todas as Categorias</option>
              {categories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
            </select>
          </div>

          {/* Filtro Status */}
          <div>
            <select
              value={selectedStatus}
              onChange={(e) => {
                setSelectedStatus(e.target.value);
                setCurrentPage(1);
              }}
              className="w-full text-xs sm:text-sm p-2 rounded-xl border border-stone-300 bg-stone-50/50 text-stone-800 font-medium"
            >
              <option value="Todos">Todos os Status</option>
              <option value="Disponível">Disponível</option>
              <option value="Reservada">Reservada</option>
              <option value="Vendida">Vendida</option>
              <option value="Devolvida">Devolvida</option>
              <option value="Perdida ou avariada">Perdida ou avariada</option>
              <option value="Inativa">Inativa</option>
            </select>
          </div>
        </div>

        {/* Linha Secundária de Filtros: Prata, Tamanho, Preço e Alternância Cards/Tabela */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-stone-100 text-xs">
          <div className="flex flex-wrap items-center gap-2">
            {/* Tipo de Prata */}
            <select
              value={selectedSilverType}
              onChange={(e) => {
                setSelectedSilverType(e.target.value);
                setCurrentPage(1);
              }}
              className="p-1.5 rounded-lg border border-stone-200 bg-white text-stone-700 text-xs"
            >
              <option value="Todos">Tipo de Prata: Todos</option>
              <option value="Prata 925">Prata 925</option>
              <option value="Prata 950">Prata 950</option>
              <option value="Prata Bali 925">Prata Bali 925</option>
              <option value="Prata Envelhecida 925">Prata Envelhecida</option>
              <option value="Prata com Ródio">Prata com Ródio</option>
            </select>

            {/* Faixa de Preço */}
            <select
              value={priceRange}
              onChange={(e) => {
                setPriceRange(e.target.value as any);
                setCurrentPage(1);
              }}
              className="p-1.5 rounded-lg border border-stone-200 bg-white text-stone-700 text-xs"
            >
              <option value="todos">Faixa de Preço: Todas</option>
              <option value="ate100">Até R$ 100,00</option>
              <option value="100a200">R$ 100,00 a R$ 200,00</option>
              <option value="acima200">Acima de R$ 200,00</option>
            </select>

            {/* Ordenação */}
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as any)}
              className="p-1.5 rounded-lg border border-stone-200 bg-white text-stone-700 text-xs"
            >
              <option value="codigoDesc">Mais Recentes (Código ↓)</option>
              <option value="codigoAsc">Mais Antigos (Código ↑)</option>
              <option value="precoAsc">Menor Preço</option>
              <option value="precoDesc">Maior Preço</option>
              <option value="nome">Nome Alfabético</option>
            </select>
          </div>

          <div className="flex items-center gap-3">
            <span className="text-stone-400 font-medium">
              {filteredPieces.length} peça(s) encontrada(s)
            </span>

            {/* Alternador de Visualização Cards / Tabela */}
            <div className="flex items-center p-0.5 bg-stone-100 rounded-lg border border-stone-200">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === 'cards' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500'
                }`}
                title="Visualização em Cards com Fotos"
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                className={`p-1.5 rounded-md transition-colors ${
                  viewMode === 'table' ? 'bg-white text-stone-900 shadow-xs' : 'text-stone-500'
                }`}
                title="Visualização em Tabela"
              >
                <TableIcon className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* EXIBIÇÃO: CARDS COM FOTOS OU TABELA */}
      {filteredPieces.length === 0 ? (
        <div className="p-12 bg-white rounded-2xl border border-stone-200 text-center space-y-3 shadow-xs">
          <div className="w-12 h-12 mx-auto rounded-full bg-stone-100 flex items-center justify-center text-stone-400">
            <Layers className="w-6 h-6" />
          </div>
          <div className="text-sm font-semibold text-stone-800">
            {search || selectedCategory !== 'Todas' || selectedStatus !== 'Todos'
              ? 'Nenhuma joia encontrada com os filtros aplicados.'
              : 'Nenhuma joia cadastrada no acervo.'}
          </div>
          <p className="text-xs text-stone-500 max-w-md mx-auto">
            {search || selectedCategory !== 'Todas' || selectedStatus !== 'Todos'
              ? 'Tente remover os filtros ou buscar por outro código ou modelo.'
              : 'Cadastre suas peças de prata 925 clicando no botão "+ Nova Peça" ou "+ Adicionar em Lote" no topo da tela.'}
          </p>
        </div>
      ) : viewMode === 'cards' ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {paginatedPieces.map((piece) => (
            <div
              key={piece.id}
              className="bg-white rounded-2xl border border-stone-200/90 overflow-hidden shadow-xs hover:shadow-md transition-all flex flex-col group"
            >
              {/* Foto Principal com Badge de Código e Status */}
              <div className="relative aspect-4/3 bg-stone-100 overflow-hidden">
                <img
                  src={piece.fotoPrincipal}
                  alt={piece.nome}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  loading="lazy"
                />
                <div className="absolute top-2.5 left-2.5">
                  <span className="text-xs font-mono font-bold bg-stone-900/90 backdrop-blur-xs text-white px-2 py-0.5 rounded-lg shadow-xs">
                    {piece.codigoInterno}
                  </span>
                </div>
                <div className="absolute top-2.5 right-2.5">
                  <StatusBadge status={piece.status} size="sm" />
                </div>
              </div>

              {/* Informações da Joia */}
              <div className="p-4 flex-1 flex flex-col justify-between space-y-3">
                <div>
                  <div className="flex items-center justify-between text-[11px] text-stone-500 mb-1">
                    <span>{piece.categoria}</span>
                    <span className="font-semibold text-stone-700">{piece.tipoPrata}</span>
                  </div>

                  <h3 className="text-sm font-semibold text-stone-900 leading-snug line-clamp-2">
                    {piece.nome}
                  </h3>

                  <div className="flex flex-wrap items-center gap-2 text-xs text-stone-500 mt-2">
                    {piece.tamanho && (
                      <span className="px-2 py-0.5 rounded-md bg-stone-100 text-stone-700 font-medium">
                        {piece.tamanho}
                      </span>
                    )}
                    <span
                      className={`px-2 py-0.5 rounded-md text-xs font-bold flex items-center gap-1 ${
                        (piece.quantidade ?? 1) > 0
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-stone-100 text-stone-400'
                      }`}
                      title={`Estoque disponível: ${piece.quantidade ?? 0} unidades`}
                    >
                      📦 {piece.quantidade ?? 1} {(piece.quantidade ?? 1) === 1 ? 'unidade' : 'unidades'}
                    </span>
                    {piece.localizacaoFisica && (
                      <span className="text-stone-400 text-[11px] truncate max-w-[120px]" title={piece.localizacaoFisica}>
                        📍 {piece.localizacaoFisica}
                      </span>
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-stone-100 flex items-center justify-between">
                  <div>
                    <div className="text-[10px] text-stone-400">Preço de Venda</div>
                    <div className="text-base font-bold text-stone-900">
                      {formatCurrency(piece.precoVenda)}
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-[10px] text-stone-400">Custo Fixo</div>
                    <div className="text-xs font-medium text-stone-600">
                      {formatCurrency(piece.custoAquisicao)}
                    </div>
                  </div>
                </div>

                {/* Barra de Ações Rápidas da Peça */}
                <div className="pt-2 flex items-center justify-between gap-1.5 border-t border-stone-100">
                  <button
                    type="button"
                    onClick={() => setViewHistoryPiece(piece)}
                    className="p-1.5 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition-colors"
                    title="Ver Histórico Individual da Peça"
                  >
                    <History className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditingPiece(piece)}
                    className="p-1.5 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition-colors"
                    title="Editar Peça"
                  >
                    <Edit className="w-4 h-4" />
                  </button>

                  {piece.status === 'Disponível' && (
                    <>
                      <button
                        type="button"
                        onClick={() => onReservePiece(piece)}
                        className="px-2.5 py-1 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors"
                      >
                        Reservar
                      </button>
                      <button
                        type="button"
                        onClick={() => onSellPiece(piece)}
                        className="px-3 py-1 text-xs font-bold text-white bg-stone-900 hover:bg-stone-800 rounded-lg transition-colors flex items-center gap-1 shadow-xs"
                      >
                        <ShoppingBag className="w-3.5 h-3.5" />
                        <span>Vender</span>
                      </button>
                    </>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : (
        /* EXIBIÇÃO: TABELA */
        <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs sm:text-sm">
              <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 font-semibold uppercase text-[11px] tracking-wider">
                <tr>
                  <th className="p-3.5">Joia / Código</th>
                  <th className="p-3.5">Categoria</th>
                  <th className="p-3.5">Prata</th>
                  <th className="p-3.5">Tamanho</th>
                  <th className="p-3.5">Estoque</th>
                  <th className="p-3.5">Preço Venda</th>
                  <th className="p-3.5">Custo</th>
                  <th className="p-3.5">Status</th>
                  <th className="p-3.5">Entrada</th>
                  <th className="p-3.5 text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-stone-800">
                {paginatedPieces.map((piece) => (
                  <tr key={piece.id} className="hover:bg-stone-50/70 transition-colors">
                    <td className="p-3.5">
                      <div className="flex items-center gap-3">
                        <img
                          src={piece.fotoPrincipal}
                          alt={piece.nome}
                          className="w-10 h-10 object-cover rounded-lg border border-stone-200 shrink-0"
                        />
                        <div>
                          <span className="font-mono font-bold text-xs text-stone-900 bg-stone-100 px-1.5 py-0.5 rounded">
                            {piece.codigoInterno}
                          </span>
                          <div className="font-semibold text-stone-900 mt-0.5">{piece.nome}</div>
                          {piece.colecaoModelo && (
                            <div className="text-[11px] text-stone-400">{piece.colecaoModelo}</div>
                          )}
                        </div>
                      </div>
                    </td>
                    <td className="p-3.5 text-stone-600">{piece.categoria}</td>
                    <td className="p-3.5 font-medium text-stone-700">{piece.tipoPrata}</td>
                    <td className="p-3.5 text-stone-700">{piece.tamanho || '-'}</td>
                    <td className="p-3.5">
                      <span className={`inline-flex items-center px-2 py-0.5 rounded-md text-xs font-bold ${
                        (piece.quantidade ?? 1) > 0
                          ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                          : 'bg-stone-100 text-stone-500'
                      }`}>
                        {piece.quantidade ?? 1} un.
                      </span>
                    </td>
                    <td className="p-3.5 font-bold text-stone-900">{formatCurrency(piece.precoVenda)}</td>
                    <td className="p-3.5 text-stone-500">{formatCurrency(piece.custoAquisicao)}</td>
                    <td className="p-3.5">
                      <StatusBadge status={piece.status} size="sm" />
                    </td>
                    <td className="p-3.5 text-stone-500">{piece.dataEntrada}</td>
                    <td className="p-3.5 text-right">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => setViewHistoryPiece(piece)}
                          className="p-1.5 text-stone-400 hover:text-stone-900 rounded-lg hover:bg-stone-100"
                          title="Histórico Individual"
                        >
                          <History className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => setEditingPiece(piece)}
                          className="p-1.5 text-stone-400 hover:text-stone-900 rounded-lg hover:bg-stone-100"
                          title="Editar"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        {piece.status === 'Disponível' && (
                          <button
                            type="button"
                            onClick={() => onSellPiece(piece)}
                            className="px-2.5 py-1 bg-stone-900 hover:bg-stone-800 text-white rounded-lg text-xs font-semibold"
                          >
                            Vender
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Paginação */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between p-3 bg-white rounded-2xl border border-stone-200 text-xs">
          <span className="text-stone-500">
            Página <strong>{currentPage}</strong> de <strong>{totalPages}</strong> ({filteredPieces.length} peças no total)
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

      {/* MODAL: HISTÓRICO INDIVIDUAL DA PEÇA */}
      <Modal
        isOpen={!!viewHistoryPiece}
        onClose={() => setViewHistoryPiece(null)}
        title={
          <div className="flex items-center gap-2">
            <History className="w-5 h-5 text-stone-800" />
            <span>Histórico da Peça {viewHistoryPiece?.codigoInterno}</span>
          </div>
        }
        subtitle={`${viewHistoryPiece?.nome} • Status atual: ${viewHistoryPiece?.status}`}
        maxWidth="2xl"
      >
        {viewHistoryPiece && (
          <div className="space-y-4">
            <div className="p-3 bg-stone-50 rounded-xl flex items-center justify-between text-xs">
              <div>
                <span className="text-stone-500">Data de Entrada:</span>{' '}
                <strong className="text-stone-800">{viewHistoryPiece.dataEntrada}</strong>
              </div>
              <div>
                <span className="text-stone-500">Preço Atual:</span>{' '}
                <strong className="text-stone-800">{formatCurrency(viewHistoryPiece.precoVenda)}</strong>
              </div>
              <div>
                <span className="text-stone-500">Custo de Aquisição:</span>{' '}
                <strong className="text-stone-800">{formatCurrency(viewHistoryPiece.custoAquisicao)}</strong>
              </div>
            </div>

            <div className="space-y-3 relative before:absolute before:inset-0 before:left-3.5 before:w-0.5 before:bg-stone-200">
              {viewHistoryPiece.historico.map((item) => (
                <div key={item.id} className="relative pl-8 space-y-1">
                  <div className="absolute left-2 top-1.5 w-3 h-3 rounded-full bg-stone-900 ring-4 ring-white" />
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-stone-900">{item.tipo}</span>
                    <span className="text-[11px] text-stone-400">{item.data}</span>
                  </div>
                  <p className="text-xs text-stone-600">{item.descricao}</p>
                  <div className="text-[10px] text-stone-400">Responsável: {item.usuario}</div>
                </div>
              ))}
            </div>
          </div>
        )}
      </Modal>

      {/* MODAL: CADASTRO DE PEÇA ÚNICA */}
      <Modal
        isOpen={isSingleAddOpen}
        onClose={() => setIsSingleAddOpen(false)}
        title="Cadastrar Nova Peça Individual"
        subtitle="O sistema gerará automaticamente um código interno único (ex: FMP-XXXX)"
        maxWidth="2xl"
      >
        <form onSubmit={handleCreateSinglePiece} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Nome da Joia *
              </label>
              <input
                type="text"
                placeholder="Ex: Anel Solitário Zircônia Aurora"
                value={formNome}
                onChange={(e) => setFormNome(e.target.value)}
                required
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Categoria *</label>
              <select
                value={formCategoria}
                onChange={(e) => setFormCategoria(e.target.value)}
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 bg-white text-stone-800"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Tipo de Prata *</label>
              <select
                value={formTipoPrata}
                onChange={(e) => setFormTipoPrata(e.target.value as SilverType)}
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 bg-white text-stone-800 font-medium"
              >
                <option value="Prata 925">Prata 925</option>
                <option value="Prata 950">Prata 950</option>
                <option value="Prata Bali 925">Prata Bali 925</option>
                <option value="Prata Envelhecida 925">Prata Envelhecida 925</option>
                <option value="Prata com Ródio">Prata com Ródio</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Tamanho ou Medida
              </label>
              <input
                type="text"
                placeholder="Ex: Aro 16, 45 cm, 18 cm"
                value={formTamanho}
                onChange={(e) => setFormTamanho(e.target.value)}
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Quantidade em Estoque (Unidades) *
              </label>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="flex items-center rounded-xl border border-stone-300 bg-white overflow-hidden shadow-xs focus-within:border-stone-500 focus-within:ring-2 focus-within:ring-stone-200">
                    <button
                      type="button"
                      onClick={() =>
                        setFormQuantidade((prev) => Math.max(1, (Number(prev) || 1) - 1))
                      }
                      className="w-11 h-11 flex items-center justify-center bg-stone-100 hover:bg-stone-200 active:bg-stone-300 text-stone-700 font-bold transition-colors select-none touch-manipulation cursor-pointer"
                      aria-label="Diminuir quantidade"
                      title="Diminuir"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="number"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      min="1"
                      placeholder="1"
                      value={formQuantidade}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '') {
                          setFormQuantidade('');
                        } else {
                          const parsed = parseInt(val, 10);
                          setFormQuantidade(isNaN(parsed) ? '' : Math.max(1, parsed));
                        }
                      }}
                      onBlur={() => {
                        if (formQuantidade === '' || Number(formQuantidade) < 1) {
                          setFormQuantidade(1);
                        }
                      }}
                      required
                      className="w-16 sm:w-20 text-center text-base sm:text-sm p-2.5 font-bold text-stone-900 border-x border-stone-200 focus:outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setFormQuantidade((prev) => (Number(prev) || 0) + 1)
                      }
                      className="w-11 h-11 flex items-center justify-center bg-stone-100 hover:bg-stone-200 active:bg-stone-300 text-stone-700 font-bold transition-colors select-none touch-manipulation cursor-pointer"
                      aria-label="Aumentar quantidade"
                      title="Aumentar"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Atalhos rápidos de quantidade para celular/Safari */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {[1, 2, 3, 5, 10, 20].map((qty) => (
                      <button
                        key={qty}
                        type="button"
                        onClick={() => setFormQuantidade(qty)}
                        className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-all touch-manipulation cursor-pointer ${
                          Number(formQuantidade) === qty
                            ? 'bg-stone-900 text-white border-stone-900 shadow-xs'
                            : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                        }`}
                      >
                        {qty}
                      </button>
                    ))}
                  </div>
                </div>
                <span className="text-[11px] text-stone-500 block">
                  Quantas unidades dessa peça você possui para venda (use os botões + e − ou digite qualquer número)
                </span>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Custo Fixo de Aquisição (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                placeholder="Ex: 45.00"
                value={formCusto}
                onChange={(e) => setFormCusto(e.target.value ? parseFloat(e.target.value) : '')}
                required
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900 font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Preço de Venda (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                placeholder="Ex: 139.00"
                value={formPreco}
                onChange={(e) => setFormPreco(e.target.value ? parseFloat(e.target.value) : '')}
                required
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900 font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Coleção ou Modelo
              </label>
              <input
                type="text"
                placeholder="Ex: Linha Aurora, Coleção Margarida"
                value={formColecao}
                onChange={(e) => setFormColecao(e.target.value)}
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Localização Física (opcional)
              </label>
              <input
                type="text"
                placeholder="Ex: Bandeja 1, Mostruário A"
                value={formLocalizacao}
                onChange={(e) => setFormLocalizacao(e.target.value)}
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Foto Principal (URL ou Carregar Arquivo)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Cole o link da foto ou use o botão de anexo ao lado"
                  value={formFotoPrincipal}
                  onChange={(e) => setFormFotoPrincipal(e.target.value)}
                  className="flex-1 text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
                />
                <label className="px-3 py-2.5 bg-stone-100 hover:bg-stone-200 border border-stone-300 rounded-xl cursor-pointer text-stone-700 text-xs font-medium flex items-center gap-1.5">
                  <Upload className="w-4 h-4" />
                  <span>Foto</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImageFileChange(e, setFormFotoPrincipal)}
                  />
                </label>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Descrição da Joia
              </label>
              <textarea
                rows={2}
                placeholder="Detalhes sobre acabamento, tipo de fecho, pedraria..."
                value={formDescricao}
                onChange={(e) => setFormDescricao(e.target.value)}
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
            <button
              type="button"
              onClick={() => setIsSingleAddOpen(false)}
              className="px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 rounded-xl"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs"
            >
              Salvar Peça no Estoque
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: CADASTRO DE MODELO EM LOTE (MÚLTIPLAS PEÇAS INDIVIDUAIS) */}
      <Modal
        isOpen={isBatchAddOpen}
        onClose={() => setIsBatchAddOpen(false)}
        title="Cadastrar Modelo com Múltiplas Peças Individuais"
        subtitle="Gera automaticamente um código individual e controle próprio para cada tamanho"
        maxWidth="2xl"
      >
        <form onSubmit={handleCreateBatchPieces} className="space-y-4">
          <div className="p-3 bg-stone-50 rounded-xl border border-stone-200 text-xs text-stone-600 leading-relaxed">
            Exemplo: Modelo <strong>Anel Solitário Aurora</strong> com tamanhos 16, 18 e 20 criará 3 peças independentes com seus respectivos códigos únicos (FMP-0010, FMP-0011, FMP-0012).
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Nome do Modelo *
              </label>
              <input
                type="text"
                placeholder="Ex: Anel Prata 925 Modelo Aurora"
                value={batchModeloNome}
                onChange={(e) => setBatchModeloNome(e.target.value)}
                required
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Categoria *</label>
              <select
                value={batchCategoria}
                onChange={(e) => setBatchCategoria(e.target.value)}
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 bg-white text-stone-800"
              >
                {categories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">Tipo de Prata *</label>
              <select
                value={batchTipoPrata}
                onChange={(e) => setBatchTipoPrata(e.target.value as SilverType)}
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 bg-white text-stone-800"
              >
                <option value="Prata 925">Prata 925</option>
                <option value="Prata 950">Prata 950</option>
                <option value="Prata Bali 925">Prata Bali 925</option>
                <option value="Prata Envelhecida 925">Prata Envelhecida 925</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Custo de Aquisição por Peça (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                placeholder="Ex: 42.00"
                value={batchCusto}
                onChange={(e) => setBatchCusto(e.target.value ? parseFloat(e.target.value) : '')}
                required
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900 font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Preço de Venda por Peça (R$) *
              </label>
              <input
                type="number"
                step="0.01"
                placeholder="Ex: 139.00"
                value={batchPreco}
                onChange={(e) => setBatchPreco(e.target.value ? parseFloat(e.target.value) : '')}
                required
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900 font-bold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Quantidade por Tamanho (Unidades) *
              </label>
              <div className="space-y-2">
                <div className="flex items-center gap-2">
                  <div className="flex items-center rounded-xl border border-stone-300 bg-white overflow-hidden shadow-xs focus-within:border-stone-500 focus-within:ring-2 focus-within:ring-stone-200">
                    <button
                      type="button"
                      onClick={() =>
                        setBatchQuantidadePorTamanho((prev) =>
                          Math.max(1, (Number(prev) || 1) - 1)
                        )
                      }
                      className="w-11 h-11 flex items-center justify-center bg-stone-100 hover:bg-stone-200 active:bg-stone-300 text-stone-700 font-bold transition-colors select-none touch-manipulation cursor-pointer"
                      aria-label="Diminuir quantidade"
                      title="Diminuir"
                    >
                      <Minus className="w-4 h-4" />
                    </button>
                    <input
                      type="number"
                      inputMode="numeric"
                      pattern="[0-9]*"
                      min="1"
                      placeholder="1"
                      value={batchQuantidadePorTamanho}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '') {
                          setBatchQuantidadePorTamanho('');
                        } else {
                          const parsed = parseInt(val, 10);
                          setBatchQuantidadePorTamanho(
                            isNaN(parsed) ? '' : Math.max(1, parsed));
                        }
                      }}
                      onBlur={() => {
                        if (
                          batchQuantidadePorTamanho === '' ||
                          Number(batchQuantidadePorTamanho) < 1
                        ) {
                          setBatchQuantidadePorTamanho(1);
                        }
                      }}
                      required
                      className="w-16 sm:w-20 text-center text-base sm:text-sm p-2.5 font-bold text-stone-900 border-x border-stone-200 focus:outline-hidden"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        setBatchQuantidadePorTamanho(
                          (prev) => (Number(prev) || 0) + 1
                        )
                      }
                      className="w-11 h-11 flex items-center justify-center bg-stone-100 hover:bg-stone-200 active:bg-stone-300 text-stone-700 font-bold transition-colors select-none touch-manipulation cursor-pointer"
                      aria-label="Aumentar quantidade"
                      title="Aumentar"
                    >
                      <Plus className="w-4 h-4" />
                    </button>
                  </div>

                  {/* Atalhos rápidos de quantidade */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {[1, 2, 3, 5, 10].map((qty) => (
                      <button
                        key={qty}
                        type="button"
                        onClick={() => setBatchQuantidadePorTamanho(qty)}
                        className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-all touch-manipulation cursor-pointer ${
                          Number(batchQuantidadePorTamanho) === qty
                            ? 'bg-stone-900 text-white border-stone-900 shadow-xs'
                            : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                        }`}
                      >
                        {qty}
                      </button>
                    ))}
                  </div>
                </div>
                <span className="text-[11px] text-stone-500 block">
                  Quantas unidades de cada tamanho serão geradas (use os botões + e − ou digite)
                </span>
              </div>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Tamanhos a Gerar (separados por vírgula) *
              </label>
              <input
                type="text"
                placeholder="Ex: Aro 14, Aro 16, Aro 18, Aro 20"
                value={batchTamanhosInput}
                onChange={(e) => setBatchTamanhosInput(e.target.value)}
                required
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900 font-medium"
              />
              <span className="text-[11px] text-stone-400 mt-1 block">
                Uma peça individual exclusiva com seu próprio código será gerada para cada tamanho inserido.
              </span>
            </div>

            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Foto do Modelo (URL ou Arquivo)
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="URL da foto"
                  value={batchFoto}
                  onChange={(e) => setBatchFoto(e.target.value)}
                  className="flex-1 text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
                />
                <label className="px-3 py-2.5 bg-stone-100 hover:bg-stone-200 border border-stone-300 rounded-xl cursor-pointer text-stone-700 text-xs font-medium flex items-center gap-1.5">
                  <Upload className="w-4 h-4" />
                  <span>Foto</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImageFileChange(e, setBatchFoto)}
                  />
                </label>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
            <button
              type="button"
              onClick={() => setIsBatchAddOpen(false)}
              className="px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 rounded-xl"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="px-5 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs"
            >
              Gerar Peças Individuais
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: EDIÇÃO DE PEÇA */}
      <Modal
        isOpen={!!editingPiece}
        onClose={() => setEditingPiece(null)}
        title={`Editar Peça ${editingPiece?.codigoInterno}`}
        subtitle="Alterações de preço e status são gravadas automaticamente no histórico de auditoria."
        maxWidth="lg"
      >
        {editingPiece && (
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-stone-700 mb-1">Nome</label>
                <input
                  type="text"
                  value={editingPiece.nome}
                  onChange={(e) => setEditingPiece({ ...editingPiece, nome: e.target.value })}
                  className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Preço Venda (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  value={editingPiece.precoVenda}
                  onChange={(e) =>
                    setEditingPiece({ ...editingPiece, precoVenda: parseFloat(e.target.value) || 0 })
                  }
                  className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900 font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Custo Aquisição (R$)</label>
                <input
                  type="number"
                  step="0.01"
                  value={editingPiece.custoAquisicao}
                  onChange={(e) =>
                    setEditingPiece({ ...editingPiece, custoAquisicao: parseFloat(e.target.value) || 0 })
                  }
                  className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900 font-semibold"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Tamanho</label>
                <input
                  type="text"
                  value={editingPiece.tamanho || ''}
                  onChange={(e) => setEditingPiece({ ...editingPiece, tamanho: e.target.value })}
                  className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Quantidade em Estoque (Unidades) *
                </label>
                <div className="space-y-2">
                  <div className="flex items-center gap-2">
                    <div className="flex items-center rounded-xl border border-stone-300 bg-white overflow-hidden shadow-xs focus-within:border-stone-500 focus-within:ring-2 focus-within:ring-stone-200">
                      <button
                        type="button"
                        onClick={() =>
                          setEditingPiece((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  quantidade: Math.max(0, (Number(prev.quantidade) || 0) - 1),
                                }
                              : null
                          )
                        }
                        className="w-11 h-11 flex items-center justify-center bg-stone-100 hover:bg-stone-200 active:bg-stone-300 text-stone-700 font-bold transition-colors select-none touch-manipulation cursor-pointer"
                        aria-label="Diminuir quantidade"
                        title="Diminuir"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <input
                        type="number"
                        inputMode="numeric"
                        pattern="[0-9]*"
                        min="0"
                        placeholder="0"
                        value={editingPiece.quantidade ?? ''}
                        onChange={(e) => {
                          const val = e.target.value;
                          setEditingPiece({
                            ...editingPiece,
                            quantidade: val === '' ? ('' as any) : Math.max(0, parseInt(val, 10) || 0),
                          });
                        }}
                        onBlur={() => {
                          if (editingPiece.quantidade === ('' as any) || editingPiece.quantidade === undefined) {
                            setEditingPiece({ ...editingPiece, quantidade: 0 });
                          }
                        }}
                        required
                        className="w-16 sm:w-20 text-center text-base sm:text-sm p-2.5 font-bold text-stone-900 border-x border-stone-200 focus:outline-hidden"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setEditingPiece((prev) =>
                            prev
                              ? {
                                  ...prev,
                                  quantidade: (Number(prev.quantidade) || 0) + 1,
                                }
                              : null
                          )
                        }
                        className="w-11 h-11 flex items-center justify-center bg-stone-100 hover:bg-stone-200 active:bg-stone-300 text-stone-700 font-bold transition-colors select-none touch-manipulation cursor-pointer"
                        aria-label="Aumentar quantidade"
                        title="Aumentar"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>

                    {/* Atalhos rápidos de quantidade */}
                    <div className="flex items-center gap-1.5 flex-wrap">
                      {[0, 1, 2, 5, 10].map((qty) => (
                        <button
                          key={qty}
                          type="button"
                          onClick={() => setEditingPiece({ ...editingPiece, quantidade: qty })}
                          className={`px-2.5 py-1.5 text-xs font-semibold rounded-lg border transition-all touch-manipulation cursor-pointer ${
                            Number(editingPiece.quantidade) === qty
                              ? 'bg-stone-900 text-white border-stone-900 shadow-xs'
                              : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                          }`}
                        >
                          {qty}
                        </button>
                      ))}
                    </div>
                  </div>
                  <span className="text-[11px] text-stone-500 block">
                    Ajuste o saldo físico em estoque (use os botões + e − ou digite qualquer número)
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Status da Peça</label>
                <select
                  value={editingPiece.status}
                  onChange={(e) =>
                    setEditingPiece({ ...editingPiece, status: e.target.value as PieceStatus })
                  }
                  className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 bg-white text-stone-800 font-medium"
                >
                  <option value="Disponível">Disponível</option>
                  <option value="Reservada">Reservada</option>
                  <option value="Vendida">Vendida</option>
                  <option value="Devolvida">Devolvida</option>
                  <option value="Perdida ou avariada">Perdida ou avariada</option>
                  <option value="Inativa">Inativa</option>
                </select>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-stone-700 mb-1">
                  Localização Física
                </label>
                <input
                  type="text"
                  value={editingPiece.localizacaoFisica || ''}
                  onChange={(e) =>
                    setEditingPiece({ ...editingPiece, localizacaoFisica: e.target.value })
                  }
                  placeholder="Ex: Gaveta 1, Mostruário A"
                  className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
                />
              </div>
            </div>

            <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
              <button
                type="button"
                onClick={() => setEditingPiece(null)}
                className="px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 rounded-xl"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-5 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs"
              >
                Salvar Alterações
              </button>
            </div>
          </form>
        )}
      </Modal>
    </div>
  );
};
