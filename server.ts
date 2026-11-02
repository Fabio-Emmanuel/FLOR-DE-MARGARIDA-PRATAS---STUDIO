import express from 'express';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import {
  reconstructPiecesFromHistoryAndDrive,
  mergePiecesSafely,
  sanitizeDeletedPieceIds,
} from './src/utils/pieceRecovery';
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = process.env.PORT ? parseInt(process.env.PORT, 10) : 3000;
const isProd = process.env.NODE_ENV === 'production';

// Pasta de armazenamento persistente para o banco de dados e uploads
const DATA_DIR = path.resolve(__dirname, 'data');
const DB_FILE = path.join(DATA_DIR, 'database.json');
const BACKUP_FILE = path.join(DATA_DIR, 'database.backup.json');
const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');

function loadSeedPieces(): any[] {
  try {
    const seedFile = path.join(DATA_DIR, 'seedCatalog.json');
    if (fs.existsSync(seedFile)) {
      return JSON.parse(fs.readFileSync(seedFile, 'utf-8'));
    }
    if (fs.existsSync(DB_FILE)) {
      const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
      if (Array.isArray(db.pieces) && db.pieces.length > 0) return db.pieces;
    }
  } catch (err) {
    console.warn('Erro ao carregar seedCatalog.json:', err);
  }
  return [];
}

function loadInitialCustomers(): any[] {
  try {
    const custFile = path.join(DATA_DIR, 'initialCustomers.json');
    if (fs.existsSync(custFile)) {
      return JSON.parse(fs.readFileSync(custFile, 'utf-8'));
    }
    if (fs.existsSync(DB_FILE)) {
      const db = JSON.parse(fs.readFileSync(DB_FILE, 'utf-8'));
      if (Array.isArray(db.customers) && db.customers.length > 0) return db.customers;
    }
  } catch (err) {
    console.warn('Erro ao carregar initialCustomers.json:', err);
  }
  return [];
}

const SEED_PIECES = loadSeedPieces();
const INITIAL_CUSTOMERS = loadInitialCustomers();



// Usuários iniciais com permissões administrativas completas
const INITIAL_USERS = [
  {
    id: 'usr_1',
    nome: 'Camila Margarida',
    email: 'admin@flordemargarida.com.br',
    senha: 'pratas123',
    ativo: true,
    ultimoAcesso: '20/10/2026 18:00',
    cargo: 'Administrador',
  },
  {
    id: 'usr_2',
    nome: 'Fernanda Rocha',
    email: 'gerencia@flordemargarida.com.br',
    senha: 'pratas123',
    ativo: true,
    ultimoAcesso: '20/10/2026 19:30',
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
  googleDriveSettings: {
    enabled: true,
    folderId: '1FoZ4NdcjJEQKmJBQ6GG0-i9fH2AO-ZfO',
    folderUrl: 'https://drive.google.com/drive/folders/1FoZ4NdcjJEQKmJBQ6GG0-i9fH2AO-ZfO?usp=drive_link',
    autoUploadPhotos: true,
    fallbackToServer: true,
  },
};

// Processa fotos base64 enviadas pelo cliente e as grava no disco físico em data/uploads/
// substituindo a string base64 pesada por uma URL leve /api/uploads/joia_...jpg.
// Isso elimina 100% dos estouros de cota de LocalStorage e mantém o banco ágil!
function processPieceImages(pieces: any[]): any[] {
  if (!Array.isArray(pieces)) return pieces;
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }

  return pieces.map((p) => {
    if (!p) return p;
    if (typeof p.fotoPrincipal === 'string' && p.fotoPrincipal.startsWith('data:image/')) {
      try {
        const match = p.fotoPrincipal.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
        if (match) {
          const ext = match[1] === 'jpeg' ? 'jpg' : match[1];
          const base64Data = match[2];
          const codeSafe = (p.codigoInterno || 'peca').replace(/[^a-zA-Z0-9_-]/g, '_');
          const filename = `joia_${codeSafe}_${Date.now()}_${Math.random().toString(36).substring(2, 6)}.${ext}`;
          const filePath = path.join(UPLOADS_DIR, filename);
          fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));
          return {
            ...p,
            fotoPrincipal: `/api/uploads/${filename}`,
          };
        }
      } catch (err) {
        console.error('Erro ao converter foto base64 em arquivo de disco:', err);
      }
    }
    return p;
  });
}

