export type PieceStatus = 
  | 'Disponível'
  | 'Reservada'
  | 'Vendida'
  | 'Devolvida'
  | 'Perdida ou avariada'
  | 'Inativa';

export type SilverType = 'Prata 925' | 'Prata 950' | 'Prata Envelhecida 925' | 'Prata Bali 925' | 'Prata com Ródio';

export interface PieceHistoryItem {
  id: string;
  data: string; // ISO date or DD/MM/AAAA HH:mm
  tipo: 
    | 'Cadastro'
    | 'Entrada'
    | 'Alteração de Preço'
    | 'Reserva'
    | 'Cancelamento de Reserva'
    | 'Venda'
    | 'Devolução'
    | 'Cancelamento de Venda'
    | 'Perda ou Avaria'
    | 'Edição';
  descricao: string;
  usuario: string;
  valorAnterior?: string | number;
  valorNovo?: string | number;
}

export interface Piece {
  id: string;
  codigoInterno: string; // e.g. "FMP-0012"
  nome: string;
  categoria: string;
  tipoPrata: SilverType;
  tamanho?: string; // e.g. "Aro 16", "45 cm", "18 cm"
  quantidade: number; // Quantidade de unidades da peça em estoque (substitui o peso em gramas)
  pesoGramas?: number; // informativo, opcional
  fotoPrincipal: string;
  fotosAdicionais?: string[];
  descricao: string;
  colecaoModelo?: string; // e.g. "Linha Aurora"
  custoAquisicao: number; // fixo em R$
  precoVenda: number; // fixo em R$
  localizacaoFisica?: string; // e.g. "Mostruário A - Bandeja 2"
  dataEntrada: string; // DD/MM/AAAA
  observacoes?: string;
  status: PieceStatus;
  historico: PieceHistoryItem[];
  modeloId?: string;
}

export interface Customer {
  id: string;
  nomeCompleto: string;
  cpf?: string;
  telefone: string;
  whatsapp?: string;
  usuarioInstagram?: string;
  cidade?: string;
  estado?: string;
  email?: string;
  endereco?: string;
  observacoes?: string;
  dataCadastro: string;
}

export type SalesChannel = 'Instagram' | 'WhatsApp' | 'Venda direta' | 'Outro';

export type PaymentMethod = 
  | 'Pix'
  | 'Dinheiro'
  | 'Cartão de débito'
  | 'Cartão de crédito'
  | 'Transferência bancária'
  | 'Outra forma personalizada';

export type SaleType = 'À vista' | 'Parcelada';

export type SaleStatus = 'Concluída' | 'Cancelada' | 'Devolvida Parcialmente' | 'Devolvida Totalmente';

export type InstallmentStatus = 'Pendente' | 'Paga' | 'Vencida' | 'Cancelada';

export interface Installment {
  id: string;
  vendaId: string;
  numeroParcela: number; // 1, 2, 3...
  totalParcelas: number;
  dataVencimento: string; // DD/MM/AAAA or YYYY-MM-DD
  valor: number;
  status: InstallmentStatus;
  dataPagamento?: string;
  valorPago?: number;
  formaPagamento?: PaymentMethod;
  observacoes?: string;
}

export interface SaleItem {
  pecaId: string;
  codigoInterno: string;
  nome: string;
  categoria: string;
  tamanho?: string;
  quantidade: number; // Quantidade comprada desta joia pelo cliente
  precoUnitario: number;
  custoUnitario: number;
  foto?: string;
  devolvida?: boolean;
  motivoDevolucao?: string;
  dataDevolucao?: string;
}

export interface Sale {
  id: string;
  numeroVenda: string; // e.g. "VND-2026-001"
  dataHora: string; // DD/MM/AAAA HH:mm
  clienteId?: string;
  clienteNome?: string;
  clienteWhatsapp?: string;
  canalVenda: SalesChannel;
  tipoVenda: SaleType;
  itens: SaleItem[];
  valorProdutos: number;
  desconto: number;
  valorFinal: number;
  formaPagamento: PaymentMethod;
  status: SaleStatus;
  observacoes?: string;
  usuarioResponsavel: string;
  // Para vendas à vista
  dataPagamento?: string;
  // Para vendas parceladas
  numeroParcelas?: number;
  valorEntrada?: number;
  intervaloDias?: number; // padrão 30 dias
  parcelas?: Installment[];
  // Cancelamento
  motivoCancelamento?: string;
  dataCancelamento?: string;
  usuarioCancelamento?: string;
}

export interface Reservation {
  id: string;
  pecaId: string;
  pecaCodigo: string;
  pecaNome: string;
  pecaFoto?: string;
  pecaPreco: number;
  clienteId: string;
  clienteNome: string;
  clienteWhatsapp: string;
  canalOrigem?: 'Instagram' | 'WhatsApp' | 'Presencial';
  dataHoraReserva: string; // DD/MM/AAAA HH:mm
  dataExpiracao?: string; // DD/MM/AAAA
  dataLimite?: string;
  observacao?: string;
  observacoes?: string;
  usuarioResponsavel: string;
  status: 'Ativa' | 'Concluída em Venda' | 'Concluída' | 'Cancelada' | 'Expirada';
}

export interface User {
  id: string;
  nome: string;
  email: string;
  usuario?: string;
  senha: string; // em app demonstrativo seguro local
  ativo: boolean;
  ultimoAcesso?: string;
  cargo: string;
}

export interface AuditLog {
  id: string;
  dataHora: string; // DD/MM/AAAA HH:mm:ss
  usuario: string;
  usuarioNome?: string;
  acao: 
    | 'Cadastro de peça'
    | 'Alteração de peça'
    | 'Alteração de preço'
    | 'Cadastro de cliente'
    | 'Criação de venda'
    | 'Cancelamento de venda'
    | 'Devolução de peça'
    | 'Reserva de peça'
    | 'Liberação de reserva'
    | 'Registro de pagamento'
    | 'Alteração de parcela'
    | 'Alteração de status'
    | 'Alteração de usuário'
    | 'Login'
    | 'Configuração alterada'
    | string;
  registroAfetado: string;
  descricao?: string;
  motivo?: string;
  valoresAnteriores?: string;
  valoresNovos?: string;
  observacao?: string;
}

export interface ReminderSettings {
  enabled: boolean;
  daysInAdvance: number; // e.g. 2 dias antes
  notifyOnDueDay: boolean; // no próprio dia do vencimento
  notifyOverdue: boolean; // parcelas já vencidas
  soundEnabled: boolean; // reproduzir toque discreto
  autoCheckIntervalMinutes: number; // intervalo de checagem automática (minutos)
}

export interface GoogleDriveSettings {
  enabled: boolean;
  folderId: string;
  folderUrl: string;
  autoUploadPhotos: boolean;
  fallbackToServer: boolean;
}

export interface StoreSettings {
  nomeLoja: string;
  cnpj?: string;
  telefoneWhatsapp: string;
  whatsapp?: string;
  instagram: string;
  cidadeEstado: string;
  mensagemPadraoAgradecimento: string;
  mensagemPadraoLembrete?: string;
  diasPadraoReserva?: number;
  chavePix: string;
  bancoPix: string;
  titularPix?: string;
  reminderSettings?: ReminderSettings;
  googleDriveSettings?: GoogleDriveSettings;
}

