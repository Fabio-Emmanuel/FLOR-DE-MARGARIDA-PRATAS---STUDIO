import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = 3000;
const isProd = process.env.NODE_ENV === 'production';

// Pasta de armazenamento persistente para o banco de dados
const DATA_DIR = path.resolve(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'database.json');
const BACKUP_FILE = path.join(DATA_DIR, 'database.backup.json');

// Usuários iniciais com permissões administrativas completas
const INITIAL_USERS = [
  {
    id: 'usr_1',
    nome: 'Camila Margarida',
    email: 'admin@flordemargarida.com.br',
    senha: 'pratas123',
    ativo: true,
    ultimoAcesso: '16/10/2026 18:00',
    cargo: 'Administrador',
  },
  {
    id: 'usr_2',
    nome: 'Fernanda Rocha',
    email: 'gerencia@flordemargarida.com.br',
    senha: 'pratas123',
    ativo: true,
    ultimoAcesso: '16/10/2026 19:30',
    cargo: 'Administrador',
  },
];

const INITIAL_CATEGORIES = [
  'Anéis',
  'Brincos',
  'Colares',
  'Pulseiras',
  'Pingentes',
  'Tornozeleiras',
  'Conjuntos',
  'Outros',
];

const INITIAL_STORE_SETTINGS = {
  nomeLoja: 'Flor de Margarida Pratas',
  cnpj: '48.912.345/0001-89',
  telefoneWhatsapp: '(11) 98765-4321',
  instagram: '@flordemargaridapratas',
  cidadeEstado: 'São Paulo - SP',
  mensagemPadraoAgradecimento:
    'Obrigada por escolher a Flor de Margarida Pratas! Suas joias foram embaladas com muito carinho e acompanham certificado de autenticidade da Prata 925.',
  chavePix: 'contato@flordemargaridapratas.com.br',
  bancoPix: 'Banco Inter / NuBank',
};

