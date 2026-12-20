import pg from 'pg';
import { verificarTokenAdmin } from './auth.js';

const { Pool } = pg;

function obterConnectionString() {
  const candidatas = [
    process.env.NEON_IMOVEIS_POSTGRES_URL,
    process.env.NEON_IMOVEIS_DATABASE_URL,
    process.env.POSTGRES_URL,
    process.env.DATABASE_URL
  ];

  const direta = candidatas.find((valor) => typeof valor === 'string' && valor.trim().length > 0);
  if (direta) return direta.trim();

  const chavePrefixada = Object.keys(process.env).find(
    (chave) =>
      chave.startsWith('NEON_IMOVEIS_') &&
      (chave.endsWith('_POSTGRES_URL') || chave.endsWith('_DATABASE_URL')) &&
      !chave.endsWith('_NO_SSL')
  );

  if (chavePrefixada && process.env[chavePrefixada]) {
    return process.env[chavePrefixada].trim();
  }

  const chaveGenerica = Object.keys(process.env).find(
    (chave) =>
      (chave.endsWith('_POSTGRES_URL') || chave.endsWith('_DATABASE_URL')) &&
      !chave.endsWith('_NO_SSL')
  );

  return chaveGenerica ? process.env[chaveGenerica].trim() : '';
}

const connectionString = obterConnectionString();

const pool = connectionString
  ? new Pool({
      connectionString,
      ssl: { rejectUnauthorized: false }
    })
  : null;

async function autorizarAdmin(req) {
  const consulta = await pool.query(
    "SELECT valor FROM config_site WHERE chave = 'senha_admin_hash' LIMIT 1"
  );
  const hashSalvo = consulta.rows[0]?.valor || '';
  return verificarTokenAdmin(req, hashSalvo);
}

export default async function handler(req, res) {
  if (!pool) {
    return res.status(500).json({
      error: 'Nenhuma variável de conexão PostgreSQL encontrada na Vercel.'
    });
  }

  try {
    if (req.method === 'GET') {
      const result = await pool.query(
        'SELECT id, titulo, tipo, negocio, preco, bairro, quartos, banheiros, area, descricao, imagens FROM imoveis ORDER BY id DESC'
      );
      return res.status(200).json(result.rows);
    }

    if (req.method === 'POST') {
      const autorizado = await autorizarAdmin(req);
      if (!autorizado) {
        return res.status(401).json({ error: 'Acesso não autorizado. Faça login no Painel Admin.' });
      }

      const {
        id,
        titulo,
        tipo,
        negocio,
        preco,
        bairro,
        quartos = 0,
        banheiros = 0,
        area,
        descricao,
        imagens = []
      } = req.body || {};

      if (!titulo || !preco || !bairro || !area || !descricao) {
        return res.status(400).json({ error: 'Campos obrigatórios não preenchidos.' });
      }

      const novoId = Number(id) || Date.now();
      const listaImagens = Array.isArray(imagens) ? imagens : [];

      const insert = await pool.query(
        `INSERT INTO imoveis
          (id, titulo, tipo, negocio, preco, bairro, quartos, banheiros, area, descricao, imagens)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11::jsonb)
         RETURNING id, titulo, tipo, negocio, preco, bairro, quartos, banheiros, area, descricao, imagens`,
        [
          novoId,
          titulo,
          tipo || 'Casa',
          negocio || 'Venda',
          preco,
          bairro,
          Number(quartos) || 0,
          Number(banheiros) || 0,
          area,
          descricao,
          JSON.stringify(listaImagens)
        ]
      );

      return res.status(201).json(insert.rows[0]);
    }

    if (req.method === 'DELETE') {
      const autorizado = await autorizarAdmin(req);
      if (!autorizado) {
        return res.status(401).json({ error: 'Acesso não autorizado. Faça login no Painel Admin.' });
      }

      const id = Number(req.query?.id || req.body?.id);
      if (!id) {
        return res.status(400).json({ error: 'ID do imóvel inválido.' });
      }

      await pool.query('DELETE FROM imoveis WHERE id = $1', [id]);
      return res.status(200).json({ ok: true });
    }

    res.setHeader('Allow', 'GET, POST, DELETE');
    return res.status(405).json({ error: 'Método não permitido.' });
  } catch (err) {
    console.error('Erro em /api/imoveis:', err);
    return res.status(500).json({
      error: `Erro no banco Neon: ${err.message}`
    });
  }
}
