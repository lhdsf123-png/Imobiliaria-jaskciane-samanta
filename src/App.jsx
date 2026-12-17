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
  Plus,
  X,
  LogOut,
  ChevronLeft,
  ChevronRight,
  Images,
  Camera,
  Share2,
  Copy,
  Check
} from 'lucide-react';
import { imoveis as imoveisIniciais } from './data/imoveis';
import './App.css';

const FOTO_PADRAO =
  "https://images.unsplash.com/photo-1560518883-ce09059eeffa?auto=format&fit=crop&w=800&q=80";

function normalizarImoveis(lista) {
  return lista.map((item) => ({
    ...item,
    imagens:
      Array.isArray(item.imagens) && item.imagens.length > 0
        ? item.imagens
        : [item.imagem || FOTO_PADRAO]
  }));
}

function comprimirImagem(arquivo, maxLargura = 900, qualidade = 0.72) {
  return new Promise((resolve) => {
    const reader = new FileReader();
    reader.onload = (event) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        let { width, height } = img;

        if (width > maxLargura) {
          height = Math.round((height * maxLargura) / width);
          width = maxLargura;
        }

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        resolve(canvas.toDataURL('image/jpeg', qualidade));
      };
      img.src = event.target.result;
    };
    reader.readAsDataURL(arquivo);
  });
}

