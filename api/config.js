import pg from 'pg';

const { Pool } = pg;

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false }
});

export default async function handler(req, res) {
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
    return res.status(500).json({ error: 'Erro interno ao salvar configuração no Neon.' });
  }
}