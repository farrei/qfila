/* QFila — js/app.js — Painel do dono (Firebase Auth + Firestore em tempo real) */

const $ = (id) => document.getElementById(id);

// ---------- Elementos ----------
const authCard = $("auth-card");
const setupCard = $("setup-card");
const painelCard = $("painel-card");
const authTitulo = $("auth-titulo");
const authEmail = $("auth-email");
const authSenha = $("auth-senha");
const authErro = $("auth-erro");
const authBotao = $("auth-botao");
const authAlternar = $("auth-alternar");
const btnSair = $("btn-sair");
const usuarioLogado = $("usuario-logado");
const userBar = $("user-bar");

const lojaNome = $("loja-nome");
const lojaTipo = $("loja-tipo");
const lojaTempo = $("loja-tempo");
const setupErro = $("setup-erro");
const setupBotao = $("setup-botao");
const setupTitulo = $("setup-titulo");

const painelNomeLoja = $("painel-nome-loja");
const painelInfoLoja = $("painel-info-loja");
const linkLoja = $("link-loja");
const btnCopiarLink = $("btn-copiar-link");
const qrImg = $("qr-img");
const qrNome = $("qr-nome");
const qrTempo = $("qr-tempo");
const btnImprimir = $("btn-imprimir");
const btnEditarLoja = $("btn-editar-loja");
const totalAguardando = $("total-aguardando");
const tempoMedioPainel = $("tempo-medio-painel");
const chamadoAgora = $("chamado-agora");
const chamadoNome = $("chamado-nome");
const btnFinalizar = $("btn-finalizar");
const btnChamar = $("btn-chamar");
const btnTestarSom = $("btn-testar-som");
const listaFila = $("lista-fila");
const filaVazia = $("fila-vazia");
const manualNome = $("manual-nome");
const btnAdicionarManual = $("btn-adicionar-manual");

// ---------- Plano ----------
const planoCard = $("plano-card");
const planoNome = $("plano-nome");
const planoUso = $("plano-uso");
const btnVerPlanos = $("btn-ver-planos");
const planosCard = $("planos-card");
const btnPagarPix = $("btn-pagar-pix");
const pixArea = $("pix-area");
const pixQrcode = $("pix-qrcode");
const pixCopiaCola = $("pix-copia-cola");
const btnCopiarPix = $("btn-copiar-pix");
const btnFecharPlanos = $("btn-fechar-planos");

let modoCadastro = false;
let usuarioAtual = null;
let lojaAtual = null; // { id, nome, tipo, tempoMedio }
let filaAtual = []; // docs da subcoleção fila, ordenados por entrouEm
let unsubscribeFila = null;

// ---------- Utilitários ----------
function mostrarErro(el, msg) {
  el.textContent = msg;
  el.classList.remove("hidden");
}
function esconderErro(el) {
  el.textContent = "";
  el.classList.add("hidden");
}
function traduzirErroAuth(code) {
  const mapa = {
    "auth/email-already-in-use": "Este e-mail já está cadastrado. Tente entrar.",
    "auth/invalid-email": "E-mail inválido. Confira e tente de novo.",
    "auth/user-not-found": "Não encontramos uma conta com este e-mail.",
    "auth/wrong-password": "Senha incorreta. Tente de novo.",
    "auth/invalid-credential": "E-mail ou senha incorretos.",
    "auth/weak-password": "A senha precisa ter pelo menos 6 caracteres.",
    "auth/too-many-requests": "Muitas tentativas. Aguarde um pouco e tente de novo.",
    "auth/network-request-failed": "Sem conexão. Verifique sua internet e tente de novo."
  };
  return mapa[code] || "Ocorreu um erro. Tente de novo.";
}
function minutosAtras(timestamp) {
  if (!timestamp || !timestamp.toDate) return "agora";
  const diff = Math.floor((Date.now() - timestamp.toDate().getTime()) / 60000);
  if (diff <= 0) return "agora mesmo";
  if (diff === 1) return "há 1 min";
  return "há " + diff + " min";
}
function primeiroNome(nome) {
  return (nome || "").trim().split(" ")[0] || nome;
}

