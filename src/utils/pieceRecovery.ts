import { Piece, AuditLog, Sale, Reservation, PieceStatus, SilverType } from '../types';
import { getDefaultImageForCategory } from './imageCompressor';
import { DriveDiscoveredPhoto } from '../services/googleDriveService';

/**
 * Infere a categoria da joia com base no nome
 */
export function inferCategoryFromName(nome: string): string {
  const n = (nome || '').toLowerCase();
  if (n.includes('anel') || n.includes('anéis') || n.includes('alianca') || n.includes('aliança') || n.includes('falange') || n.includes('solitário') || n.includes('solitario') || n.includes('aparador')) {
    return 'Anéis';
  }
  if (n.includes('brinco') || n.includes('argola') || n.includes('ear cuff') || n.includes('trio') || n.includes('piercing')) {
    return 'Brincos';
  }
  if (n.includes('colar') || n.includes('corrente') || n.includes('gargantilha') || n.includes('choker') || n.includes('escapulário') || n.includes('escapulario') || n.includes(' veneziana')) {
    return 'Colares';
  }
  if (n.includes('pulseira') || n.includes('bracelete') || n.includes('riviera')) {
    return 'Pulseiras';
  }
  if (n.includes('pingente') || n.includes('berloque') || n.includes('medalha') || n.includes('relicário') || n.includes('relicario')) {
    return 'Pingentes';
  }
  if (n.includes('tornozeleira')) {
    return 'Tornozeleiras';
  }
  if (n.includes('conjunto') || n.includes('kit')) {
    return 'Conjuntos';
  }
  return 'Outros';
}

/**
 * Filtra apenas IDs reais de exclusão (peca_...), removendo códigos FMP-xxxx ou IDs de seed
 * que causavam desaparecimento acidental de joias recém-cadastradas.
 */
export function sanitizeDeletedPieceIds(rawIds: any[]): string[] {
  if (!Array.isArray(rawIds)) return [];
  return Array.from(
    new Set(
      rawIds.filter(
        (id) =>
          typeof id === 'string' &&
          id.startsWith('peca_') &&
          !id.startsWith('seed_fmp_') &&
          !id.startsWith('fmp_cat_')
      )
    )
  );
}

/**
 * Faz o merge seguro (união não-destrutiva) entre duas listas de peças,
 * garantindo que nenhuma joia cadastrada desapareça.
 */
export function mergePiecesSafely(
  primaryPieces: Piece[],
  secondaryPieces: Piece[],
  deletedIds: string[] = []
): Piece[] {
  const safeDeletedSet = new Set(sanitizeDeletedPieceIds(deletedIds));
  const byCodeOrId = new Map<string, Piece>();

  const isValidPiece = (p: any): p is Piece => {
    return (
      Boolean(p) &&
      typeof p.id === 'string' &&
      !p.id.startsWith('seed_fmp_') &&
      !p.id.startsWith('fmp_cat_') &&
      !safeDeletedSet.has(p.id)
    );
  };

  for (const p of secondaryPieces || []) {
    if (!isValidPiece(p)) continue;
    const key = p.codigoInterno || p.id;
    byCodeOrId.set(key, p);
  }

  for (const p of primaryPieces || []) {
    if (!isValidPiece(p)) continue;
    const key = p.codigoInterno || p.id;
    const existing = byCodeOrId.get(key);
    if (!existing) {
      byCodeOrId.set(key, p);
    } else {
      // Preserva a foto real do Google Drive ou upload caso um dos registros tenha foto padrão
      const hasBetterPhoto =
        existing.fotoPrincipal &&
        (existing.fotoPrincipal.includes('googleusercontent.com') ||
          existing.fotoPrincipal.includes('drive.google.com') ||
          existing.fotoPrincipal.startsWith('/api/uploads/')) &&
        (!p.fotoPrincipal || p.fotoPrincipal.includes('unsplash.com'));

      byCodeOrId.set(key, {
        ...existing,
        ...p,
        fotoPrincipal: hasBetterPhoto ? existing.fotoPrincipal : p.fotoPrincipal || existing.fotoPrincipal,
      });
    }
  }

  return Array.from(byCodeOrId.values()).sort((a, b) =>
    (b.codigoInterno || '').localeCompare(a.codigoInterno || '')
  );
}

