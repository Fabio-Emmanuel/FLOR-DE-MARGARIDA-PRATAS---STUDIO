import React, { useState, useMemo } from 'react';
import { useApp } from '../context/AppContext';
import {
  formatCurrency,
  formatDateBR,
  getCurrentDateBR,
  isDateOverdue,
} from '../utils/formatters';
import {
  Download,
  Printer,
  Calendar,
  DollarSign,
  TrendingUp,
  Package,
  AlertCircle,
  Users,
  FileSpreadsheet,
  CheckCircle,
} from 'lucide-react';

type ReportTab = 'vendas' | 'lucro' | 'maisVendidas' | 'paradas' | 'contasReceber' | 'clientes';

export const ReportsView: React.FC = () => {
  const { pieces, sales, customers, storeSettings } = useApp();
  const [activeTab, setActiveTab] = useState<ReportTab>('vendas');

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

  // Helper para escapar células de CSV
  const escapeCsv = (val: string | number | undefined | null) => {
    if (val === undefined || val === null) return '""';
    const str = String(val).replace(/"/g, '""');
    return `"${str}"`;
  };

  const formatNumCsv = (num: number) => {
    return num.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  };

  // Exportação Completa de Dados Financeiros Atuais para Controle Externo em CSV
  const exportFinancialDataToCSV = () => {
    let csv = '\uFEFF'; // BOM UTF-8 para compatibilidade perfeita com Excel, Calc e Google Planilhas

    // Cabeçalho institucional
    csv += 'RELATORIO FINANCEIRO CONSOLIDADO - CONTROLE EXTERNO\n';
    csv += `Empresa: ${storeSettings?.nomeLoja || 'Flor de Margarida Pratas'}\n`;
    csv += `CNPJ: ${storeSettings?.cnpj || 'Não informado'}\n`;
    csv += `Data de Emissao: ${getCurrentDateBR()} - ${new Date().toLocaleTimeString('pt-BR')}\n`;
    csv += `Finalidade: Controle Financeiro, Fluxo de Caixa e Conciliacao Externa\n\n`;

    // 1. Resumo dos Dados Financeiros Atuais
    csv += '--- 1. RESUMO DOS DADOS FINANCEIROS ATUAIS ---\n';
    csv += 'Indicador Financeiro;Valor (R$)\n';

    const receitaTotal = relatorioLucro.receitaTotal;
    const custoTotal = relatorioLucro.custoTotal;
    const lucroBruto = relatorioLucro.lucroBruto;
    const margemLucro = relatorioLucro.margemLucro;

    const totalDescontos = relatorioVendas.reduce((acc, s) => acc + (s.desconto || 0), 0);
    const totalProdutosBruto = relatorioVendas.reduce((acc, s) => acc + (s.valorProdutos || s.valorFinal), 0);

    // Contas a Receber e Valores Recebidos
    let totalRecebido = 0;
    let totalPendenteReceber = 0;
    let totalVencido = 0;

    sales.forEach((s) => {
      if (s.status === 'Cancelada') return;
      if (s.tipoVenda === 'À vista') {
        totalRecebido += s.valorFinal;
      } else {
        totalRecebido += s.valorEntrada || 0;
        s.parcelas?.forEach((p) => {
          if (p.status === 'Paga') {
            totalRecebido += p.valorPago || p.valor;
          } else {
            const isOverdue = p.status === 'Vencida' || isDateOverdue(p.dataVencimento);
            if (isOverdue) {
              totalVencido += p.valor;
            } else {
              totalPendenteReceber += p.valor;
            }
          }
        });
      }
    });

    const valorEstoqueCusto = pieces
      .filter((p) => p.status === 'Disponível' || p.status === 'Reservada')
      .reduce((acc, p) => acc + (p.custoAquisicao || 0) * (p.quantidade ?? 1), 0);

    const valorEstoqueVenda = pieces
      .filter((p) => p.status === 'Disponível' || p.status === 'Reservada')
      .reduce((acc, p) => acc + (p.precoVenda || 0) * (p.quantidade ?? 1), 0);

    const totalUnidadesEstoque = pieces
      .filter((p) => p.status === 'Disponível' || p.status === 'Reservada')
      .reduce((acc, p) => acc + (p.quantidade ?? 1), 0);

    csv += `${escapeCsv('Faturamento Bruto (Total dos Produtos)')};${escapeCsv(formatNumCsv(totalProdutosBruto))}\n`;
    csv += `${escapeCsv('Total de Descontos Concedidos')};${escapeCsv(formatNumCsv(totalDescontos))}\n`;
    csv += `${escapeCsv('Faturamento Líquido Realizado')};${escapeCsv(formatNumCsv(receitaTotal))}\n`;
    csv += `${escapeCsv('Custo Total de Aquisição das Joias Vendidas')};${escapeCsv(formatNumCsv(custoTotal))}\n`;
    csv += `${escapeCsv('Lucro Bruto Realizado')};${escapeCsv(formatNumCsv(lucroBruto))}\n`;
    csv += `${escapeCsv('Margem de Lucro Geral (%)')};${escapeCsv(margemLucro + '%')}\n`;
    csv += `${escapeCsv('Total Efetivamente Recebido (À vista / Entradas / Parcelas Pagas)')};${escapeCsv(formatNumCsv(totalRecebido))}\n`;
    csv += `${escapeCsv('Total em Contas a Receber (Parcelas Pendentes)')};${escapeCsv(formatNumCsv(totalPendenteReceber))}\n`;
    csv += `${escapeCsv('Total Vencido / Inadimplência')};${escapeCsv(formatNumCsv(totalVencido))}\n`;
    csv += `${escapeCsv('Capital em Estoque a Preço de Custo')};${escapeCsv(formatNumCsv(valorEstoqueCusto))}\n`;
    csv += `${escapeCsv('Valor Potencial de Venda do Estoque')};${escapeCsv(formatNumCsv(valorEstoqueVenda))}\n`;
    csv += `${escapeCsv('Lucro Projetado do Estoque Disponível')};${escapeCsv(formatNumCsv(valorEstoqueVenda - valorEstoqueCusto))}\n`;
    csv += `${escapeCsv('Total de Unidades Físicas em Estoque')};${escapeCsv(totalUnidadesEstoque)}\n`;
    csv += `${escapeCsv('Total de Modelos/Joias Cadastradas')};${escapeCsv(pieces.length)}\n`;
    csv += `${escapeCsv('Total de Clientes Cadastrados')};${escapeCsv(customers.length)}\n`;
    csv += `${escapeCsv('Quantidade de Vendas Realizadas')};${escapeCsv(relatorioVendas.length)}\n\n`;

    // 2. Demonstrativo Detalhado de Vendas e Transações
    csv += '--- 2. DEMONSTRATIVO DETALHADO DE VENDAS E TRANSAÇÕES ---\n';
    csv += 'Numero Venda;Data e Hora;Cliente;WhatsApp;Canal de Venda;Tipo de Venda;Forma de Pagamento;Qtd Total Itens;Itens Vendidos (Detalhe);Valor Produtos;Desconto;Valor Final Liquido;Custo Total Venda;Lucro Bruto Venda;Margem %;Status Venda;Data Pagamento\n';

    if (relatorioVendas.length === 0) {
      csv += 'Nenhuma venda registrada até o momento.;;;;;;;;;;;;;;;\n';
    } else {
      relatorioVendas.forEach((s) => {
        let custoVenda = 0;
        let qtdItens = 0;
        const itensNomes: string[] = [];

        s.itens.forEach((it) => {
          const p = pieces.find((pie) => pie.id === it.pecaId);
          const custoUnit = it.custoUnitario || p?.custoAquisicao || 0;
          const q = it.quantidade || 1;
          custoVenda += custoUnit * q;
          qtdItens += q;
          itensNomes.push(`${q}x ${it.nome} (${it.categoria})`);
        });

        const lucroVenda = s.valorFinal - custoVenda;
        const margemVenda = s.valorFinal > 0 ? ((lucroVenda / s.valorFinal) * 100).toFixed(1) + '%' : '0%';

        csv += [
          escapeCsv(s.numeroVenda),
          escapeCsv(s.dataHora),
          escapeCsv(s.clienteNome || 'Cliente não informado'),
          escapeCsv(s.clienteWhatsapp || '-'),
          escapeCsv(s.canalVenda),
          escapeCsv(s.tipoVenda),
          escapeCsv(s.formaPagamento),
          escapeCsv(qtdItens),
          escapeCsv(itensNomes.join(' | ')),
          escapeCsv(formatNumCsv(s.valorProdutos || s.valorFinal)),
          escapeCsv(formatNumCsv(s.desconto || 0)),
          escapeCsv(formatNumCsv(s.valorFinal)),
          escapeCsv(formatNumCsv(custoVenda)),
          escapeCsv(formatNumCsv(lucroVenda)),
          escapeCsv(margemVenda),
          escapeCsv(s.status),
          escapeCsv(s.dataPagamento || '-'),
        ].join(';') + '\n';
      });
    }
    csv += '\n';

    // 3. Demonstrativo de Contas a Receber e Parcelamento
    csv += '--- 3. DEMONSTRATIVO DE CONTAS A RECEBER E PARCELAMENTO ---\n';
    csv += 'Numero Venda;Parcela;Cliente;WhatsApp;Data Vencimento;Valor Parcela;Valor Pago;Saldo em Aberto;Status;Data Pagamento;Forma Pagamento;Observacoes\n';

    let parcelasContador = 0;
    sales.forEach((s) => {
      if (s.status === 'Cancelada' || !s.parcelas) return;
      s.parcelas.forEach((p) => {
        parcelasContador++;
        const isOverdue = p.status === 'Vencida' || (p.status === 'Pendente' && isDateOverdue(p.dataVencimento));
        const statusLabel = p.status === 'Paga' ? 'Paga' : isOverdue ? 'Vencida' : 'Pendente';
        const valorPago = p.valorPago || (p.status === 'Paga' ? p.valor : 0);
        const saldoAberto = Math.max(0, p.valor - valorPago);

        csv += [
          escapeCsv(s.numeroVenda),
          escapeCsv(`${p.numeroParcela}/${p.totalParcelas}`),
          escapeCsv(s.clienteNome || 'Cliente'),
          escapeCsv(s.clienteWhatsapp || '-'),
          escapeCsv(p.dataVencimento),
          escapeCsv(formatNumCsv(p.valor)),
          escapeCsv(formatNumCsv(valorPago)),
          escapeCsv(formatNumCsv(saldoAberto)),
          escapeCsv(statusLabel),
          escapeCsv(p.dataPagamento || '-'),
          escapeCsv(p.formaPagamento || s.formaPagamento || '-'),
          escapeCsv(p.observacoes || '-'),
        ].join(';') + '\n';
      });
    });

    if (parcelasContador === 0) {
      csv += 'Nenhuma parcela a receber registrada.;;;;;;;;;;;\n';
    }
    csv += '\n';

    // 4. Faturamento por Forma de Pagamento
    csv += '--- 4. FATURAMENTO POR FORMA DE PAGAMENTO ---\n';
    csv += 'Forma de Pagamento;Quantidade de Vendas;Total Faturado (R$);Participacao (%)\n';

    const porPagamento: Record<string, { qtd: number; total: number }> = {};
    relatorioVendas.forEach((s) => {
      const forma = s.formaPagamento || 'Outro';
      if (!porPagamento[forma]) porPagamento[forma] = { qtd: 0, total: 0 };
      porPagamento[forma].qtd += 1;
      porPagamento[forma].total += s.valorFinal;
    });

    if (Object.keys(porPagamento).length === 0) {
      csv += 'Nenhuma venda registrada.;0;0,00;0%\n';
    } else {
      Object.entries(porPagamento).forEach(([forma, dados]) => {
        const part = receitaTotal > 0 ? ((dados.total / receitaTotal) * 100).toFixed(1) + '%' : '0%';
        csv += `${escapeCsv(forma)};${escapeCsv(dados.qtd)};${escapeCsv(formatNumCsv(dados.total))};${escapeCsv(part)}\n`;
      });
    }
    csv += '\n';

    // 5. Faturamento por Canal de Venda
    csv += '--- 5. FATURAMENTO POR CANAL DE VENDA ---\n';
    csv += 'Canal de Venda;Quantidade de Vendas;Total Faturado (R$);Participacao (%)\n';

    const porCanal: Record<string, { qtd: number; total: number }> = {};
    relatorioVendas.forEach((s) => {
      const canal = s.canalVenda || 'Outro';
      if (!porCanal[canal]) porCanal[canal] = { qtd: 0, total: 0 };
      porCanal[canal].qtd += 1;
      porCanal[canal].total += s.valorFinal;
    });

    if (Object.keys(porCanal).length === 0) {
      csv += 'Nenhum canal registrado.;0;0,00;0%\n';
    } else {
      Object.entries(porCanal).forEach(([canal, dados]) => {
        const part = receitaTotal > 0 ? ((dados.total / receitaTotal) * 100).toFixed(1) + '%' : '0%';
        csv += `${escapeCsv(canal)};${escapeCsv(dados.qtd)};${escapeCsv(formatNumCsv(dados.total))};${escapeCsv(part)}\n`;
      });
    }

    // Download do arquivo CSV via Blob
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute(
      'download',
      `dados_financeiros_controle_externo_${getCurrentDateBR().replace(/\//g, '-')}.csv`
    );
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  // Exportação para CSV da Aba Atual
  const exportToCSV = () => {
    let csvContent = '\uFEFF';

    if (activeTab === 'vendas') {
      csvContent += 'Numero;Data;Cliente;Canal;Tipo;Pagamento;ValorFinal\n';
      relatorioVendas.forEach((s) => {
        csvContent += `"${s.numeroVenda}";"${s.dataHora}";"${s.clienteNome}";"${s.canalVenda}";"${s.tipoVenda}";"${s.formaPagamento}";"${s.valorFinal}"\n`;
      });
    } else if (activeTab === 'lucro') {
      csvContent += 'Indicador;Valor\n';
      csvContent += `"Receita Total";"${formatCurrency(relatorioLucro.receitaTotal)}"\n`;
      csvContent += `"Custo de Aquisicao";"${formatCurrency(relatorioLucro.custoTotal)}"\n`;
      csvContent += `"Lucro Bruto Estimado";"${formatCurrency(relatorioLucro.lucroBruto)}"\n`;
      csvContent += `"Margem de Lucro Media";"${relatorioLucro.margemLucro}%"\n`;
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
    } else if (activeTab === 'clientes') {
      csvContent += 'Cliente;Instagram;Compras;TotalGasto\n';
      relatorioClientes.forEach((c) => {
        csvContent += `"${c.nome}";"${c.instagram || ''}";"${c.compras}";"${c.total}"\n`;
      });
    } else {
      csvContent += 'Joia;Codigo;Categoria;TipoPrata;Tamanho;Custo;PrecoVenda;DataEntrada\n';
      relatorioParadas.forEach((p) => {
        csvContent += `"${p.nome}";"${p.codigoInterno}";"${p.categoria}";"${p.tipoPrata}";"${p.tamanho || ''}";"${p.custoAquisicao}";"${p.precoVenda}";"${p.dataEntrada}"\n`;
      });
    }

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.setAttribute('download', `relatorio_flor_de_margarida_${activeTab}_${getCurrentDateBR().replace(/\//g, '-')}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="space-y-5 max-w-7xl mx-auto">
      {/* Topo: Título & Botões de Exportação */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 border-b border-stone-200">
        <div>
          <h1
            className="text-xl sm:text-2xl font-serif font-bold text-stone-900 tracking-tight"
            style={{ fontFamily: "'Cormorant Garamond', Georgia, serif" }}
          >
            Relatórios Gerenciais & Financeiros
          </h1>
          <p className="text-xs sm:text-sm text-stone-500 mt-0.5">
            Análises de faturamento, margem de lucro em joias de prata e exportação de dados financeiros para controle externo em CSV.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          {/* BOTÃO SOLICITADO: EXPORTAR DADOS FINANCEIROS EM CSV PARA CONTROLE EXTERNO */}
          <button
            type="button"
            onClick={exportFinancialDataToCSV}
            className="px-4 py-2 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs flex items-center gap-2 transition-all cursor-pointer"
            title="Exportar dados financeiros consolidados (vendas, custos, lucros, recebíveis) para controle externo em formato CSV"
          >
            <DollarSign className="w-4 h-4 text-emerald-300" />
            <span>Exportar Dados Financeiros (CSV)</span>
          </button>

          <button
            type="button"
            onClick={exportToCSV}
            className="px-3.5 py-2 bg-stone-900 hover:bg-stone-800 text-white rounded-xl text-xs sm:text-sm font-semibold shadow-xs flex items-center gap-1.5 transition-all cursor-pointer"
            title="Exportar dados da tabela ativa atual"
          >
            <Download className="w-4 h-4" />
            <span>Exportar Aba (CSV)</span>
          </button>

          <button
            type="button"
            onClick={handlePrint}
            className="px-3 py-2 bg-white hover:bg-stone-100 text-stone-800 border border-stone-300 rounded-xl text-xs sm:text-sm font-semibold flex items-center gap-1.5 transition-colors cursor-pointer"
            title="Imprimir relatório"
          >
            <Printer className="w-4 h-4 text-stone-600" />
            <span>Imprimir</span>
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
                {relatorioVendas.length > 0 ? (
                  relatorioVendas.map((s) => (
                    <tr key={s.id} className="hover:bg-stone-50">
                      <td className="p-3 font-mono font-bold">{s.numeroVenda}</td>
                      <td className="p-3 text-stone-500">{s.dataHora}</td>
                      <td className="p-3 font-medium">{s.clienteNome || 'Cliente não informado'}</td>
                      <td className="p-3">{s.canalVenda}</td>
                      <td className="p-3">
                        {s.itens.reduce((acc, i) => acc + (i.quantidade || 1), 0)} un. ({s.itens.length} modelo{s.itens.length > 1 ? 's' : ''})
                      </td>
                      <td className="p-3">{s.tipoVenda} ({s.formaPagamento})</td>
                      <td className="p-3 font-bold text-right text-stone-900">{formatCurrency(s.valorFinal)}</td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="p-8 text-center text-xs text-stone-400">
                      Nenhuma venda registrada até o momento. As vendas finalizadas aparecerão automaticamente aqui.
                    </td>
                  </tr>
                )}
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
              <div className="text-xs text-stone-400 mt-0.5">Valor líquido faturado</div>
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

          {/* BANNER/CARD DEDICADO DE EXPORTAÇÃO FINANCEIRA CSV */}
          <div className="p-5 bg-emerald-50/90 rounded-2xl border border-emerald-200 flex flex-col md:flex-row md:items-center justify-between gap-4 shadow-xs">
            <div className="flex items-start gap-3.5">
              <div className="w-11 h-11 rounded-xl bg-emerald-100 border border-emerald-300 flex items-center justify-center text-emerald-800 shrink-0">
                <FileSpreadsheet className="w-6 h-6" />
              </div>
              <div>
                <h4 className="text-sm font-bold text-emerald-950">Exportação de Dados Financeiros para Controle Externo (CSV)</h4>
                <p className="text-xs text-emerald-800 mt-0.5 max-w-2xl leading-relaxed">
                  Gere e baixe uma planilha CSV completa com demonstrativo de receitas brutas, descontos, lucro bruto, custos de reposição, parcelas a receber e distribuição por pagamento/canal, pronta para abertura no Microsoft Excel ou Google Planilhas.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={exportFinancialDataToCSV}
              className="px-5 py-2.5 bg-emerald-800 hover:bg-emerald-900 text-white rounded-xl text-xs sm:text-sm font-bold flex items-center justify-center gap-2 shadow-xs transition-all shrink-0 cursor-pointer"
            >
              <Download className="w-4 h-4" />
              <span>Exportar Dados Financeiros (CSV)</span>
            </button>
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
              {relatorioMaisVendidas.length > 0 ? (
                relatorioMaisVendidas.map((item) => (
                  <tr key={item.nome} className="hover:bg-stone-50">
                    <td className="p-3 font-semibold">{item.nome}</td>
                    <td className="p-3 text-stone-500">{item.categoria}</td>
                    <td className="p-3 font-bold text-stone-800">{item.qtd} unidade(s)</td>
                    <td className="p-3 font-bold text-right text-stone-900">{formatCurrency(item.receita)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-xs text-stone-400">
                    Nenhuma joia vendida até o momento.
                  </td>
                </tr>
              )}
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
              {relatorioParadas.length > 0 ? (
                relatorioParadas.map((p) => (
                  <tr key={p.id} className="hover:bg-stone-50">
                    <td className="p-3 font-mono font-bold">{p.codigoInterno}</td>
                    <td className="p-3 font-semibold">{p.nome}</td>
                    <td className="p-3 text-stone-500">{p.categoria}</td>
                    <td className="p-3">{p.tipoPrata}</td>
                    <td className="p-3 text-stone-500">{p.dataEntrada}</td>
                    <td className="p-3 text-stone-500">{formatCurrency(p.custoAquisicao)}</td>
                    <td className="p-3 font-bold text-right text-stone-900">{formatCurrency(p.precoVenda)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="p-8 text-center text-xs text-stone-400">
                    Nenhuma peça em estoque disponível no momento.
                  </td>
                </tr>
              )}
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
              {relatorioContasReceber.length > 0 ? (
                relatorioContasReceber.map((item, idx) => (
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
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="p-8 text-center text-xs text-stone-400">
                    Nenhuma conta ou parcela pendente a receber no momento.
                  </td>
                </tr>
              )}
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
              {relatorioClientes.length > 0 ? (
                relatorioClientes.map((c) => (
                  <tr key={c.nome} className="hover:bg-stone-50">
                    <td className="p-3 font-semibold">{c.nome}</td>
                    <td className="p-3 text-pink-600 font-medium">{c.instagram || '-'}</td>
                    <td className="p-3 text-stone-600">{c.compras} pedido(s)</td>
                    <td className="p-3 font-bold text-right text-stone-900">{formatCurrency(c.total)}</td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="p-8 text-center text-xs text-stone-400">
                    Nenhum cliente com compras registradas até o momento.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};