// ---------- Planos ----------
// Limite do plano gratuito (vem de js/planos-config.js; 10 se falhar).
function limiteGratis() {
  return (typeof LIMITE_GRATIS_DIA !== "undefined") ? LIMITE_GRATIS_DIA : 10;
}
function planoAtual() {
  return (lojaAtual && lojaAtual.plano === "pro") ? "pro" : "gratis";
}
// Converte um valor de expiração para Date: aceita Timestamp do
// Firestore (.toDate()), Date e string ISO (defensivo).
function dataParaData(valor) {
  if (!valor) return null;
  if (typeof valor.toDate === "function") {
    try { return valor.toDate(); } catch (e) { return null; }
  }
  if (valor instanceof Date) return valor;
  if (typeof valor === "string" || typeof valor === "number") {
    const d = new Date(valor);
    return isNaN(d.getTime()) ? null : d;
  }
  return null;
}
function expiracaoPro() {
  return (lojaAtual && lojaAtual.plano === "pro")
    ? dataParaData(lojaAtual.planoExpiraEm)
    : null;
}
// Pro só está ativo com plano "pro" E expiração no futuro. Sem
// planoExpiraEm, ou com data passada, a loja volta a ser gratuita.
function proAtivo() {
  const exp = expiracaoPro();
  return exp !== null && exp.getTime() > Date.now();
}
function proExpirado() {
  return lojaAtual && lojaAtual.plano === "pro" && !proAtivo();
}
function diasRestantes() {
  const exp = expiracaoPro();
  if (!exp) return 0;
  return Math.max(0, Math.ceil((exp.getTime() - Date.now()) / 86400000));
}
function formatarData(data) {
  if (!data) return "";
  return data.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit", year: "numeric" });
}
// Verifica se um timestamp do Firestore é de hoje (data local).
function ehHoje(timestamp) {
  if (!timestamp || !timestamp.toDate) return false;
  const d = timestamp.toDate();
  const hoje = new Date();
  return d.getFullYear() === hoje.getFullYear()
    && d.getMonth() === hoje.getMonth()
    && d.getDate() === hoje.getDate();
}
// Quantos clientes entraram na fila hoje (docs já carregados em tempo real).
function clientesHoje() {
  return filaAtual.filter((c) => ehHoje(c.entrouEm)).length;
}
function renderPlano() {
  if (!lojaAtual || !planoCard) return;
  if (proAtivo()) {
    const exp = expiracaoPro();
    planoNome.textContent = "Plano Pro";
    planoUso.textContent = "Plano Pro — válido até " + formatarData(exp) +
      " (" + diasRestantes() + (diasRestantes() === 1 ? " dia restante)" : " dias restantes)");
  } else if (proExpirado()) {
    const exp = expiracaoPro();
    planoNome.textContent = "Plano Grátis";
    planoUso.textContent = "Pro expirado em " + formatarData(exp) +
      " — pague novamente via Pix para renovar. " +
      clientesHoje() + " de " + limiteGratis() + " clientes hoje";
  } else {
    planoNome.textContent = "Plano Grátis";
    planoUso.textContent = clientesHoje() + " de " + limiteGratis() + " clientes hoje";
  }
}
// Pagar com Pix (Efí): chama a Cloud Function criarCobrancaPix, que
// cria a cobrança de R$ 24,90 na Efí e devolve QR Code + copia-e-cola.
let codigoPixAtual = "";
if (btnVerPlanos) {
  btnVerPlanos.addEventListener("click", () => {
    planosCard.classList.remove("hidden");
    planosCard.scrollIntoView({ behavior: "smooth" });
  });
}
if (btnFecharPlanos) {
  btnFecharPlanos.addEventListener("click", () => {
    planosCard.classList.add("hidden");
    if (pixArea) pixArea.classList.add("hidden");
  });
}
if (btnPagarPix) {
  btnPagarPix.addEventListener("click", async () => {
    const url = (typeof URL_CRIAR_COBRANCA_PIX !== "undefined")
      ? URL_CRIAR_COBRANCA_PIX : "";
    if (!url || url.indexOf("COLE_AQUI") !== -1) {
      alert("Pagamento ainda não configurado — fale com o dono do QFila.");
      return;
    }
    if (!lojaAtual) { alert("Configure sua loja primeiro."); return; }
    btnPagarPix.disabled = true;
    btnPagarPix.textContent = "Gerando QR Code Pix...";
    try {
      const resp = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          lojaId: lojaAtual.id,
          email: (usuarioAtual && usuarioAtual.email) || ""
        })
      });
      if (!resp.ok) throw new Error("HTTP " + resp.status);
      const dados = await resp.json();
      if (!dados.qrcode || !dados.copiaECola) throw new Error("resposta incompleta");
      codigoPixAtual = dados.copiaECola;
      pixQrcode.src = dados.qrcode;
      pixQrcode.alt = "QR Code Pix — pague R$ 24,90 para liberar o Pro por 30 dias";
      pixCopiaCola.textContent = dados.copiaECola;
      pixArea.classList.remove("hidden");
      pixArea.scrollIntoView({ behavior: "smooth" });
    } catch (e) {
      alert("Não foi possível gerar o Pix. Verifique a conexão e tente de novo.");
    } finally {
      btnPagarPix.disabled = false;
      btnPagarPix.textContent = "Pagar com Pix — R$ 24,90";
    }
  });
}
if (btnCopiarPix) {
  btnCopiarPix.addEventListener("click", async () => {
    if (!codigoPixAtual) return;
    try {
      await navigator.clipboard.writeText(codigoPixAtual);
    } catch (e) {
      const tmp = document.createElement("textarea");
      tmp.value = codigoPixAtual;
      document.body.appendChild(tmp);
      tmp.select();
      document.execCommand("copy");
      document.body.removeChild(tmp);
    }
    btnCopiarPix.textContent = "Código Pix copiado!";
    setTimeout(() => { btnCopiarPix.textContent = "Copiar código Pix"; }, 2000);
  });
}