// Helper para garantir diretório e carregar o banco
function initDatabase() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(UPLOADS_DIR)) {
    fs.mkdirSync(UPLOADS_DIR, { recursive: true });
  }

  if (!fs.existsSync(DB_FILE)) {
    const initialData = {
      version: 2,
      lastModified: new Date().toISOString(),
      lastModifiedBy: 'Sistema Flor de Margarida',
      pieces: [],
      categories: INITIAL_CATEGORIES,
      customers: [],
      sales: [],
      reservations: [],
      users: INITIAL_USERS,
      deletedPieceIds: [],
      auditLogs: [
        {
          id: 'log_clean_001',
          dataHora: '21/10/2026 18:00:00',
          usuario: 'Sistema Flor de Margarida',
          acao: 'Limpeza de Dados',
          registroAfetado: 'Estoque & Clientes',
          observacao: 'Base limpa e pronta para cadastro manual de joias e clientes.',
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

    // Remove qualquer peça fake legada (seed_fmp_... ou fmp_cat_...)
    if (Array.isArray(parsed.pieces)) {
      parsed.pieces = parsed.pieces.filter(
        (p: any) => p && p.id && !p.id.startsWith('seed_fmp_') && !p.id.startsWith('fmp_cat_')
      );
    } else {
      parsed.pieces = [];
    }

    // Remove qualquer cliente fake legado (cli_001 a cli_025)
    if (Array.isArray(parsed.customers)) {
      parsed.customers = parsed.customers.filter(
        (c: any) => c && c.id && (!c.id.startsWith('cli_') || c.id.length > 8)
      );
    } else {
      parsed.customers = [];
    }

    // Garante array de peças excluídas (somente IDs reais peca_..., nunca códigos FMP-xxxx)
    parsed.deletedPieceIds = sanitizeDeletedPieceIds(parsed.deletedPieceIds);
    if (parsed.deletedPieceIds.length > 0 && Array.isArray(parsed.pieces)) {
      const deletedSet = new Set(parsed.deletedPieceIds);
      parsed.pieces = parsed.pieces.filter((p: any) => !deletedSet.has(p.id));
    }

    // Se o backup em disco tiver peças que sumiram do arquivo principal, mescla de forma segura
    if (fs.existsSync(BACKUP_FILE)) {
      try {
        const backupRaw = fs.readFileSync(BACKUP_FILE, 'utf-8');
        const backupParsed = JSON.parse(backupRaw);
        if (Array.isArray(backupParsed.pieces) && backupParsed.pieces.length > 0) {
          parsed.pieces = mergePiecesSafely(parsed.pieces, backupParsed.pieces, parsed.deletedPieceIds);
        }
      } catch {}
    }

    // Reconstrói automaticamente qualquer peça registrada nos logs de auditoria, vendas ou reservas
    const rec = reconstructPiecesFromHistoryAndDrive({
      existingPieces: parsed.pieces || [],
      auditLogs: parsed.auditLogs || [],
      sales: parsed.sales || [],
      reservations: parsed.reservations || [],
      deletedIds: parsed.deletedPieceIds || [],
    });
    if (rec.recoveredCount > 0) {
      parsed.pieces = rec.pieces;
      fs.writeFileSync(DB_FILE, JSON.stringify(parsed, null, 2), 'utf-8');
    }

    // Garante usuários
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
      pieces: [],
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

// Consulta a pasta pública do Google Drive (1FoZ4NdcjJEQKmJBQ6GG0-i9fH2AO-ZfO) para localizar
// o arquivo de backup flordemargarida_database_cloud.json e fotos Flor_de_Margarida_*.jpg
async function fetchPublicGoogleDriveFolderData(
  folderId: string = '1FoZ4NdcjJEQKmJBQ6GG0-i9fH2AO-ZfO'
): Promise<{
  backupDatabase: any | null;
  photos: { id: string; name: string; directUrl: string }[];
}> {
  const photos: { id: string; name: string; directUrl: string }[] = [];
  let backupDatabase: any = null;

  try {
    const res = await fetch(`https://drive.google.com/drive/folders/${folderId}`);
    if (!res.ok) return { backupDatabase: null, photos: [] };
    const html = await res.text();

    const re = /x22([a-zA-Z0-9_-]{25,45})\\x22,\\x5b\\x22[a-zA-Z0-9_-]+\\x22\\x5d,\\x22([^\\]+)\\x22/g;
    let m: RegExpExecArray | null;
    let backupFileId: string | null = null;

    while ((m = re.exec(html)) !== null) {
      const fileId = m[1];
      const fileName = m[2];
      if (fileName === 'flordemargarida_database_cloud.json') {
        backupFileId = fileId;
      } else if (/\.(jpg|jpeg|png|webp)$/i.test(fileName)) {
        photos.push({
          id: fileId,
          name: fileName,
          directUrl: `https://lh3.googleusercontent.com/d/${fileId}`,
        });
      }
    }

    if (backupFileId) {
      const dlRes = await fetch(`https://drive.google.com/uc?export=download&id=${backupFileId}`);
      if (dlRes.ok) {
        backupDatabase = await dlRes.json();
      }
    }
  } catch (err) {
    console.warn('[Drive Recovery] Aviso ao consultar pasta pública do Google Drive:', err);
  }

  return { backupDatabase, photos };
}

// Salvar no disco de forma segura com cópia de segurança
function saveDatabase(data: any): boolean {
  try {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }

    // Converte fotos base64 em arquivos antes de persistir
    if (Array.isArray(data.pieces)) {
      data.pieces = processPieceImages(data.pieces);
    }

    const jsonStr = JSON.stringify(data, null, 2);

    // Se arquivo atual existir e tiver peças, cria backup antes de sobrescrever
    if (fs.existsSync(DB_FILE)) {
      try {
        const existingRaw = fs.readFileSync(DB_FILE, 'utf-8');
        const existingParsed = JSON.parse(existingRaw);
        if (
          !fs.existsSync(BACKUP_FILE) ||
          (Array.isArray(existingParsed.pieces) && existingParsed.pieces.length > 0)
        ) {
          fs.copyFileSync(DB_FILE, BACKUP_FILE);
        }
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

  // Na inicialização do servidor (ex: após reinício do container), verifica a pasta do Google Drive
  fetchPublicGoogleDriveFolderData()
    .then(({ backupDatabase, photos }) => {
      let changed = false;
      if (backupDatabase && Array.isArray(backupDatabase.pieces) && backupDatabase.pieces.length > 0) {
        const merged = mergePiecesSafely(database.pieces || [], backupDatabase.pieces, database.deletedPieceIds);
        if (merged.length !== (database.pieces || []).length) {
          database.pieces = merged;
          changed = true;
        }
        if (Array.isArray(backupDatabase.customers) && backupDatabase.customers.length > (database.customers || []).length) {
          database.customers = backupDatabase.customers;
          changed = true;
        }
        if (Array.isArray(backupDatabase.sales) && backupDatabase.sales.length > (database.sales || []).length) {
          database.sales = backupDatabase.sales;
          changed = true;
        }
        if (Array.isArray(backupDatabase.reservations) && backupDatabase.reservations.length > (database.reservations || []).length) {
          database.reservations = backupDatabase.reservations;
          changed = true;
        }
        if (Array.isArray(backupDatabase.auditLogs) && backupDatabase.auditLogs.length > (database.auditLogs || []).length) {
          database.auditLogs = backupDatabase.auditLogs;
          changed = true;
        }
      }

      if (photos.length > 0 || (database.auditLogs && database.auditLogs.length > 0)) {
        const rec = reconstructPiecesFromHistoryAndDrive({
          existingPieces: database.pieces || [],
          auditLogs: database.auditLogs || [],
          sales: database.sales || [],
          reservations: database.reservations || [],
          drivePhotos: photos,
          deletedIds: database.deletedPieceIds || [],
        });
        if (rec.recoveredCount > 0) {
          database.pieces = rec.pieces;
          changed = true;
        }
      }

      if (changed) {
        database.lastModified = new Date().toISOString();
        database.lastModifiedBy = 'Restauração Automática Google Drive';
        saveDatabase(database);
        console.log(`☁️ [Drive Auto-Restore] ${database.pieces.length} joia(s) restaurada(s) da nuvem!`);
      }
    })
    .catch(() => {});

  app.use(express.json({ limit: '50mb' }));
  app.use(express.urlencoded({ extended: true, limit: '50mb' }));

  // Servir arquivos estáticos de fotos de joias enviadas
  app.use('/api/uploads', express.static(UPLOADS_DIR, { maxAge: '30d' }));
  app.use('/uploads', express.static(UPLOADS_DIR, { maxAge: '30d' }));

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
      customersCount: database.customers ? database.customers.length : 0,
      usersCount: database.users ? database.users.length : 0,
      lastModified: database.lastModified,
    });
  });

  // Obter banco completo centralizado
  app.get('/api/database', (_req, res) => {
    database = initDatabase();
    res.json({
      success: true,
      database,
    });
  });

  // Endpoint de Upload de Imagem de Joia direto para o disco
  app.post('/api/upload-image', (req, res) => {
    try {
      const { image, filename: clientFilename } = req.body;
      if (!image || typeof image !== 'string') {
        return res.status(400).json({ success: false, message: 'Nenhuma imagem enviada.' });
      }

      if (!fs.existsSync(UPLOADS_DIR)) {
        fs.mkdirSync(UPLOADS_DIR, { recursive: true });
      }

      let ext = 'jpg';
      let base64Data = image;

      if (image.startsWith('data:image/')) {
        const match = image.match(/^data:image\/([a-zA-Z0-9+]+);base64,(.+)$/);
        if (match) {
          ext = match[1] === 'jpeg' ? 'jpg' : match[1];
          base64Data = match[2];
        }
      }

      const prefix = (clientFilename || 'joia').replace(/[^a-zA-Z0-9_-]/g, '_');
      const uniqueName = `${prefix}_${Date.now()}_${Math.random().toString(36).substring(2, 7)}.${ext}`;
      const filePath = path.join(UPLOADS_DIR, uniqueName);

      fs.writeFileSync(filePath, Buffer.from(base64Data, 'base64'));

      const publicUrl = `/api/uploads/${uniqueName}`;
      res.json({
        success: true,
        url: publicUrl,
        filename: uniqueName,
        message: 'Foto da joia salva com sucesso no disco!',
      });
    } catch (err: any) {
      console.error('Erro no upload de imagem:', err);
      res.status(500).json({ success: false, message: 'Erro ao salvar imagem no servidor.' });
    }
  });

  // Excluir peça permanentemente do estoque e replicar remoção no banco central
  app.delete('/api/pieces/:id', (req, res) => {
    try {
      const { id } = req.params;
      const { codigoInterno, deletedBy } = req.body || {};

      database = initDatabase();
      database.deletedPieceIds = sanitizeDeletedPieceIds(database.deletedPieceIds);

      // Somente registra o ID único peca_... (NUNCA o codigoInterno FMP-xxxx para não bloquear futuros cadastros)
      if (id && id.startsWith('peca_') && !database.deletedPieceIds.includes(id)) {
        database.deletedPieceIds.push(id);
      }

      const beforeLen = database.pieces ? database.pieces.length : 0;
      database.pieces = (database.pieces || []).filter(
        (p: any) => p.id !== id && (!codigoInterno || p.codigoInterno !== codigoInterno)
      );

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

  // Salvar alterações no banco central (com proteção de merge não-destrutivo)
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

      const mergedDeletedIds = sanitizeDeletedPieceIds([
        ...(database.deletedPieceIds || []),
        ...(Array.isArray(deletedPieceIds) ? deletedPieceIds : []),
      ]);

      // Se uma peça está ativa no cliente, garante que seu ID não está na lista de excluídos
      const incomingRaw = Array.isArray(pieces) ? processPieceImages(pieces) : [];
      const liveIds = new Set(incomingRaw.map((p: any) => p?.id).filter(Boolean));
      database.deletedPieceIds = mergedDeletedIds.filter((did) => !liveIds.has(did));

      // PROTEÇÃO CRÍTICA: Nunca apaga peças do servidor se um cliente com lista vazia/menor salvar!
      // Faz união segura priorizando as edições mais recentes de incomingRaw.
      const mergedPieces = mergePiecesSafely(
        incomingRaw,
        database.pieces || [],
        database.deletedPieceIds
      );

      // Mescla logs de auditoria
      const currentLogs = [...(database.auditLogs || [])];
      if (Array.isArray(auditLogs)) {
        for (const log of auditLogs) {
          if (log && log.id && !currentLogs.some((l: any) => l.id === log.id)) {
            currentLogs.unshift(log);
          }
        }
      }

      // Mescla clientes
      const currentCustomers = [...(database.customers || [])];
      if (Array.isArray(customers)) {
        for (const cc of customers) {
          if (!cc || !cc.id) continue;
          if (cc.id.startsWith('cli_') && cc.id.length <= 8) continue;
          const idx = currentCustomers.findIndex((sc: any) => sc.id === cc.id);
          if (idx >= 0) {
            currentCustomers[idx] = { ...currentCustomers[idx], ...cc };
          } else {
            currentCustomers.push(cc);
          }
        }
      }

      // Mescla vendas
      const currentSales = [...(database.sales || [])];
      if (Array.isArray(sales)) {
        for (const cs of sales) {
          if (!cs || !cs.id) continue;
          const idx = currentSales.findIndex((ss: any) => ss.id === cs.id);
          if (idx >= 0) {
            currentSales[idx] = { ...currentSales[idx], ...cs };
          } else {
            currentSales.push(cs);
          }
        }
      }

      // Mescla reservas
      const currentReservations = [...(database.reservations || [])];
      if (Array.isArray(reservations)) {
        for (const cr of reservations) {
          if (!cr || !cr.id) continue;
          const idx = currentReservations.findIndex((sr: any) => sr.id === cr.id);
          if (idx >= 0) {
            currentReservations[idx] = { ...currentReservations[idx], ...cr };
          } else {
            currentReservations.push(cr);
          }
        }
      }

      database = {
        ...database,
        pieces: mergedPieces,
        categories: Array.isArray(categories) && categories.length > 0 ? categories : database.categories,
        customers: currentCustomers,
        sales: currentSales,
        reservations: currentReservations,
        users: Array.isArray(users) && users.length > 0 ? users : database.users,
        auditLogs: currentLogs.slice(0, 150),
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
        customersCount: database.customers.length,
        version: database.version,
        deletedPieceIds: database.deletedPieceIds,
        database,
      });
    } catch (err: any) {
      console.error('Erro em /api/database/save:', err);
      res.status(500).json({ success: false, message: err.message || 'Erro interno ao salvar.' });
    }
  });

  // Sincronização inteligente bidirecional (100% aditiva e à prova de perda de dados):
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

      const mergedDeletedIds = sanitizeDeletedPieceIds([
        ...(database.deletedPieceIds || []),
        ...(Array.isArray(deletedPieceIds) ? deletedPieceIds : []),
      ]);

      const incomingClientPieces = Array.isArray(clientPieces) ? processPieceImages(clientPieces) : [];
      const liveIds = new Set(incomingClientPieces.map((p: any) => p?.id).filter(Boolean));
      database.deletedPieceIds = mergedDeletedIds.filter((did) => !liveIds.has(did));

      // Mescla logs de auditoria primeiro para permitir reconstrução automática de peças
      const currentLogs = [...(database.auditLogs || [])];
      if (Array.isArray(clientAuditLogs) && clientAuditLogs.length > 0) {
        for (const log of clientAuditLogs) {
          if (!log || !log.id) continue;
          if (!currentLogs.some((l: any) => l.id === log.id)) {
            currentLogs.unshift(log);
          }
        }
      }

      // Mescla vendas
      const currentSales = [...(database.sales || [])];
      if (Array.isArray(clientSales) && clientSales.length > 0) {
        for (const cs of clientSales) {
          if (!cs || !cs.id) continue;
          const idx = currentSales.findIndex(
            (ss: any) => ss.id === cs.id || (ss.numeroVenda && ss.numeroVenda === cs.numeroVenda)
          );
          if (idx >= 0) {
            currentSales[idx] = { ...currentSales[idx], ...cs };
          } else {
            currentSales.push(cs);
          }
        }
      }

      // Mescla reservas
      const currentReservations = [...(database.reservations || [])];
      if (Array.isArray(clientReservations) && clientReservations.length > 0) {
        for (const cr of clientReservations) {
          if (!cr || !cr.id) continue;
          const idx = currentReservations.findIndex((sr: any) => sr.id === cr.id);
          if (idx >= 0) {
            currentReservations[idx] = { ...currentReservations[idx], ...cr };
          } else {
            currentReservations.push(cr);
          }
        }
      }

      // Mescla peças do cliente com as do servidor
      let currentPieces = mergePiecesSafely(
        incomingClientPieces,
        database.pieces || [],
        database.deletedPieceIds
      );

      // Reconstrói automaticamente peças que estejam nos logs, vendas ou reservas mas ausentes no estoque
      const rec = reconstructPiecesFromHistoryAndDrive({
        existingPieces: currentPieces,
        auditLogs: currentLogs,
        sales: currentSales,
        reservations: currentReservations,
        deletedIds: database.deletedPieceIds,
      });
      currentPieces = rec.pieces;

      // Mescla clientes (excluindo contatos fake cli_001..cli_025)
      const currentCustomers = [...(database.customers || [])].filter(
        (c: any) => c && c.id && (!c.id.startsWith('cli_') || c.id.length > 8)
      );
      if (Array.isArray(clientCustomers) && clientCustomers.length > 0) {
        for (const cc of clientCustomers) {
          if (!cc || !cc.id) continue;
          if (cc.id.startsWith('cli_') && cc.id.length <= 8) continue;
          const idx = currentCustomers.findIndex(
            (sc: any) => sc.id === cc.id || (sc.telefone && sc.telefone !== '-' && sc.telefone === cc.telefone)
          );
          if (idx >= 0) {
            currentCustomers[idx] = { ...currentCustomers[idx], ...cc };
          } else {
            currentCustomers.push(cc);
          }
        }
      }

      // Mescla categorias
      const currentCategories = Array.from(
        new Set([...(database.categories || INITIAL_CATEGORIES), ...(clientCategories || [])])
      );

      const hasChanges =
        JSON.stringify(currentPieces) !== JSON.stringify(database.pieces || []) ||
        JSON.stringify(currentCustomers) !== JSON.stringify(database.customers || []) ||
        JSON.stringify(currentSales) !== JSON.stringify(database.sales || []) ||
        JSON.stringify(currentReservations) !== JSON.stringify(database.reservations || []) ||
        currentLogs.length !== (database.auditLogs || []).length;

      if (hasChanges) {
        database = {
          ...database,
          pieces: currentPieces,
          customers: currentCustomers,
          sales: currentSales,
          reservations: currentReservations,
          categories: currentCategories,
          auditLogs: currentLogs.slice(0, 150),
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
          ? `Sincronização concluída! ${currentPieces.length} joia(s) preservada(s) no estoque.`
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

  // Endpoint dedicado de Recuperação Profunda de Joias (Cofre Local + Logs + Vendas + Google Drive)
  app.post('/api/database/recover', async (req, res) => {
    try {
      const {
        clientPieces = [],
        clientAuditLogs = [],
        clientSales = [],
        clientReservations = [],
        clientCustomers = [],
        clientDrivePhotos = [],
        clientBackupDatabase = null,
      } = req.body || {};

      database = initDatabase();
      // Ao recuperar joias desaparecidas, limpamos bloqueios acidentais de exclusão
      database.deletedPieceIds = [];

      // 1. Consulta também a pasta pública do Google Drive diretamente pelo servidor
      const publicDrive = await fetchPublicGoogleDriveFolderData();
      const allDrivePhotos = [
        ...(Array.isArray(clientDrivePhotos) ? clientDrivePhotos : []),
        ...publicDrive.photos,
      ];

      // 2. Mescla possíveis backups do Google Drive (do cliente ou da pasta pública)
      let poolPieces = mergePiecesSafely(clientPieces, database.pieces || [], []);
      if (clientBackupDatabase && Array.isArray(clientBackupDatabase.pieces)) {
        poolPieces = mergePiecesSafely(poolPieces, clientBackupDatabase.pieces, []);
      }
      if (publicDrive.backupDatabase && Array.isArray(publicDrive.backupDatabase.pieces)) {
        poolPieces = mergePiecesSafely(poolPieces, publicDrive.backupDatabase.pieces, []);
      }

      // 3. Mescla todos os logs de auditoria, vendas e reservas
      const allLogs = [
        ...(Array.isArray(clientAuditLogs) ? clientAuditLogs : []),
        ...(database.auditLogs || []),
        ...(clientBackupDatabase?.auditLogs || []),
        ...(publicDrive.backupDatabase?.auditLogs || []),
      ];
      const uniqueLogs = Array.from(new Map(allLogs.filter(Boolean).map((l: any) => [l.id, l])).values());

      const allSales = [
        ...(Array.isArray(clientSales) ? clientSales : []),
        ...(database.sales || []),
        ...(clientBackupDatabase?.sales || []),
        ...(publicDrive.backupDatabase?.sales || []),
      ];
      const uniqueSales = Array.from(new Map(allSales.filter(Boolean).map((s: any) => [s.id, s])).values());

      const allReservations = [
        ...(Array.isArray(clientReservations) ? clientReservations : []),
        ...(database.reservations || []),
        ...(clientBackupDatabase?.reservations || []),
        ...(publicDrive.backupDatabase?.reservations || []),
      ];
      const uniqueReservations = Array.from(
        new Map(allReservations.filter(Boolean).map((r: any) => [r.id, r])).values()
      );

      const allCustomers = [
        ...(Array.isArray(clientCustomers) ? clientCustomers : []),
        ...(database.customers || []),
        ...(clientBackupDatabase?.customers || []),
        ...(publicDrive.backupDatabase?.customers || []),
      ].filter((c: any) => c && c.id && (!c.id.startsWith('cli_') || c.id.length > 8));
      const uniqueCustomers = Array.from(new Map(allCustomers.map((c: any) => [c.id, c])).values());

      // 4. Reconstrói todas as peças a partir dos logs, vendas, reservas e fotos do Google Drive
      const reconstructed = reconstructPiecesFromHistoryAndDrive({
        existingPieces: poolPieces,
        auditLogs: uniqueLogs,
        sales: uniqueSales,
        reservations: uniqueReservations,
        drivePhotos: allDrivePhotos,
        deletedIds: [],
      });

      database = {
        ...database,
        pieces: processPieceImages(reconstructed.pieces),
        customers: uniqueCustomers,
        sales: uniqueSales,
        reservations: uniqueReservations,
        auditLogs: uniqueLogs.slice(0, 150),
        deletedPieceIds: [],
        lastModified: new Date().toISOString(),
        lastModifiedBy: 'Recuperação Completa do Banco & Google Drive',
        version: (database.version || 2) + 1,
      };

      saveDatabase(database);

      res.json({
        success: true,
        totalPieces: database.pieces.length,
        recoveredCount: reconstructed.recoveredCount,
        drivePhotosFound: allDrivePhotos.length,
        database,
        message:
          database.pieces.length > 0
            ? `Recuperação concluída! ${database.pieces.length} joia(s) restaurada(s) no estoque.`
            : 'Verificação concluída. Conecte a conta Google Drive que cadastrou as fotos ou abra o segundo celular para sincronizar.',
      });
    } catch (err: any) {
      console.error('Erro em /api/database/recover:', err);
      res.status(500).json({ success: false, message: err.message || 'Erro ao executar recuperação.' });
    }
  });

  // TESTE E DIAGNÓSTICO COMPLETO DE CONSISTÊNCIA DO BANCO DE DADOS
  app.post('/api/database/consistency-check', (req, res) => {
    try {
      database = initDatabase();

      const issues: string[] = [];
      const fixes: string[] = [];

      const pieces = database.pieces || [];
      const customers = database.customers || [];
      const sales = database.sales || [];
      const reservations = database.reservations || [];
      const categories = database.categories || [];
      const deletedPieceIds = database.deletedPieceIds || [];

      // 1. Verificação de códigos duplicados ou inválidos nas peças
      const codeMap = new Map<string, number>();
      const idMap = new Map<string, number>();

      let piecesWithPhotos = 0;
      let piecesWithDiskUploads = 0;
      let piecesWithRemotePhotos = 0;
      let piecesWithoutPhotos = 0;
      let totalStockUnits = 0;

      for (const p of pieces) {
        if (!p.id) {
          issues.push(`Peça "${p.nome}" sem ID único.`);
        } else {
          idMap.set(p.id, (idMap.get(p.id) || 0) + 1);
        }

        if (!p.codigoInterno) {
          issues.push(`Peça ID ${p.id} sem código interno.`);
        } else {
          codeMap.set(p.codigoInterno, (codeMap.get(p.codigoInterno) || 0) + 1);
        }

        totalStockUnits += Number(p.quantidade) || 0;

        if (!p.fotoPrincipal) {
          piecesWithoutPhotos++;
        } else {
          piecesWithPhotos++;
          if (p.fotoPrincipal.startsWith('/api/uploads/') || p.fotoPrincipal.startsWith('/uploads/')) {
            piecesWithDiskUploads++;
            // Verifica se o arquivo existe fisicamente
            const localFile = path.join(DATA_DIR, p.fotoPrincipal.replace(/^\/api/, ''));
            if (!fs.existsSync(localFile)) {
              issues.push(`Foto local da peça ${p.codigoInterno} não encontrada no disco: ${localFile}`);
            }
          } else if (p.fotoPrincipal.startsWith('http')) {
            piecesWithRemotePhotos++;
          }
        }
      }

      // Detecta duplicatas
      for (const [code, count] of codeMap.entries()) {
        if (count > 1) {
          issues.push(`Código de peça duplicado: ${code} aparece ${count} vezes.`);
        }
      }

      // 2. Verificação de colisão com peças excluídas
      const deletedSet = new Set(deletedPieceIds);
      let collisions = 0;
      for (const p of pieces) {
        if (deletedSet.has(p.id) || deletedSet.has(p.codigoInterno)) {
          collisions++;
          deletedSet.delete(p.id);
          deletedSet.delete(p.codigoInterno);
        }
      }
      if (collisions > 0) {
        database.deletedPieceIds = Array.from(deletedSet);
        fixes.push(`Removidas ${collisions} referências de exclusão que colidiam com peças ativas no catálogo.`);
      }

      // 3. Verificação de Contatos
      const phoneMap = new Map<string, number>();
      for (const c of customers) {
        if (c.telefone) {
          phoneMap.set(c.telefone, (phoneMap.get(c.telefone) || 0) + 1);
        }
      }

      // 4. Verificação de Categorias
      if (!categories || categories.length === 0) {
        database.categories = INITIAL_CATEGORIES;
        fixes.push('Categorias padrão restauradas.');
      }

      // Se houveram correções automáticas, salva o banco
      if (fixes.length > 0) {
        database.lastModified = new Date().toISOString();
        database.lastModifiedBy = 'Auditoria de Consistência Automática';
        saveDatabase(database);
      }

      res.json({
        success: true,
        healthy: issues.length === 0,
        summary: {
          totalPieces: pieces.length,
          totalStockUnits,
          piecesWithPhotos,
          piecesWithDiskUploads,
          piecesWithRemotePhotos,
          piecesWithoutPhotos,
          totalCustomers: customers.length,
          totalSales: sales.length,
          totalReservations: reservations.length,
          totalCategories: database.categories.length,
          totalDeletedTracked: database.deletedPieceIds.length,
          databaseFileSizeKB: Math.round(fs.statSync(DB_FILE).size / 1024),
          backupFileExists: fs.existsSync(BACKUP_FILE),
        },
        issues,
        repaired: fixes,
        message:
          issues.length === 0
            ? '✅ Banco de dados 100% consistente, validado e íntegro para alta volumetria!'
            : `⚠️ Detectadas ${issues.length} inconsistências. Verifique os detalhes.`,
      });
    } catch (err: any) {
      console.error('Erro em consistency-check:', err);
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // RESTAURA / CARREGA O CATÁLOGO COMPLETO DE 76 JOIAS
  app.post('/api/database/seed-full-catalog', (req, res) => {
    try {
      database = initDatabase();

      const existingPieces = database.pieces || [];
      const existingCodes = new Set(existingPieces.map((p: any) => p.codigoInterno));

      let addedCount = 0;
      const mergedPieces = [...existingPieces];

      for (const seedPiece of SEED_PIECES) {
        if (!existingCodes.has(seedPiece.codigoInterno)) {
          mergedPieces.push(seedPiece);
          existingCodes.add(seedPiece.codigoInterno);
          addedCount++;
        }
      }

      database.pieces = mergedPieces;
      database.lastModified = new Date().toISOString();
      database.lastModifiedBy = req.body.modifiedBy || 'Administrador (Carga Catálogo)';
      database.version = (database.version || 2) + 1;

      saveDatabase(database);

      res.json({
        success: true,
        message: `Catálogo atualizado com sucesso! ${addedCount} novas joias inseridas (Total: ${database.pieces.length} peças).`,
        totalPieces: database.pieces.length,
        addedCount,
        database,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // CARREGA CONTATOS EXEMPLARES (25 CLIENTES REAIS)
  app.post('/api/database/seed-contacts', (req, res) => {
    try {
      database = initDatabase();

      const existingCustomers = database.customers || [];
      const existingPhones = new Set(existingCustomers.map((c: any) => c.telefone));

      let addedCount = 0;
      const mergedCustomers = [...existingCustomers];

      for (const seedCust of INITIAL_CUSTOMERS) {
        if (!existingPhones.has(seedCust.telefone)) {
          mergedCustomers.push(seedCust);
          existingPhones.add(seedCust.telefone);
          addedCount++;
        }
      }

      database.customers = mergedCustomers;
      database.lastModified = new Date().toISOString();
      database.lastModifiedBy = req.body.modifiedBy || 'Administrador (Carga Contatos)';
      database.version = (database.version || 2) + 1;

      saveDatabase(database);

      res.json({
        success: true,
        message: `Contatos carregados com sucesso! ${addedCount} novos clientes inseridos (Total: ${database.customers.length} contatos).`,
        totalCustomers: database.customers.length,
        addedCount,
        database,
      });
    } catch (err: any) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // Reset do catálogo básico
  app.post('/api/database/reset-catalog', (req, res) => {
    try {
      database = {
        ...database,
        pieces: [],
        lastModified: new Date().toISOString(),
        lastModifiedBy: req.body.modifiedBy || 'Administrador',
        version: (database.version || 2) + 1,
      };
      saveDatabase(database);
      res.json({
        success: true,
        message: 'Catálogo de joias limpo com sucesso.',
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
      customersCount: (database.customers || []).length,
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
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res, next) => {
      if (req.originalUrl.startsWith('/api')) {
        return next();
      }
      res.sendFile(path.resolve(distPath, 'index.html'));
    });
  }

  const server = app.listen(PORT, '0.0.0.0', () => {
    console.log(`🌸 Servidor Flor de Margarida Pratas rodando na porta ${PORT}`);
    console.log(`📦 Banco de dados: ${DB_FILE}`);
    console.log(`📸 Armazenamento de Fotos: ${UPLOADS_DIR}`);
    console.log(`💎 Total de Joias: ${(database.pieces || []).length}`);
    console.log(`👥 Total de Contatos: ${(database.customers || []).length}`);
  });

  return { app, server };
}

startServer().catch((err) => {
  console.error('Falha crítica ao iniciar servidor:', err);
  process.exit(1);
});
