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
        'SELECT id, titulo, tipo, negocio, preco, bairro, quartos, banheiros, area, descricao, imagens FROM imoveis ORDER BY id DESC'
      );
      return res.status(200).json(result.rows);
    }

    if (req.method === 'POST') {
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
    return res.status(500).json({ error: 'Erro interno ao acessar o banco Neon.' });
  }
}