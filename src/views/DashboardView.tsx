import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  formatCurrency,
  formatDateBR,
  getCurrentDateBR,
  isDateOverdue,
  isDateToday,
} from '../utils/formatters';
import { StatusBadge } from '../components/common/StatusBadge';
import {
  TrendingUp,
  DollarSign,
  Package,
  Calendar,
  AlertCircle,
  Clock,
  ArrowUpRight,
  ShoppingBag,
  Sparkles,
  Receipt,
  Gem,
  CheckCircle,
  Instagram,
  Filter,
  MessageSquare,
} from 'lucide-react';
import { Sale } from '../types';
import { MonthlySummaryChart } from '../components/dashboard/MonthlySummaryChart';

interface DashboardViewProps {
  onNavigate: (view: string) => void;
  onOpenNewSale: () => void;
  onOpenMessageModal: (sale: Sale) => void;
}

type PeriodFilter = 'hoje' | 'mes' | 'todos';

export const DashboardView: React.FC<DashboardViewProps> = ({
  onNavigate,
  onOpenNewSale,
  onOpenMessageModal,
}) => {
  const { pieces, sales, reservations } = useApp();
  const [periodo, setPeriodo] = useState<PeriodFilter>('mes');

  // Filtragem de vendas pelo período selecionado
  const filteredSales = useMemo(() => {
    const todayBR = getCurrentDateBR();
    const currentMonthYear = todayBR.substring(3); // "MM/AAAA"

    return sales.filter((s) => {
      if (s.status === 'Cancelada') return false;

      if (periodo === 'hoje') {
        return s.dataHora.startsWith(todayBR);
      }
      if (periodo === 'mes') {
        const saleDatePart = s.dataHora.split(' ')[0];
        return saleDatePart.endsWith(currentMonthYear);
      }
      return true;
    });
  }, [sales, periodo]);

  // Indicadores de Vendas e Faturamento
  const valorTotalVendido = useMemo(() => {
    return filteredSales.reduce((acc, s) => acc + s.valorFinal, 0);
  }, [filteredSales]);

  // Total Recebido
  const valorTotalRecebido = useMemo(() => {
    return filteredSales.reduce((acc, s) => {
      if (s.tipoVenda === 'À vista') {
        return acc + s.valorFinal;
      }
      if (s.tipoVenda === 'Parcelada' && s.parcelas) {
        const pagoParcelas = s.parcelas
          .filter((p) => p.status === 'Paga')
          .reduce((pAcc, p) => pAcc + (p.valorPago || p.valor), 0);
        return acc + pagoParcelas;
      }
      return acc;
    }, 0);
  }, [filteredSales]);

  // Parcelas Pendentes e Vencidas globais
  const { valorPendenteTotal, valorVencidoTotal, parcelasVencidasList, proximosVencimentosList } = useMemo(() => {
    let pendente = 0;
    let vencido = 0;
    const vencidas: { sale: Sale; parcela: any }[] = [];
    const proximas: { sale: Sale; parcela: any }[] = [];

    sales.forEach((s) => {
      if (s.status === 'Cancelada' || !s.parcelas) return;
      s.parcelas.forEach((p) => {
        if (p.status === 'Vencida' || (p.status === 'Pendente' && isDateOverdue(p.dataVencimento))) {
          vencido += p.valor;
          vencidas.push({ sale: s, parcela: p });
        } else if (p.status === 'Pendente') {
          pendente += p.valor;
          proximas.push({ sale: s, parcela: p });
        }
      });
    });

    return {
      valorPendenteTotal: pendente,
      valorVencidoTotal: vencido,
      parcelasVencidasList: vencidas,
      proximosVencimentosList: proximas.slice(0, 5),
    };
  }, [sales]);

  // Ticket Médio
  const ticketMedio = filteredSales.length > 0 ? valorTotalVendido / filteredSales.length : 0;

  // Métricas do Estoque
  const unidadesDisponiveis = pieces
    .filter((p) => p.status === 'Disponível')
    .reduce((acc, p) => acc + (p.quantidade ?? 1), 0);
  const unidadesReservadas = pieces
    .filter((p) => p.status === 'Reservada')
    .reduce((acc, p) => acc + (p.quantidade ?? 1), 0);
  const pecasVendidas = pieces.filter((p) => p.status === 'Vendida').length;

  const valorEstoqueCusto = useMemo(() => {
    return pieces
      .filter((p) => p.status === 'Disponível' || p.status === 'Reservada')
      .reduce((acc, p) => acc + p.custoAquisicao * (p.quantidade ?? 1), 0);
  }, [pieces]);

  const valorEstoqueVendaPotencial = useMemo(() => {
    return pieces
      .filter((p) => p.status === 'Disponível' || p.status === 'Reservada')
      .reduce((acc, p) => acc + p.precoVenda * (p.quantidade ?? 1), 0);
  }, [pieces]);

  // Dados para gráficos
  // 1. Por Canal
  const vendasPorCanal = useMemo(() => {
    const map: Record<string, number> = {
      Instagram: 0,
      WhatsApp: 0,
      'Venda direta': 0,
      Outro: 0,
    };
    filteredSales.forEach((s) => {
      map[s.canalVenda] = (map[s.canalVenda] || 0) + s.valorFinal;
    });
    return map;
  }, [filteredSales]);

  // 2. À vista vs Parcelada
  const vendasTipo = useMemo(() => {
    const aVista = filteredSales.filter((s) => s.tipoVenda === 'À vista').length;
    const parcelada = filteredSales.filter((s) => s.tipoVenda === 'Parcelada').length;
    return { aVista, parcelada };
  }, [filteredSales]);

  // 3. Por Categoria
  const vendasPorCategoria = useMemo(() => {
    const map: Record<string, number> = {};
    filteredSales.forEach((s) => {
      s.itens.forEach((item) => {
        const itemQtd = item.quantidade || 1;
        map[item.categoria] = (map[item.categoria] || 0) + itemQtd;
      });
    });
    return Object.entries(map).sort((a, b) => b[1] - a[1]);
  }, [filteredSales]);

  // Peças mais vendidas
  const topPecas = useMemo(() => {
    const map: Record<string, { nome: string; codigo: string; qtd: number; total: number; foto?: string }> = {};
    sales
      .filter((s) => s.status !== 'Cancelada')
      .forEach((s) => {
        s.itens.forEach((i) => {
          if (!map[i.nome]) {
            map[i.nome] = { nome: i.nome, codigo: i.codigoInterno, qtd: 0, total: 0, foto: i.foto };
          }
          const itemQtd = i.quantidade || 1;
          map[i.nome].qtd += itemQtd;
          map[i.nome].total += i.precoUnitario * itemQtd;
        });
      });
    return Object.values(map).sort((a, b) => b.qtd - a.qtd).slice(0, 5);
  }, [sales]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto">
      {/* Cabeçalho do Dashboard & Filtro de Período */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-200">
        <div>
          <h1 className="text-xl sm:text-2xl font-serif font-bold text-stone-900 tracking-tight" style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}>
            Visão Geral do Negócio
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Acompanhe o faturamento, peças em prata e cobranças ativas.
          </p>
        </div>

        {/* Filtro do Período */}
        <div className="flex items-center gap-1.5 p-1 bg-stone-200/70 rounded-xl self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setPeriodo('hoje')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              periodo === 'hoje'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Hoje
          </button>
          <button
            type="button"
            onClick={() => setPeriodo('mes')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              periodo === 'mes'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Este Mês
          </button>
          <button
            type="button"
            onClick={() => setPeriodo('todos')}
            className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
              periodo === 'todos'
                ? 'bg-white text-stone-900 shadow-xs'
                : 'text-stone-600 hover:text-stone-900'
            }`}
          >
            Todo o Histórico
          </button>
        </div>
      </div>

      {/* ALERTA CRÍTICO SE HOUVER PARCELAS VENCIDAS */}
      {parcelasVencidasList.length > 0 && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200/90 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 shadow-xs">
          <div className="flex items-start gap-3">
            <div className="p-2 bg-rose-100 text-rose-700 rounded-xl shrink-0 mt-0.5">
              <AlertCircle className="w-5 h-5" />
            </div>
            <div>
              <h4 className="text-sm font-bold text-rose-900">
                Atenção: {parcelasVencidasList.length} parcela(s) em atraso ({formatCurrency(valorVencidoTotal)})
              </h4>
              <p className="text-xs text-rose-700 mt-0.5">
                Existem pagamentos vencidos pendentes de cobrança no WhatsApp ou Instagram.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => onNavigate('parcelas')}
            className="px-3.5 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl text-xs font-bold transition-colors shrink-0 cursor-pointer"
          >
            Ver Parcelas Vencidas
          </button>
        </div>
      )}

      {/* CARDS PRINCIPAIS DE KPI FINANCEIRO */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Total Vendido no Período */}
        <div className="p-5 bg-white rounded-2xl border border-stone-200/90 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-stone-500 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider">Faturamento ({periodo === 'hoje' ? 'Hoje' : periodo === 'mes' ? 'Mês' : 'Geral'})</span>
            <div className="p-2 bg-stone-100 rounded-xl text-stone-700">
              <TrendingUp className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold text-stone-900 tracking-tight">
              {formatCurrency(valorTotalVendido)}
            </div>
            <div className="text-xs text-stone-500 mt-1 flex items-center justify-between">
              <span>{filteredSales.length} venda(s)</span>
              <span>Ticket Médio: {formatCurrency(ticketMedio)}</span>
            </div>
          </div>
        </div>

        {/* Total Já Recebido */}
        <div className="p-5 bg-white rounded-2xl border border-stone-200/90 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-emerald-600 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider text-stone-500">Valor Já Recebido</span>
            <div className="p-2 bg-emerald-50 text-emerald-600 rounded-xl">
              <CheckCircle className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold text-emerald-700 tracking-tight">
              {formatCurrency(valorTotalRecebido)}
            </div>
            <div className="text-xs text-stone-500 mt-1">
              {valorTotalVendido > 0
                ? `${Math.round((valorTotalRecebido / valorTotalVendido) * 100)}% liquidado`
                : '100% liquidado'}
            </div>
          </div>
        </div>

        {/* A Receber (Pendente) */}
        <div className="p-5 bg-white rounded-2xl border border-stone-200/90 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-blue-600 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider text-stone-500">Saldo a Receber</span>
            <div className="p-2 bg-blue-50 text-blue-600 rounded-xl">
              <Receipt className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold text-blue-800 tracking-tight">
              {formatCurrency(valorPendenteTotal)}
            </div>
            <div className="text-xs text-stone-500 mt-1">
              Parcelas de clientes a vencer
            </div>
          </div>
        </div>

        {/* Parcelas Vencidas */}
        <div className="p-5 bg-white rounded-2xl border border-stone-200/90 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between text-rose-600 mb-2">
            <span className="text-xs font-medium uppercase tracking-wider text-stone-500">Total em Atraso</span>
            <div className="p-2 bg-rose-50 text-rose-600 rounded-xl">
              <AlertCircle className="w-4 h-4" />
            </div>
          </div>
          <div>
            <div className="text-2xl font-bold text-rose-700 tracking-tight">
              {formatCurrency(valorVencidoTotal)}
            </div>
            <div className="text-xs text-rose-600 font-medium mt-1">
              {parcelasVencidasList.length} parcela(s) vencida(s)
            </div>
          </div>
        </div>
      </div>

      {/* CARDS DO ESTOQUE EM PRATA (CUSTO X POTENCIAL) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        {/* Quantidade de Peças */}
        <div className="p-4 bg-stone-900 text-white rounded-2xl flex items-center justify-between">
          <div>
            <div className="text-xs text-stone-400 font-medium uppercase tracking-wider">Estoque em Prata</div>
            <div className="text-xl font-bold mt-1">{unidadesDisponiveis} un. disponíveis ({pieces.length} modelos)</div>
            <div className="text-xs text-stone-400 mt-1 flex items-center gap-3">
              <span className="text-emerald-400">● {unidadesDisponiveis} Disponíveis</span>
              <span className="text-amber-300">● {unidadesReservadas} Reservadas</span>
              <span className="text-stone-400">● {pecasVendidas} Esgotadas</span>
            </div>
          </div>
          <div className="p-3 bg-stone-800 rounded-xl text-stone-300">
            <Gem className="w-6 h-6" />
          </div>
        </div>

        {/* Custo do Estoque Disponível */}
        <div className="p-4 bg-white rounded-2xl border border-stone-200/90 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-xs text-stone-500 font-medium uppercase tracking-wider">Custo do Estoque Atual</div>
            <div className="text-xl font-bold text-stone-900 mt-1">{formatCurrency(valorEstoqueCusto)}</div>
            <div className="text-xs text-stone-400 mt-1">Investimento realizado à vista</div>
          </div>
          <div className="p-3 bg-stone-100 rounded-xl text-stone-600">
            <DollarSign className="w-6 h-6" />
          </div>
        </div>

        {/* Potencial de Venda do Estoque */}
        <div className="p-4 bg-white rounded-2xl border border-stone-200/90 shadow-xs flex items-center justify-between">
          <div>
            <div className="text-xs text-stone-500 font-medium uppercase tracking-wider">Potencial de Venda (Estoque)</div>
            <div className="text-xl font-bold text-stone-900 mt-1">{formatCurrency(valorEstoqueVendaPotencial)}</div>
            <div className="text-xs text-emerald-600 font-semibold mt-1">
              Potencial de lucro: {formatCurrency(valorEstoqueVendaPotencial - valorEstoqueCusto)}
            </div>
          </div>
          <div className="p-3 bg-emerald-50 rounded-xl text-emerald-700">
            <Sparkles className="w-6 h-6" />
          </div>
        </div>
      </div>

      {/* GRÁFICO DE RESUMO MENSAL (RECEITA & UNIDADES VENDIDAS) */}
      <MonthlySummaryChart sales={sales} />

      {/* SEÇÃO DE GRÁFICOS VISUAIS E CANAIS */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Vendas por Canal (Instagram vs WhatsApp vs Outros) */}
        <div className="p-5 bg-white rounded-2xl border border-stone-200/90 shadow-xs space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
              <Instagram className="w-4 h-4 text-pink-600" />
              <span>Vendas por Canal</span>
            </h3>
            <span className="text-xs text-stone-500">Período Selecionado</span>
          </div>

          <div className="space-y-3">
            {Object.entries(vendasPorCanal).map(([canal, valor]) => {
              const perc = valorTotalVendido > 0 ? Math.round((valor / valorTotalVendido) * 100) : 0;
              return (
                <div key={canal} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-stone-800">{canal}</span>
                    <span className="text-stone-500">
                      {formatCurrency(valor)} ({perc}%)
                    </span>
                  </div>
                  <div className="w-full bg-stone-100 rounded-full h-2 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${
                        canal === 'Instagram'
                          ? 'bg-gradient-to-r from-purple-500 via-pink-500 to-amber-500'
                          : canal === 'WhatsApp'
                          ? 'bg-emerald-500'
                          : 'bg-stone-700'
                      }`}
                      style={{ width: `${perc}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>

          <div className="pt-2 border-t border-stone-100 flex items-center justify-between text-xs text-stone-500">
            <span>À vista: <strong>{vendasTipo.aVista}</strong></span>
            <span>•</span>
            <span>Parceladas: <strong>{vendasTipo.parcelada}</strong></span>
          </div>
        </div>

        {/* Vendas por Categoria */}
        <div className="p-5 bg-white rounded-2xl border border-stone-200/90 shadow-xs space-y-4">
          <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
            <Package className="w-4 h-4 text-stone-700" />
            <span>Peças Vendidas por Categoria</span>
          </h3>

          <div className="space-y-2.5">
            {vendasPorCategoria.length > 0 ? (
              vendasPorCategoria.slice(0, 5).map(([cat, count]) => {
                const totalItensVendidos = vendasPorCategoria.reduce((a, b) => a + b[1], 0);
                const perc = Math.round((count / totalItensVendidos) * 100);
                return (
                  <div key={cat} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-medium text-stone-800">{cat}</span>
                      <span className="text-stone-500">{count} peça(s) ({perc}%)</span>
                    </div>
                    <div className="w-full bg-stone-100 rounded-full h-2 overflow-hidden">
                      <div className="bg-stone-800 h-full rounded-full" style={{ width: `${perc}%` }} />
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="text-xs text-stone-400 py-6 text-center">
                Nenhuma venda registrada no período.
              </div>
            )}
          </div>
        </div>

        {/* Joias Mais Procuradas */}
        <div className="p-5 bg-white rounded-2xl border border-stone-200/90 shadow-xs space-y-3">
          <h3 className="text-sm font-bold text-stone-900 flex items-center gap-2">
            <Sparkles className="w-4 h-4 text-stone-700" />
            <span>Joias Mais Vendidas</span>
          </h3>

          <div className="space-y-2 divide-y divide-stone-100">
            {topPecas.map((p, idx) => (
              <div key={p.nome} className="pt-2 flex items-center justify-between gap-2">
                <div className="flex items-center gap-2 min-w-0">
                  {p.foto && (
                    <img src={p.foto} alt={p.nome} className="w-8 h-8 rounded-lg object-cover border border-stone-200" />
                  )}
                  <div className="min-w-0">
                    <h4 className="text-xs font-semibold text-stone-800 truncate">{p.nome}</h4>
                    <span className="text-[10px] text-stone-500">{p.qtd} unidade(s) vendida(s)</span>
                  </div>
                </div>
                <div className="text-xs font-bold text-stone-900 shrink-0">
                  {formatCurrency(p.total)}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* SEÇÃO INFERIOR: ÚLTIMAS VENDAS E PRÓXIMOS VENCIMENTOS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Últimas Vendas */}
        <div className="p-5 bg-white rounded-2xl border border-stone-200/90 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-stone-900">Últimas Vendas</h3>
            <button
              type="button"
              onClick={() => onNavigate('vendas')}
              className="text-xs font-semibold text-stone-600 hover:text-stone-900 flex items-center gap-1"
            >
              <span>Ver todas</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-stone-100">
            {sales.slice(0, 5).map((sale) => (
              <div key={sale.id} className="py-3 flex items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-mono font-bold text-stone-800">
                      {sale.numeroVenda}
                    </span>
                    <span className="text-xs font-medium text-stone-600">
                      {sale.clienteNome}
                    </span>
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-stone-100 text-stone-600">
                      {sale.canalVenda}
                    </span>
                  </div>
                  <div className="text-[11px] text-stone-400 mt-0.5">
                    {sale.dataHora} • {sale.itens.length} joia(s) • {sale.tipoVenda} ({sale.formaPagamento})
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs sm:text-sm font-bold text-stone-900">
                    {formatCurrency(sale.valorFinal)}
                  </span>
                  <button
                    type="button"
                    onClick={() => onOpenMessageModal(sale)}
                    className="p-1.5 text-stone-400 hover:text-emerald-700 hover:bg-emerald-50 rounded-lg transition-colors"
                    title="Gerar mensagem para o cliente"
                  >
                    <MessageSquare className="w-4 h-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* Próximos Vencimentos de Carnê / Loja */}
        <div className="p-5 bg-white rounded-2xl border border-stone-200/90 shadow-xs space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-stone-900">Próximos Vencimentos de Parcelas</h3>
            <button
              type="button"
              onClick={() => onNavigate('parcelas')}
              className="text-xs font-semibold text-stone-600 hover:text-stone-900 flex items-center gap-1"
            >
              <span>Gerenciar parcelas</span>
              <ArrowUpRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="divide-y divide-stone-100">
            {proximosVencimentosList.length > 0 ? (
              proximosVencimentosList.map(({ sale, parcela }) => (
                <div key={parcela.id} className="py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-semibold text-stone-900">
                        {sale.clienteNome}
                      </span>
                      <span className="text-[10px] text-stone-400">
                        (Venda {sale.numeroVenda})
                      </span>
                    </div>
                    <div className="text-[11px] text-stone-500 mt-0.5">
                      Parcela {parcela.numeroParcela}/{parcela.totalParcelas} • Vence em:{' '}
                      <strong className="text-stone-700">{formatDateBR(parcela.dataVencimento)}</strong>
                    </div>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-stone-900">
                      {formatCurrency(parcela.valor)}
                    </span>
                    <button
                      type="button"
                      onClick={() => onOpenMessageModal(sale)}
                      className="px-2 py-1 rounded-lg bg-stone-100 hover:bg-stone-200 text-stone-700 text-[11px] font-medium"
                    >
                      Lembrete
                    </button>
                  </div>
                </div>
              ))
            ) : (
              <div className="py-8 text-center text-xs text-stone-400">
                Nenhuma parcela a vencer no momento.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