// ---------- Pagamento manual + contato com o admin ----------
const pixChaveManual = $("pix-chave-manual");
const btnCopiarChaveManual = $("btn-copiar-chave-manual");
const btnEnviarComprovante = $("btn-enviar-comprovante");
const btnFalarAdmin = $("btn-falar-admin");
const manualAviso = $("manual-aviso");
function copiarTexto(texto) {
  if (navigator.clipboard && navigator.clipboard.writeText) {
    return navigator.clipboard.writeText(texto).catch(() => copiarTextoFallback(texto));
  }
  return Promise.resolve(copiarTextoFallback(texto));
}
function copiarTextoFallback(texto) {
  const tmp = document.createElement("textarea");
  tmp.value = texto;
  document.body.appendChild(tmp);
  tmp.select();
  try { document.execCommand("copy"); } catch (e) { /* sem cópia */ }
  document.body.removeChild(tmp);
}
function dadosLojaTexto() {
  const nome = (lojaAtual && lojaAtual.nome) || "minha loja";
  const id = (lojaAtual && lojaAtual.id) || "";
  return { nome, id };
}
function abrirContato(assunto, mensagem) {
  const whats = (typeof CONTATO_ADMIN_WHATSAPP !== "undefined")
    ? (CONTATO_ADMIN_WHATSAPP || "").replace(/\D/g, "") : "";
  const email = (typeof CONTATO_ADMIN_EMAIL !== "undefined")
    ? CONTATO_ADMIN_EMAIL : "";
  if (whats) {
    window.open("https://wa.me/" + whats + "?text=" + encodeURIComponent(mensagem), "_blank");
    return "whats";
  }
  if (email) {
    window.location.href = "mailto:" + email
      + "?subject=" + encodeURIComponent(assunto)
      + "&body=" + encodeURIComponent(mensagem + "\n\n(Anexe o comprovante Pix nesta mensagem.)");
    return "email";
  }
  return "";
}
// Mostra a chave Pix manual assim que a tela de planos abre.
function preencherChaveManual() {
  const chave = (typeof PIX_CHAVE_MANUAL !== "undefined") ? PIX_CHAVE_MANUAL : "";
  if (pixChaveManual) {
    pixChaveManual.textContent = (chave && chave.indexOf("COLE_AQUI") === -1)
      ? chave : "Chave Pix ainda não configurada — fale com o admin.";
  }
}
if (btnVerPlanos) {
  btnVerPlanos.addEventListener("click", () => { setTimeout(preencherChaveManual, 0); });
}
preencherChaveManual();
// Se o pagamento automático (Efí/Blaze) não está configurado, esconde
// o botão automático e mostra o aviso — o dono usa o manual abaixo.
(function () {
  const urlAuto = (typeof URL_CRIAR_COBRANCA_PIX !== "undefined")
    ? URL_CRIAR_COBRANCA_PIX : "";
  const autoOff = $("pix-auto-off");
  if ((!urlAuto || urlAuto.indexOf("COLE_AQUI") !== -1) && btnPagarPix) {
    btnPagarPix.classList.add("hidden");
    if (autoOff) autoOff.classList.remove("hidden");
  }
})();
if (btnCopiarChaveManual) {
  btnCopiarChaveManual.addEventListener("click", async () => {
    const chave = (typeof PIX_CHAVE_MANUAL !== "undefined") ? PIX_CHAVE_MANUAL : "";
    if (!chave || chave.indexOf("COLE_AQUI") !== -1) {
      alert("Chave Pix ainda não configurada — fale com o admin.");
      return;
    }
    await copiarTexto(chave);
    btnCopiarChaveManual.textContent = "Chave Pix copiada!";
    setTimeout(() => { btnCopiarChaveManual.textContent = "Copiar chave Pix"; }, 2000);
  });
}
if (btnEnviarComprovante) {
  btnEnviarComprovante.addEventListener("click", () => {
    if (!lojaAtual) { alert("Configure sua loja primeiro."); return; }
    const { nome, id } = dadosLojaTexto();
    const msg = "Olá! Sou dono da loja " + nome + " (ID: " + id + ") no QFila. "
      + "Paguei o Pro de R$ 24,90 via Pix e estou enviando o comprovante.";
    const canal = abrirContato("Comprovante Pix — QFila Pro — " + nome, msg);
    if (!canal) { alert("Contato do admin ainda não configurado."); return; }
    if (manualAviso) {
      manualAviso.textContent = canal === "whats"
        ? "Abrimos o WhatsApp do admin: envie o comprovante Pix na conversa para ativar seu Pro."
        : "Abrimos seu e-mail para o admin: anexe o comprovante Pix na mensagem para ativar seu Pro.";
      manualAviso.classList.remove("hidden");
    }
  });
}
if (btnFalarAdmin) {
  btnFalarAdmin.addEventListener("click", () => {
    const { nome, id } = dadosLojaTexto();
    const msg = "Olá! Preciso de ajuda com minha loja no QFila"
      + (nome !== "minha loja" ? " (" + nome + ", ID: " + id + ")" : "") + ".";
    const canal = abrirContato("QFila — ajuda com minha loja", msg);
    if (!canal) alert("Contato do admin ainda não configurado.");
  });
}

