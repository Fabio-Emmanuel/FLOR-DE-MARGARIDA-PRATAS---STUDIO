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
    ultimoAcesso: '21/10/2026 18:00',
    cargo: 'Administrador',
  },
  {
    id: 'usr_2',
    nome: 'Fernanda Rocha',
    email: 'gerencia@flordemargarida.com.br',
    senha: 'pratas123',
    ativo: true,
    ultimoAcesso: '21/10/2026 18:00',
    cargo: 'Administrador',
  },
];

// Base limpa de clientes (sem clientes fictícios)
export const INITIAL_CUSTOMERS: Customer[] = [];

// Base limpa de peças (apenas peças cadastradas manualmente pelo usuário)
export const INITIAL_PIECES: Piece[] = [];

export const INITIAL_SALES: Sale[] = [];
export const INITIAL_RESERVATIONS: Reservation[] = [];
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
  googleDriveSettings: {
    enabled: true,
    folderId: '1FoZ4NdcjJEQKmJBQ6GG0-i9fH2AO-ZfO',
    folderUrl: 'https://drive.google.com/drive/folders/1FoZ4NdcjJEQKmJBQ6GG0-i9fH2AO-ZfO?usp=drive_link',
    autoUploadPhotos: true,
    fallbackToServer: true,
  },
};

