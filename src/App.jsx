import { useState, useEffect } from 'react';
import {
  Phone,
  MapPin,
  Bed,
  Bath,
  Maximize2,
  MessageCircle,
  Lock,
  Trash2,
  Pencil,
  Plus,
  X,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Images,
  Camera,
  Share2,
  Copy,
  Check,
  Search
} from 'lucide-react';
import { imoveis as imoveisIniciais } from './data/imoveis';
import './App.css';

const FOTO_PADRAO =
  "https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=800&q=80";

const FUNDO_HERO_IMOVEL =
  "https://blog.archtrends.com/wp-content/uploads/2018/04/fachadas-modernas-1.jpg";

function normalizarImoveis(lista) {
  return (lista || []).map((item) => ({
    ...item,
    id: Number(item.id),
    quartos: Number(item.quartos) || 0,
    banheiros: Number(item.banheiros) || 0,
    imagens:
      Array.isArray(item.imagens) && item.imagens.length > 0
        ? item.imagens
        : [item.imagem || FOTO_PADRAO]
  }));
}

function normalizarTexto(texto) {
  return String(texto || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .trim();
}

function extrairValorNumerico(texto) {
  if (typeof texto === 'number') return texto;
  if (!texto) return NaN;

  let limpo = String(texto).replace(/[^\d.,]/g, '');
  if (!limpo) return NaN;

  if (limpo.includes(',')) {
    limpo = limpo.replace(/\./g, '').replace(',', '.');
  } else {
    limpo = limpo.replace(/\./g, '');
  }

  const numero = Number(limpo);
  return Number.isFinite(numero) ? numero : NaN;
}

function comprimirImagem(arquivo, maxLargura = 800, qualidade = 0.68) {
  return new Promise((resolve, reject) => {
    const tipoArquivo = (arquivo?.type || '').toLowerCase();
    const nomeArquivo = (arquivo?.name || '').toLowerCase();

    if (
      tipoArquivo.includes('heic') ||
      tipoArquivo.includes('heif') ||
      nomeArquivo.endsWith('.heic') ||
      nomeArquivo.endsWith('.heif')
    ) {
      reject(
        new Error(
          'Formato HEIC/HEIF do celular não suportado pelo navegador. Converta para JPG/PNG ou use outro arquivo.'
        )
      );
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('Não foi possível ler o arquivo de imagem.'));
    reader.onload = (event) => {
      const resultadoLeitura = event.target?.result;
      if (!resultadoLeitura) {
        reject(new Error('Arquivo de imagem vazio.'));
        return;
      }

      const img = new Image();
      img.onerror = () =>
        reject(
          new Error('O navegador não conseguiu abrir esta foto. Tente outra imagem JPG ou PNG.')
        );
      img.onload = () => {
        try {
          let width = img.naturalWidth || img.width;
          let height = img.naturalHeight || img.height;

          if (!width || !height) {
            reject(new Error('Imagem sem dimensões válidas.'));
            return;
          }

          if (width > maxLargura) {
            height = Math.round((height * maxLargura) / width);
            width = maxLargura;
          }

          const canvas = document.createElement('canvas');
          canvas.width = width;
          canvas.height = height;

          const ctx = canvas.getContext('2d');
          ctx.fillStyle = '#ffffff';
          ctx.fillRect(0, 0, width, height);
          ctx.drawImage(img, 0, 0, width, height);

          resolve(canvas.toDataURL('image/jpeg', qualidade));
        } catch (err) {
          reject(err);
        }
      };

      img.src = resultadoLeitura;
    };

    reader.readAsDataURL(arquivo);
  });
}

function App() {
  const nomeMarcaTopo = "Jaksciane Imóveis";
  const nome = "Jaksciane Samanta";
  const whatsapp = "5564993215532";

  const [imoveis, setImoveis] = useState(() => normalizarImoveis(imoveisIniciais));
  const [carregando, setCarregando] = useState(true);
  const [salvando, setSalvando] = useState(false);
  const [editandoId, setEditandoId] = useState(null);

  const [fotoPerfil, setFotoPerfil] = useState('');
  const [menuAberto, setMenuAberto] = useState(false);
  const [busca, setBusca] = useState('');
  const [filtro, setFiltro] = useState('Todos');
  const [filtroBairro, setFiltroBairro] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('Todos');
  const [filtroQuartos, setFiltroQuartos] = useState('0');
  const [valorMin, setValorMin] = useState('');
  const [valorMax, setValorMax] = useState('');
  const [tokenAdmin, setTokenAdmin] = useState(() => sessionStorage.getItem('token_admin') || '');
  const [isAdmin, setIsAdmin] = useState(() => Boolean(sessionStorage.getItem('token_admin')));

  // Estados de autenticação e criação da senha própria no Neon
  const [mostrarLogin, setMostrarLogin] = useState(false);
  const [jaCriouSenha, setJaCriouSenha] = useState(false);
  const [etapaCriarSenha, setEtapaCriarSenha] = useState(false);
  const [senhaInicialUsada, setSenhaInicialUsada] = useState('');
  const [senhaDigitada, setSenhaDigitada] = useState('');
  const [novaSenha, setNovaSenha] = useState('');
  const [confirmarNovaSenha, setConfirmarNovaSenha] = useState('');
  const [erroLogin, setErroLogin] = useState('');
  const [enviandoAuth, setEnviandoAuth] = useState(false);

  // Modal de carrossel do imóvel
  const [imovelSelecionado, setImovelSelecionado] = useState(null);
  const [indiceFoto, setIndiceFoto] = useState(0);

  // Modal de compartilhar
  const [imovelCompartilhar, setImovelCompartilhar] = useState(null);
  const [copiado, setCopiado] = useState(false);

  // Campos de fotos no painel admin
  const [linksFotosTexto, setLinksFotosTexto] = useState('');
  const [fotosUpload, setFotosUpload] = useState([]);

  const [novoImovel, setNovoImovel] = useState({
    titulo: '',
    tipo: 'Casa',
    negocio: 'Venda',
    preco: '',
    bairro: '',
    quartos: 0,
    banheiros: 0,
    area: '',
    descricao: ''
  });

  const salvarSessaoAdmin = (token) => {
    if (token) {
      setTokenAdmin(token);
      setIsAdmin(true);
      sessionStorage.setItem('token_admin', token);
    } else {
      setTokenAdmin('');
      setIsAdmin(false);
      setEditandoId(null);
      sessionStorage.removeItem('token_admin');
    }
  };

  useEffect(() => {
    let ativo = true;

    async function carregarDados() {
      try {
        const tokenAtual = sessionStorage.getItem('token_admin') || '';
        const [resImoveis, resConfig, resAuth] = await Promise.all([
          fetch('/api/imoveis'),
          fetch('/api/config'),
          fetch('/api/auth', {
            headers: tokenAtual ? { Authorization: `Bearer ${tokenAtual}` } : {}
          })
        ]);

        if (resImoveis.ok) {
          const dadosImoveis = await resImoveis.json();
          if (ativo && Array.isArray(dadosImoveis)) {
            setImoveis(normalizarImoveis(dadosImoveis));
          }
        }

        if (resConfig.ok) {
          const dadosConfig = await resConfig.json();
          if (ativo && typeof dadosConfig?.fotoPerfil === 'string') {
            setFotoPerfil(dadosConfig.fotoPerfil);
          }
        }

        if (resAuth.ok) {
          const dadosAuth = await resAuth.json();
          if (ativo) {
            setJaCriouSenha(Boolean(dadosAuth?.jaCriouSenha));
            if (tokenAtual && !dadosAuth?.autenticado) {
              salvarSessaoAdmin('');
            }
          }
        }
      } catch (err) {
        console.error('Erro ao carregar dados do Neon:', err);
      } finally {
        if (ativo) setCarregando(false);
      }
    }

    carregarDados();
    return () => {
      ativo = false;
    };
  }, []);

  const abrirGaleria = (imovel) => {
    setImovelSelecionado(imovel);
    setIndiceFoto(0);
  };

  const fecharGaleria = () => {
    setImovelSelecionado(null);
    setIndiceFoto(0);
  };

  const fotoAnterior = () => {
    setImovelSelecionado((atual) => {
      if (!atual) return atual;
      setIndiceFoto((prev) => (prev === 0 ? atual.imagens.length - 1 : prev - 1));
      return atual;
    });
  };

  const proximaFoto = () => {
    setImovelSelecionado((atual) => {
      if (!atual) return atual;
      setIndiceFoto((prev) => (prev === atual.imagens.length - 1 ? 0 : prev + 1));
      return atual;
    });
  };

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (imovelSelecionado) {
          fecharGaleria();
        } else if (menuAberto) {
          setMenuAberto(false);
        }
      } else if (imovelSelecionado && e.key === 'ArrowLeft') {
        fotoAnterior();
      } else if (imovelSelecionado && e.key === 'ArrowRight') {
        proximaFoto();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [imovelSelecionado, menuAberto]);

  const bairrosDisponiveis = Array.from(
    new Set(imoveis.map((item) => (item.bairro || '').trim()).filter(Boolean))
  ).sort((a, b) => a.localeCompare(b, 'pt-BR'));

  const contagensNegocio = {
    Todos: imoveis.length,
    Venda: imoveis.filter((item) => item.negocio === 'Venda').length,
    Aluguel: imoveis.filter((item) => item.negocio === 'Aluguel').length
  };

  const termoBusca = normalizarTexto(busca);
  const bairroBusca = normalizarTexto(filtroBairro);
  const minNum = valorMin.trim() ? extrairValorNumerico(valorMin) : null;
  const maxNum = valorMax.trim() ? extrairValorNumerico(valorMax) : null;
  const quartosMin = Number(filtroQuartos) || 0;

  const imoveisFiltrados = imoveis.filter((imovel) => {
    const passouNegocio = filtro === 'Todos' || imovel.negocio === filtro;
    if (!passouNegocio) return false;

    const passouTipo = filtroTipo === 'Todos' || imovel.tipo === filtroTipo;
    if (!passouTipo) return false;

    if (termoBusca) {
      const textoCompleto = normalizarTexto(
        `${imovel.titulo} ${imovel.bairro} ${imovel.descricao} ${imovel.tipo} ${imovel.negocio}`
      );
      if (!textoCompleto.includes(termoBusca)) return false;
    }

    if (bairroBusca) {
      const bairroImovel = normalizarTexto(imovel.bairro);
      if (!bairroImovel.includes(bairroBusca)) return false;
    }

    if (quartosMin > 0 && (Number(imovel.quartos) || 0) < quartosMin) {
      return false;
    }

    const precoImovel = extrairValorNumerico(imovel.preco);

    if (minNum !== null && !Number.isNaN(minNum)) {
      if (Number.isNaN(precoImovel) || precoImovel < minNum) return false;
    }

    if (maxNum !== null && !Number.isNaN(maxNum)) {
      if (Number.isNaN(precoImovel) || precoImovel > maxNum) return false;
    }

    return true;
  });

  const quantidadeFiltrosAtivos = [
    filtro !== 'Todos',
    Boolean(busca.trim()),
    Boolean(filtroBairro.trim()),
    filtroTipo !== 'Todos',
    quartosMin > 0,
    Boolean(valorMin.trim()),
    Boolean(valorMax.trim())
  ].filter(Boolean).length;

  const limparFiltrosPesquisa = () => {
    setFiltro('Todos');
    setBusca('');
    setFiltroBairro('');
    setFiltroTipo('Todos');
    setFiltroQuartos('0');
    setValorMin('');
    setValorMax('');
  };

  const gerarLinkWhatsApp = (imovel) => {
    const mensagem = imovel
      ? `Olá, Jaksciane! Vi o imóvel *${imovel.titulo}* (${imovel.preco}) no seu site e gostaria de mais informações.`
      : `Olá, Jaksciane! Vim pelo seu site e gostaria de saber mais sobre os imóveis disponíveis.`;
    return `https://wa.me/${whatsapp}?text=${encodeURIComponent(mensagem)}`;
  };

  const montarTextoCompartilhamento = (imovel) => {
    const urlSite = window.location.href;
    const linhas = [
      `🏡 *${imovel.titulo}*`,
      `💰 Valor: ${imovel.preco}`,
      `📌 Finalidade: ${imovel.negocio}${imovel.tipo ? ` • ${imovel.tipo}` : ''}`,
      `📍 Bairro: ${imovel.bairro}`,
      [
        imovel.area ? `📐 Área: ${imovel.area}` : '',
        imovel.quartos > 0 ? `🛏️ Quartos: ${imovel.quartos}` : '',
        imovel.banheiros > 0 ? `🚿 Banheiros: ${imovel.banheiros}` : ''
      ]
        .filter(Boolean)
        .join(' | '),
      imovel.descricao ? `\n📝 ${imovel.descricao}` : '',
      `\n📞 Contato: ${nome} (${whatsapp})`,
      `🔗 ${urlSite}`
    ].filter(Boolean);

    return linhas.join('\n');
  };

  const converterImagemParaArquivo = async (src, indice) => {
    const resposta = await fetch(src);
    const blob = await resposta.blob();
    const extensao = blob.type.includes('png') ? 'png' : 'jpg';
    return new File([blob], `imovel-foto-${indice + 1}.${extensao}`, {
      type: blob.type || 'image/jpeg'
    });
  };

  const compartilharImovel = async (e, imovel) => {
    e.stopPropagation();
    const texto = montarTextoCompartilhamento(imovel);
    const urlSite = window.location.href;
    const fotos = imovel.imagens || [FOTO_PADRAO];

    if (navigator.share) {
      try {
        const arquivosFotos = [];
        for (let i = 0; i < fotos.length; i++) {
          try {
            const arquivo = await converterImagemParaArquivo(fotos[i], i);
            arquivosFotos.push(arquivo);
          } catch {
            // Ignora foto caso bloqueie CORS
          }
        }

        const payloadComFotos = {
          title: `${imovel.titulo} - ${imovel.preco}`,
          text: texto,
          url: urlSite,
          files: arquivosFotos
        };

        if (arquivosFotos.length > 0 && navigator.canShare?.(payloadComFotos)) {
          await navigator.share(payloadComFotos);
          return;
        }

        await navigator.share({
          title: `${imovel.titulo} - ${imovel.preco}`,
          text: texto,
          url: urlSite
        });
        return;
      } catch (err) {
        if (err?.name === 'AbortError') return;
      }
    }

    setCopiado(false);
    setImovelCompartilhar(imovel);
  };

  const copiarTextoCompartilhamento = async (imovel) => {
    const texto = montarTextoCompartilhamento(imovel);
    try {
      await navigator.clipboard.writeText(texto);
      setCopiado(true);
      setTimeout(() => setCopiado(false), 2500);
    } catch {
      alert('Não foi possível copiar automaticamente. Selecione e copie o texto exibido.');
    }
  };

  const salvarFotoPerfilNoBanco = async (novaFoto) => {
    const fotoAnterior = fotoPerfil;
    setFotoPerfil(novaFoto);

    try {
      const resp = await fetch('/api/config', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(tokenAdmin ? { Authorization: `Bearer ${tokenAdmin}` } : {})
        },
        body: JSON.stringify({ fotoPerfil: novaFoto })
      });

      const dados = await resp.json().catch(() => ({}));

      if (!resp.ok) {
        setFotoPerfil(fotoAnterior);
        if (resp.status === 401) {
          salvarSessaoAdmin('');
          alert('Sua sessão expirou ou não foi autorizada. Entre novamente no Painel Admin.');
        } else {
          alert(dados.error || `Erro HTTP ${resp.status} ao salvar a foto de perfil no banco.`);
        }
      }
    } catch (err) {
      setFotoPerfil(fotoAnterior);
      alert(`Erro de conexão ao salvar a foto de perfil: ${err.message}`);
    }
  };

  const handleSelecionarFotoPerfil = async (e) => {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;

    try {
      const fotoComprimida = await comprimirImagem(arquivo, 280, 0.6);
      await salvarFotoPerfilNoBanco(fotoComprimida);
    } catch (err) {
      alert(err.message || 'Erro ao processar a foto selecionada.');
    } finally {
      e.target.value = '';
    }
  };

  const handleSelecionarArquivos = async (e) => {
    const arquivos = Array.from(e.target.files || []);
    if (arquivos.length === 0) return;

    try {
      const fotosComprimidas = await Promise.all(
        arquivos.map((arquivo) => comprimirImagem(arquivo, 800, 0.68))
      );
      setFotosUpload((prev) => [...prev, ...fotosComprimidas]);
    } catch (err) {
      alert(err.message || 'Erro ao processar uma das fotos.');
    } finally {
      e.target.value = '';
    }
  };

  const removerFotoUpload = (indexRemover) => {
    setFotosUpload((prev) => prev.filter((_, idx) => idx !== indexRemover));
  };

  const iniciarEdicao = (e, imovel) => {
    e.stopPropagation();
    setEditandoId(imovel.id);
    setNovoImovel({
      titulo: imovel.titulo || '',
      tipo: imovel.tipo || 'Casa',
      negocio: imovel.negocio || 'Venda',
      preco: imovel.preco || '',
      bairro: imovel.bairro || '',
      quartos: imovel.quartos || 0,
      banheiros: imovel.banheiros || 0,
      area: imovel.area || '',
      descricao: imovel.descricao || ''
    });

    const fotos = Array.isArray(imovel.imagens) ? imovel.imagens : [];
    const uploads = fotos.filter((src) => src.startsWith('data:'));
    const links = fotos.filter((src) => !src.startsWith('data:'));
    setFotosUpload(uploads);
    setLinksFotosTexto(links.join('\n'));

    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const cancelarEdicao = () => {
    setEditandoId(null);
    setNovoImovel({
      titulo: '',
      tipo: 'Casa',
      negocio: 'Venda',
      preco: '',
      bairro: '',
      quartos: 0,
      banheiros: 0,
      area: '',
      descricao: ''
    });
    setLinksFotosTexto('');
    setFotosUpload([]);
  };

  const abrirModalLogin = async () => {
    setSenhaDigitada('');
    setNovaSenha('');
    setConfirmarNovaSenha('');
    setSenhaInicialUsada('');
    setErroLogin('');
    setEtapaCriarSenha(false);
    setMostrarLogin(true);

    try {
      const resp = await fetch('/api/auth');
      if (resp.ok) {
        const dados = await resp.json();
        setJaCriouSenha(Boolean(dados?.jaCriouSenha));
      }
    } catch {
      // Mantém estado atual em caso de falha momentânea
    }
  };

  const fazerLogin = async (e) => {
    e.preventDefault();
    if (enviandoAuth) return;

    setErroLogin('');
    setEnviandoAuth(true);

    try {
      const resp = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          acao: 'login',
          senha: senhaDigitada
        })
      });

      const dados = await resp.json().catch(() => ({}));

      if (!resp.ok) {
        setErroLogin(dados.error || 'Senha incorreta.');
        return;
      }

      if (dados.precisaCriarSenha) {
        setSenhaInicialUsada(senhaDigitada);
        setEtapaCriarSenha(true);
        setNovaSenha('');
        setConfirmarNovaSenha('');
        setErroLogin('');
        return;
      }

      salvarSessaoAdmin(dados.token || '');
      setMostrarLogin(false);
      setSenhaDigitada('');
      setErroLogin('');
    } catch {
      setErroLogin('Erro de conexão ao verificar a senha.');
    } finally {
      setEnviandoAuth(false);
    }
  };

  const salvarNovaSenha = async (e) => {
    e.preventDefault();
    if (enviandoAuth) return;

    setErroLogin('');

    if (novaSenha.trim().length < 4) {
      setErroLogin('A nova senha deve ter pelo menos 4 caracteres.');
      return;
    }

    if (novaSenha !== confirmarNovaSenha) {
      setErroLogin('As senhas não conferem.');
      return;
    }

    setEnviandoAuth(true);
    try {
      const resp = await fetch('/api/auth', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          acao: 'criar_senha',
          senha: senhaInicialUsada,
          novaSenha: novaSenha.trim()
        })
      });

      const dados = await resp.json().catch(() => ({}));

      if (!resp.ok) {
        setErroLogin(dados.error || 'Não foi possível criar a senha.');
        return;
      }

      setJaCriouSenha(true);
      setEtapaCriarSenha(false);
      setSenhaInicialUsada('');
      setSenhaDigitada('');
      setNovaSenha('');
      setConfirmarNovaSenha('');
      setMostrarLogin(false);
      salvarSessaoAdmin(dados.token || '');
    } catch {
      setErroLogin('Erro de conexão ao salvar a nova senha.');
    } finally {
      setEnviandoAuth(false);
    }
  };

  const adicionarImovel = async (e) => {
    e.preventDefault();
    if (salvando) return;

    const linksDigitados = linksFotosTexto
      .split('\n')
      .map((linha) => linha.trim())
      .filter(Boolean);

    const todasFotos = [...fotosUpload, ...linksDigitados];
    const estaEditando = editandoId !== null;

    const item = {
      ...novoImovel,
      id: estaEditando ? editandoId : Date.now(),
      quartos: Number(novoImovel.quartos) || 0,
      banheiros: Number(novoImovel.banheiros) || 0,
      imagens: todasFotos.length > 0 ? todasFotos : [FOTO_PADRAO]
    };

    setSalvando(true);
    try {
      const resp = await fetch('/api/imoveis', {
        method: estaEditando ? 'PUT' : 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(tokenAdmin ? { Authorization: `Bearer ${tokenAdmin}` } : {})
        },
        body: JSON.stringify(item)
      });

      const dados = await resp.json().catch(() => ({}));

      if (!resp.ok) {
        if (resp.status === 401) {
          salvarSessaoAdmin('');
          alert('Sua sessão expirou. Faça login novamente no Painel Admin.');
        } else {
          alert(dados.error || 'Erro ao salvar o imóvel no banco Neon.');
        }
        return;
      }

      const imovelNormalizado = normalizarImoveis([dados])[0];

      if (estaEditando) {
        setImoveis((prev) =>
          prev.map((atual) => (atual.id === editandoId ? imovelNormalizado : atual))
        );
        if (imovelSelecionado?.id === editandoId) {
          setImovelSelecionado(imovelNormalizado);
        }
      } else {
        setImoveis((prev) => [imovelNormalizado, ...prev]);
      }

      cancelarEdicao();
    } catch (err) {
      alert(`Erro de conexão ao salvar o imóvel: ${err.message}`);
    } finally {
      setSalvando(false);
    }
  };

  const excluirImovel = async (id) => {
    if (!window.confirm('Tem certeza que deseja excluir este imóvel?')) return;

    try {
      const resp = await fetch(`/api/imoveis?id=${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: {
          ...(tokenAdmin ? { Authorization: `Bearer ${tokenAdmin}` } : {})
        }
      });

      const dados = await resp.json().catch(() => ({}));

      if (!resp.ok) {
        if (resp.status === 401) {
          salvarSessaoAdmin('');
          alert('Sua sessão expirou. Faça login novamente no Painel Admin.');
        } else {
          alert(dados.error || 'Erro ao excluir o imóvel do banco Neon.');
        }
        return;
      }

      setImoveis((prev) => prev.filter((item) => item.id !== id));
      if (editandoId === id) {
        cancelarEdicao();
      }
      if (imovelSelecionado?.id === id) {
        fecharGaleria();
      }
      if (imovelCompartilhar?.id === id) {
        setImovelCompartilhar(null);
      }
    } catch (err) {
      alert(`Erro de conexão ao excluir o imóvel: ${err.message}`);
    }
  };

  return (
    <div className="container">
      {/* Barra superior fixa com logo em arte e botão de lupa */}
      <nav className="topbar">
        <div className="topbar-inner">
          <button
            type="button"
            className="btn-menu-riscos"
            onClick={() => setMenuAberto((prev) => !prev)}
            aria-label="Abrir pesquisa e filtros"
            aria-expanded={menuAberto}
          >
            <Search size={22} />
            {quantidadeFiltrosAtivos > 0 && (
              <span className="badge-filtros">{quantidadeFiltrosAtivos}</span>
            )}
          </button>

          <div className="art-logo-jaksciane" aria-label={nomeMarcaTopo}>
            <svg viewBox="0 0 540 120" className="art-svg" role="img">
              <defs>
                <linearGradient id="ouroGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#fef08a" />
                  <stop offset="50%" stopColor="#eab308" />
                  <stop offset="100%" stopColor="#b45309" />
                </linearGradient>
              </defs>
              <path
                d="M28 62 L72 22 L116 62 M40 54 L40 98 L104 98 L104 54"
                fill="none"
                stroke="url(#ouroGrad)"
                strokeWidth="3.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="72" cy="70" r="9" fill="none" stroke="#eab308" strokeWidth="2.5" />
              <line x1="72" y1="79" x2="72" y2="96" stroke="#eab308" strokeWidth="2.5" />
              <line x1="136" y1="30" x2="515" y2="30" stroke="rgba(234,179,8,0.35)" strokeWidth="1.2" />
              <line x1="136" y1="94" x2="515" y2="94" stroke="rgba(234,179,8,0.35)" strokeWidth="1.2" />
              <text
                x="140"
                y="67"
                fill="url(#ouroGrad)"
                fontFamily="Georgia, 'Times New Roman', serif"
                fontSize="36"
                fontWeight="700"
                letterSpacing="3"
              >
                JAKSCIANE
              </text>
              <text
                x="142"
                y="87"
                fill="#faf8f5"
                fontFamily="'Segoe UI', sans-serif"
                fontSize="13"
                fontWeight="700"
                letterSpacing="9"
              >
                IMÓVEIS
              </text>
            </svg>
          </div>

          <a
            href={gerarLinkWhatsApp()}
            target="_blank"
            rel="noopener noreferrer"
            className="topbar-whatsapp"
            title="Falar no WhatsApp"
          >
            <MessageCircle size={18} />
          </a>
        </div>
      </nav>

      {/* Aba lateral (Drawer) de Pesquisa e Filtros */}
      {menuAberto && (
        <div className="drawer-overlay" onClick={() => setMenuAberto(false)}>
          <aside className="drawer-lateral" onClick={(e) => e.stopPropagation()}>
            <div className="drawer-header">
              <div>
                <h3>Pesquisa e Filtros</h3>
                <p>Refine os imóveis disponíveis</p>
              </div>
              <button
                type="button"
                className="btn-fechar-drawer"
                onClick={() => setMenuAberto(false)}
                aria-label="Fechar aba de pesquisa"
              >
                <X size={20} />
              </button>
            </div>

            <div className="drawer-corpo">
              <div className="filtro-campo">
                <label htmlFor="drawer-busca">Palavra-chave</label>
                <div className="barra-pesquisa-topo">
                  <Search size={17} className="icone-pesquisa" />
                  <input
                    id="drawer-busca"
                    type="text"
                    placeholder="Título, bairro, descrição..."
                    value={busca}
                    onChange={(e) => setBusca(e.target.value)}
                    autoFocus
                  />
                  {busca && (
                    <button
                      type="button"
                      className="btn-limpar-busca"
                      onClick={() => setBusca('')}
                      title="Limpar pesquisa"
                    >
                      <X size={15} />
                    </button>
                  )}
                </div>
              </div>

              <div className="filtro-campo">
                <label>Finalidade</label>
                <div className="drawer-pills">
                  {['Todos', 'Venda', 'Aluguel'].map((opcao) => (
                    <button
                      key={opcao}
                      type="button"
                      className={`btn-filtro ${filtro === opcao ? 'ativo' : ''}`}
                      onClick={() => setFiltro(opcao)}
                    >
                      {opcao} ({contagensNegocio[opcao]})
                    </button>
                  ))}
                </div>
              </div>

              <div className="filtro-campo">
                <label htmlFor="drawer-bairro">Bairro</label>
                <input
                  id="drawer-bairro"
                  type="text"
                  list="lista-bairros"
                  placeholder="Ex: Centro, Turista..."
                  value={filtroBairro}
                  onChange={(e) => setFiltroBairro(e.target.value)}
                />
                <datalist id="lista-bairros">
                  {bairrosDisponiveis.map((bairro) => (
                    <option key={bairro} value={bairro} />
                  ))}
                </datalist>
              </div>

              <div className="filtro-campo">
                <label htmlFor="drawer-tipo">Tipo de imóvel</label>
                <select
                  id="drawer-tipo"
                  value={filtroTipo}
                  onChange={(e) => setFiltroTipo(e.target.value)}
                >
                  <option value="Todos">Todos os tipos</option>
                  <option value="Casa">Casa</option>
                  <option value="Apartamento">Apartamento</option>
                  <option value="Terreno">Terreno</option>
                  <option value="Comercial">Comercial</option>
                </select>
              </div>

              <div className="filtro-campo">
                <label htmlFor="drawer-quartos">Quartos (mínimo)</label>
                <select
                  id="drawer-quartos"
                  value={filtroQuartos}
                  onChange={(e) => setFiltroQuartos(e.target.value)}
                >
                  <option value="0">Qualquer quantidade</option>
                  <option value="1">1+ quarto</option>
                  <option value="2">2+ quartos</option>
                  <option value="3">3+ quartos</option>
                  <option value="4">4+ quartos</option>
                </select>
              </div>

              <div className="drawer-valores-grid">
                <div className="filtro-campo">
                  <label htmlFor="drawer-min">Valor mín. (R$)</label>
                  <input
                    id="drawer-min"
                    type="text"
                    inputMode="numeric"
                    placeholder="150.000"
                    value={valorMin}
                    onChange={(e) => setValorMin(e.target.value)}
                  />
                </div>

                <div className="filtro-campo">
                  <label htmlFor="drawer-max">Valor máx. (R$)</label>
                  <input
                    id="drawer-max"
                    type="text"
                    inputMode="numeric"
                    placeholder="400.000"
                    value={valorMax}
                    onChange={(e) => setValorMax(e.target.value)}
                  />
                </div>
              </div>
            </div>

            <div className="drawer-footer">
              {quantidadeFiltrosAtivos > 0 && (
                <button
                  type="button"
                  className="btn-limpar-filtro"
                  onClick={limparFiltrosPesquisa}
                >
                  Limpar filtros
                </button>
              )}
              <button
                type="button"
                className="btn-aplicar-drawer"
                onClick={() => setMenuAberto(false)}
              >
                Ver {imoveisFiltrados.length}{' '}
                {imoveisFiltrados.length === 1 ? 'imóvel' : 'imóveis'}
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Cabeçalho Pessoal com fundo de imóvel */}
      <header
        className="hero"
        style={{ backgroundImage: `url(${FUNDO_HERO_IMOVEL})` }}
      >
        <div className="hero-content animar-entrada">
          {fotoPerfil && (
            <img
              src={fotoPerfil}
              alt={nome}
              className="avatar"
            />
          )}
          <h1>{nome}</h1>
          <p className="subtitle">Divulgação de Imóveis</p>
          <p className="bio">
            Confira as opções disponíveis para venda e aluguel. Atendimento online e direto pelo WhatsApp.
          </p>
          <a
            href={gerarLinkWhatsApp()}
            target="_blank"
            rel="noopener noreferrer"
            className="btn-whatsapp-hero"
          >
            <MessageCircle size={20} /> Falar com Jaksciane
          </a>
        </div>
      </header>

      <main className="main">
        {/* Botões rápidos de finalidade */}
        <div className="filtros-rapidos" role="tablist" aria-label="Filtrar por finalidade">
          {['Todos', 'Venda', 'Aluguel'].map((opcao) => (
            <button
              key={opcao}
              type="button"
              role="tab"
              aria-selected={filtro === opcao}
              className={`btn-filtro ${filtro === opcao ? 'ativo' : ''}`}
              onClick={() => setFiltro(opcao)}
            >
              {opcao} ({contagensNegocio[opcao]})
            </button>
          ))}
        </div>

        {/* PAINEL ADMIN */}
        {isAdmin && (
          <section className="admin-panel animar-entrada">
            <div className="admin-header">
              <h2>
                <Lock size={20} />{' '}
                {editandoId
                  ? 'Painel Admin — Editar Imóvel'
                  : 'Painel Admin — Cadastrar Imóvel'}
              </h2>
              <button className="btn-sair" onClick={() => salvarSessaoAdmin('')}>
                <LogOut size={16} /> Sair
              </button>
            </div>

            <div className="perfil-admin-box">
              <div className="perfil-admin-info">
                {fotoPerfil ? (
                  <img src={fotoPerfil} alt={nome} className="avatar-mini" />
                ) : (
                  <div className="avatar-vazio">Sem foto</div>
                )}
                <div>
                  <strong>Foto de perfil</strong>
                  <p>Opcional — centralizada automaticamente no topo do site</p>
                </div>
              </div>

              <div className="perfil-admin-acoes">
                <label className="btn-escolher-foto">
                  <Camera size={15} />
                  {fotoPerfil ? 'Trocar foto' : 'Adicionar foto'}
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/webp,image/*"
                    onChange={handleSelecionarFotoPerfil}
                    hidden
                  />
                </label>

                {fotoPerfil && (
                  <button
                    type="button"
                    className="btn-remover-perfil"
                    onClick={() => salvarFotoPerfilNoBanco('')}
                  >
                    Remover
                  </button>
                )}
              </div>
            </div>

            <form onSubmit={adicionarImovel} className="admin-form">
              <div className="campo-grupo">
                <label htmlFor="campo-titulo" className="campo-legenda">
                  Título da postagem
                </label>
                <input
                  id="campo-titulo"
                  type="text"
                  placeholder="Ex: Casa 3 quartos com piscina"
                  value={novoImovel.titulo}
                  onChange={(e) => setNovoImovel({ ...novoImovel, titulo: e.target.value })}
                  required
                />
              </div>

              <div className="form-row">
                <div className="campo-grupo">
                  <label htmlFor="campo-tipo" className="campo-legenda">
                    Tipo de imóvel
                  </label>
                  <select
                    id="campo-tipo"
                    value={novoImovel.tipo}
                    onChange={(e) => setNovoImovel({ ...novoImovel, tipo: e.target.value })}
                  >
                    <option value="Casa">Casa</option>
                    <option value="Apartamento">Apartamento</option>
                    <option value="Terreno">Terreno</option>
                    <option value="Comercial">Comercial</option>
                  </select>
                </div>

                <div className="campo-grupo">
                  <label htmlFor="campo-negocio" className="campo-legenda">
                    Finalidade
                  </label>
                  <select
                    id="campo-negocio"
                    value={novoImovel.negocio}
                    onChange={(e) => setNovoImovel({ ...novoImovel, negocio: e.target.value })}
                  >
                    <option value="Venda">Venda</option>
                    <option value="Aluguel">Aluguel</option>
                  </select>
                </div>
              </div>

              <div className="form-row">
                <div className="campo-grupo">
                  <label htmlFor="campo-preco" className="campo-legenda">
                    Valor
                  </label>
                  <input
                    id="campo-preco"
                    type="text"
                    placeholder="Ex: R$ 350.000"
                    value={novoImovel.preco}
                    onChange={(e) => setNovoImovel({ ...novoImovel, preco: e.target.value })}
                    required
                  />
                </div>

                <div className="campo-grupo">
                  <label htmlFor="campo-bairro" className="campo-legenda">
                    Bairro
                  </label>
                  <input
                    id="campo-bairro"
                    type="text"
                    placeholder="Ex: Centro"
                    value={novoImovel.bairro}
                    onChange={(e) => setNovoImovel({ ...novoImovel, bairro: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="form-row">
                <div className="campo-grupo">
                  <label htmlFor="campo-quartos" className="campo-legenda">
                    Quantidade de quartos
                  </label>
                  <input
                    id="campo-quartos"
                    type="number"
                    min="0"
                    value={novoImovel.quartos}
                    onChange={(e) => setNovoImovel({ ...novoImovel, quartos: e.target.value })}
                  />
                </div>

                <div className="campo-grupo">
                  <label htmlFor="campo-banheiros" className="campo-legenda">
                    Quantidade de banheiros
                  </label>
                  <input
                    id="campo-banheiros"
                    type="number"
                    min="0"
                    value={novoImovel.banheiros}
                    onChange={(e) => setNovoImovel({ ...novoImovel, banheiros: e.target.value })}
                  />
                </div>

                <div className="campo-grupo">
                  <label htmlFor="campo-area" className="campo-legenda">
                    Área
                  </label>
                  <input
                    id="campo-area"
                    type="text"
                    placeholder="Ex: 120m²"
                    value={novoImovel.area}
                    onChange={(e) => setNovoImovel({ ...novoImovel, area: e.target.value })}
                    required
                  />
                </div>
              </div>

              <div className="fotos-box">
                <label htmlFor="campo-fotos-upload" className="label-fotos">
                  Fotos do imóvel (envie várias fotos ou cole links abaixo)
                </label>
                <input
                  id="campo-fotos-upload"
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/*"
                  multiple
                  onChange={handleSelecionarArquivos}
                />

                {fotosUpload.length > 0 && (
                  <div className="preview-fotos">
                    {fotosUpload.map((src, idx) => (
                      <div key={idx} className="preview-item">
                        <img src={src} alt={`Foto ${idx + 1}`} />
                        <button
                          type="button"
                          className="btn-remover-foto"
                          onClick={() => removerFotoUpload(idx)}
                          title="Remover foto"
                        >
                          <X size={14} />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                <label htmlFor="campo-links-fotos" className="campo-legenda">
                  Links de fotos (um link por linha — opcional)
                </label>
                <textarea
                  id="campo-links-fotos"
                  placeholder="https://exemplo.com/foto1.jpg"
                  rows="3"
                  value={linksFotosTexto}
                  onChange={(e) => setLinksFotosTexto(e.target.value)}
                />
              </div>

              <div className="campo-grupo">
                <label htmlFor="campo-descricao" className="campo-legenda">
                  Descrição do imóvel
                </label>
                <textarea
                  id="campo-descricao"
                  placeholder="Ex: Casa ampla com garagem e área gourmet"
                  rows="3"
                  value={novoImovel.descricao}
                  onChange={(e) => setNovoImovel({ ...novoImovel, descricao: e.target.value })}
                  required
                />
              </div>

              <div className="acoes-form-admin">
                <button type="submit" className="btn-adicionar" disabled={salvando}>
                  {editandoId ? <Check size={18} /> : <Plus size={18} />}
                  {salvando
                    ? 'Salvando...'
                    : editandoId
                    ? 'Salvar alterações'
                    : 'Publicar Imóvel'}
                </button>
                {editandoId && (
                  <button
                    type="button"
                    className="btn-cancelar-edicao"
                    onClick={cancelarEdicao}
                    disabled={salvando}
                  >
                    Cancelar edição
                  </button>
                )}
              </div>
            </form>
          </section>
        )}

        {/* Lista de Imóveis */}
        {carregando ? (
          <p style={{ textAlign: 'center', color: '#57534e', padding: '1.5rem' }}>
            Carregando imóveis...
          </p>
        ) : imoveisFiltrados.length === 0 ? (
          <p className="sem-resultados">
            Nenhum imóvel encontrado com os filtros selecionados.
          </p>
        ) : (
          <div className="grid-imoveis">
            {imoveisFiltrados.map((imovel, index) => {
              const fotos = imovel.imagens || [FOTO_PADRAO];
              return (
                <article
                  key={imovel.id}
                  className="card card-clicavel"
                  style={{ animationDelay: `${index * 0.06}s` }}
                  onClick={() => abrirGaleria(imovel)}
                >
                  <div className="card-imagem" title="Clique para ver o carrossel de fotos">
                    <img src={fotos[0]} alt={imovel.titulo} />
                    <div className="card-imagem-overlay">
                      <span>Ver fotos</span>
                    </div>
                    <span className="badge">{imovel.negocio}</span>
                    <span className="contador-fotos">
                      <Images size={13} /> {fotos.length} {fotos.length === 1 ? 'foto' : 'fotos'}
                    </span>
                    {isAdmin && (
                      <div className="admin-card-acoes">
                        <button
                          type="button"
                          className="btn-editar"
                          onClick={(e) => iniciarEdicao(e, imovel)}
                          title="Editar imóvel"
                        >
                          <Pencil size={15} />
                        </button>
                        <button
                          type="button"
                          className="btn-excluir"
                          onClick={(e) => {
                            e.stopPropagation();
                            excluirImovel(imovel.id);
                          }}
                          title="Excluir imóvel"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    )}
                  </div>

                  <div className="card-body">
                    <h2>{imovel.titulo}</h2>
                    <p className="preco">{imovel.preco}</p>
                    <p className="bairro">
                      <MapPin size={15} /> {imovel.bairro}
                    </p>

                    <div className="detalhes">
                      {imovel.quartos > 0 && (
                        <span><Bed size={15} /> {imovel.quartos} qts</span>
                      )}
                      {imovel.banheiros > 0 && (
                        <span><Bath size={15} /> {imovel.banheiros} ban</span>
                      )}
                      <span><Maximize2 size={15} /> {imovel.area}</span>
                    </div>

                    <p className="descricao">{imovel.descricao}</p>

                    <div className="acoes-card">
                      <a
                        href={gerarLinkWhatsApp(imovel)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="btn-card-whatsapp"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <Phone size={16} /> Tenho interesse
                      </a>
                      <button
                        type="button"
                        className="btn-compartilhar"
                        onClick={(e) => compartilharImovel(e, imovel)}
                        title="Compartilhar imóvel"
                      >
                        <Share2 size={17} />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </main>

      {/* Modal de Carrossel de Imagens do Imóvel */}
      {imovelSelecionado && (
        <div className="modal-overlay" onClick={fecharGaleria}>
          <div className="modal-galeria" onClick={(e) => e.stopPropagation()}>
            <button className="btn-fechar-galeria" onClick={fecharGaleria} aria-label="Fechar">
              <X size={22} />
            </button>

            <div className="galeria-palco">
              <img
                key={indiceFoto}
                src={imovelSelecionado.imagens[indiceFoto]}
                alt={`${imovelSelecionado.titulo} - foto ${indiceFoto + 1}`}
                className="galeria-foto-principal"
              />

              <span className="galeria-contador">
                {indiceFoto + 1} / {imovelSelecionado.imagens.length}
              </span>

              {imovelSelecionado.imagens.length > 1 && (
                <>
                  <button
                    type="button"
                    className="btn-seta esquerda"
                    onClick={fotoAnterior}
                    aria-label="Foto anterior"
                  >
                    <ChevronLeft size={24} />
                  </button>
                  <button
                    type="button"
                    className="btn-seta direita"
                    onClick={proximaFoto}
                    aria-label="Próxima foto"
                  >
                    <ChevronRight size={24} />
                  </button>

                  <div className="galeria-indicadores">
                    {imovelSelecionado.imagens.map((_, idx) => (
                      <button
                        key={idx}
                        type="button"
                        className={`ponto ${idx === indiceFoto ? 'ativo' : ''}`}
                        onClick={() => setIndiceFoto(idx)}
                        aria-label={`Ir para foto ${idx + 1}`}
                      />
                    ))}
                  </div>
                </>
              )}
            </div>

            {imovelSelecionado.imagens.length > 1 && (
              <div className="galeria-miniaturas">
                {imovelSelecionado.imagens.map((foto, idx) => (
                  <img
                    key={idx}
                    src={foto}
                    alt={`Miniatura ${idx + 1}`}
                    className={`miniatura ${idx === indiceFoto ? 'ativa' : ''}`}
                    onClick={() => setIndiceFoto(idx)}
                  />
                ))}
              </div>
            )}

            <div className="galeria-info">
              <div className="galeria-topo">
                <div>
                  <h2>{imovelSelecionado.titulo}</h2>
                  <p className="bairro">
                    <MapPin size={15} /> {imovelSelecionado.bairro} • {imovelSelecionado.negocio}
                  </p>
                </div>
                <span className="preco">{imovelSelecionado.preco}</span>
              </div>

              <div className="detalhes">
                {imovelSelecionado.quartos > 0 && (
                  <span><Bed size={15} /> {imovelSelecionado.quartos} qts</span>
                )}
                {imovelSelecionado.banheiros > 0 && (
                  <span><Bath size={15} /> {imovelSelecionado.banheiros} ban</span>
                )}
                <span><Maximize2 size={15} /> {imovelSelecionado.area}</span>
              </div>

              <p className="descricao">{imovelSelecionado.descricao}</p>

              <div className="acoes-card">
                <a
                  href={gerarLinkWhatsApp(imovelSelecionado)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn-card-whatsapp"
                >
                  <MessageCircle size={18} /> Falar com Jaksciane sobre este imóvel
                </a>
                <button
                  type="button"
                  className="btn-compartilhar"
                  onClick={(e) => compartilharImovel(e, imovelSelecionado)}
                  title="Compartilhar imóvel"
                >
                  <Share2 size={18} />
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Compartilhar */}
      {imovelCompartilhar && (
        <div className="modal-overlay" onClick={() => setImovelCompartilhar(null)}>
          <div className="modal-compartilhar" onClick={(e) => e.stopPropagation()}>
            <button
              type="button"
              className="btn-fechar-modal"
              onClick={() => setImovelCompartilhar(null)}
            >
              <X size={20} />
            </button>

            <h3>Compartilhar imóvel</h3>
            <p className="subtexto-compartilhar">{imovelCompartilhar.titulo}</p>

            <div className="compartilhar-fotos-grid">
              {(imovelCompartilhar.imagens || [FOTO_PADRAO]).map((foto, idx) => (
                <div key={idx} className="compartilhar-foto-item">
                  <img src={foto} alt={`${imovelCompartilhar.titulo} - foto ${idx + 1}`} />
                  <a
                    href={foto}
                    download={`imovel-${imovelCompartilhar.id}-foto-${idx + 1}.jpg`}
                    className="link-baixar-foto"
                  >
                    Baixar foto {idx + 1}
                  </a>
                </div>
              ))}
            </div>

            <pre className="resumo-compartilhar">
              {montarTextoCompartilhamento(imovelCompartilhar)}
            </pre>

            <div className="opcoes-redes">
              <a
                href={`https://api.whatsapp.com/send?text=${encodeURIComponent(
                  montarTextoCompartilhamento(imovelCompartilhar)
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-rede whatsapp"
              >
                WhatsApp
              </a>

              <a
                href={`https://www.facebook.com/sharer/sharer.php?u=${encodeURIComponent(
                  window.location.href
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-rede facebook"
              >
                Facebook
              </a>
            </div>

            <button
              type="button"
              className="btn-copiar-texto"
              onClick={() => copiarTextoCompartilhamento(imovelCompartilhar)}
            >
              {copiado ? <Check size={17} /> : <Copy size={17} />}
              {copiado ? 'Informações e link copiados!' : 'Copiar informações e link'}
            </button>
          </div>
        </div>
      )}

      {/* Modal de Login / Criação de Senha Admin */}
      {mostrarLogin && (
        <div className="modal-overlay" onClick={() => setMostrarLogin(false)}>
          <div className="modal-login" onClick={(e) => e.stopPropagation()}>
            <button className="btn-fechar-modal" onClick={() => setMostrarLogin(false)}>
              <X size={20} />
            </button>

            {!etapaCriarSenha ? (
              <>
                <h3>Acesso Restrito</h3>
                <p>
                  {jaCriouSenha
                    ? 'Digite a senha que você criou para acessar o painel.'
                    : 'Digite a senha inicial que você recebeu para criar sua senha.'}
                </p>
                <form onSubmit={fazerLogin}>
                  <input
                    type="password"
                    placeholder={jaCriouSenha ? 'Sua senha' : 'Senha inicial'}
                    value={senhaDigitada}
                    onChange={(e) => setSenhaDigitada(e.target.value)}
                    autoFocus
                    required
                  />
                  {erroLogin && <span className="erro-login">{erroLogin}</span>}
                  <button type="submit" className="btn-entrar" disabled={enviandoAuth}>
                    {enviandoAuth ? 'Verificando...' : 'Continuar'}
                  </button>
                </form>
              </>
            ) : (
              <>
                <h3>Crie sua senha</h3>
                <p>
                  Primeiro acesso confirmado! Crie a senha que você usará daqui para frente.
                </p>
                <form onSubmit={salvarNovaSenha}>
                  <input
                    type="password"
                    placeholder="Crie uma nova senha (mín. 4 caracteres)"
                    value={novaSenha}
                    onChange={(e) => setNovaSenha(e.target.value)}
                    autoFocus
                    required
                  />
                  <input
                    type="password"
                    placeholder="Repita a nova senha"
                    value={confirmarNovaSenha}
                    onChange={(e) => setConfirmarNovaSenha(e.target.value)}
                    required
                  />
                  {erroLogin && <span className="erro-login">{erroLogin}</span>}
                  <button type="submit" className="btn-entrar" disabled={enviandoAuth}>
                    {enviandoAuth ? 'Salvando senha...' : 'Salvar senha e entrar'}
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* Rodapé */}
      <footer className="footer">
        <p>© {new Date().getFullYear()} {nomeMarcaTopo} — Todos os direitos reservados.</p>
        <p className="footer-creci">CRECI GO -32657</p>
        {!isAdmin && (
          <button className="btn-link-admin" onClick={abrirModalLogin}>
            <Lock size={13} /> Área Admin
          </button>
        )}
      </footer>
    </div>
  );
}

export default App;
