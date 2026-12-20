import { neon } from '@neondatabase/serverless';
import crypto from 'crypto';

const sql = neon(process.env.DATABASE_URL);

function verificarTokenAdmin(req) {
  const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';

  if (!token) return false;

  const segredo = process.env.ADMIN_TOKEN_SECRET || process.env.DATABASE_URL || '';
  if (!segredo) return false;

  const partes = token.split('.');
  if (partes.length !== 2) return false;

  const [payloadB64, assinatura] = partes;
  const assinaturaEsperada = crypto
    .createHmac('sha256', segredo)
    .update(payloadB64)
    .digest('base64url');

  const a = Buffer.from(assinatura);
  const b = Buffer.from(assinaturaEsperada);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return false;
  }

  try {
    const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    if (!payload?.exp || Date.now() > Number(payload.exp)) return false;
    return payload?.role === 'admin';
  } catch {
    return false;
  }
}

async function garantirTabelaImoveis() {
  await sql`
    CREATE TABLE IF NOT EXISTS imoveis (
      id BIGINT PRIMARY KEY,
      titulo TEXT NOT NULL,
      tipo TEXT NOT NULL DEFAULT 'Casa',
      negocio TEXT NOT NULL DEFAULT 'Venda',
      preco TEXT NOT NULL,
      bairro TEXT NOT NULL,
      quartos INTEGER NOT NULL DEFAULT 0,
      banheiros INTEGER NOT NULL DEFAULT 0,
      area TEXT NOT NULL DEFAULT '',
      descricao TEXT NOT NULL DEFAULT '',
      imagens JSONB NOT NULL DEFAULT '[]'::jsonb,
      criado_em TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `;
}

function normalizarLinha(row) {
  let imagens = [];
  if (Array.isArray(row.imagens)) {
    imagens = row.imagens;
  } else if (typeof row.imagens === 'string') {
    try {
      const parsed = JSON.parse(row.imagens);
      imagens = Array.isArray(parsed) ? parsed : [];
    } catch {
      imagens = [];
    }
  }

  return {
    id: Number(row.id),
    titulo: row.titulo,
    tipo: row.tipo,
    negocio: row.negocio,
    preco: row.preco,
    bairro: row.bairro,
    quartos: Number(row.quartos) || 0,
    banheiros: Number(row.banheiros) || 0,
    area: row.area || '',
    descricao: row.descricao || '',
    imagens
  };
}

export default async function handler(req, res) {
  try {
    await garantirTabelaImoveis();

    if (req.method === 'GET') {
      const rows = await sql`
        SELECT *
        FROM imoveis
        ORDER BY id DESC
      `;
      return res.status(200).json(rows.map(normalizarLinha));
    }

    if (!verificarTokenAdmin(req)) {
      return res.status(401).json({ error: 'Não autorizado. Faça login no Painel Admin.' });
    }

    if (req.method === 'POST') {
      const body = req.body || {};
      const id = Number(body.id) || Date.now();
      const titulo = String(body.titulo || '').trim();
      const tipo = String(body.tipo || 'Casa').trim();
      const negocio = String(body.negocio || 'Venda').trim();
      const preco = String(body.preco || '').trim();
      const bairro = String(body.bairro || '').trim();
      const quartos = Number(body.quartos) || 0;
      const banheiros = Number(body.banheiros) || 0;
      const area = String(body.area || '').trim();
      // Preserva exatamente os \n digitados pela corretora (sem achatar em 1 linha)
      const descricao = String(body.descricao ?? '');
      const imagens = Array.isArray(body.imagens) ? body.imagens : [];

      if (!titulo || !preco || !bairro) {
        return res.status(400).json({ error: 'Título, valor e bairro são obrigatórios.' });
      }

      const [inserido] = await sql`
        INSERT INTO imoveis (
          id, titulo, tipo, negocio, preco, bairro, quartos, banheiros, area, descricao, imagens
        )
        VALUES (
          ${id}, ${titulo}, ${tipo}, ${negocio}, ${preco}, ${bairro},
          ${quartos}, ${banheiros}, ${area}, ${descricao}, ${JSON.stringify(imagens)}::jsonb
        )
        RETURNING *
      `;

      return res.status(201).json(normalizarLinha(inserido));
    }

    if (req.method === 'PUT') {
      const body = req.body || {};
      const id = Number(body.id);

      if (!id) {
        return res.status(400).json({ error: 'ID do imóvel não informado.' });
      }

      const titulo = String(body.titulo || '').trim();
      const tipo = String(body.tipo || 'Casa').trim();
      const negocio = String(body.negocio || 'Venda').trim();
      const preco = String(body.preco || '').trim();
      const bairro = String(body.bairro || '').trim();
      const quartos = Number(body.quartos) || 0;
      const banheiros = Number(body.banheiros) || 0;
      const area = String(body.area || '').trim();
      const descricao = String(body.descricao ?? '');
      const imagens = Array.isArray(body.imagens) ? body.imagens : [];

      if (!titulo || !preco || !bairro) {
        return res.status(400).json({ error: 'Título, valor e bairro são obrigatórios.' });
      }

      const [atualizado] = await sql`
        UPDATE imoveis
        SET
          titulo = ${titulo},
          tipo = ${tipo},
          negocio = ${negocio},
          preco = ${preco},
          bairro = ${bairro},
          quartos = ${quartos},
          banheiros = ${banheiros},
          area = ${area},
          descricao = ${descricao},
          imagens = ${JSON.stringify(imagens)}::jsonb
        WHERE id = ${id}
        RETURNING *
      `;

      if (!atualizado) {
        return res.status(404).json({ error: 'Imóvel não encontrado.' });
      }

      return res.status(200).json(normalizarLinha(atualizado));
    }

    if (req.method === 'DELETE') {
      const id = Number(req.query?.id ?? req.body?.id);

      if (!id) {
        return res.status(400).json({ error: 'ID do imóvel não informado.' });
      }

      const removidos = await sql`
        DELETE FROM imoveis
        WHERE id = ${id}
        RETURNING id
      `;

      if (removidos.length === 0) {
        return res.status(404).json({ error: 'Imóvel não encontrado.' });
      }

      return res.status(200).json({ ok: true, id });
    }

    res.setHeader('Allow', 'GET, POST, PUT, DELETE');
    return res.status(405).json({ error: 'Método não permitido.' });
  } catch (err) {
    console.error('Erro em /api/imoveis:', err);
    return res.status(500).json({ error: 'Erro interno ao processar imóveis no Neon.' });
  }
}
