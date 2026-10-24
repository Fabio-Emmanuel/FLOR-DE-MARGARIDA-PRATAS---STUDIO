import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import { Piece, PieceStatus, SilverType } from '../types';
import { StatusBadge } from '../components/common/StatusBadge';
import { Modal } from '../components/common/Modal';
import { ConfirmDialog } from '../components/common/ConfirmDialog';
import {
  compressImageFile,
  uploadImageToServer,
  getDefaultImageForCategory,
  JEWELRY_IMAGE_PRESETS,
  JewelryImagePreset,
} from '../utils/imageCompressor';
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
  Check,
  CheckCircle,
  AlertCircle,
  Loader2,
  X,
  Image as ImageIcon,
  RefreshCw,
  Database,
  Users,
  Camera,
} from 'lucide-react';

// Helper para converter valores monetários digitados (suporta "129,90", "129.90", "R$ 120", etc.)
function parseMoney(val: string | number | undefined, defaultVal = 0): number {
  if (typeof val === 'number') return isNaN(val) ? defaultVal : val;
  if (!val) return defaultVal;
  const clean = String(val)
    .replace(/[R$\s]/g, '')
    .replace(/\.(?=\d{3})/g, '')
    .replace(',', '.');
  const num = parseFloat(clean);
  return isNaN(num) ? defaultVal : num;
}

export interface SizeVariationItem {
  id: string;
  tamanho: string;
  quantidade: number | '';
}

interface InventoryViewProps {
  onSellPiece: (piece: Piece) => void;
  onReservePiece: (piece: Piece) => void;
}