// ---------- Áudio do dono (Web Audio API) ----------
// O som é disparado a partir do clique em "Chamar próximo" (gesto do
// usuário), que é o que o navegador exige para liberar o áudio.
let audioCtxDono = null;
function garantirAudio() {
  if (!audioCtxDono) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtxDono = new AC();
  }
  if (audioCtxDono && audioCtxDono.state === "suspended") audioCtxDono.resume();
}
function beepDono(freq, inicio, duracao) {
  if (!audioCtxDono) return;
  const osc = audioCtxDono.createOscillator();
  const ganho = audioCtxDono.createGain();
  osc.type = "triangle";
  osc.frequency.value = freq;
  osc.connect(ganho);
  ganho.connect(audioCtxDono.destination);
  const t = audioCtxDono.currentTime + inicio;
  ganho.gain.setValueAtTime(0.0001, t);
  ganho.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
  ganho.gain.exponentialRampToValueAtTime(0.0001, t + duracao);
  osc.start(t);
  osc.stop(t + duracao + 0.05);
}
function somChamada() {
  // Padrão de chamada: 880, 1175, 880 Hz
  beepDono(880, 0, 0.22);
  beepDono(1175, 0.28, 0.22);
  beepDono(880, 0.56, 0.4);
  if (navigator.vibrate) { try { navigator.vibrate([200, 100, 200]); } catch (e) { /* sem vibração */ } }
}
if (btnTestarSom) {
  btnTestarSom.addEventListener("click", () => {
    garantirAudio();
    somChamada();
  });
}