// Peças padrão do catálogo Flor de Margarida Pratas para sincronização imediata
const INITIAL_CATALOG_PIECES = [
  {
    id: 'fmp_cat_0001',
    codigoInterno: 'FMP-0001',
    nome: 'Anel Solitário Zircônia Cravejada',
    categoria: 'Anéis',
    tipoPrata: 'Prata 925',
    tamanho: 'Aro 16',
    quantidade: 4,
    fotoPrincipal: 'https://images.unsplash.com/photo-1605100804763-247f67b3557e?auto=format&fit=crop&w=600&q=80',
    descricao: 'Anel solitário clássico em prata 925 com pedra de zircônia central lapidação brilhante 6mm.',
    colecaoModelo: 'Linha Clássica Solitários',
    custoAquisicao: 45.0,
    precoVenda: 139.9,
    localizacaoFisica: 'Bandeja A - Mostruário 1',
    dataEntrada: '15/10/2026',
    status: 'Disponível',
    historico: [
      {
        id: 'hist_001',
        data: '15/10/2026 10:00',
        tipo: 'Cadastro',
        descricao: 'Cadastro inicial de estoque (4 unidades)',
        usuario: 'Fernanda Rocha',
      },
    ],
  },
  {
    id: 'fmp_cat_0002',
    codigoInterno: 'FMP-0002',
    nome: 'Brinco Argola Articulada Fio Redondo',
    categoria: 'Brincos',
    tipoPrata: 'Prata 925',
    tamanho: 'Tamanho Único (18mm)',
    quantidade: 6,
    fotoPrincipal: 'https://images.unsplash.com/photo-1630019852942-f89202989a59?auto=format&fit=crop&w=600&q=80',
    descricao: 'Brinco de argola articulada com fecho click seguro, acabamento polido espelhado.',
    colecaoModelo: 'Básicos Essenciais',
    custoAquisicao: 32.0,
    precoVenda: 89.9,
    localizacaoFisica: 'Gaveta 2 - Argolas',
    dataEntrada: '15/10/2026',
    status: 'Disponível',
    historico: [
      {
        id: 'hist_002',
        data: '15/10/2026 10:15',
        tipo: 'Cadastro',
        descricao: 'Cadastro inicial de estoque (6 unidades)',
        usuario: 'Fernanda Rocha',
      },
    ],
  },
  {
    id: 'fmp_cat_0003',
    codigoInterno: 'FMP-0003',
    nome: 'Colar Veneziana com Ponto de Luz',
    categoria: 'Colares',
    tipoPrata: 'Prata 925',
    tamanho: '45 cm',
    quantidade: 5,
    fotoPrincipal: 'https://images.unsplash.com/photo-1599643478518-a784e5dc4c8f?auto=format&fit=crop&w=600&q=80',
    descricao: 'Corrente veneziana fina 45cm com pingente ponto de luz zircônia cristal 5mm em prata de lei 925.',
    colecaoModelo: 'Brilho Eterno',
    custoAquisicao: 38.0,
    precoVenda: 119.0,
    localizacaoFisica: 'Expositor Central 1',
    dataEntrada: '15/10/2026',
    status: 'Disponível',
    historico: [
      {
        id: 'hist_003',
        data: '15/10/2026 10:30',
        tipo: 'Cadastro',
        descricao: 'Cadastro inicial de estoque (5 unidades)',
        usuario: 'Fernanda Rocha',
      },
    ],
  },
  {
    id: 'fmp_cat_0004',
    codigoInterno: 'FMP-0004',
    nome: 'Pulseira Riviera Cravejada',
    categoria: 'Pulseiras',
    tipoPrata: 'Prata com Ródio',
    tamanho: '18 cm',
    quantidade: 3,
    fotoPrincipal: 'https://images.unsplash.com/photo-1611591475883-8a3bc32b35bc?auto=format&fit=crop&w=600&q=80',
    descricao: 'Pulseira riviera com zircônias lapidação brilhante 2mm e fecho de segurança joalheria com trava dupla.',
    colecaoModelo: 'Linha Luxo Noite',
    custoAquisicao: 90.0,
    precoVenda: 279.0,
    localizacaoFisica: 'Cofre Vitrine Principal',
    dataEntrada: '15/10/2026',
    status: 'Disponível',
    historico: [
      {
        id: 'hist_004',
        data: '15/10/2026 10:45',
        tipo: 'Cadastro',
        descricao: 'Cadastro inicial de estoque (3 unidades)',
        usuario: 'Fernanda Rocha',
      },
    ],
  },
  {
    id: 'fmp_cat_0005',
    codigoInterno: 'FMP-0005',
    nome: 'Pingente Flor de Margarida Delicada',
    categoria: 'Pingentes',
    tipoPrata: 'Prata 925',
    tamanho: 'Tamanho Único',
    quantidade: 8,
    fotoPrincipal: 'https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=600&q=80',
    descricao: 'Pingente ícone da marca Flor de Margarida com pétalas detalhadas em relevo e prata 925 polida.',
    colecaoModelo: 'Coleção Assinatura Flor de Margarida',
    custoAquisicao: 24.0,
    precoVenda: 75.0,
    localizacaoFisica: 'Bandeja B - Pingentes',
    dataEntrada: '15/10/2026',
    status: 'Disponível',
    historico: [
      {
        id: 'hist_005',
        data: '15/10/2026 11:00',
        tipo: 'Cadastro',
        descricao: 'Cadastro inicial de estoque (8 unidades)',
        usuario: 'Fernanda Rocha',
      },
    ],
  },
  {
    id: 'fmp_cat_0006',
    codigoInterno: 'FMP-0006',
    nome: 'Tornozeleira Bolinhas Lisas e Regulador',
    categoria: 'Tornozeleiras',
    tipoPrata: 'Prata 925',
    tamanho: '24 cm (+ 3cm extensor)',
    quantidade: 5,
    fotoPrincipal: 'https://images.unsplash.com/photo-1515562141207-7a88fb7ce338?auto=format&fit=crop&w=600&q=80',
    descricao: 'Tornozeleira delicada com mini esferas polidas e corrente extensora para ajuste perfeito.',
    colecaoModelo: 'Verão e Praia',
    custoAquisicao: 28.0,
    precoVenda: 85.0,
    localizacaoFisica: 'Bandeja C - Tornozeleiras',
    dataEntrada: '15/10/2026',
    status: 'Disponível',
    historico: [
      {
        id: 'hist_006',
        data: '15/10/2026 11:15',
        tipo: 'Cadastro',
        descricao: 'Cadastro inicial de estoque (5 unidades)',
        usuario: 'Fernanda Rocha',
      },
    ],
  },
  {
    id: 'fmp_cat_0007',
    codigoInterno: 'FMP-0007',
    nome: 'Conjunto Gotas Zircônia Cristal (Colar + Brincos)',
    categoria: 'Conjuntos',
    tipoPrata: 'Prata 925',
    tamanho: 'Tamanho Único',
    quantidade: 3,
    fotoPrincipal: 'https://images.unsplash.com/photo-1506630448388-4e683c67ddb0?auto=format&fit=crop&w=600&q=80',
    descricao: 'Conjunto completo composto por gargantilha veneziana com pingente gota e par de brincos gota correspondentes.',
    colecaoModelo: 'Presentes Especiais',
    custoAquisicao: 68.0,
    precoVenda: 219.0,
    localizacaoFisica: 'Estojo Especial Vitrine',
    dataEntrada: '15/10/2026',
    status: 'Disponível',
    historico: [
      {
        id: 'hist_007',
        data: '15/10/2026 11:30',
        tipo: 'Cadastro',
        descricao: 'Cadastro inicial de estoque (3 unidades)',
        usuario: 'Fernanda Rocha',
      },
    ],
  },
  {
    id: 'fmp_cat_0008',
    codigoInterno: 'FMP-0008',
    nome: 'Anel Bali Boho Trabalho Envelhecido',
    categoria: 'Anéis',
    tipoPrata: 'Prata Bali 925',
    tamanho: 'Aro 18',
    quantidade: 4,
    fotoPrincipal: 'https://images.unsplash.com/photo-1603561591411-07134e71a2a9?auto=format&fit=crop&w=600&q=80',
    descricao: 'Anel em estilo artesanal balinês com arabescos vazados e oxidação controlada que realça o relevo.',
    colecaoModelo: 'Boho Chic Bali',
    custoAquisicao: 55.0,
    precoVenda: 159.0,
    localizacaoFisica: 'Bandeja A - Mostruário 2',
    dataEntrada: '15/10/2026',
    status: 'Disponível',
    historico: [
      {
        id: 'hist_008',
        data: '15/10/2026 11:45',
        tipo: 'Cadastro',
        descricao: 'Cadastro inicial de estoque (4 unidades)',
        usuario: 'Fernanda Rocha',
      },
    ],
  },
];

