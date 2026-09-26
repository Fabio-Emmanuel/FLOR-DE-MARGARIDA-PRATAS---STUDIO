import React, { useState, useMemo } from 'react';
import { Sale, Installment } from '../types';
import { Modal } from '../components/common/Modal';
import { useApp } from '../context/AppContext';
import {
  formatCurrency,
  formatDateBR,
  cleanPhoneForWhatsApp,
  isDateOverdue,
} from '../utils/formatters';
import {
  Copy,
  Check,
  Send,
  MessageSquare,
  Sparkles,
  Calendar,
  AlertCircle,
  ShoppingBag,
} from 'lucide-react';

interface CustomerMessageModalProps {
  isOpen: boolean;
  onClose: () => void;
  sale: Sale | null;
  targetInstallment?: Installment | null;
}

type MessageType = 'compra' | 'lembrete' | 'vencida';

export const CustomerMessageModal: React.FC<CustomerMessageModalProps> = ({
  isOpen,
  onClose,
  sale,
  targetInstallment,
}) => {
  const { storeSettings } = useApp();
  const [activeType, setActiveType] = useState<MessageType>(
    targetInstallment && (targetInstallment.status === 'Vencida' || isDateOverdue(targetInstallment.dataVencimento))
      ? 'vencida'
      : targetInstallment
      ? 'lembrete'
      : 'compra'
  );
  const [copied, setCopied] = useState(false);

  // Montar mensagem dinamicamente
  const generatedMessage = useMemo(() => {
    if (!sale) return '';

    const cliente = sale.clienteNome || 'Cliente Especial';
    const storeName = storeSettings.nomeLoja;
    const instagram = storeSettings.instagram;
    const chavePix = storeSettings.chavePix;

    // Lista de joias
    const listaJoias = sale.itens
      .map((item, idx) => {
        const qtd = item.quantidade || 1;
        const qtdStr = qtd > 1 ? `${qtd}x ` : '';
        const subtotalStr = qtd > 1 ? ` (Total: ${formatCurrency(item.precoUnitario * qtd)})` : '';
        return `${idx + 1}. *${item.nome}* (${item.codigoInterno})${
          item.tamanho ? ` - Tam: ${item.tamanho}` : ''
        } - ${qtdStr}${formatCurrency(item.precoUnitario)}${subtotalStr}`;
      })
      .join('\n');

    if (activeType === 'compra') {
      let pagamentoTexto = `• Forma de Pagamento: *${sale.formaPagamento}*\n• Valor dos Produtos: ${formatCurrency(
        sale.valorProdutos
      )}`;

      if (sale.desconto > 0) {
        pagamentoTexto += `\n• Desconto: -${formatCurrency(sale.desconto)}`;
      }
      pagamentoTexto += `\n• *Total Final:* ${formatCurrency(sale.valorFinal)}`;

      if (sale.tipoVenda === 'Parcelada' && sale.parcelas && sale.parcelas.length > 0) {
        const parcelasLista = sale.parcelas
          .map(
            (p) =>
              `  - Parcela ${p.numeroParcela}/${p.totalParcelas}: ${formatCurrency(
                p.valor
              )} (Vencimento: ${formatDateBR(p.dataVencimento)}) - [${p.status}]`
          )
          .join('\n');

        pagamentoTexto += `\n\n📅 *Detalhamento das Parcelas:*\n${parcelasLista}`;
      }

      return (
`✨ Olá, *${cliente}*! Tudo bem?

Agradecemos imensamente pela sua compra na *${storeName}*! É um prazer ter você brilhando com as nossas joias em prata legítima.

🛍️ *Identificação do Pedido:* #${sale.numeroVenda}
📅 *Data:* ${sale.dataHora}

💍 *Joias Adquiridas:*
${listaJoias}

💳 *Informações de Pagamento:*
${pagamentoTexto}

${
  chavePix && sale.formaPagamento === 'Pix'
    ? `🔑 *Chave Pix para Pagamento:* \`${chavePix}\` (${storeSettings.bancoPix || 'Pix'})\n\n`
    : ''
}✨ ${storeSettings.mensagemPadraoAgradecimento}

Acompanhe novidades no nosso Instagram: ${instagram}
Qualquer dúvida, estamos sempre à disposição por aqui! 🤍`
      );
    }

    if (activeType === 'lembrete') {
      const parcelasPendentes =
        sale.parcelas?.filter((p) => p.status === 'Pendente') || [];
      const proxima = targetInstallment || parcelasPendentes[0];

      const totalPago =
        sale.parcelas
          ?.filter((p) => p.status === 'Paga')
          .reduce((acc, p) => acc + (p.valorPago || p.valor), 0) || 0;

      const totalPendente =
        sale.parcelas
          ?.filter((p) => p.status === 'Pendente' || p.status === 'Vencida')
          .reduce((acc, p) => acc + p.valor, 0) || 0;

      return (
`✨ Olá, *${cliente}*! Tudo bem? Passando com carinho da *${storeName}*!

Gostaríamos de lembrar que você tem uma parcela com vencimento próximo da sua compra *#${sale.numeroVenda}*:

💍 *Joia(s):* ${sale.itens.map((i) => i.nome).join(', ')}
${
  proxima
    ? `🗓️ *Próximo Vencimento:* ${formatDateBR(proxima.dataVencimento)} (Parcela ${proxima.numeroParcela}/${proxima.totalParcelas})
💰 *Valor:* ${formatCurrency(proxima.valor)}`
    : ''
}
📊 *Resumo da Conta:*
• Total da Compra: ${formatCurrency(sale.valorFinal)}
• Total já pago: ${formatCurrency(totalPago)}
• Saldo restante: ${formatCurrency(totalPendente)}

${
  chavePix
    ? `🔑 *Chave Pix:* \`${chavePix}\` (${storeSettings.bancoPix || 'Pix'})\n`
    : ''
}
Caso já tenha efetuado o pagamento, por favor desconsidere esta mensagem. Muito obrigada pela confiança! 🤍`
      );
    }

    if (activeType === 'vencida') {
      const parcelasVencidas =
        sale.parcelas?.filter(
          (p) => p.status === 'Vencida' || (p.status === 'Pendente' && isDateOverdue(p.dataVencimento))
        ) || [];

      const totalVencido = parcelasVencidas.reduce((acc, p) => acc + p.valor, 0);

      const listaVencidasStr = parcelasVencidas
        .map(
          (p) =>
            `• Parcela ${p.numeroParcela}/${p.totalParcelas} - ${formatCurrency(
              p.valor
            )} (Venceu em: ${formatDateBR(p.dataVencimento)})`
        )
        .join('\n');

      return (
`Olá, *${cliente}*! Tudo bem? Aqui é da *${storeName}*.

Identificamos em nosso controle que consta uma pendência referente ao seu pedido *#${sale.numeroVenda}*:

⚠️ *Parcela(s) Vencida(s):*
${listaVencidasStr || `• Parcela no valor de ${formatCurrency(totalVencido)}`}

💰 *Total em aberto:* ${formatCurrency(totalVencido)}

${
  chavePix
    ? `🔑 *Chave Pix:* \`${chavePix}\` (${storeSettings.bancoPix || 'Pix'})\n`
    : ''
}
Por gentileza, entre em contato conosco para confirmarmos o pagamento ou alinharmos a regularização. Se você já realizou a transferência, por favor nos envie o comprovante por aqui para atualizarmos seu cadastro.

Agradecemos a atenção e compreensão! 🤍
*${storeName}*`
      );
    }

    return '';
  }, [sale, activeType, storeSettings, targetInstallment]);

  if (!sale) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(generatedMessage);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleOpenWhatsApp = () => {
    const rawPhone = sale.clienteWhatsapp;
    if (!rawPhone) {
      alert('Esta venda não possui número de WhatsApp cadastrado para o cliente.');
      return;
    }
    const cleanNumber = cleanPhoneForWhatsApp(rawPhone);
    const encodedText = encodeURIComponent(generatedMessage);
    const url = `https://wa.me/${cleanNumber}?text=${encodedText}`;
    window.open(url, '_blank');
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title={
        <div className="flex items-center gap-2">
          <MessageSquare className="w-5 h-5 text-stone-800" />
          <span>Gerar Mensagem para Cliente</span>
        </div>
      }
      subtitle={`Venda #${sale.numeroVenda} • ${sale.clienteNome || 'Cliente'}`}
      maxWidth="2xl"
    >
      <div className="space-y-4">
        {/* Seletor de Tipo de Mensagem */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
          <button
            type="button"
            onClick={() => setActiveType('compra')}
            className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              activeType === 'compra'
                ? 'bg-stone-900 text-white border-stone-900 shadow-xs'
                : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
            }`}
          >
            <ShoppingBag className="w-4 h-4" />
            <span>Compra Concluída</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveType('lembrete')}
            className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              activeType === 'lembrete'
                ? 'bg-stone-900 text-white border-stone-900 shadow-xs'
                : 'bg-stone-50 text-stone-700 border-stone-200 hover:bg-stone-100'
            }`}
          >
            <Calendar className="w-4 h-4" />
            <span>Lembrete Vencimento</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveType('vencida')}
            className={`flex items-center justify-center gap-2 p-3 rounded-xl border text-xs sm:text-sm font-semibold transition-all cursor-pointer ${
              activeType === 'vencida'
                ? 'bg-rose-900 text-white border-rose-900 shadow-xs'
                : 'bg-rose-50 text-rose-800 border-rose-200 hover:bg-rose-100'
            }`}
          >
            <AlertCircle className="w-4 h-4 text-rose-600" />
            <span>Parcela Vencida</span>
          </button>
        </div>

        {/* Caixa de Visualização do Texto Pronto */}
        <div className="relative">
          <label className="block text-xs font-semibold text-stone-700 mb-1.5 flex items-center justify-between">
            <span>Mensagem formatada para copiar e enviar:</span>
            <span className="text-[11px] font-normal text-stone-400">
              Pronta para WhatsApp ou Direct do Instagram
            </span>
          </label>
          <textarea
            readOnly
            rows={12}
            value={generatedMessage}
            className="w-full text-xs sm:text-sm font-mono bg-stone-50 border border-stone-300 rounded-xl p-3.5 text-stone-800 focus:outline-none leading-relaxed selection:bg-stone-300"
          />
        </div>

        {/* Botões de Ação */}
        <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-3 border-t border-stone-100">
          <div className="text-xs text-stone-500 text-center sm:text-left">
            {sale.clienteWhatsapp ? (
              <span>
                WhatsApp do cliente:{' '}
                <strong className="text-stone-800">{sale.clienteWhatsapp}</strong>
              </span>
            ) : (
              <span>Cliente sem WhatsApp direto cadastrado</span>
            )}
          </div>

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <button
              type="button"
              onClick={handleCopy}
              className={`flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold border transition-all cursor-pointer ${
                copied
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white text-stone-800 border-stone-300 hover:bg-stone-50'
              }`}
            >
              {copied ? (
                <>
                  <Check className="w-4 h-4" />
                  <span>Mensagem Copiada!</span>
                </>
              ) : (
                <>
                  <Copy className="w-4 h-4" />
                  <span>Copiar Mensagem</span>
                </>
              )}
            </button>

            {sale.clienteWhatsapp && (
              <button
                type="button"
                onClick={handleOpenWhatsApp}
                className="flex-1 sm:flex-none flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-semibold bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-all cursor-pointer"
                title="Abrir conversa no WhatsApp com texto preenchido"
              >
                <Send className="w-4 h-4" />
                <span>Abrir no WhatsApp</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};
