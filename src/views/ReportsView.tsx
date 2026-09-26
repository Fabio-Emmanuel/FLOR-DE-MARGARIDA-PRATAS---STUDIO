import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  formatCurrency,
  formatDateBR,
  getCurrentDateBR,
  isDateOverdue,
} from '../utils/formatters';
import {
  FileBarChart,
  Download,
  Printer,
  Calendar,
  DollarSign,
  TrendingUp,
  Package,
  AlertCircle,
  Users,
  Clock,
  Sparkles,
  CheckCircle,
} from 'lucide-react';

type ReportTab = 'vendas' | 'lucro' | 'maisVendidas' | 'paradas' | 'contasReceber' | 'clientes';

export const ReportsView: React.FC = () => {
  const { pieces, sales, customers } = useApp();
  const [activeTab, setActiveTab] = useState<ReportTab>('vendas');
  const [dataInicio, setDataInicio] = useState('');
  const [dataFim, setDataFim] = useState('');

  // 1. Relatório de Vendas
  const relatorioVendas = useMemo(() => {
    return sales.filter((s) => s.status !== 'Cancelada');
  }, [sales]);

  // 2. Relatório de Lucro Estimado
  const relatorioLucro = useMemo(() => {
    let receitaTotal = 0;
    let custoTotal = 0;

    relatorioVendas.forEach((s) => {
      receitaTotal += s.valorFinal;
      s.itens.forEach((item) => {
        const peca = pieces.find((p) => p.id === item.pecaId);
        const custoUnit = item.custoUnitario || peca?.custoAquisicao || 0;
        const qtd = item.quantidade || 1;
        custoTotal += custoUnit * qtd;
      });
    });

    const lucroBruto = receitaTotal - custoTotal;
    const margemLucro = receitaTotal > 0 ? ((lucroBruto / receitaTotal) * 100).toFixed(1) : '0';

    return { receitaTotal, custoTotal, lucroBruto, margemLucro };
  }, [relatorioVendas, pieces]);

  // 3. Peças Mais Vendidas
  const relatorioMaisVendidas = useMemo(() => {
    const map: Record<string, { nome: string; categoria: string; qtd: number; receita: number }> = {};
    relatorioVendas.forEach((s) => {
      s.itens.forEach((i) => {
        if (!map[i.nome]) {
          map[i.nome] = { nome: i.nome, categoria: i.categoria, qtd: 0, receita: 0 };
        }
        const itemQtd = i.quantidade || 1;
        map[i.nome].qtd += itemQtd;
        map[i.nome].receita += i.precoUnitario * itemQtd;
      });
    });
    return Object.values(map).sort((a, b) => b.qtd - a.qtd);
  }, [relatorioVendas]);

  // 4. Peças Paradas em Estoque (Disponíveis há mais tempo)
  const relatorioParadas = useMemo(() => {
    return pieces
      .filter((p) => p.status === 'Disponível')
      .sort((a, b) => a.dataEntrada.localeCompare(b.dataEntrada));
  }, [pieces]);

  // 5. Contas a Receber & Parcelas Vencidas
  const relatorioContasReceber = useMemo(() => {
    const lista: { cliente: string; venda: string; parcelaNum: string; valor: number; vencimento: string; status: string; isOverdue: boolean }[] = [];

    sales.forEach((s) => {
      if (s.status === 'Cancelada' || !s.parcelas) return;
      s.parcelas.forEach((p) => {
        if (p.status === 'Pendente' || p.status === 'Vencida') {
          const isOverdue = p.status === 'Vencida' || isDateOverdue(p.dataVencimento);
          lista.push({
            cliente: s.clienteNome || 'Cliente',
            venda: s.numeroVenda,
            parcelaNum: `${p.numeroParcela}/${p.totalParcelas}`,
            valor: p.valor,
            vencimento: p.dataVencimento,
            status: isOverdue ? 'Vencida' : 'Pendente',
            isOverdue,
          });
        }
      });
    });

    return lista.sort((a, b) => (b.isOverdue ? 1 : 0) - (a.isOverdue ? 1 : 0));
  }, [sales]);

  // 6. Melhores Clientes
  const relatorioClientes = useMemo(() => {
    const map: Record<string, { nome: string; instagram?: string; compras: number; total: number }> = {};

    relatorioVendas.forEach((s) => {
      if (!s.clienteId) return;
      if (!map[s.clienteId]) {
        map[s.clienteId] = {
          nome: s.clienteNome || 'Cliente',
          instagram: customers.find((c) => c.id === s.clienteId)?.usuarioInstagram,
          compras: 0,
          total: 0,
        };
      }
      map[s.clienteId].compras += 1;
      map[s.clienteId].total += s.valorFinal;
    });

    return Object.values(map).sort((a, b) => b.total - a.total);
  }, [relatorioVendas, customers]);

  // Exportação para CSV (compatível com Excel e Google Planilhas)
  const exportToCSV = () => {
    let csvContent = 'data:text/csv;charset=utf-8,\uFEFF';

    if (activeTab === 'vendas') {
      csvContent += 'Numero;Data;Cliente;Canal;Tipo;Pagamento;ValorFinal\n';
      relatorioVendas.forEach((s) => {
        csvContent += `"${s.numeroVenda}";"${s.dataHora}";"${s.clienteNome}";"${s.canalVenda}";"${s.tipoVenda}";"${s.formaPagamento}";"${s.valorFinal}"\n`;
      });
    } else if (activeTab === 'maisVendidas') {
      csvContent += 'Joia;Categoria;QuantidadeVendida;ReceitaTotal\n';
      relatorioMaisVendidas.forEach((i) => {
        csvContent += `"${i.nome}";"${i.categoria}";"${i.qtd}";"${i.receita}"\n`;
      });
    } else if (activeTab === 'contasReceber') {
      csvContent += 'Cliente;Venda;Parcela;Valor;Vencimento;Status\n';
      relatorioContasReceber.forEach((c) => {
        csvContent += `"${c.cliente}";"${c.venda}";"${c.parcelaNum}";"${c.valor}";"${c.vencimento}";"${c.status}"\n`;
      });
    } else {
      csvContent += 'Joia;Codigo;Categoria;TipoPrata;Tamanho;Custo;PrecoVenda;DataEntrada\n';
      relatorioParadas.forEach((p) => {
        csvContent += `"${p.nome}";"${p.codigoInterno}";"${p.categoria}";"${p.tipoPrata}";"${p.tamanho || ''}";"${p.custoAquisicao}";"${p.precoVenda}";"${p.dataEntrada}"\n`;
      });
    }

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `relatorio_flor_de_margarida_${activeTab}_${getCurrentDateBR().replace(/\//g, '-')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Topo: Título & Botões de Exportação */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-stone-200">
        <div>
          <h1
            className="text-xl sm:text-2xl font-serif font-bold text-stone-900 tracking-tight"
            style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
          >
            Relatórios Gerenciais & Financeiros
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Análises de faturamento, margem de lucro em joias de prata e exportação de dados em planilha CSV.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={handlePrint}
            className="px-3.5 py-2 bg-white hover:bg-stone-100 text-stone-800 border border-stone-300 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
          >
            <Printer className="w-4 h-4 text-stone-600" />
            <span>Imprimir</span>
          </button>

          <button
            type="button"
            onClick={exportToCSV}
            className="px-4 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs flex items-center gap-1.5 transition-all cursor-pointer"
          >
            <Download className="w-4 h-4" />
            <span>Exportar CSV (Excel)</span>
          </button>
        </div>
      </div>

      {/* Abas de Tipos de Relatórios */}
      <div className="flex flex-wrap items-center gap-1.5 p-1 bg-stone-100 rounded-2xl border border-stone-200 text-xs">
        <button
          type="button"
          onClick={() => setActiveTab('vendas')}
          className={`px-3.5 py-2 rounded-xl font-semibold transition-all cursor-pointer ${
            activeTab === 'vendas'
              ? 'bg-white text-stone-900 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          Vendas no Período
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('lucro')}
          className={`px-3.5 py-2 rounded-xl font-semibold transition-all cursor-pointer ${
            activeTab === 'lucro'
              ? 'bg-white text-stone-900 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          Faturamento & Lucro Estimado
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('maisVendidas')}
          className={`px-3.5 py-2 rounded-xl font-semibold transition-all cursor-pointer ${
            activeTab === 'maisVendidas'
              ? 'bg-white text-stone-900 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          Joias Mais Vendidas
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('paradas')}
          className={`px-3.5 py-2 rounded-xl font-semibold transition-all cursor-pointer ${
            activeTab === 'paradas'
              ? 'bg-white text-stone-900 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          Peças Paradas em Estoque
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('contasReceber')}
          className={`px-3.5 py-2 rounded-xl font-semibold transition-all cursor-pointer ${
            activeTab === 'contasReceber'
              ? 'bg-white text-stone-900 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          Contas a Receber / Vencidas
        </button>

        <button
          type="button"
          onClick={() => setActiveTab('clientes')}
          className={`px-3.5 py-2 rounded-xl font-semibold transition-all cursor-pointer ${
            activeTab === 'clientes'
              ? 'bg-white text-stone-900 shadow-xs'
              : 'text-stone-600 hover:text-stone-900'
          }`}
        >
          Clientes Principais
        </button>
      </div>

      {/* CONTEÚDO DA ABA SELECIONADA */}

      {/* 1. ABA: VENDAS NO PERÍODO */}
      {activeTab === 'vendas' && (
        <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
          <div className="p-4 border-b border-stone-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-stone-900">Histórico Consolidado de Vendas</h3>
            <span className="text-xs text-stone-500">{relatorioVendas.length} pedidos confirmados</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 font-semibold uppercase text-[10px] tracking-wider">
                <tr>
                  <th className="p-3">Código</th>
                  <th className="p-3">Data/Hora</th>
                  <th className="p-3">Cliente</th>
                  <th className="p-3">Canal</th>
                  <th className="p-3">Itens</th>
                  <th className="p-3">Pagamento</th>
                  <th className="p-3 text-right">Valor Final</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100 text-stone-800">
                {relatorioVendas.map((s) => (
                  <tr key={s.id} className="hover:bg-stone-50">
                    <td className="p-3 font-mono font-bold">{s.numeroVenda}</td>
                    <td className="p-3 text-stone-500">{s.dataHora}</td>
                    <td className="p-3 font-medium">{s.clienteNome}</td>
                    <td className="p-3">{s.canalVenda}</td>
                    <td className="p-3">
                      {s.itens.reduce((acc, i) => acc + (i.quantidade || 1), 0)} un. ({s.itens.length} modelo{s.itens.length > 1 ? 's' : ''})
                    </td>
                    <td className="p-3">{s.tipoVenda} ({s.formaPagamento})</td>
                    <td className="p-3 font-bold text-right text-stone-900">{formatCurrency(s.valorFinal)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* 2. ABA: FATURAMENTO & LUCRO */}
      {activeTab === 'lucro' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
            <div className="p-4 bg-white rounded-2xl border border-stone-200 shadow-xs">
              <div className="text-xs text-stone-500 uppercase tracking-wider font-semibold">Receita Total de Vendas</div>
              <div className="text-2xl font-bold text-stone-900 mt-1">{formatCurrency(relatorioLucro.receitaTotal)}</div>
              <div className="text-xs text-stone-400 mt-0.5">Valor bruto faturado</div>
            </div>

            <div className="p-4 bg-white rounded-2xl border border-stone-200 shadow-xs">
              <div className="text-xs text-stone-500 uppercase tracking-wider font-semibold">Custo de Aquisição das Peças</div>
              <div className="text-2xl font-bold text-stone-700 mt-1">{formatCurrency(relatorioLucro.custoTotal)}</div>
              <div className="text-xs text-stone-400 mt-0.5">Investimento nas peças vendidas</div>
            </div>

            <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 shadow-xs">
              <div className="text-xs text-emerald-800 uppercase tracking-wider font-semibold">Lucro Bruto Estimado</div>
              <div className="text-2xl font-bold text-emerald-800 mt-1">{formatCurrency(relatorioLucro.lucroBruto)}</div>
              <div className="text-xs text-emerald-700 mt-0.5">Faturamento menos custo fixo</div>
            </div>

            <div className="p-4 bg-stone-900 text-white rounded-2xl shadow-xs">
              <div className="text-xs text-stone-400 uppercase tracking-wider font-semibold">Margem de Lucro Média</div>
              <div className="text-2xl font-bold text-white mt-1">{relatorioLucro.margemLucro}%</div>
              <div className="text-xs text-stone-400 mt-0.5">Retorno sobre joias em prata</div>
            </div>
          </div>
        </div>
      )}

      {/* 3. ABA: MAIS VENDIDAS */}
      {activeTab === 'maisVendidas' && (
        <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 font-semibold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="p-3">Joia</th>
                <th className="p-3">Categoria</th>
                <th className="p-3">Unidades Vendidas</th>
                <th className="p-3 text-right">Faturamento Gerado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-stone-800">
              {relatorioMaisVendidas.map((item) => (
                <tr key={item.nome} className="hover:bg-stone-50">
                  <td className="p-3 font-semibold">{item.nome}</td>
                  <td className="p-3 text-stone-500">{item.categoria}</td>
                  <td className="p-3 font-bold text-stone-800">{item.qtd} unidade(s)</td>
                  <td className="p-3 font-bold text-right text-stone-900">{formatCurrency(item.receita)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 4. ABA: PEÇAS PARADAS NO ESTOQUE */}
      {activeTab === 'paradas' && (
        <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
          <div className="p-3.5 bg-stone-50 border-b border-stone-200 text-xs text-stone-600">
            Joias com status &ldquo;Disponível&rdquo; ordenadas por tempo em acervo (data de entrada mais antiga primeiro).
          </div>
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 font-semibold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="p-3">Código</th>
                <th className="p-3">Joia</th>
                <th className="p-3">Categoria</th>
                <th className="p-3">Tipo de Prata</th>
                <th className="p-3">Data de Entrada</th>
                <th className="p-3">Custo Fixo</th>
                <th className="p-3 text-right">Preço de Venda</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-stone-800">
              {relatorioParadas.map((p) => (
                <tr key={p.id} className="hover:bg-stone-50">
                  <td className="p-3 font-mono font-bold">{p.codigoInterno}</td>
                  <td className="p-3 font-semibold">{p.nome}</td>
                  <td className="p-3 text-stone-500">{p.categoria}</td>
                  <td className="p-3">{p.tipoPrata}</td>
                  <td className="p-3 text-stone-500">{p.dataEntrada}</td>
                  <td className="p-3 text-stone-500">{formatCurrency(p.custoAquisicao)}</td>
                  <td className="p-3 font-bold text-right text-stone-900">{formatCurrency(p.precoVenda)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 5. ABA: CONTAS A RECEBER */}
      {activeTab === 'contasReceber' && (
        <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 font-semibold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="p-3">Cliente</th>
                <th className="p-3">Venda</th>
                <th className="p-3">Parcela</th>
                <th className="p-3">Vencimento</th>
                <th className="p-3">Status</th>
                <th className="p-3 text-right">Valor</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-stone-800">
              {relatorioContasReceber.map((item, idx) => (
                <tr key={idx} className={`hover:bg-stone-50 ${item.isOverdue ? 'bg-rose-50/40 text-rose-900' : ''}`}>
                  <td className="p-3 font-semibold">{item.cliente}</td>
                  <td className="p-3 font-mono">{item.venda}</td>
                  <td className="p-3">{item.parcelaNum}</td>
                  <td className="p-3 font-medium">{formatDateBR(item.vencimento)}</td>
                  <td className="p-3">
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold ${item.isOverdue ? 'bg-rose-100 text-rose-700' : 'bg-blue-50 text-blue-700'}`}>
                      {item.status}
                    </span>
                  </td>
                  <td className="p-3 font-bold text-right">{formatCurrency(item.valor)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* 6. ABA: CLIENTES PRINCIPAIS */}
      {activeTab === 'clientes' && (
        <div className="bg-white rounded-2xl border border-stone-200 shadow-xs overflow-hidden">
          <table className="w-full text-left text-xs">
            <thead className="bg-stone-50 border-b border-stone-200 text-stone-600 font-semibold uppercase text-[10px] tracking-wider">
              <tr>
                <th className="p-3">Cliente</th>
                <th className="p-3">Instagram</th>
                <th className="p-3">Total de Compras</th>
                <th className="p-3 text-right">Valor Total Acumulado</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100 text-stone-800">
              {relatorioClientes.map((c) => (
                <tr key={c.nome} className="hover:bg-stone-50">
                  <td className="p-3 font-semibold">{c.nome}</td>
                  <td className="p-3 text-pink-600 font-medium">{c.instagram || '-'}</td>
                  <td className="p-3 text-stone-600">{c.compras} pedido(s)</td>
                  <td className="p-3 font-bold text-right text-stone-900">{formatCurrency(c.total)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