// Helper para garantir diretório e carregar o banco
function initDatabase() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }

  if (!fs.existsSync(DB_FILE)) {
    const initialData = {
      version: 2,
      lastModified: new Date().toISOString(),
      lastModifiedBy: 'Sistema Flor de Margarida',
      pieces: INITIAL_CATALOG_PIECES,
      categories: INITIAL_CATEGORIES,
      customers: [],
      sales: [],
      reservations: [],
      users: INITIAL_USERS,
      auditLogs: [
        {
          id: 'log_seed_001',
          dataHora: '15/10/2026 10:00:00',
          usuario: 'Sistema Flor de Margarida',
          acao: 'Sincronização em Nuvem',
          registroAfetado: 'Estoque Central',
          observacao: 'Banco de dados centralizado inicializado e replicado para todos os administradores.',
        },
      ],
      storeSettings: INITIAL_STORE_SETTINGS,
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2), 'utf-8');
    return initialData;
  }

  try {
    const raw = fs.readFileSync(DB_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    
    // Se o banco existente estiver sem peças e nenhuma exclusão foi feita, garante catálogo inicial
    const hasDeletions = Array.isArray(parsed.deletedPieceIds) && parsed.deletedPieceIds.length > 0;
    if ((!parsed.pieces || parsed.pieces.length === 0) && !hasDeletions) {
      parsed.pieces = INITIAL_CATALOG_PIECES;
      parsed.lastModified = new Date().toISOString();
      fs.writeFileSync(DB_FILE, JSON.stringify(parsed, null, 2), 'utf-8');
    }
    
    // Garante array de peças excluídas
    parsed.deletedPieceIds = Array.isArray(parsed.deletedPieceIds) ? parsed.deletedPieceIds : [];
    if (parsed.deletedPieceIds.length > 0 && Array.isArray(parsed.pieces)) {
      const deletedSet = new Set(parsed.deletedPieceIds);
      parsed.pieces = parsed.pieces.filter((p: any) => !deletedSet.has(p.id) && !deletedSet.has(p.codigoInterno));
    }
    
    // Garante que ambos administradores existam
    if (!parsed.users || parsed.users.length < 2) {
      parsed.users = INITIAL_USERS;
      fs.writeFileSync(DB_FILE, JSON.stringify(parsed, null, 2), 'utf-8');
    }

    return parsed;
  } catch (err) {
    console.error('Erro ao ler DB_FILE, restaurando:', err);
    const initialData = {
      version: 2,
      lastModified: new Date().toISOString(),
      lastModifiedBy: 'Sistema Flor de Margarida (Recuperação)',
      deletedPieceIds: [],
      pieces: INITIAL_CATALOG_PIECES,
      categories: INITIAL_CATEGORIES,
      customers: [],
      sales: [],
      reservations: [],
      users: INITIAL_USERS,
      auditLogs: [],
      storeSettings: INITIAL_STORE_SETTINGS,
    };
    fs.writeFileSync(DB_FILE, JSON.stringify(initialData, null, 2), 'utf-8');
    return initialData;
  }
}