/**
 * Reconstrói joias desaparecidas a partir de Logs de Auditoria, Vendas, Reservas e Fotos do Google Drive
 */
export function reconstructPiecesFromHistoryAndDrive({
  existingPieces = [],
  auditLogs = [],
  sales = [],
  reservations = [],
  drivePhotos = [],
  deletedIds = [],
}: {
  existingPieces: Piece[];
  auditLogs?: AuditLog[];
  sales?: Sale[];
  reservations?: Reservation[];
  drivePhotos?: DriveDiscoveredPhoto[];
  deletedIds?: string[];
}): { pieces: Piece[]; recoveredCount: number } {
  const safeDeletedSet = new Set(sanitizeDeletedPieceIds(deletedIds));
  const currentMap = new Map<string, Piece>();

  for (const p of existingPieces || []) {
    if (p && p.id && !p.id.startsWith('seed_fmp_') && !p.id.startsWith('fmp_cat_') && !safeDeletedSet.has(p.id)) {
      currentMap.set(p.codigoInterno || p.id, p);
    }
  }

  const initialCount = currentMap.size;
  const reconstructedByCode = new Map<string, Piece>();

  // 1. Inspeciona logs de auditoria em ordem cronológica (do mais antigo para o mais recente)
  const chronologicalLogs = [...(auditLogs || [])].reverse();

  // Rastreia códigos que foram explicitamente excluídos após seu último cadastro
  const explicitlyDeletedCodes = new Set<string>();

  for (const log of chronologicalLogs) {
    if (!log || !log.acao || !log.registroAfetado) continue;

    if (log.acao === 'Exclusão de peça') {
      const m = log.registroAfetado.match(/^(FMP-\d+)/);
      if (m && m[1]) {
        explicitlyDeletedCodes.add(m[1]);
        reconstructedByCode.delete(m[1]);
      }
      continue;
    }

    if (log.acao === 'Cadastro de peça') {
      // Formato 1: "FMP-0001 - Nome da Joia"
      const singleMatch = log.registroAfetado.match(/^(FMP-\d+)\s*-\s*(.+)$/);
      if (singleMatch) {
        const codigo = singleMatch[1].trim();
        const nome = singleMatch[2].trim();
        explicitlyDeletedCodes.delete(codigo);

        let precoVenda = 0;
        let custoAquisicao = 0;
        let quantidade = 1;
        let status: PieceStatus = 'Disponível';

        if (log.valoresNovos) {
          const precoMatch = log.valoresNovos.match(/Pre[çc]o:\s*R\$\s*([\d.,]+)/i);
          if (precoMatch) precoVenda = parseFloat(precoMatch[1].replace(',', '.')) || 0;

          const custoMatch = log.valoresNovos.match(/Custo:\s*R\$\s*([\d.,]+)/i);
          if (custoMatch) custoAquisicao = parseFloat(custoMatch[1].replace(',', '.')) || 0;

          const qtdMatch = log.valoresNovos.match(/Qtd:\s*(\d+)/i);
          if (qtdMatch) quantidade = Math.max(0, parseInt(qtdMatch[1], 10) || 1);

          const statusMatch = log.valoresNovos.match(/Status:\s*([^|]+)/i);
          if (statusMatch) {
            const st = statusMatch[1].trim() as PieceStatus;
            if (['Disponível', 'Reservada', 'Vendida', 'Em acerto', 'Devolvida', 'Inativa', 'Perdida ou avariada'].includes(st)) {
              status = st;
            }
          }
        }

        const categoria = inferCategoryFromName(nome);
        const dataEntrada = (log.dataHora || '').split(' ')[0] || new Date().toLocaleDateString('pt-BR');

        reconstructedByCode.set(codigo, {
          id: `peca_rec_${codigo.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
          codigoInterno: codigo,
          nome,
          categoria,
          tipoPrata: 'Prata 925' as SilverType,
          quantidade,
          fotoPrincipal: getDefaultImageForCategory(categoria),
          descricao: `Peça legítima em Prata 925.`,
          custoAquisicao,
          precoVenda,
          dataEntrada,
          status,
          historico: [
            {
              id: `hist_rec_${codigo}`,
              data: log.dataHora || dataEntrada,
              tipo: 'Cadastro',
              descricao: `Peça recuperada automaticamente do histórico de auditoria (${quantidade} un.).`,
              usuario: log.usuario || 'Sistema',
              valorNovo: `R$ ${precoVenda.toFixed(2)}`,
            },
          ],
        });
      }

      // Formato 2: "Lote do modelo: Nome do Modelo"
      // valoresNovos: "4 peças individuais geradas (FMP-0001 [Aro 14], FMP-0002 [Aro 16])"
      const batchMatch = log.registroAfetado.match(/^Lote do modelo:\s*(.+)$/i);
      if (batchMatch && log.valoresNovos) {
        const modeloNome = batchMatch[1].trim();
        const itemMatches = [...log.valoresNovos.matchAll(/(FMP-\d+)\s*\[([^\]]+)\]/g)];
        const categoria = inferCategoryFromName(modeloNome);
        const dataEntrada = (log.dataHora || '').split(' ')[0] || new Date().toLocaleDateString('pt-BR');

        for (const im of itemMatches) {
          const codigo = im[1].trim();
          const tamanho = im[2].trim();
          explicitlyDeletedCodes.delete(codigo);

          reconstructedByCode.set(codigo, {
            id: `peca_rec_${codigo.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
            codigoInterno: codigo,
            nome: modeloNome,
            categoria,
            tipoPrata: 'Prata 925',
            tamanho,
            quantidade: 1,
            fotoPrincipal: getDefaultImageForCategory(categoria),
            descricao: `Modelo ${modeloNome} em Prata 925.`,
            colecaoModelo: modeloNome,
            custoAquisicao: 0,
            precoVenda: 0,
            dataEntrada,
            status: 'Disponível',
            historico: [
              {
                id: `hist_rec_${codigo}`,
                data: log.dataHora || dataEntrada,
                tipo: 'Cadastro',
                descricao: `Peça do modelo ${modeloNome} (${tamanho}) recuperada do histórico.`,
                usuario: log.usuario || 'Sistema',
              },
            ],
          });
        }
      }
    }

    // Atualizações subsequentes de estoque, preço ou status nos logs
    const codePrefixMatch = log.registroAfetado.match(/^(FMP-\d+)/);
    if (codePrefixMatch) {
      const code = codePrefixMatch[1];
      const existingRec = reconstructedByCode.get(code);
      if (existingRec && log.valoresNovos) {
        if (log.acao === 'Alteração de peça' && log.registroAfetado.includes('(Estoque)')) {
          const qm = log.valoresNovos.match(/(\d+)/);
          if (qm) {
            existingRec.quantidade = parseInt(qm[1], 10);
            if (existingRec.quantidade === 0 && existingRec.status === 'Disponível') {
              existingRec.status = 'Vendida';
            }
          }
        } else if (log.acao === 'Alteração de preço') {
          const pm = log.valoresNovos.match(/R\$\s*([\d.,]+)/);
          if (pm) {
            existingRec.precoVenda = parseFloat(pm[1].replace(',', '.')) || existingRec.precoVenda;
          }
        } else if (log.acao === 'Alteração de status') {
          const st = log.valoresNovos.trim() as PieceStatus;
          if (['Disponível', 'Reservada', 'Vendida', 'Em acerto', 'Devolvida', 'Inativa', 'Perdida ou avariada'].includes(st)) {
            existingRec.status = st;
          }
        }
      }
    }
  }

  // 2. Inspeciona Vendas (sales) para recuperar peças que já tiveram venda registrada
  for (const sale of sales || []) {
    if (!sale || !Array.isArray(sale.itens)) continue;
    for (const item of sale.itens) {
      if (!item || !item.codigoInterno) continue;
      if (explicitlyDeletedCodes.has(item.codigoInterno)) continue;

      const existingRec = reconstructedByCode.get(item.codigoInterno);
      if (existingRec) {
        if (!existingRec.precoVenda && item.precoUnitario) existingRec.precoVenda = item.precoUnitario;
        if (!existingRec.custoAquisicao && item.custoUnitario) existingRec.custoAquisicao = item.custoUnitario;
        if (item.tamanho && !existingRec.tamanho) existingRec.tamanho = item.tamanho;
        if (item.categoria) existingRec.categoria = item.categoria;
        if (item.foto && !item.foto.includes('unsplash.com')) {
          existingRec.fotoPrincipal = item.foto;
        }
      } else if (!currentMap.has(item.codigoInterno)) {
        const categoria = item.categoria || inferCategoryFromName(item.nome);
        reconstructedByCode.set(item.codigoInterno, {
          id: item.pecaId || `peca_rec_${item.codigoInterno.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
          codigoInterno: item.codigoInterno,
          nome: item.nome || 'Joia em Prata',
          categoria,
          tipoPrata: 'Prata 925',
          tamanho: item.tamanho,
          quantidade: sale.status === 'Cancelada' ? item.quantidade || 1 : 0,
          fotoPrincipal: item.foto || getDefaultImageForCategory(categoria),
          descricao: `Peça legítima em Prata 925.`,
          custoAquisicao: item.custoUnitario || 0,
          precoVenda: item.precoUnitario || 0,
          dataEntrada: (sale.dataHora || '').split(' ')[0] || new Date().toLocaleDateString('pt-BR'),
          status: sale.status === 'Cancelada' ? 'Disponível' : 'Vendida',
          historico: [],
        });
      }
    }
  }

  // 3. Inspeciona Reservas (reservations)
  for (const res of reservations || []) {
    if (!res || !res.pecaCodigo) continue;
    if (explicitlyDeletedCodes.has(res.pecaCodigo)) continue;
    const existingRec = reconstructedByCode.get(res.pecaCodigo);
    if (existingRec) {
      if (res.pecaFoto && !res.pecaFoto.includes('unsplash.com')) {
        existingRec.fotoPrincipal = res.pecaFoto;
      }
      if (res.status === 'Ativa') {
        existingRec.status = 'Reservada';
      }
    } else if (!currentMap.has(res.pecaCodigo)) {
      const categoria = inferCategoryFromName(res.pecaNome);
      reconstructedByCode.set(res.pecaCodigo, {
        id: res.pecaId || `peca_rec_${res.pecaCodigo.toLowerCase().replace(/[^a-z0-9]/g, '_')}`,
        codigoInterno: res.pecaCodigo,
        nome: res.pecaNome || 'Joia Reservada',
        categoria,
        tipoPrata: 'Prata 925',
        quantidade: 1,
        fotoPrincipal: res.pecaFoto || getDefaultImageForCategory(categoria),
        descricao: `Peça legítima em Prata 925.`,
        custoAquisicao: 0,
        precoVenda: 0,
        dataEntrada: (res.dataReserva || '').split(' ')[0] || new Date().toLocaleDateString('pt-BR'),
        status: res.status === 'Ativa' ? 'Reservada' : 'Disponível',
        historico: [],
      });
    }
  }

  // 4. Vincula fotos do Google Drive às peças reconstruídas ou existentes
  // E se houver fotos "Flor_de_Margarida_<Nome>_<Data>.jpg" no Google Drive sem peça correspondente,
  // reconstrói a joia diretamente a partir da foto salva no Google Drive!
  const unmatchedDrivePhotos: { photo: DriveDiscoveredPhoto; pieceName: string; entryDate: string }[] = [];

  if (Array.isArray(drivePhotos) && drivePhotos.length > 0) {
    for (const photo of drivePhotos) {
      if (!photo || !photo.name || !photo.directUrl) continue;
      // Formato do arquivo salvo pelo app: Flor_de_Margarida_<safeName>_<ISO_DATE>.jpg
      const m = photo.name.match(/^Flor_de_Margarida_(.+)_(\d{4}-\d{2}-\d{2})T/i);
      if (!m) continue;
      const rawHint = m[1].replace(/_/g, ' ').trim();
      const isoDatePart = m[2]; // YYYY-MM-DD
      const [yyyy, mm, dd] = isoDatePart.split('-');
      const entryDate = dd && mm && yyyy ? `${dd}/${mm}/${yyyy}` : new Date().toLocaleDateString('pt-BR');
      const normHint = rawHint.toLowerCase();

      let matched = false;

      // Verifica se bate com o nome, ID ou foto de alguma peça existente
      for (const p of currentMap.values()) {
        if (
          p.fotoPrincipal === photo.directUrl ||
          p.nome.toLowerCase() === normHint ||
          p.codigoInterno.toLowerCase() === normHint ||
          rawHint.includes(p.id)
        ) {
          if (!p.fotoPrincipal || p.fotoPrincipal.includes('unsplash.com') || p.fotoPrincipal.startsWith('/api/uploads/')) {
            p.fotoPrincipal = photo.directUrl;
          }
          matched = true;
        }
      }

      // Verifica nas peças reconstruídas pelos logs
      for (const p of reconstructedByCode.values()) {
        if (
          p.fotoPrincipal === photo.directUrl ||
          p.nome.toLowerCase() === normHint ||
          p.codigoInterno.toLowerCase() === normHint ||
          rawHint.includes(p.id)
        ) {
          p.fotoPrincipal = photo.directUrl;
          matched = true;
        }
      }

      if (!matched) {
        const cleanPieceName = rawHint.replace(/^joia\s+peca\s+\d+\s+[a-z0-9]+$/i, 'Joia cadastrada (Foto Drive)');
        unmatchedDrivePhotos.push({
          photo,
          pieceName: cleanPieceName || 'Joia em Prata 925',
          entryDate,
        });
      }
    }
  }

  // 5. Adiciona peças reconstruídas que não estavam em currentMap
  for (const [code, piece] of reconstructedByCode.entries()) {
    if (!currentMap.has(code) && !safeDeletedSet.has(piece.id)) {
      currentMap.set(code, piece);
    }
  }

  // 6. Para fotos do Google Drive que não tinham log local (ex: quando o localStorage foi limpo),
  // recria o registro da joia com a foto oficial do Google Drive
  if (unmatchedDrivePhotos.length > 0) {
    let maxCodeNum = 0;
    for (const p of currentMap.values()) {
      const cm = (p.codigoInterno || '').match(/FMP-(\d+)/);
      if (cm && cm[1]) {
        const n = parseInt(cm[1], 10);
        if (!isNaN(n) && n > maxCodeNum) maxCodeNum = n;
      }
    }

    // Ordena das mais antigas para as mais recentes para manter a numeração FMP-0001, FMP-0002...
    const chronologicalPhotos = [...unmatchedDrivePhotos].reverse();
    for (const item of chronologicalPhotos) {
      const pieceId = `peca_drive_${item.photo.id.substring(0, 10)}`;
      if (safeDeletedSet.has(pieceId)) continue;

      // Evita duplicar se já existir peça com a mesma URL de foto
      const alreadyHasPhoto = Array.from(currentMap.values()).some(
        (p) => p.fotoPrincipal === item.photo.directUrl
      );
      if (alreadyHasPhoto) continue;

      maxCodeNum += 1;
      const nextCode = `FMP-${String(maxCodeNum).padStart(4, '0')}`;
      const categoria = inferCategoryFromName(item.pieceName);

      currentMap.set(nextCode, {
        id: pieceId,
        codigoInterno: nextCode,
        nome: item.pieceName,
        categoria,
        tipoPrata: 'Prata 925',
        quantidade: 1,
        fotoPrincipal: item.photo.directUrl,
        descricao: item.photo.description || `Joia recuperada automaticamente da pasta do Google Drive.`,
        custoAquisicao: 0,
        precoVenda: 0,
        dataEntrada: item.entryDate,
        status: 'Disponível',
        historico: [
          {
            id: `hist_drive_${item.photo.id.substring(0, 8)}`,
            data: item.entryDate,
            tipo: 'Cadastro',
            descricao: 'Joia recuperada automaticamente a partir da foto salva no Google Drive.',
            usuario: 'Recuperação Google Drive',
          },
        ],
      });
    }
  }

  const finalPieces = Array.from(currentMap.values()).sort((a, b) =>
    (b.codigoInterno || '').localeCompare(a.codigoInterno || '')
  );

  return {
    pieces: finalPieces,
    recoveredCount: Math.max(0, finalPieces.length - initialCount),
  };
}