// URL do cliente: funciona no GitHub Pages (subpasta) e no Vercel,
// porque usa o endereço da página atual como base.
function urlCliente(lojaId) {
  const base = location.href.substring(0, location.href.lastIndexOf("/") + 1);
  return base + "cliente.html?loja=" + encodeURIComponent(lojaId);
}

// ---------- Autenticação ----------
authAlternar.addEventListener("click", () => {
  modoCadastro = !modoCadastro;
  authTitulo.textContent = modoCadastro ? "Criar conta do dono" : "Entrar no painel";
  authBotao.textContent = modoCadastro ? "Criar conta" : "Entrar";
  authAlternar.textContent = modoCadastro
    ? "Já tem conta? Entrar"
    : "Ainda não tem conta? Criar conta";
  esconderErro(authErro);
});

authBotao.addEventListener("click", async () => {
  const email = authEmail.value.trim();
  const senha = authSenha.value;
  if (!email || !senha) {
    mostrarErro(authErro, "Digite o e-mail e a senha.");
    return;
  }
  authBotao.disabled = true;
  authBotao.textContent = "Aguarde...";
  try {
    if (modoCadastro) {
      await auth.createUserWithEmailAndPassword(email, senha);
    } else {
      await auth.signInWithEmailAndPassword(email, senha);
    }
    esconderErro(authErro);
  } catch (e) {
    mostrarErro(authErro, traduzirErroAuth(e.code));
  } finally {
    authBotao.disabled = false;
    authBotao.textContent = modoCadastro ? "Criar conta" : "Entrar";
  }
});

const btnSair2 = $("btn-sair-2");

async function sairDaConta() {
  if (unsubscribeFila) { unsubscribeFila(); unsubscribeFila = null; }
  await auth.signOut();
}

btnSair.addEventListener("click", sairDaConta);
if (btnSair2) btnSair2.addEventListener("click", sairDaConta);

// ---------- Loja ----------
async function carregarLoja(uid) {
  const doc = await db.collection("lojas").doc(uid).get();
  if (!doc.exists) {
    lojaAtual = null;
    setupCard.classList.remove("hidden");
    painelCard.classList.add("hidden");
    if (planoCard) planoCard.classList.add("hidden");
    if (planosCard) planosCard.classList.add("hidden");
    setupTitulo.textContent = "Configure sua loja";
    return;
  }
  lojaAtual = { id: doc.id, ...doc.data() };
  setupCard.classList.add("hidden");
  painelCard.classList.remove("hidden");
  if (planoCard) planoCard.classList.remove("hidden");
  renderPainelLoja();
  renderPlano();
  ouvirFila(uid);
}

function renderPainelLoja() {
  painelNomeLoja.textContent = lojaAtual.nome;
  painelInfoLoja.textContent =
    lojaAtual.tipo + " • tempo médio de " + lojaAtual.tempoMedio + " min por atendimento";
  tempoMedioPainel.textContent = lojaAtual.tempoMedio + " min";

  const url = urlCliente(lojaAtual.id);
  linkLoja.value = url;
  qrImg.src =
    "https://api.qrserver.com/v1/create-qr-code/?size=240x240&data=" +
    encodeURIComponent(url);
  qrImg.alt = "QR Code para entrar na fila de " + lojaAtual.nome;
  qrNome.textContent = lojaAtual.nome;
  qrTempo.textContent =
    "Tempo médio de atendimento: " + lojaAtual.tempoMedio + " min • Escaneie e entre na fila";
}

btnEditarLoja.addEventListener("click", () => {
  lojaNome.value = lojaAtual.nome;
  lojaTipo.value = lojaAtual.tipo;
  lojaTempo.value = lojaAtual.tempoMedio;
  setupTitulo.textContent = "Editar sua loja";
  setupCard.classList.remove("hidden");
  painelCard.classList.add("hidden");
  if (planoCard) planoCard.classList.add("hidden");
  setupCard.scrollIntoView({ behavior: "smooth" });
});