// Salvar no disco de forma segura com cópia de segurança
function saveDatabase(data: any): boolean {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    const jsonStr = JSON.stringify(data, null, 2);

    // Se arquivo atual existir, cria backup antes de sobrescrever
    if (fs.existsSync(DB_FILE)) {
      try {
        fs.copyFileSync(DB_FILE, BACKUP_FILE);
      } catch {
        // Backup opcional
      }
    }

    fs.writeFileSync(DB_FILE, jsonStr, 'utf-8');
    return true;
  } catch (err) {
    console.error('Erro ao salvar DB_FILE:', err);
    return false;
  }
}

async function startServer() {
  const app = express();

  // Inicializa banco
  let database = initDatabase();

  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // Headers de segurança e no-cache para dados da API
  app.use('/api', (_req, res, next) => {
    res.setHeader('Cache-Control', 'no-cache, no-store, must-revalidate');
    res.setHeader('Pragma', 'no-cache');
    res.setHeader('Expires', '0');
    next();
  });

  // Health check
  app.get('/api/health', (_req, res) => {
    res.json({
      status: 'ok',
      timestamp: new Date().toISOString(),
      piecesCount: database.pieces ? database.pieces.length : 0,
      usersCount: database.users ? database.users.length : 0,
      lastModified: database.lastModified,
    });
  });

  // Obter banco completo centralizado
  app.get('/api/database', (_req, res) => {
    // Re-lê para ter certeza de consistência
    database = initDatabase();
    res.json({
      success: true,
      database,
    });
  });

  // Excluir peça permanentemente do estoque e replicar remoção no banco central
  app.delete('/api/pieces/:id', (req, res) => {
    try {
      const { id } = req.params;
      const { codigoInterno, deletedBy } = req.body || {};

      database = initDatabase();
      if (!Array.isArray(database.deletedPieceIds)) {
        database.deletedPieceIds = [];
      }

      // Adiciona identificadores à lista de exclusões
      if (id && !database.deletedPieceIds.includes(id)) {
        database.deletedPieceIds.push(id);
      }
      if (codigoInterno && !database.deletedPieceIds.includes(codigoInterno)) {
        database.deletedPieceIds.push(codigoInterno);
      }

      const beforeLen = (database.pieces || []).length;
      database.pieces = (database.pieces || []).filter(
        (p: any) => p.id !== id && p.codigoInterno !== id && (!codigoInterno || p.codigoInterno !== codigoInterno)
      );

      // Cancela ou remove reservas associadas à peça excluída
      if (Array.isArray(database.reservations)) {
        database.reservations = database.reservations.filter(
          (r: any) => r.pecaId !== id && (!codigoInterno || r.codigoInterno !== codigoInterno)
        );
      }

      database.lastModified = new Date().toISOString();
      database.lastModifiedBy = deletedBy || 'Administrador';
      database.version = (database.version || 2) + 1;

      saveDatabase(database);

      res.json({
        success: true,
        message: 'Peça excluída com sucesso do estoque central.',
        piecesCount: database.pieces.length,
        deletedCount: beforeLen - database.pieces.length,
        lastModified: database.lastModified,
        version: database.version,
        deletedPieceIds: database.deletedPieceIds,
        database,
      });
    } catch (err: any) {
      console.error('Erro em DELETE /api/pieces/:id:', err);
      res.status(500).json({ success: false, message: err.message || 'Erro ao excluir peça no servidor.' });
    }
  });

  // Salvar alterações completas no banco central
  app.post('/api/database/save', (req, res) => {
    try {
      const {
        pieces,
        categories,
        customers,
        sales,
        reservations,
        users,
        auditLogs,
        storeSettings,
        modifiedBy,
        deletedPieceIds,
      } = req.body;

      database = initDatabase();

      if (!Array.isArray(database.deletedPieceIds)) {
        database.deletedPieceIds = [];
      }
      if (Array.isArray(deletedPieceIds)) {
        for (const did of deletedPieceIds) {
          if (did && !database.deletedPieceIds.includes(did)) {
            database.deletedPieceIds.push(did);
          }
        }
      }

      const deletedSet = new Set(database.deletedPieceIds);
      const cleanPieces = Array.isArray(pieces)
        ? pieces.filter((p: any) => !deletedSet.has(p.id) && !deletedSet.has(p.codigoInterno))
        : (database.pieces || []).filter((p: any) => !deletedSet.has(p.id) && !deletedSet.has(p.codigoInterno));

      database = {
        ...database,
        pieces: cleanPieces,
        categories: Array.isArray(categories) ? categories : database.categories,
        customers: Array.isArray(customers) ? customers : database.customers,
        sales: Array.isArray(sales) ? sales : database.sales,
        reservations: Array.isArray(reservations) ? reservations : database.reservations,
        users: Array.isArray(users) ? users : database.users,
        auditLogs: Array.isArray(auditLogs) ? auditLogs : database.auditLogs,
        storeSettings: storeSettings || database.storeSettings,
        deletedPieceIds: database.deletedPieceIds,
        lastModified: new Date().toISOString(),
        lastModifiedBy: modifiedBy || 'Administrador',
        version: (database.version || 2) + 1,
      };

      const saved = saveDatabase(database);
      if (!saved) {
        return res.status(500).json({ success: false, message: 'Falha ao gravar no disco.' });
      }

      res.json({
        success: true,
        message: 'Banco central atualizado com sucesso!',
        lastModified: database.lastModified,
        piecesCount: database.pieces.length,
        version: database.version,
        deletedPieceIds: database.deletedPieceIds,
      });
    } catch (err: any) {
      console.error('Erro em /api/database/save:', err);
      res.status(500).json({ success: false, message: err.message || 'Erro interno ao salvar.' });
    }
  });

  // Sincronização inteligente bidirecional:
  // Se o cliente (gerente ou administrador) tinha peças salvas localmente no navegador,
  // mescla com o banco central no servidor e replica para todos!
  app.post('/api/database/sync', (req, res) => {
    try {
      const {
        clientPieces = [],
        clientCustomers = [],
        clientSales = [],
        clientReservations = [],
        clientCategories = [],
        clientAuditLogs = [],
        clientStoreSettings,
        modifiedBy = 'Gerente',
        deletedPieceIds = [],
      } = req.body;

      database = initDatabase();

      if (!Array.isArray(database.deletedPieceIds)) {
        database.deletedPieceIds = [];
      }
      if (Array.isArray(deletedPieceIds)) {
        for (const did of deletedPieceIds) {
          if (did && !database.deletedPieceIds.includes(did)) {
            database.deletedPieceIds.push(did);
          }
        }
      }

      const deletedSet = new Set(database.deletedPieceIds);
      let hasChanges = false;

      // Limpa qualquer peça que esteja no conjunto de exclusões
      const initialServerPieces = database.pieces || [];
      const currentPieces = initialServerPieces.filter(
        (sp: any) => !deletedSet.has(sp.id) && !deletedSet.has(sp.codigoInterno)
      );
      if (currentPieces.length !== initialServerPieces.length) {
        hasChanges = true;
      }

      // Mescla peças locais do cliente que não existiam no servidor e NÃO foram excluídas
      if (Array.isArray(clientPieces) && clientPieces.length > 0) {
        for (const cp of clientPieces) {
          if (!cp) continue;
          if (deletedSet.has(cp.id) || (cp.codigoInterno && deletedSet.has(cp.codigoInterno))) {
            continue; // Peça excluída, não restaurar!
          }
          const exists = currentPieces.some(
            (sp: any) => sp.id === cp.id || (sp.codigoInterno && sp.codigoInterno === cp.codigoInterno)
          );

          if (!exists) {
            currentPieces.push(cp);
            hasChanges = true;
          } else {
            // Se já existe, atualiza caso o cliente tenha versão mais recente ou modificada
            const idx = currentPieces.findIndex(
              (sp: any) => sp.id === cp.id || (sp.codigoInterno && sp.codigoInterno === cp.codigoInterno)
            );
            if (idx >= 0) {
              const sp = currentPieces[idx];
              // Se quantidade ou preço foram alterados
              if (
                sp.quantidade !== cp.quantidade ||
                sp.precoVenda !== cp.precoVenda ||
                sp.status !== cp.status
              ) {
                currentPieces[idx] = { ...sp, ...cp };
                hasChanges = true;
              }
            }
          }
        }
      }

      // Mescla clientes
      const currentCustomers = [...(database.customers || [])];
      if (Array.isArray(clientCustomers) && clientCustomers.length > 0) {
        for (const cc of clientCustomers) {
          if (!cc) continue;
          const exists = currentCustomers.some(
            (sc) => sc.id === cc.id || (sc.telefone && sc.telefone === cc.telefone)
          );
          if (!exists) {
            currentCustomers.push(cc);
            hasChanges = true;
          }
        }
      }

      // Mescla vendas
      const currentSales = [...(database.sales || [])];
      if (Array.isArray(clientSales) && clientSales.length > 0) {
        for (const cs of clientSales) {
          if (!cs) continue;
          const exists = currentSales.some(
            (ss) => ss.id === cs.id || (ss.numeroVenda && ss.numeroVenda === cs.numeroVenda)
          );
          if (!exists) {
            currentSales.push(cs);
            hasChanges = true;
          }
        }
      }

      // Mescla categorias
      const currentCategories = Array.from(
        new Set([...(database.categories || INITIAL_CATEGORIES), ...(clientCategories || [])])
      );
      if (currentCategories.length !== (database.categories || []).length) {
        hasChanges = true;
      }

      // Logs de auditoria
      const currentLogs = [...(database.auditLogs || [])];
      if (Array.isArray(clientAuditLogs) && clientAuditLogs.length > 0) {
        for (const log of clientAuditLogs) {
          if (!log) continue;
          if (!currentLogs.some((l) => l.id === log.id)) {
            currentLogs.unshift(log);
            hasChanges = true;
          }
        }
      }

      // Se houve mesclagem ou inclusão, salva no arquivo
      if (hasChanges) {
        database = {
          ...database,
          pieces: currentPieces,
          customers: currentCustomers,
          sales: currentSales,
          categories: currentCategories,
          auditLogs: currentLogs.slice(0, 100), // manter últimos 100 logs
          storeSettings: clientStoreSettings || database.storeSettings,
          deletedPieceIds: database.deletedPieceIds,
          lastModified: new Date().toISOString(),
          lastModifiedBy: modifiedBy,
          version: (database.version || 2) + 1,
        };
        saveDatabase(database);
      }

      res.json({
        success: true,
        message: hasChanges
          ? 'Novas joias e cadastros replicados para todos os administradores!'
          : 'Banco de dados sincronizado e atualizado.',
        database,
        hasChanges,
        lastModified: database.lastModified,
      });
    } catch (err: any) {
      console.error('Erro em /api/database/sync:', err);
      res.status(500).json({ success: false, message: err.message || 'Erro ao sincronizar.' });
    }
  });

  // Reset / Forçar restauração do catálogo
  app.post('/api/database/reset-catalog', (req, res) => {
    try {
      database = {
        ...database,
        pieces: INITIAL_CATALOG_PIECES,
        lastModified: new Date().toISOString(),
        lastModifiedBy: req.body.modifiedBy || 'Administrador',
        version: (database.version || 2) + 1,
      };
      saveDatabase(database);
      res.json({
        success: true,
        message: 'Catálogo de joias restaurado e sincronizado para todos os administradores.',
        database,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // Informações do app
  app.get('/api/app-info', (_req, res) => {
    res.json({
      name: 'Flor de Margarida Pratas',
      version: '2.5.0',
      lastModified: database.lastModified,
      lastModifiedBy: database.lastModifiedBy,
      piecesCount: (database.pieces || []).length,
      users: (database.users || []).map((u: any) => ({
        id: u.id,
        nome: u.nome,
        email: u.email,
        cargo: u.cargo,
        ultimoAcesso: u.ultimoAcesso,
      })),
    });
  });

  // Configuração Vite em dev ou estático em produção
  if (!isProd) {
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);

    // Fallback para SPA no modo desenvolvimento
    app.use('*', async (req, res, next) => {
      if (req.originalUrl.startsWith('/api')) {
        return next();
      }
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        let template = fs.readFileSync(indexPath, 'utf-8');
        template = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (e: any) {
        vite.ssrFixStacktrace(e);
        next(e);
      }
    });
  } else {
    // Serve build estático gerado por `npm run build`
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`[Flor de Margarida] Servidor central em execução na porta ${PORT}`);
    console.log(`[Flor de Margarida] Banco de dados inicializado em ${DB_FILE}`);
  });

  server.on('error', (err: any) => {
    if (err.code === 'EADDRINUSE') {
      console.warn(`[Flor de Margarida] Porta ${PORT} ocupada temporariamente. Tentando novamente em 1 segundo...`);
      setTimeout(() => {
        try {
          server.close();
        } catch {}
        server.listen(PORT, '0.0.0.0');
      }, 1000);
    } else {
      console.error('[Flor de Margarida] Erro no servidor:', err);
      process.exit(1);
    }
  });

  const shutdown = () => {
    console.log('[Flor de Margarida] Encerrando servidor graciosamente...');
    try {
      server.close(() => {
        process.exit(0);
      });
    } catch {
      process.exit(0);
    }
    setTimeout(() => process.exit(0), 1000);
  };

  process.on('SIGTERM', shutdown);
  process.on('SIGINT', shutdown);
}

startServer().catch((err) => {
  console.error('Falha crítica ao iniciar servidor:', err);
  process.exit(1);
});