function App() {
  const nome = "Jaksciane Samanta";
  const whatsapp = "5564993215532";
  const SENHA_ADMIN = "1234";

  const [imoveis, setImoveis] = useState(() => {
    const salvos = localStorage.getItem('imoveis_jaksciane_v3');
    return normalizarImoveis(salvos ? JSON.parse(salvos) : imoveisIniciais);
  });

  const [fotoPerfil, setFotoPerfil] = useState(() => {
    return localStorage.getItem('foto_perfil_jaksciane') || '';
  });

  const [posicaoPerfil, setPosicaoPerfil] = useState(() => {
    try {
      const salva = localStorage.getItem('posicao_perfil_jaksciane');
      return salva ? JSON.parse(salva) : { x: 50, y: 50, zoom: 1 };
    } catch {
      return { x: 50, y: 50, zoom: 1 };
    }
  });

  const [filtro, setFiltro] = useState('Todos');
  const [isAdmin, setIsAdmin] = useState(false);
  const [mostrarLogin, setMostrarLogin] = useState(false);
  const [senhaDigitada, setSenhaDigitada] = useState('');
  const [erroLogin, setErroLogin] = useState('');

  // Modal de carrossel do imóvel
  const [imovelSelecionado, setImovelSelecionado] = useState(null);
  const [indiceFoto, setIndiceFoto] = useState(0);

  // Modal de compartilhar (fallback para PC / navegadores sem navigator.share)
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

  useEffect(() => {
    try {
      localStorage.setItem('imoveis_jaksciane_v3', JSON.stringify(imoveis));
    } catch (err) {
      alert('O espaço do navegador encheu. Exclua algum imóvel antigo ou envie menos fotos.');
    }
  }, [imoveis]);

  useEffect(() => {
    try {
      if (fotoPerfil) {
        localStorage.setItem('foto_perfil_jaksciane', fotoPerfil);
      } else {
        localStorage.removeItem('foto_perfil_jaksciane');
      }
    } catch (err) {
      alert('Não foi possível salvar a foto de perfil por falta de espaço no navegador.');
    }
  }, [fotoPerfil]);

  useEffect(() => {
    try {
      localStorage.setItem('posicao_perfil_jaksciane', JSON.stringify(posicaoPerfil));
    } catch {
      // Ignora erro de quota caso ocorra
    }
  }, [posicaoPerfil]);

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

  // Navegação do carrossel pelo teclado (← → e Esc)
  useEffect(() => {
    if (!imovelSelecionado) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        fecharGaleria();
      } else if (e.key === 'ArrowLeft') {
        fotoAnterior();
      } else if (e.key === 'ArrowRight') {
        proximaFoto();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [imovelSelecionado]);

  const imoveisFiltrados = imoveis.filter((imovel) => {
    if (filtro === 'Todos') return true;
    return imovel.negocio === filtro;
  });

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
            // Ignora foto específica caso o servidor bloqueie leitura (CORS)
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

  const handleSelecionarFotoPerfil = async (e) => {
    const arquivo = e.target.files?.[0];
    if (!arquivo) return;

    const fotoComprimida = await comprimirImagem(arquivo, 400, 0.8);
    setFotoPerfil(fotoComprimida);
    setPosicaoPerfil({ x: 50, y: 50, zoom: 1 });
    e.target.value = '';
  };

  const handleSelecionarArquivos = async (e) => {
    const arquivos = Array.from(e.target.files || []);
    if (arquivos.length === 0) return;

    const fotosComprimidas = await Promise.all(
      arquivos.map((arquivo) => comprimirImagem(arquivo))
    );

    setFotosUpload((prev) => [...prev, ...fotosComprimidas]);
    e.target.value = '';
  };

  const removerFotoUpload = (indexRemover) => {
    setFotosUpload((prev) => prev.filter((_, idx) => idx !== indexRemover));
  };

  const fazerLogin = (e) => {
    e.preventDefault();
    if (senhaDigitada === SENHA_ADMIN) {
      setIsAdmin(true);
      setMostrarLogin(false);
      setSenhaDigitada('');
      setErroLogin('');
    } else {
      setErroLogin('Senha incorreta.');
    }
  };

  const adicionarImovel = (e) => {
    e.preventDefault();

    const linksDigitados = linksFotosTexto
      .split('\n')
      .map((linha) => linha.trim())
      .filter(Boolean);

    const todasFotos = [...fotosUpload, ...linksDigitados];

    const item = {
      ...novoImovel,
      id: Date.now(),
      quartos: Number(novoImovel.quartos) || 0,
      banheiros: Number(novoImovel.banheiros) || 0,
      imagens: todasFotos.length > 0 ? todasFotos : [FOTO_PADRAO]
    };

    setImoveis([item, ...imoveis]);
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

  const excluirImovel = (id) => {
    if (window.confirm('Tem certeza que deseja excluir este imóvel?')) {
      setImoveis(imoveis.filter((item) => item.id !== id));
      if (imovelSelecionado?.id === id) {
        fecharGaleria();
      }
      if (imovelCompartilhar?.id === id) {
        setImovelCompartilhar(null);
      }
    }
  };

  const estiloFotoPerfil = {
    objectPosition: `${posicaoPerfil.x}% ${posicaoPerfil.y}%`,
    transform: `scale(${posicaoPerfil.zoom})`
  };

  return (
    <div className="container">
      {/* Cabeçalho Pessoal */}
      <header className="hero">
        <div className="hero-content animar-entrada">
          {fotoPerfil && (
            <img
              src={fotoPerfil}
              alt={nome}
              className="avatar"
              style={estiloFotoPerfil}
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
        {/* PAINEL ADMIN */}
        {isAdmin && (
          <section className="admin-panel animar-entrada">
            <div className="admin-header">
              <h2><Lock size={20} /> Painel Admin — Cadastrar Imóvel</h2>
              <button className="btn-sair" onClick={() => setIsAdmin(false)}>
                <LogOut size={16} /> Sair
              </button>
            </div>

            {/* Controle da foto de perfil — SOMENTE dentro do Admin */}
            <div className="perfil-admin-box">
              <div className="perfil-admin-topo">
                <div className="perfil-admin-info">
                  {fotoPerfil ? (
                    <img
                      src={fotoPerfil}
                      alt={nome}
                      className="avatar-mini"
                      style={estiloFotoPerfil}
                    />
                  ) : (
                    <div className="avatar-vazio">Sem foto</div>
                  )}
                  <div>
                    <strong>Foto de perfil</strong>
                    <p>Opcional — aparece no topo do site</p>
                  </div>
                </div>

                <div className="perfil-admin-acoes">
                  <label className="btn-escolher-foto">
                    <Camera size={15} />
                    {fotoPerfil ? 'Trocar foto' : 'Adicionar foto'}
                    <input
                      type="file"
                      accept="image/*"
                      onChange={handleSelecionarFotoPerfil}
                      hidden
                    />
                  </label>

                  {fotoPerfil && (
                    <button
                      type="button"
                      className="btn-remover-perfil"
                      onClick={() => {
                        setFotoPerfil('');
                        setPosicaoPerfil({ x: 50, y: 50, zoom: 1 });
                      }}
                    >
                      Remover
                    </button>
                  )}
                </div>
              </div>

              {fotoPerfil && (
                <div className="ajuste-perfil-controles">
                  <div className="controle-slider">
                    <label htmlFor="slider-x">
                      Horizontal: <strong>{posicaoPerfil.x}%</strong>
                    </label>
                    <input
                      id="slider-x"
                      type="range"
                      min="0"
                      max="100"
                      value={posicaoPerfil.x}
                      onChange={(e) =>
                        setPosicaoPerfil((prev) => ({ ...prev, x: Number(e.target.value) }))
                      }
                    />
                  </div>

                  <div className="controle-slider">
                    <label htmlFor="slider-y">
                      Vertical: <strong>{posicaoPerfil.y}%</strong>
                    </label>
                    <input
                      id="slider-y"
                      type="range"
                      min="0"
                      max="100"
                      value={posicaoPerfil.y}
                      onChange={(e) =>
                        setPosicaoPerfil((prev) => ({ ...prev, y: Number(e.target.value) }))
                      }
                    />
                  </div>

                  <div className="controle-slider">
                    <label htmlFor="slider-zoom">
                      Zoom: <strong>{posicaoPerfil.zoom.toFixed(1)}x</strong>
                    </label>
                    <input
                      id="slider-zoom"
                      type="range"
                      min="1"
                      max="1.8"
                      step="0.1"
                      value={posicaoPerfil.zoom}
                      onChange={(e) =>
                        setPosicaoPerfil((prev) => ({ ...prev, zoom: Number(e.target.value) }))
                      }
                    />
                  </div>

                  <button
                    type="button"
                    className="btn-resetar-enquadramento"
                    onClick={() => setPosicaoPerfil({ x: 50, y: 50, zoom: 1 })}
                  >
                    Centralizar
                  </button>
                </div>
              )}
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

              {/* Múltiplas fotos */}
              <div className="fotos-box">
                <label htmlFor="campo-fotos-upload" className="label-fotos">
                  Fotos do imóvel (envie várias fotos ou cole links abaixo)
                </label>
                <input
                  id="campo-fotos-upload"
                  type="file"
                  accept="image/*"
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

              <button type="submit" className="btn-adicionar">
                <Plus size={18} /> Publicar Imóvel
              </button>
            </form>
          </section>
        )}

        {/* Filtros */}
        <div className="filtros">
          {['Todos', 'Venda', 'Aluguel'].map((opcao) => (
            <button
              key={opcao}
              className={`btn-filtro ${filtro === opcao ? 'ativo' : ''}`}
              onClick={() => setFiltro(opcao)}
            >
              {opcao}
            </button>
          ))}
        </div>

        {/* Lista de Imóveis */}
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

            {/* Fotos do imóvel */}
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

            {/* Resumo das informações */}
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

      {/* Modal de Login Admin */}
      {mostrarLogin && (
        <div className="modal-overlay" onClick={() => setMostrarLogin(false)}>
          <div className="modal-login" onClick={(e) => e.stopPropagation()}>
            <button className="btn-fechar-modal" onClick={() => setMostrarLogin(false)}>
              <X size={20} />
            </button>
            <h3>Acesso Restrito</h3>
            <p>Digite a senha para gerenciar os imóveis.</p>
            <form onSubmit={fazerLogin}>
              <input
                type="password"
                placeholder="Senha"
                value={senhaDigitada}
                onChange={(e) => setSenhaDigitada(e.target.value)}
                autoFocus
              />
              {erroLogin && <span className="erro-login">{erroLogin}</span>}
              <button type="submit" className="btn-entrar">Entrar</button>
            </form>
          </div>
        </div>
      )}

      {/* Rodapé */}
      <footer className="footer">
        <p>© {new Date().getFullYear()} {nome} — Todos os direitos reservados.</p>
        {!isAdmin && (
          <button className="btn-link-admin" onClick={() => setMostrarLogin(true)}>
            <Lock size={13} /> Área Admin
          </button>
        )}
      </footer>
    </div>
  );
}

export default App;