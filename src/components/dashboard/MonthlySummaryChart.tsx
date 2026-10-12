import React, { useState, useMemo } from 'react';
import {
  ResponsiveContainer,
  ComposedChart,
  Bar,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  Area,
} from 'recharts';
import { Sale } from '../../types';
import { formatCurrency } from '../../utils/formatters';
import { TrendingUp, Package, Calendar, BarChart3, ArrowUpRight, DollarSign } from 'lucide-react';

interface MonthlySummaryChartProps {
  sales: Sale[];
}

interface MonthlyDataPoint {
  key: string; // YYYY-MM
  label: string; // "Jan/26", "Fev/26", etc.
  fullLabel: string; // "Janeiro de 2026"
  receita: number; // R$ total
  unidades: number; // Total de peças vendidas
  ticketMedio: number; // R$
  vendasCount: number; // Quantidade de vendas
}

const MONTH_NAMES_SHORT = [
  'Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun',
  'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez'
];

const MONTH_NAMES_FULL = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'
];

export const MonthlySummaryChart: React.FC<MonthlySummaryChartProps> = ({ sales }) => {
  const [rangeMonths, setRangeMonths] = useState<number>(6); // 6 ou 12 meses
  const [chartMode, setChartMode] = useState<'mixed' | 'receita' | 'unidades'>('mixed');

  // Processa as vendas ativas agrupadas pelos últimos N meses
  const monthlyData = useMemo<MonthlyDataPoint[]>(() => {
    const now = new Date();
    const result: MonthlyDataPoint[] = [];

    // Monta a linha do tempo cronológica para os últimos `rangeMonths`
    for (let i = rangeMonths - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const year = d.getFullYear();
      const monthIdx = d.getMonth();
      const key = `${year}-${String(monthIdx + 1).padStart(2, '0')}`;
      const shortYear = String(year).slice(-2);
      const label = `${MONTH_NAMES_SHORT[monthIdx]}/${shortYear}`;
      const fullLabel = `${MONTH_NAMES_FULL[monthIdx]} de ${year}`;

      result.push({
        key,
        label,
        fullLabel,
        receita: 0,
        unidades: 0,
        ticketMedio: 0,
        vendasCount: 0,
      });
    }

    const dataMap = new Map<string, MonthlyDataPoint>();
    result.forEach((item) => dataMap.set(item.key, item));

    // Agrupa as vendas não canceladas
    sales.forEach((s) => {
      if (s.status === 'Cancelada') return;

      // Extrai a data: pode vir como "DD/MM/AAAA HH:mm", "DD/MM/AAAA" ou "YYYY-MM-DD"
      let year: number | null = null;
      let month: number | null = null;

      if (s.dataHora) {
        const datePart = s.dataHora.split(' ')[0];
        if (datePart.includes('/')) {
          const parts = datePart.split('/');
          if (parts.length === 3) {
            month = parseInt(parts[1], 10);
            year = parseInt(parts[2], 10);
          }
        } else if (datePart.includes('-')) {
          const parts = datePart.split('-');
          if (parts.length >= 2) {
            year = parseInt(parts[0], 10);
            month = parseInt(parts[1], 10);
          }
        }
      }

      if (year && month && month >= 1 && month <= 12) {
        const key = `${year}-${String(month).padStart(2, '0')}`;
        const point = dataMap.get(key);
        if (point) {
          point.receita += s.valorFinal || 0;
          point.vendasCount += 1;

          // Soma unidades vendidas nos itens
          const itensQtd = (s.itens || []).reduce(
            (acc, it) => acc + (it.quantidade || 1),
            0
          );
          point.unidades += itensQtd;
        }
      }
    });

    // Calcula ticket médio
    result.forEach((pt) => {
      pt.ticketMedio = pt.vendasCount > 0 ? pt.receita / pt.vendasCount : 0;
    });

    return result;
  }, [sales, rangeMonths]);

  // Resumo estatístico do período exibido
  const summary = useMemo(() => {
    const totalReceita = monthlyData.reduce((acc, d) => acc + d.receita, 0);
    const totalUnidades = monthlyData.reduce((acc, d) => acc + d.unidades, 0);
    const mediaMensalReceita = monthlyData.length > 0 ? totalReceita / monthlyData.length : 0;
    const mediaMensalUnidades = monthlyData.length > 0 ? totalUnidades / monthlyData.length : 0;

    // Melhor mês em faturamento
    const melhorMes = [...monthlyData].sort((a, b) => b.receita - a.receita)[0];

    // Mês atual vs mês anterior
    const currentMonth = monthlyData[monthlyData.length - 1];
    const prevMonth = monthlyData[monthlyData.length - 2];
    let growthRate: number | null = null;
    if (prevMonth && prevMonth.receita > 0) {
      growthRate = ((currentMonth.receita - prevMonth.receita) / prevMonth.receita) * 100;
    }

    return {
      totalReceita,
      totalUnidades,
      mediaMensalReceita,
      mediaMensalUnidades,
      melhorMes,
      currentMonth,
      growthRate,
    };
  }, [monthlyData]);

  // Formatação personalizada para tooltip do Recharts
  const CustomTooltip = ({ active, payload }: any) => {
    if (active && payload && payload.length) {
      const data: MonthlyDataPoint = payload[0].payload;
      return (
        <div className="bg-stone-900/95 backdrop-blur-xs text-white p-3 rounded-xl shadow-xl border border-stone-800 text-xs min-w-[190px]">
          <p className="font-semibold text-stone-200 border-b border-stone-800 pb-1.5 mb-2 flex items-center justify-between">
            <span>{data.fullLabel}</span>
            <span className="text-[10px] text-stone-400 font-mono">{data.vendasCount} venda(s)</span>
          </p>
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-amber-400 font-medium">
                <span className="w-2 h-2 rounded-full bg-amber-400 inline-block" />
                Receita Total:
              </span>
              <span className="font-bold text-white font-mono">
                {formatCurrency(data.receita)}
              </span>
            </div>
            <div className="flex items-center justify-between">
              <span className="flex items-center gap-1.5 text-stone-300">
                <span className="w-2 h-2 rounded-full bg-stone-300 inline-block" />
                Joias Vendidas:
              </span>
              <span className="font-bold text-white font-mono">
                {data.unidades} un.
              </span>
            </div>
            {data.vendasCount > 0 && (
              <div className="flex items-center justify-between pt-1 border-t border-stone-800 text-[11px] text-stone-400">
                <span>Ticket Médio:</span>
                <span className="font-medium text-stone-300 font-mono">
                  {formatCurrency(data.ticketMedio)}
                </span>
              </div>
            )}
          </div>
        </div>
      );
    }
    return null;
  };

  return (
    <div className="bg-white rounded-2xl border border-stone-200/90 shadow-xs p-5 space-y-4">
      {/* Cabeçalho do Card */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-stone-100">
        <div>
          <div className="flex items-center gap-2">
            <div className="p-2 bg-stone-900 text-white rounded-xl">
              <BarChart3 className="w-4 h-4" />
            </div>
            <div>
              <h3
                className="text-base sm:text-lg font-serif font-bold text-stone-900 tracking-tight"
                style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
              >
                Evolução Mensal: Receita & Joias Vendidas
              </h3>
              <p className="text-xs text-stone-500">
                Comparativo histórico de faturamento bruto e volume de peças comercializadas
              </p>
            </div>
          </div>
        </div>

        {/* Controles: Período e Modo do Gráfico */}
        <div className="flex flex-wrap items-center gap-2">
          {/* Seletor de Modo */}
          <div className="flex items-center bg-stone-100 p-0.5 rounded-xl text-xs font-medium">
            <button
              type="button"
              onClick={() => setChartMode('mixed')}
              className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                chartMode === 'mixed'
                  ? 'bg-white text-stone-900 font-semibold shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Combinado
            </button>
            <button
              type="button"
              onClick={() => setChartMode('receita')}
              className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                chartMode === 'receita'
                  ? 'bg-white text-stone-900 font-semibold shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Só Receita
            </button>
            <button
              type="button"
              onClick={() => setChartMode('unidades')}
              className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                chartMode === 'unidades'
                  ? 'bg-white text-stone-900 font-semibold shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              Só Unidades
            </button>
          </div>

          {/* Seletor de Janela temporal */}
          <div className="flex items-center bg-stone-100 p-0.5 rounded-xl text-xs font-medium">
            <button
              type="button"
              onClick={() => setRangeMonths(6)}
              className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                rangeMonths === 6
                  ? 'bg-stone-900 text-white font-semibold shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              6 Meses
            </button>
            <button
              type="button"
              onClick={() => setRangeMonths(12)}
              className={`px-2.5 py-1 rounded-lg transition-all cursor-pointer ${
                rangeMonths === 12
                  ? 'bg-stone-900 text-white font-semibold shadow-xs'
                  : 'text-stone-600 hover:text-stone-900'
              }`}
            >
              12 Meses
            </button>
          </div>
        </div>
      </div>

      {/* Mini KPIs do Período do Gráfico */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-1">
        <div className="p-3 bg-stone-50 rounded-xl border border-stone-200/70">
          <span className="text-[11px] font-medium text-stone-500 uppercase tracking-wider block">
            Faturamento Total ({rangeMonths}m)
          </span>
          <div className="text-base sm:text-lg font-bold text-stone-900 font-mono mt-0.5">
            {formatCurrency(summary.totalReceita)}
          </div>
          <span className="text-[10px] text-stone-400">
            Média: {formatCurrency(summary.mediaMensalReceita)}/mês
          </span>
        </div>

        <div className="p-3 bg-stone-50 rounded-xl border border-stone-200/70">
          <span className="text-[11px] font-medium text-stone-500 uppercase tracking-wider block">
            Joias Comercializadas
          </span>
          <div className="text-base sm:text-lg font-bold text-stone-900 font-mono mt-0.5">
            {summary.totalUnidades} un.
          </div>
          <span className="text-[10px] text-stone-400">
            Média: {Math.round(summary.mediaMensalUnidades)} un./mês
          </span>
        </div>

        <div className="p-3 bg-stone-50 rounded-xl border border-stone-200/70">
          <span className="text-[11px] font-medium text-stone-500 uppercase tracking-wider block">
            Melhor Mês
          </span>
          <div className="text-base sm:text-lg font-bold text-stone-900 mt-0.5 truncate">
            {summary.melhorMes?.label || '-'}
          </div>
          <span className="text-[10px] text-emerald-700 font-medium">
            {formatCurrency(summary.melhorMes?.receita || 0)} ({summary.melhorMes?.unidades || 0} un.)
          </span>
        </div>

        <div className="p-3 bg-stone-50 rounded-xl border border-stone-200/70">
          <span className="text-[11px] font-medium text-stone-500 uppercase tracking-wider block">
            Mês Atual
          </span>
          <div className="text-base sm:text-lg font-bold text-stone-900 font-mono mt-0.5">
            {formatCurrency(summary.currentMonth?.receita || 0)}
          </div>
          <div className="text-[10px] flex items-center gap-1">
            {summary.growthRate !== null ? (
              summary.growthRate >= 0 ? (
                <span className="text-emerald-700 font-semibold">
                  ↑ +{summary.growthRate.toFixed(1)}% vs anterior
                </span>
              ) : (
                <span className="text-rose-600 font-semibold">
                  ↓ {summary.growthRate.toFixed(1)}% vs anterior
                </span>
              )
            ) : (
              <span className="text-stone-400">
                {summary.currentMonth?.unidades || 0} peças vendidas
              </span>
            )}
          </div>
        </div>
      </div>

      {/* Área do Gráfico Recharts */}
      <div className="h-72 w-full pt-2">
        <ResponsiveContainer width="100%" height="100%">
          <ComposedChart
            data={monthlyData}
            margin={{ top: 10, right: 10, left: -10, bottom: 0 }}
          >
            <defs>
              <linearGradient id="receitaGradient" x1="0" y1="0" x2="0" y2="1">
                <stop offset="5%" stopColor="#1c1917" stopOpacity={0.85} />
                <stop offset="95%" stopColor="#44403c" stopOpacity={0.65} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#e7e5e4" vertical={false} />
            <XAxis
              dataKey="label"
              tick={{ fontSize: 11, fill: '#78716c' }}
              stroke="#d6d3d1"
              tickLine={false}
            />
            {/* Eixo Esquerdo: Receita (R$) */}
            {(chartMode === 'mixed' || chartMode === 'receita') && (
              <YAxis
                yAxisId="left"
                stroke="#d6d3d1"
                tick={{ fontSize: 11, fill: '#78716c' }}
                tickLine={false}
                tickFormatter={(value) => `R$ ${value >= 1000 ? `${(value / 1000).toFixed(0)}k` : value}`}
              />
            )}
            {/* Eixo Direito: Quantidade de Unidades */}
            {(chartMode === 'mixed' || chartMode === 'unidades') && (
              <YAxis
                yAxisId="right"
                orientation={chartMode === 'unidades' ? 'left' : 'right'}
                stroke="#d6d3d1"
                tick={{ fontSize: 11, fill: '#78716c' }}
                tickLine={false}
                allowDecimals={false}
                tickFormatter={(value) => `${value} un`}
              />
            )}

            <Tooltip content={<CustomTooltip />} />
            <Legend
              wrapperStyle={{ paddingTop: 8, fontSize: 12 }}
              formatter={(value) => {
                if (value === 'receita') return <span className="text-stone-700 font-medium">Receita Bruta (R$)</span>;
                if (value === 'unidades') return <span className="text-amber-800 font-medium">Unidades Vendidas</span>;
                return value;
              }}
            />

            {/* Barras de Receita */}
            {(chartMode === 'mixed' || chartMode === 'receita') && (
              <Bar
                yAxisId="left"
                dataKey="receita"
                name="receita"
                fill="url(#receitaGradient)"
                radius={[6, 6, 0, 0]}
                maxBarSize={42}
              />
            )}

            {/* Linha de Unidades Vendidas */}
            {(chartMode === 'mixed' || chartMode === 'unidades') && (
              <Line
                yAxisId={chartMode === 'unidades' ? 'right' : 'right'}
                type="monotone"
                dataKey="unidades"
                name="unidades"
                stroke="#d97706"
                strokeWidth={3}
                dot={{ r: 4, fill: '#f59e0b', stroke: '#ffffff', strokeWidth: 2 }}
                activeDot={{ r: 6, fill: '#d97706', stroke: '#ffffff', strokeWidth: 2 }}
              />
            )}
          </ComposedChart>
        </ResponsiveContainer>
      </div>

      {/* Nota de rodapé contextual */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between text-[11px] text-stone-500 pt-2 border-t border-stone-100 gap-1">
        <span className="flex items-center gap-1.5">
          <TrendingUp className="w-3.5 h-3.5 text-stone-400" />
          <span>Barras representam o faturamento mensal e a linha dourada o total de joias vendidas.</span>
        </span>
        <span className="text-stone-400">
          Dados sincronizados em tempo real com as vendas da joalheria.
        </span>
      </div>
    </div>
  );
};
