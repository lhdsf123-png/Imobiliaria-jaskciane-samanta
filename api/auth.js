import crypto from 'crypto';
import pg from 'pg';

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

const TOKEN_SECRET =
  process.env.ADMIN_SESSION_SECRET ||
  crypto
    .createHash('sha256')
    .update(connectionString || 'fallback-session-secret')
    .digest('hex');

export function criarTokenAdmin(hashSalvo = '') {
  const exp = Date.now() + 1000 * 60 * 60 * 24; // 24 horas
  const assinaturaVersao = crypto
    .createHash('sha256')
    .update(`${hashSalvo || 'sem-senha'}:${TOKEN_SECRET}`)
    .digest('hex')
    .slice(0, 16);

  const payload = Buffer.from(JSON.stringify({ role: 'admin', exp, v: assinaturaVersao })).toString(
    'base64url'
  );
  const sig = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');
  return `${payload}.${sig}`;
}

export function verificarTokenAdmin(req, hashSalvo = '') {
  const authHeader = req.headers?.authorization || req.headers?.Authorization || '';
  if (!authHeader.startsWith('Bearer ')) return false;

  const token = authHeader.slice(7).trim();
  const partes = token.split('.');
  if (partes.length !== 2) return false;

  const [payload, sig] = partes;
  const esperado = crypto.createHmac('sha256', TOKEN_SECRET).update(payload).digest('base64url');

  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(esperado);
  if (sigBuf.length !== expBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expBuf)) return false;

  try {
    const dados = JSON.parse(Buffer.from(payload, 'base64url').toString('utf8'));
    if (dados?.role !== 'admin') return false;
    if (!dados?.exp || Date.now() > Number(dados.exp)) return false;

    const assinaturaVersao = crypto
      .createHash('sha256')
      .update(`${hashSalvo || 'sem-senha'}:${TOKEN_SECRET}`)
      .digest('hex')
      .slice(0, 16);

    return dados?.v === assinaturaVersao;
  } catch {
    return false;
  }
}

function hashSenha(senha) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derivado = crypto.scryptSync(senha, salt, 64).toString('hex');
  return `${salt}:${derivado}`;
}

function verificarSenha(senha, armazenada) {
  if (!armazenada || !armazenada.includes(':')) return false;
  const [salt, hashOriginal] = armazenada.split(':');
  const derivado = crypto.scryptSync(senha, salt, 64);
  const originalBuffer = Buffer.from(hashOriginal, 'hex');
  if (derivado.length !== originalBuffer.length) return false;
  return crypto.timingSafeEqual(derivado, originalBuffer);
}

export default async function handler(req, res) {
  if (!pool) {
    return res.status(500).json({
      error: 'Variável de conexão do banco Neon não encontrada.'
    });
  }

  const senhaInicial = process.env.SENHA_INICIAL_ADMIN || '1234';

  try {
    if (req.method === 'GET') {
      const result = await pool.query(
        "SELECT valor FROM config_site WHERE chave = 'senha_admin_hash' LIMIT 1"
      );
      const hashSalvo = result.rows[0]?.valor || '';
      const jaCriouSenha = Boolean(hashSalvo);
      const tokenValido = verificarTokenAdmin(req, hashSalvo);

      return res.status(200).json({ jaCriouSenha, autenticado: tokenValido });
    }

    if (req.method === 'POST') {
      const { acao, senha, novaSenha } = req.body || {};

      const consulta = await pool.query(
        "SELECT valor FROM config_site WHERE chave = 'senha_admin_hash' LIMIT 1"
      );
      const hashSalvo = consulta.rows[0]?.valor || '';
      const jaCriouSenha = Boolean(hashSalvo);

      if (acao === 'login') {
        if (!senha) {
          return res.status(400).json({ error: 'Digite a senha.' });
        }

        if (!jaCriouSenha) {
          if (senha === senhaInicial) {
            return res.status(200).json({
              ok: true,
              precisaCriarSenha: true
            });
          }
          return res.status(401).json({ error: 'Senha inicial incorreta.' });
        }

        if (verificarSenha(senha, hashSalvo)) {
          return res.status(200).json({
            ok: true,
            precisaCriarSenha: false,
            token: criarTokenAdmin(hashSalvo)
          });
        }

        return res.status(401).json({ error: 'Senha incorreta.' });
      }

      if (acao === 'criar_senha') {
        if (jaCriouSenha) {
          return res.status(400).json({
            error: 'A senha já foi criada anteriormente. Entre usando a sua senha.'
          });
        }

        if (!senha || senha !== senhaInicial) {
          return res.status(401).json({ error: 'Senha inicial inválida.' });
        }

        if (!novaSenha || String(novaSenha).trim().length < 4) {
          return res.status(400).json({
            error: 'Escolha uma nova senha com pelo menos 4 caracteres.'
          });
        }

        const novoHash = hashSenha(String(novaSenha).trim());

        await pool.query(
          `INSERT INTO config_site (chave, valor)
           VALUES ('senha_admin_hash', $1)
           ON CONFLICT (chave) DO UPDATE SET valor = EXCLUDED.valor`,
          [novoHash]
        );

        return res.status(200).json({
          ok: true,
          senhaCriada: true,
          token: criarTokenAdmin(novoHash)
        });
      }

      return res.status(400).json({ error: 'Ação inválida.' });
    }

    res.setHeader('Allow', 'GET, POST');
    return res.status(405).json({ error: 'Método não permitido.' });
  } catch (err) {
    console.error('Erro em /api/auth:', err);
    return res.status(500).json({
      error: `Erro ao processar autenticação no Neon: ${err.message}`
    });
  }
}