export const InventoryView: React.FC<InventoryViewProps> = ({
  onSellPiece,
  onReservePiece,
}) => {
  const {
    pieces,
    categories,
    addPiece,
    addBatchPieces,
    updatePiece,
    deleteOrInactivatePiece,
    deletePiece,
    currentUser,
    syncStatus,
    syncWithServer,
    lastSyncTime,
    runConsistencyCheck,
  } = useApp();

  // Estados de Auditoria de Consistência e Galeria
  const [isConsistencyModalOpen, setIsConsistencyModalOpen] = useState(false);
  const [consistencyReport, setConsistencyReport] = useState<any>(null);
  const [isTestingConsistency, setIsTestingConsistency] = useState(false);
  const [isSyncingDirect, setIsSyncingDirect] = useState(false);
  const [isGalleryModalOpen, setIsGalleryModalOpen] = useState(false);
  const [gallerySelectedCategory, setGallerySelectedCategory] = useState<string>('Todas');
  const [galleryTarget, setGalleryTarget] = useState<'single' | 'batch' | 'edit' | 'quick'>('single');
  const [quickPhotoPiece, setQuickPhotoPiece] = useState<Piece | null>(null);
  const [quickPhotoInputUrl, setQuickPhotoInputUrl] = useState<string>('');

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
  const [formCusto, setFormCusto] = useState<string | number>('');
  const [formPreco, setFormPreco] = useState<string | number>('');
  const [formLocalizacao, setFormLocalizacao] = useState('');
  const [formObservacoes, setFormObservacoes] = useState('');

  // Grade de Múltiplos Tamanhos por Modelo (ex: Anéis com grade de aros 14, 16, 18, 20...)
  const [hasMultipleSizes, setHasMultipleSizes] = useState(false);
  const [sizeVariations, setSizeVariations] = useState<SizeVariationItem[]>([
    { id: 'var_1', tamanho: 'Aro 14', quantidade: 1 },
    { id: 'var_2', tamanho: 'Aro 16', quantidade: 1 },
    { id: 'var_3', tamanho: 'Aro 18', quantidade: 1 },
    { id: 'var_4', tamanho: 'Aro 20', quantidade: 1 },
  ]);

  // Cálculo dinâmico do total de peças do modelo (soma das quantidades individuais por tamanho)
  const totalModelUnits = useMemo(() => {
    if (!hasMultipleSizes) {
      return formQuantidade !== '' ? Math.max(1, parseInt(String(formQuantidade), 10) || 1) : 1;
    }
    return sizeVariations.reduce((sum, item) => {
      const q = item.quantidade !== '' ? Math.max(0, parseInt(String(item.quantidade), 10) || 0) : 0;
      return sum + q;
    }, 0);
  }, [hasMultipleSizes, formQuantidade, sizeVariations]);

  const addSizeVariationRow = (tamanhoSugestao?: string) => {
    setSizeVariations((prev) => [
      ...prev,
      {
        id: 'var_' + Date.now() + '_' + Math.random().toString(36).substring(2, 5),
        tamanho: tamanhoSugestao !== undefined ? tamanhoSugestao : (formCategoria === 'Anéis' ? 'Aro ' : ''),
        quantidade: 1,
      },
    ]);
  };

  const removeSizeVariationRow = (id: string) => {
    if (sizeVariations.length <= 1) {
      setSizeVariations([{ id: 'var_' + Date.now(), tamanho: '', quantidade: 1 }]);
      return;
    }
    setSizeVariations((prev) => prev.filter((item) => item.id !== id));
  };

  const updateSizeVariationTamanho = (id: string, tamanho: string) => {
    setSizeVariations((prev) =>
      prev.map((item) => (item.id === id ? { ...item, tamanho } : item))
    );
  };

  const updateSizeVariationQuantidade = (id: string, quantidade: number | '') => {
    setSizeVariations((prev) =>
      prev.map((item) => (item.id === id ? { ...item, quantidade } : item))
    );
  };

  const addQuickAro = (aroStr: string) => {
    const emptyIdx = sizeVariations.findIndex((v) => !v.tamanho.trim());
    if (emptyIdx !== -1) {
      const updated = [...sizeVariations];
      updated[emptyIdx] = { ...updated[emptyIdx], tamanho: aroStr };
      setSizeVariations(updated);
      return;
    }
    const existing = sizeVariations.find(
      (v) => v.tamanho.trim().toLowerCase() === aroStr.toLowerCase()
    );
    if (existing) {
      updateSizeVariationQuantidade(
        existing.id,
        (Number(existing.quantidade) || 0) + 1
      );
    } else {
      addSizeVariationRow(aroStr);
    }
  };

  const loadStandardAros = () => {
    setSizeVariations([
      { id: 'var_14', tamanho: 'Aro 14', quantidade: 1 },
      { id: 'var_16', tamanho: 'Aro 16', quantidade: 1 },
      { id: 'var_18', tamanho: 'Aro 18', quantidade: 1 },
      { id: 'var_20', tamanho: 'Aro 20', quantidade: 1 },
    ]);
  };

  // Formulário Modelo com Lote de Peças Individuais
  const [batchModeloNome, setBatchModeloNome] = useState('');
  const [batchCategoria, setBatchCategoria] = useState('Anéis');
  const [batchTipoPrata, setBatchTipoPrata] = useState<SilverType>('Prata 925');
  const [batchColecao, setBatchColecao] = useState('');
  const [batchCusto, setBatchCusto] = useState<string | number>('');
  const [batchPreco, setBatchPreco] = useState<string | number>('');
  const [batchQuantidadePorTamanho, setBatchQuantidadePorTamanho] = useState<number | ''>(1);
  const [batchFoto, setBatchFoto] = useState('');
  const [batchDescricao, setBatchDescricao] = useState('');
  const [batchTamanhosInput, setBatchTamanhosInput] = useState('Aro 14, Aro 16, Aro 18, Aro 20');

  // Estados para exclusão, loading e feedback
  const [deletingPiece, setDeletingPiece] = useState<Piece | null>(null);
  const [isSavingPiece, setIsSavingPiece] = useState(false);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [batchFormError, setBatchFormError] = useState<string | null>(null);
  const [successNotification, setSuccessNotification] = useState<string | null>(null);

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

  // Upload e compressão de Imagem diretamente para o servidor (/data/uploads/)
  const handleImageFileChange = async (
    e: React.ChangeEvent<HTMLInputElement>,
    setter: (val: string) => void,
    nameHint?: string
  ) => {
    const file = e.target.files?.[0];
    if (file) {
      setIsProcessingImage(true);
      try {
        const permanentUrl = await uploadImageToServer(file, nameHint || formNome || 'joia');
        setter(permanentUrl);
      } catch (err) {
        console.error('Erro ao processar imagem:', err);
        try {
          const fallbackData = await compressImageFile(file);
          setter(fallbackData);
        } catch {
          alert('Não foi possível processar a foto. Tente outro formato ou arquivo.');
        }
      } finally {
        setIsProcessingImage(false);
        e.target.value = '';
      }
    }
  };

  // Atualizar a foto de uma peça individual instantaneamente
  const handleDirectUpdatePiecePhoto = async (pieceId: string, photoSource: File | string) => {
    setIsProcessingImage(true);
    try {
      let finalUrl = '';
      if (typeof photoSource === 'string') {
        if (photoSource.startsWith('data:image/')) {
          finalUrl = await uploadImageToServer(photoSource, 'joia_' + pieceId);
        } else {
          finalUrl = photoSource.trim();
        }
      } else {
        finalUrl = await uploadImageToServer(photoSource, 'joia_' + pieceId);
      }

      if (!finalUrl) {
        throw new Error('Nenhuma imagem válida fornecida.');
      }

      updatePiece(pieceId, { fotoPrincipal: finalUrl });

      if (editingPiece && editingPiece.id === pieceId) {
        setEditingPiece((prev) => (prev ? { ...prev, fotoPrincipal: finalUrl } : null));
      }

      setSuccessNotification('✨ Foto da joia atualizada e salva com sucesso!');
      setTimeout(() => setSuccessNotification(null), 4000);
      setQuickPhotoPiece(null);
    } catch (err: any) {
      console.error('Erro ao atualizar foto da joia:', err);
      alert('Erro ao salvar a foto: ' + (err?.message || 'Tente novamente'));
    } finally {
      setIsProcessingImage(false);
    }
  };

  // Diagnóstico e Auditoria do Banco
  const handleRunConsistencyAudit = async () => {
    setIsTestingConsistency(true);
    setIsConsistencyModalOpen(true);
    try {
      const rep = await runConsistencyCheck();
      setConsistencyReport(rep);
    } catch (err: any) {
      setConsistencyReport({
        success: false,
        healthy: false,
        issues: [err?.message || 'Erro ao executar teste de consistência.'],
        repaired: [],
      });
    } finally {
      setIsTestingConsistency(false);
    }
  };

  const handleSyncDirectAction = async () => {
    setIsSyncingDirect(true);
    try {
      const res = await syncWithServer(true, true);
      setSuccessNotification(res.message);
      setTimeout(() => setSuccessNotification(null), 5000);
      const rep = await runConsistencyCheck();
      setConsistencyReport(rep);
    } catch (err: any) {
      console.error(err);
    } finally {
      setIsSyncingDirect(false);
    }
  };

  // Salvar Peça Única
  const handleCreateSinglePiece = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);

    if (!formNome.trim()) {
      setFormError('Por favor, informe o nome da joia.');
      return;
    }

    // Normaliza números suportando vírgula e ponto (padrão brasileiro: "129,90", "129.90")
    const precoNum = parseMoney(formPreco, -1);
    if (precoNum <= 0) {
      setFormError('Por favor, informe um Preço de Venda válido maior que zero (ex: 129,90 ou 130).');
      return;
    }

    const custoNum = parseMoney(formCusto, 0);
    if (custoNum < 0) {
      setFormError('Por favor, informe um Custo de Aquisição válido (ex: 45,00 ou 0 se desconhecido).');
      return;
    }

    if (isProcessingImage) {
      setFormError('Aguarde a foto da joia terminar de ser processada antes de salvar.');
      return;
    }

    setIsSavingPiece(true);
    try {
      const defaultImg = getDefaultImageForCategory(formCategoria);

      // Cadastro de modelo com múltiplos tamanhos individuais e soma de quantidades
      if (hasMultipleSizes) {
        const validVariations = sizeVariations
          .map((v) => ({
            tamanho: v.tamanho.trim(),
            quantidade: v.quantidade !== '' ? Math.max(1, parseInt(String(v.quantidade), 10) || 1) : 1,
          }))
          .filter((v) => v.tamanho.length > 0);

        if (validVariations.length === 0) {
          setFormError('Por favor, adicione ao menos um tamanho e quantidade na grade do modelo.');
          setIsSavingPiece(false);
          return;
        }

        const totalItemsQtd = validVariations.reduce((sum, v) => sum + v.quantidade, 0);

        const createdList = addBatchPieces(
          {
            nome: formNome.trim(),
            categoria: formCategoria,
            tipoPrata: formTipoPrata,
            quantidade: 1,
            fotoPrincipal: formFotoPrincipal.trim() || defaultImg,
            descricao: formDescricao.trim() || `Modelo legítimo em ${formTipoPrata}.`,
            colecaoModelo: formColecao.trim() || formNome.trim(),
            custoAquisicao: custoNum,
            precoVenda: precoNum,
            localizacaoFisica: formLocalizacao.trim() || undefined,
            dataEntrada: getCurrentDateBR(),
            observacoes: formObservacoes.trim() || undefined,
            status: 'Disponível',
          },
          validVariations
        );

        setIsSingleAddOpen(false);
        resetFormSingle();
        setSuccessNotification(
          `✨ Modelo "${formNome.trim()}" cadastrado com sucesso! Total de ${totalItemsQtd} joias adicionadas ao estoque distribuídas em ${createdList.length} tamanhos (${createdList.map((c) => `${c.codigoInterno} [${c.tamanho}]`).join(', ')}).`
        );
        setTimeout(() => setSuccessNotification(null), 6000);
        return;
      }

      const qtd = formQuantidade !== '' && formQuantidade !== undefined
        ? Math.max(1, parseInt(String(formQuantidade), 10) || 1)
        : 1;

      const created = addPiece({
        nome: formNome.trim(),
        categoria: formCategoria,
        tipoPrata: formTipoPrata,
        tamanho: formTamanho.trim() || undefined,
        quantidade: qtd,
        fotoPrincipal: formFotoPrincipal.trim() || defaultImg,
        descricao: formDescricao.trim() || `Peça legítima em ${formTipoPrata}.`,
        colecaoModelo: formColecao.trim() || undefined,
        custoAquisicao: custoNum,
        precoVenda: precoNum,
        localizacaoFisica: formLocalizacao.trim() || undefined,
        dataEntrada: getCurrentDateBR(),
        observacoes: formObservacoes.trim() || undefined,
        status: 'Disponível',
      });

      setIsSingleAddOpen(false);
      resetFormSingle();
      setSuccessNotification(`✨ Peça ${created.codigoInterno} (${created.nome}) cadastrada com sucesso no estoque!`);
      setTimeout(() => setSuccessNotification(null), 5000);
    } catch (err: any) {
      console.error('Erro ao cadastrar peça:', err);
      setFormError(err?.message || 'Ocorreu um erro ao salvar a peça. Verifique os dados e tente novamente.');
    } finally {
      setIsSavingPiece(false);
    }
  };

  const resetFormSingle = () => {
    setFormNome('');
    setFormCategoria('Anéis');
    setFormTipoPrata('Prata 925');
    setFormTamanho('');
    setFormQuantidade(1);
    setHasMultipleSizes(false);
    setSizeVariations([
      { id: 'var_1', tamanho: 'Aro 14', quantidade: 1 },
      { id: 'var_2', tamanho: 'Aro 16', quantidade: 1 },
      { id: 'var_3', tamanho: 'Aro 18', quantidade: 1 },
      { id: 'var_4', tamanho: 'Aro 20', quantidade: 1 },
    ]);
    setFormFotoPrincipal('');
    setFormDescricao('');
    setFormColecao('');
    setFormCusto('');
    setFormPreco('');
    setFormLocalizacao('');
    setFormObservacoes('');
    setFormError(null);
  };

  // Salvar Lote por Modelo
  const handleCreateBatchPieces = (e: React.FormEvent) => {
    e.preventDefault();
    setBatchFormError(null);

    if (!batchModeloNome.trim()) {
      setBatchFormError('Por favor, informe o nome do modelo.');
      return;
    }

    const precoNum = parseMoney(batchPreco, -1);
    if (precoNum <= 0) {
      setBatchFormError('Por favor, informe um Preço de Venda válido (ex: 139,00).');
      return;
    }

    const custoNum = parseMoney(batchCusto, 0);
    if (custoNum < 0) {
      setBatchFormError('Por favor, informe um Custo de Aquisição válido.');
      return;
    }

    const tamanhos = batchTamanhosInput
      .split(',')
      .map((t) => t.trim())
      .filter(Boolean);

    if (tamanhos.length === 0) {
      setBatchFormError('Informe ao menos um tamanho para gerar as peças individuais.');
      return;
    }

    const variations = tamanhos.map((tam) => ({
      tamanho: tam,
      quantidade: batchQuantidadePorTamanho ? Math.max(1, Number(batchQuantidadePorTamanho)) : 1,
      precoVenda: precoNum,
      custoAquisicao: custoNum,
    }));

    try {
      const defaultImg = getDefaultImageForCategory(batchCategoria);

      const created = addBatchPieces(
        {
          nome: batchModeloNome.trim(),
          categoria: batchCategoria,
          tipoPrata: batchTipoPrata,
          quantidade: batchQuantidadePorTamanho ? Math.max(1, Number(batchQuantidadePorTamanho)) : 1,
          fotoPrincipal: batchFoto.trim() || defaultImg,
          descricao: batchDescricao.trim() || `Modelo ${batchModeloNome.trim()} em ${batchTipoPrata}.`,
          colecaoModelo: batchColecao.trim() || batchModeloNome.trim(),
          custoAquisicao: custoNum,
          precoVenda: precoNum,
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
      setBatchFormError(null);
      setSuccessNotification(`✨ Lote gerado com sucesso: ${created.length} peças individuais cadastradas!`);
      setTimeout(() => setSuccessNotification(null), 5000);
    } catch (err: any) {
      console.error('Erro ao gerar lote:', err);
      setBatchFormError(err?.message || 'Erro ao gerar peças do modelo. Verifique os dados e tente novamente.');
    }
  };

  // Salvar Edição de Peça
  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingPiece) return;

    const precoVendaNum = parseMoney(editingPiece.precoVenda, 0);
    const custoAquisicaoNum = parseMoney(editingPiece.custoAquisicao, 0);

    updatePiece(editingPiece.id, {
      nome: editingPiece.nome,
      categoria: editingPiece.categoria,
      tipoPrata: editingPiece.tipoPrata,
      tamanho: editingPiece.tamanho,
      quantidade: editingPiece.quantidade !== undefined ? Math.max(0, Number(editingPiece.quantidade) || 0) : 1,
      precoVenda: precoVendaNum,
      custoAquisicao: custoAquisicaoNum,
      localizacaoFisica: editingPiece.localizacaoFisica,
      status: editingPiece.status,
      descricao: editingPiece.descricao,
      observacoes: editingPiece.observacoes,
      fotoPrincipal: editingPiece.fotoPrincipal,
    });

    setSuccessNotification(`✨ Alterações salvas na peça ${editingPiece.codigoInterno}!`);
    setTimeout(() => setSuccessNotification(null), 4000);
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

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          {/* Botão Diagnóstico do Banco */}
          <button
            type="button"
            onClick={handleRunConsistencyAudit}
            disabled={isTestingConsistency}
            className="px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-900 rounded-xl text-xs sm:text-sm font-semibold border border-indigo-200 flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Diagnóstico do Banco: Auditoria de consistência, teste de integridade e fotos em disco"
          >
            <Database
              className={`w-3.5 h-3.5 text-indigo-700 ${
                isTestingConsistency ? 'animate-spin' : ''
              }`}
            />
            <span className="hidden sm:inline">
              {isTestingConsistency ? 'Auditando...' : 'Diagnóstico do Banco'}
            </span>
            <span className="sm:hidden">Diagnóstico</span>
          </button>

          {/* Botão Atualizar Estoque e Sincronizar */}
          <button
            type="button"
            onClick={async () => {
              const res = await syncWithServer(true, true);
              setSuccessNotification(res.message);
              setTimeout(() => setSuccessNotification(null), 4000);
            }}
            disabled={syncStatus === 'syncing'}
            className="px-3 py-2 bg-emerald-50 hover:bg-emerald-100 text-emerald-800 rounded-xl text-xs sm:text-sm font-semibold border border-emerald-200 flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Atualizar Estoque: Sincroniza em tempo real com o servidor e outros administradores"
          >
            <RefreshCw
              className={`w-3.5 h-3.5 text-emerald-700 ${
                syncStatus === 'syncing' ? 'animate-spin' : ''
              }`}
            />
            <span className="hidden sm:inline">
              {syncStatus === 'syncing' ? 'Sincronizando...' : 'Atualizar Estoque'}
            </span>
            <span className="sm:hidden">Atualizar</span>
          </button>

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

      {/* Banner de Notificação de Sucesso */}
      {successNotification && (
        <div className="p-3.5 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-2xl flex items-center justify-between text-xs sm:text-sm font-medium shadow-xs animate-in fade-in duration-200">
          <div className="flex items-center gap-2">
            <CheckCircle className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{successNotification}</span>
          </div>
          <button
            type="button"
            onClick={() => setSuccessNotification(null)}
            className="text-emerald-600 hover:text-emerald-900 text-xs font-bold px-2 py-1 cursor-pointer"
            title="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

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
              {/* Foto Principal com Badge de Código, Status e Botão Trocar Foto */}
              <div className="relative aspect-4/3 bg-stone-100 overflow-hidden group/img">
                <img
                  src={piece.fotoPrincipal}
                  alt={piece.nome}
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                  loading="lazy"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = getDefaultImageForCategory(piece.categoria);
                  }}
                />
                <div className="absolute top-2.5 left-2.5">
                  <span className="text-xs font-mono font-bold bg-stone-900/90 backdrop-blur-xs text-white px-2 py-0.5 rounded-lg shadow-xs">
                    {piece.codigoInterno}
                  </span>
                </div>
                <div className="absolute top-2.5 right-2.5">
                  <StatusBadge status={piece.status} size="sm" />
                </div>

                {/* Botão Trocar Foto Rápido sobre a Imagem */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setQuickPhotoPiece(piece);
                    setQuickPhotoInputUrl(piece.fotoPrincipal);
                  }}
                  className="absolute bottom-2.5 right-2.5 bg-stone-900/85 hover:bg-stone-900 text-white text-[11px] font-bold px-2.5 py-1 rounded-lg flex items-center gap-1.5 shadow-md backdrop-blur-xs transition-all active:scale-95 cursor-pointer opacity-90 group-hover/img:opacity-100"
                  title="Trocar a foto desta joia (Câmera, Arquivo ou Galeria)"
                >
                  <Camera className="w-3.5 h-3.5 text-amber-300" />
                  <span>Trocar Foto</span>
                </button>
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
                    onClick={() => {
                      setQuickPhotoPiece(piece);
                      setQuickPhotoInputUrl(piece.fotoPrincipal);
                    }}
                    className="p-1.5 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition-colors cursor-pointer"
                    title="Trocar Foto da Joia"
                  >
                    <Camera className="w-4 h-4 text-amber-700" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setEditingPiece(piece)}
                    className="p-1.5 text-stone-500 hover:text-stone-900 hover:bg-stone-100 rounded-lg transition-colors cursor-pointer"
                    title="Editar Peça"
                  >
                    <Edit className="w-4 h-4" />
                  </button>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      setDeletingPiece(piece);
                    }}
                    className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer"
                    title="Excluir Peça do Estoque"
                  >
                    <Trash2 className="w-4 h-4" />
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
                        <div
                          className="relative group/thumb cursor-pointer shrink-0"
                          onClick={() => {
                            setQuickPhotoPiece(piece);
                            setQuickPhotoInputUrl(piece.fotoPrincipal);
                          }}
                          title="Clique para trocar a foto desta joia"
                        >
                          <img
                            src={piece.fotoPrincipal}
                            alt={piece.nome}
                            className="w-11 h-11 object-cover rounded-lg border border-stone-200 transition-opacity group-hover/thumb:opacity-75"
                            onError={(e) => {
                              (e.target as HTMLImageElement).src = getDefaultImageForCategory(piece.categoria);
                            }}
                          />
                          <div className="absolute inset-0 bg-black/40 rounded-lg opacity-0 group-hover/thumb:opacity-100 flex items-center justify-center transition-opacity">
                            <Camera className="w-4 h-4 text-white" />
                          </div>
                        </div>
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
                          onClick={() => {
                            setQuickPhotoPiece(piece);
                            setQuickPhotoInputUrl(piece.fotoPrincipal);
                          }}
                          className="p-1.5 text-stone-400 hover:text-stone-900 rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
                          title="Trocar Foto da Joia"
                        >
                          <Camera className="w-4 h-4 text-amber-700" />
                        </button>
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
                          className="p-1.5 text-stone-400 hover:text-stone-900 rounded-lg hover:bg-stone-100 transition-colors cursor-pointer"
                          title="Editar"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setDeletingPiece(piece);
                          }}
                          className="p-1.5 text-stone-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition-colors cursor-pointer"
                          title="Excluir Peça"
                        >
                          <Trash2 className="w-4 h-4" />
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
        onClose={() => {
          if (!isSavingPiece) {
            setIsSingleAddOpen(false);
            setFormError(null);
          }
        }}
        title="Cadastrar Nova Peça Individual"
        subtitle="O sistema gerará automaticamente um código interno único (ex: FMP-XXXX)"
        maxWidth="2xl"
      >
        <form onSubmit={handleCreateSinglePiece} className="space-y-4">
          {/* Mensagem de Erro de Validação */}
          {formError && (
            <div className="p-3.5 bg-rose-50 border border-rose-200/90 text-rose-800 rounded-xl flex items-start gap-2.5 text-xs sm:text-sm animate-in fade-in duration-150">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1 font-medium">{formError}</div>
              <button
                type="button"
                onClick={() => setFormError(null)}
                className="text-rose-500 hover:text-rose-800 cursor-pointer"
                title="Fechar alerta"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="sm:col-span-2">
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Nome da Joia *
              </label>
              <input
                type="text"
                placeholder="Ex: Anel Solitário Zircônia Aurora"
                value={formNome}
                onChange={(e) => {
                  setFormNome(e.target.value);
                  if (formError) setFormError(null);
                }}
                required
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-900"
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

            {/* Seletor / Alternador: Peça Única vs Grade de Múltiplos Tamanhos */}
            <div className="sm:col-span-2 pt-1 pb-1">
              <div className="p-3.5 bg-stone-50 border border-stone-200/90 rounded-2xl flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div className="flex items-start gap-2.5">
                  <div className={`p-2 rounded-xl shrink-0 mt-0.5 transition-colors ${
                    hasMultipleSizes ? 'bg-amber-700 text-white shadow-xs' : 'bg-stone-200 text-stone-700'
                  }`}>
                    <Layers className="w-4 h-4" />
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="text-xs sm:text-sm font-bold text-stone-900">
                        Grade de Múltiplos Tamanhos deste Modelo
                      </h4>
                      {formCategoria === 'Anéis' && (
                        <span className="px-2 py-0.5 text-[10px] font-semibold bg-amber-100 text-amber-800 rounded-full border border-amber-200">
                          Recomendado para Anéis
                        </span>
                      )}
                    </div>
                    <p className="text-[11px] sm:text-xs text-stone-500 mt-0.5">
                      {hasMultipleSizes
                        ? 'Defina o tamanho e a quantidade de cada variação. O sistema somará o total de unidades do modelo automaticamente!'
                        : 'Ative caso esta mesma joia tenha diferentes aros ou medidas em estoque com quantidades individuais.'}
                    </p>
                  </div>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const next = !hasMultipleSizes;
                    setHasMultipleSizes(next);
                    if (next && sizeVariations.length === 0) {
                      loadStandardAros();
                    }
                  }}
                  className={`self-start sm:self-auto px-3.5 py-2 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer shrink-0 ${
                    hasMultipleSizes
                      ? 'bg-amber-700 hover:bg-amber-800 text-white shadow-xs'
                      : 'bg-white hover:bg-stone-100 text-stone-800 border border-stone-300'
                  }`}
                >
                  <Layers className="w-3.5 h-3.5" />
                  <span>{hasMultipleSizes ? 'Grade Ativada ✓' : 'Ativar Grade por Tamanho'}</span>
                </button>
              </div>
            </div>

            {/* SE GRADE ATIVADA: Construtor Personalizado de Tamanhos e Quantidades */}
            {hasMultipleSizes ? (
              <div className="sm:col-span-2 space-y-3.5 p-4 bg-amber-50/40 border border-amber-200/90 rounded-2xl animate-in fade-in duration-200">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-amber-200/60 pb-2.5">
                  <div>
                    <h5 className="text-xs sm:text-sm font-bold text-stone-900 flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                      <span>Tamanhos e Quantidades Individuais do Modelo</span>
                    </h5>
                    <p className="text-[11px] text-stone-500">
                      Adicione cada aro/tamanho e informe a quantidade correspondente em estoque
                    </p>
                  </div>

                  {/* Atalho rápido para anéis */}
                  <div className="flex items-center gap-1.5 flex-wrap">
                    <button
                      type="button"
                      onClick={loadStandardAros}
                      className="text-[11px] font-semibold px-2.5 py-1 bg-white hover:bg-amber-100/80 text-amber-900 border border-amber-200 rounded-lg transition-colors cursor-pointer"
                      title="Carregar Aros Comuns: 14, 16, 18 e 20"
                    >
                      Aros Comuns (14, 16, 18, 20)
                    </button>
                    <button
                      type="button"
                      onClick={() => addSizeVariationRow()}
                      className="text-[11px] font-bold px-2.5 py-1 bg-amber-700 hover:bg-amber-800 text-white rounded-lg transition-colors flex items-center gap-1 shadow-2xs cursor-pointer"
                    >
                      <Plus className="w-3 h-3" />
                      <span>Novo Tamanho</span>
                    </button>
                  </div>
                </div>

                {/* Chips de Adição Rápida de Aros / Tamanhos Populares */}
                <div className="space-y-1">
                  <span className="text-[10px] font-semibold uppercase tracking-wider text-stone-400 block">
                    {formCategoria === 'Anéis' ? 'Adicionar rápido por numeração de aro:' : 'Tamanhos e medidas sugeridas:'}
                  </span>
                  <div className="flex items-center gap-1.5 flex-wrap">
                    {(formCategoria === 'Anéis'
                      ? ['Aro 12', 'Aro 14', 'Aro 16', 'Aro 18', 'Aro 20', 'Aro 22', 'Aro 24', 'Aro 26', 'Aro 28']
                      : ['16 cm', '18 cm', '20 cm', '40 cm', '45 cm', '50 cm', '60 cm', 'P', 'M', 'G', 'Único']
                    ).map((aro) => (
                      <button
                        key={aro}
                        type="button"
                        onClick={() => addQuickAro(aro)}
                        className="px-2.5 py-1 text-xs font-semibold rounded-lg bg-white hover:bg-amber-100 text-stone-800 border border-amber-200 transition-all active:scale-95 cursor-pointer shadow-2xs"
                      >
                        + {aro}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Lista / Tabela Personalizada de Linhas de Tamanho e Quantidade */}
                <div className="space-y-2 pt-1">
                  {sizeVariations.map((item, index) => (
                    <div
                      key={item.id}
                      className="flex items-center gap-2 sm:gap-3 p-2.5 bg-white rounded-xl border border-stone-200 shadow-2xs transition-all hover:border-amber-300"
                    >
                      {/* Numeração da Linha */}
                      <span className="w-6 text-center text-xs font-bold text-stone-400 select-none">
                        #{index + 1}
                      </span>

                      {/* Campo Tamanho Personalizado */}
                      <div className="flex-1 min-w-[110px]">
                        <input
                          type="text"
                          placeholder={formCategoria === 'Anéis' ? 'Ex: Aro 16' : 'Ex: 45 cm, M...'}
                          value={item.tamanho}
                          onChange={(e) => updateSizeVariationTamanho(item.id, e.target.value)}
                          className="w-full text-xs sm:text-sm p-2 rounded-lg border border-stone-300 text-stone-900 font-semibold focus:outline-none focus:ring-2 focus:ring-amber-500 bg-stone-50/50"
                        />
                      </div>

                      {/* Campo Quantidade por Tamanho com Stepper e Atalhos */}
                      <div className="flex items-center gap-1.5 shrink-0">
                        <div className="flex items-center rounded-lg border border-stone-300 bg-stone-50 overflow-hidden">
                          <button
                            type="button"
                            onClick={() =>
                              updateSizeVariationQuantidade(
                                item.id,
                                Math.max(1, (Number(item.quantidade) || 1) - 1)
                              )
                            }
                            className="w-8 h-8 flex items-center justify-center bg-stone-100 hover:bg-stone-200 active:bg-stone-300 text-stone-700 font-bold transition-colors cursor-pointer select-none"
                            title="Diminuir quantidade"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <input
                            type="number"
                            inputMode="numeric"
                            pattern="[0-9]*"
                            min="1"
                            value={item.quantidade}
                            onChange={(e) => {
                              const val = e.target.value;
                              if (val === '') {
                                updateSizeVariationQuantidade(item.id, '');
                              } else {
                                const parsed = parseInt(val, 10);
                                updateSizeVariationQuantidade(
                                  item.id,
                                  isNaN(parsed) ? '' : Math.max(1, parsed)
                                );
                              }
                            }}
                            onBlur={() => {
                              if (item.quantidade === '' || Number(item.quantidade) < 1) {
                                updateSizeVariationQuantidade(item.id, 1);
                              }
                            }}
                            className="w-12 text-center text-xs sm:text-sm font-bold text-stone-900 border-x border-stone-200 bg-white p-1 focus:outline-hidden"
                          />
                          <button
                            type="button"
                            onClick={() =>
                              updateSizeVariationQuantidade(
                                item.id,
                                (Number(item.quantidade) || 0) + 1
                              )
                            }
                            className="w-8 h-8 flex items-center justify-center bg-stone-100 hover:bg-stone-200 active:bg-stone-300 text-stone-700 font-bold transition-colors cursor-pointer select-none"
                            title="Aumentar quantidade"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        {/* Atalhos rápidos de quantidade */}
                        <div className="hidden sm:flex items-center gap-1">
                          {[1, 2, 3, 5].map((q) => (
                            <button
                              key={q}
                              type="button"
                              onClick={() => updateSizeVariationQuantidade(item.id, q)}
                              className={`px-1.5 py-0.5 text-[11px] font-semibold rounded border transition-colors cursor-pointer ${
                                Number(item.quantidade) === q
                                  ? 'bg-stone-900 text-white border-stone-900'
                                  : 'bg-white text-stone-600 border-stone-200 hover:bg-stone-100'
                              }`}
                            >
                              {q}
                            </button>
                          ))}
                        </div>

                        {/* Botão Remover Linha */}
                        <button
                          type="button"
                          onClick={() => removeSizeVariationRow(item.id)}
                          className="p-1.5 text-stone-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors cursor-pointer ml-1"
                          title="Remover este tamanho"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Botão para Adicionar Nova Linha */}
                <div className="flex items-center justify-between pt-1">
                  <button
                    type="button"
                    onClick={() => addSizeVariationRow()}
                    className="px-3 py-1.5 bg-white hover:bg-stone-100 text-stone-800 text-xs font-semibold rounded-xl border border-stone-300 flex items-center gap-1.5 transition-colors cursor-pointer shadow-2xs"
                  >
                    <Plus className="w-3.5 h-3.5 text-stone-600" />
                    <span>+ Adicionar Outro Tamanho</span>
                  </button>
                </div>

                {/* CARD DE TOTALIZAÇÃO DINÂMICA DO MODELO (SOMA DE TODOS OS TAMANHOS) */}
                <div className="p-3.5 bg-gradient-to-r from-stone-900 to-stone-800 text-white rounded-2xl shadow-sm space-y-2">
                  <div className="flex items-center justify-between flex-wrap gap-2">
                    <div>
                      <span className="text-[10px] uppercase font-bold tracking-wider text-amber-300 block">
                        Total do Modelo da Joia
                      </span>
                      <div className="text-lg sm:text-xl font-bold flex items-center gap-2">
                        <span>{totalModelUnits} unidade(s)</span>
                        <span className="text-xs font-normal text-stone-300">
                          em {sizeVariations.filter((v) => v.tamanho.trim()).length} tamanho(s)
                        </span>
                      </div>
                    </div>

                    {/* Resumo Financeiro do Modelo */}
                    <div className="text-right text-xs">
                      <div className="text-stone-300">
                        Preço Venda Unitário:{' '}
                        <strong className="text-white">
                          {formatCurrency(parseMoney(formPreco, 0))}
                        </strong>
                      </div>
                      <div className="text-amber-300 font-bold text-sm">
                        Total em Estoque:{' '}
                        {formatCurrency(totalModelUnits * parseMoney(formPreco, 0))}
                      </div>
                    </div>
                  </div>

                  {/* Badges de cada tamanho */}
                  <div className="pt-2 border-t border-stone-700/60 flex items-center gap-1.5 flex-wrap">
                    <span className="text-[11px] text-stone-400">Distribuição:</span>
                    {sizeVariations.filter((v) => v.tamanho.trim()).map((v) => (
                      <span
                        key={v.id}
                        className="px-2 py-0.5 bg-stone-800/90 border border-stone-700 text-amber-200 text-xs font-semibold rounded-lg"
                      >
                        {v.tamanho}: <strong className="text-white">{v.quantidade || 0} un.</strong>
                      </span>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              /* SE MODO TAMANHO ÚNICO: Inputs Padrão */
              <>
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
                  {formCategoria === 'Anéis' && (
                    <button
                      type="button"
                      onClick={() => setHasMultipleSizes(true)}
                      className="text-[11px] text-amber-700 hover:text-amber-800 font-semibold mt-1 flex items-center gap-1 cursor-pointer"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Possui outros aros deste modelo? Ativar grade de tamanhos</span>
                    </button>
                  )}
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
                      Quantas unidades dessa peça você possui para venda
                    </span>
                  </div>
                </div>
              </>
            )}

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Custo de Aquisição (R$)
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Ex: 45,00"
                value={formCusto}
                onChange={(e) => {
                  setFormCusto(e.target.value);
                  if (formError) setFormError(null);
                }}
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900 font-semibold focus:outline-none focus:ring-2 focus:ring-stone-900"
              />
              <span className="text-[10px] text-stone-400 mt-0.5 block">
                Valor que você pagou na peça (opcional, pode ser 0)
              </span>
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Preço de Venda (R$) *
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Ex: 139,90"
                value={formPreco}
                onChange={(e) => {
                  setFormPreco(e.target.value);
                  if (formError) setFormError(null);
                }}
                required
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900 font-bold focus:outline-none focus:ring-2 focus:ring-stone-900"
              />
              <span className="text-[10px] text-stone-400 mt-0.5 block">
                Valor final de venda para o cliente
              </span>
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

            {/* Upload e Foto da Peça */}
            <div className="sm:col-span-2 space-y-2">
              <div className="flex items-center justify-between">
                <label className="block text-xs font-semibold text-stone-700">
                  Foto Principal da Joia
                </label>
                {isProcessingImage && (
                  <span className="text-xs text-amber-700 flex items-center gap-1 font-medium animate-pulse">
                    <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    Otimizando foto...
                  </span>
                )}
              </div>

              <div className="flex gap-2 items-center">
                <input
                  type="text"
                  placeholder="Link da imagem ou anexe um arquivo pelo botão ao lado"
                  value={formFotoPrincipal}
                  onChange={(e) => setFormFotoPrincipal(e.target.value)}
                  className="flex-1 text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
                />
                <label className="px-3.5 py-2.5 bg-stone-100 hover:bg-stone-200 border border-stone-300 rounded-xl cursor-pointer text-stone-700 text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0">
                  <Upload className="w-4 h-4 text-stone-600" />
                  <span>Anexar / Foto</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImageFileChange(e, setFormFotoPrincipal, formNome)}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setGalleryTarget('single');
                    setIsGalleryModalOpen(true);
                  }}
                  className="px-3 py-2.5 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  title="Abrir Galeria Completa de Joias"
                >
                  <Sparkles className="w-4 h-4 text-amber-700" />
                  <span>Galeria de Fotos</span>
                </button>
              </div>

              {/* Pré-visualização da Imagem Selecionada */}
              {formFotoPrincipal && (
                <div className="flex items-center gap-3 p-2 bg-stone-50 border border-stone-200 rounded-xl">
                  <img
                    src={formFotoPrincipal}
                    alt="Pré-visualização"
                    className="w-12 h-12 object-cover rounded-lg border border-stone-300 shrink-0"
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = getDefaultImageForCategory(formCategoria);
                    }}
                  />
                  <div className="flex-1 min-w-0">
                    <span className="text-xs font-semibold text-stone-800 block truncate">
                      Foto pronta para o cadastro
                    </span>
                    <span className="text-[11px] text-stone-500">
                      {formFotoPrincipal.startsWith('/api/uploads/')
                        ? 'Salva com sucesso no disco do servidor'
                        : 'Vinculada ao cadastro da joia'}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setFormFotoPrincipal('')}
                    className="text-xs text-rose-600 hover:text-rose-800 font-semibold px-2 py-1 rounded-lg hover:bg-rose-50 cursor-pointer"
                  >
                    Remover
                  </button>
                </div>
              )}

              {/* Atalhos com Fotos Prontas da Categoria Selecionada */}
              <div className="pt-1">
                <div className="flex items-center justify-between mb-1.5">
                  <span className="text-[11px] font-semibold text-stone-500">
                    Sugestões rápidas de fotos para {formCategoria}:
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setGalleryTarget('single');
                      setIsGalleryModalOpen(true);
                    }}
                    className="text-[11px] text-amber-800 hover:text-amber-900 font-bold flex items-center gap-0.5 cursor-pointer"
                  >
                    <span>Ver todas ({JEWELRY_IMAGE_PRESETS.length})</span>
                    <ChevronRight className="w-3 h-3" />
                  </button>
                </div>
                <div className="flex items-center gap-1.5 flex-wrap">
                  {JEWELRY_IMAGE_PRESETS.filter(
                    (p) => p.categoria.toLowerCase() === formCategoria.toLowerCase()
                  ).slice(0, 4).map((preset) => (
                    <button
                      key={preset.label}
                      type="button"
                      onClick={() => setFormFotoPrincipal(preset.url)}
                      className={`text-[11px] px-2.5 py-1 rounded-lg border transition-all flex items-center gap-1 cursor-pointer ${
                        formFotoPrincipal === preset.url
                          ? 'bg-stone-900 text-white border-stone-900 shadow-xs'
                          : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
                      }`}
                    >
                      <ImageIcon className="w-3 h-3 text-stone-400" />
                      <span>{preset.label}</span>
                    </button>
                  ))}
                  {JEWELRY_IMAGE_PRESETS.filter(
                    (p) => p.categoria.toLowerCase() === formCategoria.toLowerCase()
                  ).length === 0 && (
                    <span className="text-xs text-stone-400 italic">
                      Use o botão "Galeria de Fotos" acima para escolher qualquer imagem.
                    </span>
                  )}
                </div>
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
              disabled={isSavingPiece}
              onClick={() => {
                setIsSingleAddOpen(false);
                setFormError(null);
              }}
              className="px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 rounded-xl cursor-pointer disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isSavingPiece || isProcessingImage}
              className="px-5 py-2.5 bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs flex items-center gap-2 cursor-pointer transition-all"
            >
              {isSavingPiece ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Salvando Peça no Estoque...</span>
                </>
              ) : isProcessingImage ? (
                <>
                  <Loader2 className="w-4 h-4 animate-spin" />
                  <span>Otimizando Foto...</span>
                </>
              ) : hasMultipleSizes ? (
                <>
                  <Layers className="w-4 h-4 text-amber-300" />
                  <span>Cadastrar Modelo com Grade ({totalModelUnits} un.)</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4" />
                  <span>Salvar Peça no Estoque</span>
                </>
              )}
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: CADASTRO DE MODELO EM LOTE (MÚLTIPLAS PEÇAS INDIVIDUAIS) */}
      <Modal
        isOpen={isBatchAddOpen}
        onClose={() => {
          setIsBatchAddOpen(false);
          setBatchFormError(null);
        }}
        title="Cadastrar Modelo com Múltiplas Peças Individuais"
        subtitle="Gera automaticamente um código individual e controle próprio para cada tamanho"
        maxWidth="2xl"
      >
        <form onSubmit={handleCreateBatchPieces} className="space-y-4">
          {batchFormError && (
            <div className="p-3.5 bg-rose-50 border border-rose-200/90 text-rose-800 rounded-xl flex items-start gap-2.5 text-xs sm:text-sm animate-in fade-in duration-150">
              <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
              <div className="flex-1 font-medium">{batchFormError}</div>
              <button
                type="button"
                onClick={() => setBatchFormError(null)}
                className="text-rose-500 hover:text-rose-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}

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
                onChange={(e) => {
                  setBatchModeloNome(e.target.value);
                  if (batchFormError) setBatchFormError(null);
                }}
                required
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-900"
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
                Custo de Aquisição por Peça (R$)
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Ex: 42,00"
                value={batchCusto}
                onChange={(e) => setBatchCusto(e.target.value)}
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900 font-semibold"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-stone-700 mb-1">
                Preço de Venda por Peça (R$) *
              </label>
              <input
                type="text"
                inputMode="decimal"
                placeholder="Ex: 139,00"
                value={batchPreco}
                onChange={(e) => {
                  setBatchPreco(e.target.value);
                  if (batchFormError) setBatchFormError(null);
                }}
                required
                className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900 font-bold focus:outline-none focus:ring-2 focus:ring-stone-900"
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
                  Quantas unidades de cada tamanho serão geradas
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
                  placeholder="URL da foto ou anexe um arquivo"
                  value={batchFoto}
                  onChange={(e) => setBatchFoto(e.target.value)}
                  className="flex-1 text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900"
                />
                <label className="px-3.5 py-2.5 bg-stone-100 hover:bg-stone-200 border border-stone-300 rounded-xl cursor-pointer text-stone-700 text-xs font-medium flex items-center gap-1.5 transition-colors shrink-0">
                  <Upload className="w-4 h-4" />
                  <span>Foto</span>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => handleImageFileChange(e, setBatchFoto)}
                  />
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setGalleryTarget('batch');
                    setIsGalleryModalOpen(true);
                  }}
                  className="px-3 py-2.5 bg-amber-50 hover:bg-amber-100 border border-amber-200 text-amber-900 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer shrink-0"
                  title="Abrir Galeria de Fotos de Joias"
                >
                  <Sparkles className="w-4 h-4 text-amber-700" />
                  <span>Galeria</span>
                </button>
              </div>
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-stone-100">
            <button
              type="button"
              onClick={() => {
                setIsBatchAddOpen(false);
                setBatchFormError(null);
              }}
              className="px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 rounded-xl cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={isProcessingImage}
              className="px-5 py-2 bg-stone-900 hover:bg-stone-800 disabled:opacity-50 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs cursor-pointer"
            >
              Gerar Peças Individuais
            </button>
          </div>
        </form>
      </Modal>

      {/* MODAL: EDIÇÃO DE PEÇA COM OPÇÃO DE EXCLUSÃO */}
      <Modal
        isOpen={!!editingPiece}
        onClose={() => setEditingPiece(null)}
        title={`Editar Peça ${editingPiece?.codigoInterno}`}
        subtitle="Alterações de preço e estoque são gravadas no histórico individual de auditoria."
        maxWidth="lg"
      >
        {editingPiece && (
          <form onSubmit={handleSaveEdit} className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-stone-700 mb-1">Nome da Joia *</label>
                <input
                  type="text"
                  value={editingPiece.nome}
                  onChange={(e) => setEditingPiece({ ...editingPiece, nome: e.target.value })}
                  required
                  className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900 focus:outline-none focus:ring-2 focus:ring-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Preço Venda (R$) *</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={editingPiece.precoVenda}
                  onChange={(e) =>
                    setEditingPiece({ ...editingPiece, precoVenda: e.target.value as any })
                  }
                  required
                  className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900 font-bold focus:outline-none focus:ring-2 focus:ring-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Custo Aquisição (R$)</label>
                <input
                  type="text"
                  inputMode="decimal"
                  value={editingPiece.custoAquisicao}
                  onChange={(e) =>
                    setEditingPiece({ ...editingPiece, custoAquisicao: e.target.value as any })
                  }
                  className="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900 font-semibold focus:outline-none focus:ring-2 focus:ring-stone-900"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-stone-700 mb-1">Tamanho / Medida</label>
                <input
                  type="text"
                  value={editingPiece.tamanho || ''}
                  onChange={(e) => setEditingPiece({ ...editingPiece, tamanho: e.target.value })}
                  placeholder="Ex: Aro 16"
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
                    Saldo disponível no estoque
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

              <div>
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

              {/* Foto da Peça na Edição com Pré-visualização, Câmera, Upload e Galeria */}
              <div className="sm:col-span-2 space-y-2.5 p-3.5 bg-stone-50 rounded-2xl border border-stone-200">
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-bold text-stone-800">
                    Foto da Peça
                  </label>
                  {isProcessingImage && (
                    <span className="text-xs text-amber-700 flex items-center gap-1 font-semibold animate-pulse">
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                      Salvando foto...
                    </span>
                  )}
                </div>

                {/* Pré-visualização com miniatura da foto */}
                <div className="flex items-center gap-3">
                  <div className="w-16 h-16 rounded-xl overflow-hidden bg-stone-200 border border-stone-300 shrink-0 shadow-2xs">
                    <img
                      src={editingPiece.fotoPrincipal}
                      alt={editingPiece.nome}
                      className="w-full h-full object-cover"
                      onError={(e) => {
                        (e.target as HTMLImageElement).src = getDefaultImageForCategory(editingPiece.categoria);
                      }}
                    />
                  </div>
                  <div className="flex-1 min-w-0 space-y-1">
                    <div className="text-xs font-semibold text-stone-800 truncate">
                      {editingPiece.fotoPrincipal?.startsWith('/api/uploads/')
                        ? '✓ Foto salva no disco do servidor'
                        : 'Foto atual da joia'}
                    </div>
                    <p className="text-[11px] text-stone-500">
                      Tire uma foto nova com a câmera do celular ou escolha um arquivo.
                    </p>
                  </div>
                </div>

                {/* Ações para alterar a foto */}
                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {/* Tirar Foto Agora (Câmera) */}
                  <label className="px-3 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl cursor-pointer text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs">
                    <Camera className="w-3.5 h-3.5 text-amber-300" />
                    <span>Tirar Foto (Câmera)</span>
                    <input
                      type="file"
                      accept="image/*"
                      capture="environment"
                      className="hidden"
                      onChange={(e) =>
                        handleImageFileChange(
                          e,
                          (url) => setEditingPiece({ ...editingPiece, fotoPrincipal: url }),
                          editingPiece.nome || editingPiece.codigoInterno
                        )
                      }
                    />
                  </label>

                  {/* Escolher Arquivo do Dispositivo */}
                  <label className="px-3 py-2 bg-white hover:bg-stone-100 text-stone-800 border border-stone-300 rounded-xl cursor-pointer text-xs font-semibold flex items-center gap-1.5 transition-colors shadow-2xs">
                    <Upload className="w-3.5 h-3.5 text-stone-600" />
                    <span>Escolher Arquivo</span>
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) =>
                        handleImageFileChange(
                          e,
                          (url) => setEditingPiece({ ...editingPiece, fotoPrincipal: url }),
                          editingPiece.nome || editingPiece.codigoInterno
                        )
                      }
                    />
                  </label>

                  {/* Escolher da Galeria */}
                  <button
                    type="button"
                    onClick={() => {
                      setGalleryTarget('edit');
                      setIsGalleryModalOpen(true);
                    }}
                    className="px-3 py-2 bg-amber-50 hover:bg-amber-100 text-amber-900 border border-amber-200 rounded-xl cursor-pointer text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-amber-700" />
                    <span>Galeria em Prata</span>
                  </button>
                </div>

                {/* Input de URL manual */}
                <div className="pt-1">
                  <input
                    type="text"
                    value={editingPiece.fotoPrincipal}
                    onChange={(e) => setEditingPiece({ ...editingPiece, fotoPrincipal: e.target.value })}
                    placeholder="Ou cole a URL direta da imagem aqui"
                    className="w-full text-xs p-2.5 rounded-xl border border-stone-300 text-stone-900 bg-white"
                  />
                </div>
              </div>
            </div>

            {/* Rodapé da Edição com Botão de Excluir Peça */}
            <div className="flex items-center justify-between gap-2 pt-3 border-t border-stone-100">
              <button
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  e.preventDefault();
                  if (editingPiece) {
                    setDeletingPiece(editingPiece);
                  }
                }}
                className="px-3.5 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
                title="Excluir peça do cadastro"
              >
                <Trash2 className="w-4 h-4 text-rose-600" />
                <span>Excluir Peça</span>
              </button>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setEditingPiece(null)}
                  className="px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 rounded-xl cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs cursor-pointer transition-all"
                >
                  Salvar Alterações
                </button>
              </div>
            </div>
          </form>
        )}
      </Modal>

      {/* MODAL DEDICADO: TROCAR FOTO DA JOIA (CÂMERA, ARQUIVO OU GALERIA) */}
      <Modal
        isOpen={!!quickPhotoPiece}
        onClose={() => {
          if (!isProcessingImage) {
            setQuickPhotoPiece(null);
          }
        }}
        title={`Alterar Foto da Joia • ${quickPhotoPiece?.codigoInterno}`}
        subtitle={`${quickPhotoPiece?.nome} (${quickPhotoPiece?.categoria} - ${quickPhotoPiece?.tipoPrata})`}
        maxWidth="lg"
      >
        {quickPhotoPiece && (
          <div className="space-y-4 text-stone-800 text-xs sm:text-sm">
            {/* Foto Atual com Status */}
            <div className="flex flex-col sm:flex-row items-center gap-4 p-4 bg-stone-50 rounded-2xl border border-stone-200">
              <div className="w-28 h-28 sm:w-32 sm:h-32 rounded-2xl overflow-hidden bg-stone-200 border-2 border-stone-300 shrink-0 shadow-xs relative">
                <img
                  src={quickPhotoInputUrl || quickPhotoPiece.fotoPrincipal}
                  alt={quickPhotoPiece.nome}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    (e.target as HTMLImageElement).src = getDefaultImageForCategory(quickPhotoPiece.categoria);
                  }}
                />
                {isProcessingImage && (
                  <div className="absolute inset-0 bg-black/60 backdrop-blur-xs flex flex-col items-center justify-center text-white p-2 text-center">
                    <Loader2 className="w-6 h-6 animate-spin text-amber-300 mb-1" />
                    <span className="text-[10px] font-bold">Salvando no disco...</span>
                  </div>
                )}
              </div>

              <div className="flex-1 text-center sm:text-left space-y-1.5">
                <span className="text-[10px] font-bold uppercase tracking-wider text-stone-400 block">
                  Foto da Peça {quickPhotoPiece.codigoInterno}
                </span>
                <h4 className="font-bold text-stone-900 text-sm sm:text-base leading-snug">
                  {quickPhotoPiece.nome}
                </h4>
                <p className="text-xs text-stone-500">
                  {quickPhotoPiece.fotoPrincipal.startsWith('/api/uploads/')
                    ? '✓ Foto salva permanentemente no disco do servidor (/data/uploads/).'
                    : 'Foto vinculada. Você pode substituí-la tirando uma nova foto agora mesmo!'}
                </p>
                <div className="pt-1 flex items-center justify-center sm:justify-start gap-1.5 flex-wrap">
                  <span className="px-2 py-0.5 bg-stone-200 text-stone-700 rounded-md text-[11px] font-semibold">
                    {quickPhotoPiece.categoria}
                  </span>
                  {quickPhotoPiece.tamanho && (
                    <span className="px-2 py-0.5 bg-amber-100 text-amber-900 rounded-md text-[11px] font-semibold">
                      {quickPhotoPiece.tamanho}
                    </span>
                  )}
                  <span className="px-2 py-0.5 bg-emerald-100 text-emerald-800 rounded-md text-[11px] font-semibold">
                    {formatCurrency(quickPhotoPiece.precoVenda)}
                  </span>
                </div>
              </div>
            </div>

            {/* Opções de Carga */}
            <div className="space-y-2.5">
              <span className="text-xs font-bold text-stone-700 block">
                Escolha como deseja alterar a imagem desta joia:
              </span>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {/* 1. Tirar Foto com a Câmera */}
                <label className="p-3.5 bg-stone-900 hover:bg-stone-800 active:scale-98 text-white rounded-xl cursor-pointer flex items-center gap-3 transition-all shadow-xs group">
                  <div className="w-9 h-9 rounded-lg bg-stone-800 group-hover:bg-stone-700 flex items-center justify-center text-amber-300 shrink-0">
                    <Camera className="w-5 h-5" />
                  </div>
                  <div className="text-left flex-1 min-w-0">
                    <div className="text-xs font-bold">Tirar Foto Agora</div>
                    <div className="text-[10px] text-stone-300 truncate">Abre a câmera do celular/dispositivo</div>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    capture="environment"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        handleDirectUpdatePiecePhoto(quickPhotoPiece.id, file);
                      }
                      e.target.value = '';
                    }}
                  />
                </label>

                {/* 2. Carregar Arquivo do Aparelho */}
                <label className="p-3.5 bg-white hover:bg-stone-100 active:scale-98 text-stone-800 border border-stone-300 rounded-xl cursor-pointer flex items-center gap-3 transition-all shadow-2xs group">
                  <div className="w-9 h-9 rounded-lg bg-stone-100 group-hover:bg-stone-200 flex items-center justify-center text-stone-700 shrink-0">
                    <Upload className="w-5 h-5" />
                  </div>
                  <div className="text-left flex-1 min-w-0">
                    <div className="text-xs font-bold">Carregar Arquivo</div>
                    <div className="text-[10px] text-stone-500 truncate">Escolher da galeria de fotos</div>
                  </div>
                  <input
                    type="file"
                    accept="image/*"
                    className="hidden"
                    onChange={(e) => {
                      const file = e.target.files?.[0];
                      if (file) {
                        handleDirectUpdatePiecePhoto(quickPhotoPiece.id, file);
                      }
                      e.target.value = '';
                    }}
                  />
                </label>

                {/* 3. Escolher da Galeria de Joias */}
                <button
                  type="button"
                  onClick={() => {
                    setGalleryTarget('quick');
                    setIsGalleryModalOpen(true);
                  }}
                  className="p-3.5 bg-amber-50/70 hover:bg-amber-100 active:scale-98 text-amber-950 border border-amber-200/90 rounded-xl cursor-pointer flex items-center gap-3 transition-all group"
                >
                  <div className="w-9 h-9 rounded-lg bg-amber-100 group-hover:bg-amber-200 flex items-center justify-center text-amber-700 shrink-0">
                    <Sparkles className="w-5 h-5" />
                  </div>
                  <div className="text-left flex-1 min-w-0">
                    <div className="text-xs font-bold">Galeria em Prata 925</div>
                    <div className="text-[10px] text-amber-800 truncate">Fotos oficiais de alta definição</div>
                  </div>
                </button>

                {/* 4. Sugestão Rápida da Mesma Categoria */}
                <button
                  type="button"
                  onClick={() => {
                    const preset = getDefaultImageForCategory(quickPhotoPiece.categoria);
                    handleDirectUpdatePiecePhoto(quickPhotoPiece.id, preset);
                  }}
                  className="p-3.5 bg-stone-50 hover:bg-stone-100 active:scale-98 text-stone-700 border border-stone-200 rounded-xl cursor-pointer flex items-center gap-3 transition-all"
                >
                  <div className="w-9 h-9 rounded-lg bg-white border border-stone-200 flex items-center justify-center text-stone-600 shrink-0">
                    <ImageIcon className="w-5 h-5" />
                  </div>
                  <div className="text-left flex-1 min-w-0">
                    <div className="text-xs font-bold">Padrão da Categoria</div>
                    <div className="text-[10px] text-stone-500 truncate">Foto padrão de {quickPhotoPiece.categoria}</div>
                  </div>
                </button>
              </div>

              {/* Inserir Link Direto da Imagem */}
              <div className="pt-2 space-y-1.5 border-t border-stone-200">
                <label className="text-[11px] font-semibold text-stone-600 block">
                  Ou digite / cole o link (URL) da imagem:
                </label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={quickPhotoInputUrl}
                    onChange={(e) => setQuickPhotoInputUrl(e.target.value)}
                    placeholder="https://... ou cole o link aqui"
                    className="flex-1 text-xs sm:text-sm p-2.5 rounded-xl border border-stone-300 text-stone-900 bg-white"
                  />
                  <button
                    type="button"
                    disabled={!quickPhotoInputUrl.trim() || isProcessingImage}
                    onClick={() => {
                      if (quickPhotoInputUrl.trim()) {
                        handleDirectUpdatePiecePhoto(quickPhotoPiece.id, quickPhotoInputUrl.trim());
                      }
                    }}
                    className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-bold transition-all disabled:opacity-40 cursor-pointer shrink-0"
                  >
                    Salvar URL
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-stone-100">
              <button
                type="button"
                onClick={() => setQuickPhotoPiece(null)}
                className="px-4 py-2 text-xs font-medium text-stone-600 hover:bg-stone-100 rounded-xl cursor-pointer"
              >
                Cancelar
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* DIÁLOGO DE CONFIRMAÇÃO DE EXCLUSÃO DE PEÇA */}
      <ConfirmDialog
        isOpen={!!deletingPiece}
        onClose={() => setDeletingPiece(null)}
        onConfirm={() => {
          if (!deletingPiece) return;
          const target = deletingPiece;
          const res = deletePiece(target.id);
          if (editingPiece && (editingPiece.id === target.id || editingPiece.codigoInterno === target.codigoInterno)) {
            setEditingPiece(null);
          }
          setDeletingPiece(null);
          setSuccessNotification(res.message);
          setTimeout(() => setSuccessNotification(null), 5000);
        }}
        title={deletingPiece ? `Excluir Joia ${deletingPiece.codigoInterno}` : 'Excluir Joia'}
        message={
          deletingPiece
            ? `Deseja realmente excluir a joia "${deletingPiece.nome}" (${deletingPiece.codigoInterno})? Esta ação remove a peça permanentemente do estoque e replica a exclusão para todos os administradores.`
            : ''
        }
        confirmButtonText="Sim, Excluir Peça"
        confirmButtonVariant="danger"
      />

      {/* MODAL DE DIAGNÓSTICO E CONSISTÊNCIA DO BANCO DE DADOS */}
      <Modal
        isOpen={isConsistencyModalOpen}
        onClose={() => setIsConsistencyModalOpen(false)}
        title="Diagnóstico de Consistência e Integridade do Banco"
        subtitle="Auditoria completa do estoque central, contatos, fotos em disco e integridade relacional"
        maxWidth="2xl"
      >
        <div className="space-y-4 text-stone-800 text-xs sm:text-sm">
          {isTestingConsistency ? (
            <div className="p-8 text-center space-y-3">
              <Loader2 className="w-8 h-8 animate-spin mx-auto text-indigo-600" />
              <div className="text-sm font-bold text-stone-900">
                Executando verificação de integridade no banco central...
              </div>
              <p className="text-xs text-stone-500">
                Validando códigos de peças, contatos, fotos em disco e controle de estoque.
              </p>
            </div>
          ) : consistencyReport ? (
            <div className="space-y-4">
              {/* Status Banner */}
              <div
                className={`p-4 rounded-2xl border flex items-start gap-3 ${
                  consistencyReport.healthy
                    ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
                    : 'bg-amber-50 border-amber-200 text-amber-900'
                }`}
              >
                {consistencyReport.healthy ? (
                  <CheckCircle className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                ) : (
                  <AlertTriangle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
                )}
                <div>
                  <div className="font-bold text-sm sm:text-base">
                    {consistencyReport.message || (consistencyReport.healthy ? 'Banco 100% Íntegro' : 'Atenção Necessária')}
                  </div>
                  <p className="text-xs mt-0.5 opacity-90">
                    {consistencyReport.healthy
                      ? 'Todas as joias, códigos, contatos e referências de imagens estão validados e sincronizados com segurança.'
                      : 'Foram detectadas pendências que podem ser reparadas automaticamente abaixo.'}
                  </p>
                </div>
              </div>

              {/* Grid de Métricas do Banco */}
              {consistencyReport.summary && (
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-xs">
                  <div className="p-3 bg-stone-50 rounded-xl border border-stone-200">
                    <span className="text-[10px] text-stone-500 font-semibold uppercase block">
                      Total de Joias
                    </span>
                    <span className="text-base sm:text-lg font-bold text-stone-900">
                      {consistencyReport.summary.totalPieces} peças
                    </span>
                    <span className="text-[10px] text-stone-400 block mt-0.5">
                      {consistencyReport.summary.totalStockUnits} un. em estoque
                    </span>
                  </div>

                  <div className="p-3 bg-stone-50 rounded-xl border border-stone-200">
                    <span className="text-[10px] text-stone-500 font-semibold uppercase block">
                      Fotos das Joias
                    </span>
                    <span className="text-base sm:text-lg font-bold text-stone-900">
                      {consistencyReport.summary.piecesWithPhotos} ativas
                    </span>
                    <span className="text-[10px] text-stone-400 block mt-0.5">
                      {consistencyReport.summary.piecesWithDiskUploads} em disco
                    </span>
                  </div>

                  <div className="p-3 bg-stone-50 rounded-xl border border-stone-200">
                    <span className="text-[10px] text-stone-500 font-semibold uppercase block">
                      Contatos / Clientes
                    </span>
                    <span className="text-base sm:text-lg font-bold text-stone-900">
                      {consistencyReport.summary.totalCustomers} cadastros
                    </span>
                    <span className="text-[10px] text-stone-400 block mt-0.5">
                      Clientes Flor de Margarida
                    </span>
                  </div>

                  <div className="p-3 bg-stone-50 rounded-xl border border-stone-200">
                    <span className="text-[10px] text-stone-500 font-semibold uppercase block">
                      Arquivo do Banco
                    </span>
                    <span className="text-base sm:text-lg font-bold text-stone-900">
                      {consistencyReport.summary.databaseFileSizeKB} KB
                    </span>
                    <span className="text-[10px] text-emerald-600 font-semibold block mt-0.5">
                      Backup ativo ✓
                    </span>
                  </div>
                </div>
              )}

              {/* Inconsistências Detectadas */}
              {consistencyReport.issues && consistencyReport.issues.length > 0 && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl space-y-1.5">
                  <span className="text-xs font-bold text-rose-900 flex items-center gap-1.5">
                    <AlertCircle className="w-4 h-4 text-rose-600" />
                    <span>Inconsistências Encontradas ({consistencyReport.issues.length}):</span>
                  </span>
                  <ul className="list-disc list-inside text-xs text-rose-800 space-y-0.5">
                    {consistencyReport.issues.map((iss: string, idx: number) => (
                      <li key={idx}>{iss}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Correções Aplicadas */}
              {consistencyReport.repaired && consistencyReport.repaired.length > 0 && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl space-y-1.5">
                  <span className="text-xs font-bold text-emerald-900 flex items-center gap-1.5">
                    <CheckCircle className="w-4 h-4 text-emerald-600" />
                    <span>Correções Automáticas Realizadas ({consistencyReport.repaired.length}):</span>
                  </span>
                  <ul className="list-disc list-inside text-xs text-emerald-800 space-y-0.5">
                    {consistencyReport.repaired.map((rep: string, idx: number) => (
                      <li key={idx}>{rep}</li>
                    ))}
                  </ul>
                </div>
              )}

              {/* Ações de Sincronização e Verificação */}
              <div className="p-4 bg-stone-50 rounded-2xl border border-stone-200 space-y-3">
                <span className="text-xs font-bold text-stone-800 block">
                  Ações de Sincronização e Integridade:
                </span>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleSyncDirectAction}
                    disabled={isSyncingDirect}
                    className="px-3.5 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs font-bold flex items-center gap-1.5 shadow-xs transition-all cursor-pointer disabled:opacity-50"
                  >
                    {isSyncingDirect ? (
                      <Loader2 className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <RefreshCw className="w-3.5 h-3.5 text-amber-300" />
                    )}
                    <span>Sincronizar Estoque Central</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleRunConsistencyAudit}
                    disabled={isTestingConsistency}
                    className="px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-xl text-xs font-semibold flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                  >
                    <CheckCircle className="w-3.5 h-3.5 text-indigo-600" />
                    <span>Re-testar Integridade</span>
                  </button>
                </div>
              </div>
            </div>
          ) : null}

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => setIsConsistencyModalOpen(false)}
              className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Fechar Diagnóstico
            </button>
          </div>
        </div>
      </Modal>

      {/* MODAL: GALERIA DE FOTOS PRONTAS DE JOIAS EM PRATA */}
      <Modal
        isOpen={isGalleryModalOpen}
        onClose={() => setIsGalleryModalOpen(false)}
        title="Galeria de Fotos Oficiais de Joias em Prata"
        subtitle="Fotos nítidas de alta definição em prata 925 categorizadas para seu catálogo"
        maxWidth="3xl"
      >
        <div className="space-y-4">
          {/* Abas de Categorias da Galeria */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 text-xs">
            {['Todas', ...categories].map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setGallerySelectedCategory(cat)}
                className={`px-3 py-1.5 rounded-xl font-semibold whitespace-nowrap transition-colors cursor-pointer ${
                  gallerySelectedCategory === cat
                    ? 'bg-stone-900 text-white'
                    : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Grid de Fotos */}
          <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-3 max-h-[60vh] overflow-y-auto p-1">
            {JEWELRY_IMAGE_PRESETS.filter(
              (p) => gallerySelectedCategory === 'Todas' || p.categoria.toLowerCase() === gallerySelectedCategory.toLowerCase()
            ).map((preset, idx) => (
              <div
                key={idx}
                onClick={() => {
                  if (galleryTarget === 'batch') {
                    setBatchFoto(preset.url);
                  } else if (galleryTarget === 'edit') {
                    if (editingPiece) {
                      setEditingPiece({ ...editingPiece, fotoPrincipal: preset.url });
                    }
                  } else if (galleryTarget === 'quick') {
                    if (quickPhotoPiece) {
                      handleDirectUpdatePiecePhoto(quickPhotoPiece.id, preset.url);
                    }
                  } else {
                    setFormFotoPrincipal(preset.url);
                  }
                  setIsGalleryModalOpen(false);
                }}
                className={`group relative rounded-xl overflow-hidden border cursor-pointer transition-all hover:shadow-md ${
                  (galleryTarget === 'batch'
                    ? batchFoto
                    : galleryTarget === 'edit'
                    ? editingPiece?.fotoPrincipal
                    : galleryTarget === 'quick'
                    ? quickPhotoPiece?.fotoPrincipal
                    : formFotoPrincipal) === preset.url
                    ? 'ring-2 ring-stone-900 border-stone-900'
                    : 'border-stone-200 hover:border-stone-400'
                }`}
              >
                <div className="aspect-square bg-stone-100 overflow-hidden">
                  <img
                    src={preset.url}
                    alt={preset.label}
                    className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
                    loading="lazy"
                  />
                </div>
                <div className="p-2 bg-white text-xs">
                  <div className="font-semibold text-stone-900 truncate">{preset.label}</div>
                  <div className="text-[10px] text-stone-500">{preset.categoria}</div>
                </div>
                {formFotoPrincipal === preset.url && (
                  <div className="absolute top-1.5 right-1.5 bg-stone-900 text-white p-1 rounded-full shadow-xs">
                    <Check className="w-3 h-3" />
                  </div>
                )}
              </div>
            ))}
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="button"
              onClick={() => setIsGalleryModalOpen(false)}
              className="px-4 py-2 bg-stone-100 hover:bg-stone-200 text-stone-800 rounded-xl text-xs font-semibold cursor-pointer"
            >
              Fechar Galeria
            </button>
          </div>
        </div>
      </Modal>
    </div>
  );
};
