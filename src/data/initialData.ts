import {
  Piece,
  Customer,
  Sale,
  Reservation,
  User,
  AuditLog,
  StoreSettings,
} from '../types';

export const INITIAL_CATEGORIES: string[] = [
  'Anéis',
  'Brincos',
  'Colares',
  'Pulseiras',
  'Pingentes',
  'Tornozeleiras',
  'Conjuntos',
  'Outros',
];

export const INITIAL_USERS: User[] = [
  {
    id: 'usr_1',
    nome: 'Camila Margarida',
    email: 'admin@flordemargarida.com.br',
    senha: 'pratas123',
    ativo: true,
    ultimoAcesso: '19/09/2026 14:20',
    cargo: 'Administrador',
  },
  {
    id: 'usr_2',
    nome: 'Fernanda Rocha',
    email: 'gerencia@flordemargarida.com.br',
    senha: 'pratas123',
    ativo: true,
    ultimoAcesso: '18/09/2026 18:45',
    cargo: 'Administrador',
  },
];

// Histórico inicial de clientes limpo
export const INITIAL_CUSTOMERS: Customer[] = [];

// Imagens reais em alta resolução de joias em prata 925 (referência)
export const JEWELRY_IMAGES = {
  anelSolitario: 'https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=600&q=80',
  brincoArgola: 'https://images.unsplash.com/photo-1630019852942-f89202989a59?auto=format&fit=crop&w=600&q=80',
  colarPontoLuz: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=600&q=80',
  pulseiraRiviera: 'https://images.unsplash.com/photo-1611591475883-8a3bc32b35bc?auto=format&fit=crop&w=600&q=80',
  pingenteFlor: 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=600&q=80',
  tornozeleira: 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=600&q=80',
  conjuntoGota: 'https://images.unsplash.com/photo-1506630448388-4e683c67ddb0?auto=format&fit=crop&w=600&q=80',
  anelBali: 'https://images.unsplash.com/photo-1603561591411-07134e71a2a9?auto=format&fit=crop&w=600&q=80',
  colarCoracao: 'https://images.unsplash.com/photo-1599643477877-530eb83abc8e?auto=format&fit=crop&w=600&q=80',
  brincoCascata: 'https://images.unsplash.com/photo-1535632787350-4e68ef0ac584?auto=format&fit=crop&w=600&q=80',
};

import { SEED_PIECES } from './seedCatalog';

// Catálogo inicial de produtos (peças) em prata 925
export const INITIAL_PIECES: Piece[] = SEED_PIECES;

// Histórico inicial de vendas realizadas limpo
export const INITIAL_SALES: Sale[] = [];

// Histórico inicial de reservas limpo
export const INITIAL_RESERVATIONS: Reservation[] = [];

// Histórico inicial de auditoria limpo
export const INITIAL_AUDIT_LOGS: AuditLog[] = [];

export const INITIAL_STORE_SETTINGS: StoreSettings = {
  nomeLoja: 'Flor de Margarida Pratas',
  cnpj: '48.912.345/0001-89',
  telefoneWhatsapp: '(11) 98765-4321',
  instagram: '@flordemargaridapratas',
  cidadeEstado: 'São Paulo - SP',
  mensagemPadraoAgradecimento: 'Obrigada por escolher a Flor de Margarida Pratas! Suas joias foram embaladas com muito carinho e acompanham certificado de autenticidade da Prata 925.',
  chavePix: 'contato@flordemargaridapratas.com.br',
  bancoPix: 'Banco Inter / NuBank',
};