setupBotao.addEventListener("click", async () => {
  const nome = lojaNome.value.trim();
  const tipo = lojaTipo.value;
  const tempoMedio = parseInt(lojaTempo.value, 10);
  if (!nome) { mostrarErro(setupErro, "Digite o nome do estabelecimento."); return; }
  if (!tipo) { mostrarErro(setupErro, "Escolha o tipo de negócio."); return; }
  if (!tempoMedio || tempoMedio < 1 || tempoMedio > 240) {
    mostrarErro(setupErro, "Digite o tempo médio entre 1 e 240 minutos.");
    return;
  }
  setupBotao.disabled = true;
  setupBotao.textContent = "Salvando...";
  try {
    const dados = {
      nome: nome,
      tipo: tipo,
      tempoMedio: tempoMedio,
      donoUid: usuarioAtual.uid,
      // E-mail do dono: o webhook da Efí usa ele para achar a loja
      // e liberar o Pro automaticamente quando o Pix é confirmado.
      donoEmail: usuarioAtual.email || "",
      criadoEm: firebase.firestore.FieldValue.serverTimestamp()
    };
    // Loja nova nasce no plano gratuito. Na edição, o plano não é
    // tocado — uma loja Pro não pode voltar a ser gratuita por aqui.
    if (!lojaAtual) dados.plano = "gratis";
    await db.collection("lojas").doc(usuarioAtual.uid).set(dados, { merge: true });
    esconderErro(setupErro);
    await carregarLoja(usuarioAtual.uid);
  } catch (e) {
    mostrarErro(setupErro, "Não foi possível salvar. Verifique a conexão e tente de novo.");
  } finally {
    setupBotao.disabled = false;
    setupBotao.textContent = "Salvar loja";
  }
});

// ---------- Link e QR ----------
btnCopiarLink.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(linkLoja.value);
    btnCopiarLink.textContent = "Copiado!";
    setTimeout(() => { btnCopiarLink.textContent = "Copiar link"; }, 2000);
  } catch (e) {
    linkLoja.select();
    document.execCommand("copy");
    btnCopiarLink.textContent = "Copiado!";
    setTimeout(() => { btnCopiarLink.textContent = "Copiar link"; }, 2000);
  }
});

btnImprimir.addEventListener("click", () => window.print());

// ---------- Fila em tempo real ----------
function ouvirFila(lojaId) {
  if (unsubscribeFila) unsubscribeFila();
  unsubscribeFila = db.collection("lojas").doc(lojaId).collection("fila")
    .orderBy("entrouEm", "asc")
    .onSnapshot((snap) => {
      filaAtual = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      renderFila();
    }, () => {
      listaFila.innerHTML = "";
      filaVazia.textContent = "Não foi possível carregar a fila. Verifique a conexão.";
      filaVazia.classList.remove("hidden");
    });
}

function renderFila() {
  const aguardando = filaAtual.filter((c) => c.status === "aguardando");
  const chamado = filaAtual.find((c) => c.status === "chamado");

  totalAguardando.textContent = aguardando.length;
  renderPlano(); // atualiza "X de 10 clientes hoje" conforme a fila muda

  if (chamado) {
    chamadoAgora.classList.remove("hidden");
    chamadoNome.textContent = chamado.nome;
    btnFinalizar.disabled = false;
  } else {
    chamadoAgora.classList.add("hidden");
    btnFinalizar.disabled = true;
  }

  btnChamar.disabled = aguardando.length === 0;

  listaFila.innerHTML = "";
  if (aguardando.length === 0) {
    filaVazia.textContent = "Fila vazia. Ninguém aguardando no momento.";
    filaVazia.classList.remove("hidden");
    return;
  }
  filaVazia.classList.add("hidden");

  aguardando.forEach((cliente, i) => {
    const li = document.createElement("li");

    const pos = document.createElement("div");
    pos.className = "posicao";
    pos.textContent = i + 1;

    const info = document.createElement("div");
    info.className = "info";
    const nomeEl = document.createElement("strong");
    nomeEl.textContent = cliente.nome;
    const tempoEl = document.createElement("span");
    tempoEl.textContent = "Na fila " + minutosAtras(cliente.entrouEm) +
      " • espera estimada: " + (i * (lojaAtual ? lojaAtual.tempoMedio : 0)) + " min";
    info.appendChild(nomeEl);
    info.appendChild(tempoEl);

    const meta = document.createElement("div");
    meta.className = "fila-meta";
    const badge = document.createElement("span");
    badge.className = "badge aguardando";
    badge.textContent = "Aguardando";

    const acoes = document.createElement("div");
    acoes.className = "acoes";
    const btnRemover = document.createElement("button");
    btnRemover.className = "btn-danger";
    btnRemover.textContent = "Pular / Remover";
    btnRemover.addEventListener("click", () => removerCliente(cliente));
    acoes.appendChild(btnRemover);

    meta.appendChild(badge);
    meta.appendChild(acoes);

    li.appendChild(pos);
    li.appendChild(info);
    li.appendChild(meta);
    listaFila.appendChild(li);
  });
}

