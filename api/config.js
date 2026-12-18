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
        "SELECT valor FROM config_site WHERE chave = 'foto_perfil' LIMIT 1"
      );
      return res.status(200).json({
        fotoPerfil: result.rows[0]?.valor || ''
      });
    }

    if (req.method === 'POST') {
      const autorizado = await autorizarAdmin(req);
      if (!autorizado) {
        return res.status(401).json({ error: 'Acesso não autorizado. Faça login no Painel Admin.' });
      }

      const { fotoPerfil = '' } = req.body || {};

      if (!fotoPerfil) {
        await pool.query("DELETE FROM config_site WHERE chave = 'foto_perfil'");
        return res.status(200).json({ fotoPerfil: '' });
      }

      await pool.query(
        `INSERT INTO config_site (chave, valor)
         VALUES ('foto_perfil', $1)
         ON CONFLICT (chave) DO UPDATE SET valor = EXCLUDED.valor`,
        [fotoPerfil]
      );

      return res.status(200).json({ fotoPerfil });
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Método não permitido.' });
  } catch (err) {
    console.error('Erro em /api/config:', err);
    return res.status(500).json({
      error: `Erro no banco Neon: ${err.message}`
    });
  }
}