async function removerCliente(cliente) {
  if (!confirm("Remover " + cliente.nome + " da fila?")) return;
  try {
    await db.collection("lojas").doc(lojaAtual.id)
      .collection("fila").doc(cliente.id).delete();
  } catch (e) {
    alert("Não foi possível remover. Tente de novo.");
  }
}

btnChamar.addEventListener("click", async () => {
  garantirAudio(); // libera o som a partir deste clique
  const aguardando = filaAtual.filter((c) => c.status === "aguardando");
  if (aguardando.length === 0) return;
  const proximo = aguardando[0];
  btnChamar.disabled = true;
  try {
    await db.collection("lojas").doc(lojaAtual.id)
      .collection("fila").doc(proximo.id).update({
        status: "chamado",
        chamadoEm: firebase.firestore.FieldValue.serverTimestamp()
      });
    somChamada(); // aviso sonoro: próximo cliente chamado
  } catch (e) {
    alert("Não foi possível chamar. Tente de novo.");
    btnChamar.disabled = false;
  }
});

btnFinalizar.addEventListener("click", async () => {
  const chamado = filaAtual.find((c) => c.status === "chamado");
  if (!chamado) return;
  btnFinalizar.disabled = true;
  try {
    await db.collection("lojas").doc(lojaAtual.id)
      .collection("fila").doc(chamado.id).update({ status: "finalizado" });
  } catch (e) {
    alert("Não foi possível finalizar. Tente de novo.");
    btnFinalizar.disabled = false;
  }
});

btnAdicionarManual.addEventListener("click", async () => {
  const nome = manualNome.value.trim();
  if (!nome) { alert("Digite o nome do cliente."); return; }
  // Limite do plano gratuito: no máximo 10 clientes por dia.
  // Pro expirado conta como gratuito (proAtivo() exige expiração futura).
  if (!proAtivo() && clientesHoje() >= limiteGratis()) {
    alert("Limite do plano gratuito atingido (" + limiteGratis() +
      " clientes por dia). Pague com Pix R$ 24,90 para liberar o Pro por 30 dias.");
    planosCard.classList.remove("hidden");
    planosCard.scrollIntoView({ behavior: "smooth" });
    return;
  }
  btnAdicionarManual.disabled = true;
  try {
    await db.collection("lojas").doc(lojaAtual.id).collection("fila").add({
      nome: nome.slice(0, 60),
      status: "aguardando",
      entrouEm: firebase.firestore.FieldValue.serverTimestamp()
    });
    manualNome.value = "";
  } catch (e) {
    alert("Não foi possível adicionar. Tente de novo.");
  } finally {
    btnAdicionarManual.disabled = false;
  }
});

// ---------- Estado de autenticação ----------
auth.onAuthStateChanged(async (user) => {
  usuarioAtual = user;
  if (!user) {
    authCard.classList.remove("hidden");
    setupCard.classList.add("hidden");
    painelCard.classList.add("hidden");
    if (planoCard) planoCard.classList.add("hidden");
    if (planosCard) planosCard.classList.add("hidden");
    btnSair.classList.add("hidden");
    usuarioLogado.textContent = "";
    if (userBar) userBar.classList.add("hidden"); // barra vazia fica escondida
    return;
  }
  usuarioLogado.textContent = "Logado como " + user.email;
  btnSair.classList.remove("hidden");
  if (userBar) userBar.classList.remove("hidden");
  authCard.classList.add("hidden");
  await carregarLoja(user.uid);
});
