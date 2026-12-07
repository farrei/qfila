/* QFila — js/cliente.js — Tela do cliente (sem login, tempo real) */

const $ = (id) => document.getElementById(id);

// ---------- Elementos ----------
const erroBox = $("erro-box");
const erroTexto = $("erro-texto");
const lojaBox = $("loja-box");
const lojaNome = $("loja-nome");
const lojaInfo = $("loja-info");
const entrarBox = $("entrar-box");
const clienteNome = $("cliente-nome");
const btnEntrar = $("btn-entrar");
const entrarErro = $("entrar-erro");
const statusBox = $("status-box");
const posicaoNumero = $("posicao-numero");
const posicaoRotulo = $("posicao-rotulo");
const tempoEstimado = $("tempo-estimado");
const seuNome = $("seu-nome");
const listaFrente = $("lista-frente");
const btnSairFila = $("btn-sair-fila");
const btnTestarSomCliente = $("btn-testar-som-cliente");

const params = new URLSearchParams(location.search);
const lojaId = (params.get("loja") || "").trim();

let loja = null; // { nome, tipo, tempoMedio, plano }
let meuId = null;
let meuNome = "";
let estadoAnterior = ""; // "", "aguardando", "falta-1", "sua-vez"
let audioCtx = null;
let unsubscribeFila = null;
let clientesHojeCount = 0; // clientes que entraram na fila hoje

const CHAVE_LOCAL = "qfila_cliente";

// ---------- Planos ----------
// Limite do plano gratuito (vem de js/planos-config.js; 10 se falhar).
function limiteGratis() {
  return (typeof LIMITE_GRATIS_DIA !== "undefined") ? LIMITE_GRATIS_DIA : 10;
}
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
// Pro só está ativo com plano "pro" E expiração no futuro. Sem
// planoExpiraEm, ou com data passada, a loja volta a ser gratuita
// e o limite de 10 clientes por dia volta a valer.
function proAtivo() {
  if (!loja || loja.plano !== "pro") return false;
  const exp = dataParaData(loja.planoExpiraEm);
  return exp !== null && exp.getTime() > Date.now();
}
function planoLoja() {
  return proAtivo() ? "pro" : "gratis";
}
function ehHoje(timestamp) {
  if (!timestamp || !timestamp.toDate) return false;
  const d = timestamp.toDate();
  const hoje = new Date();
  return d.getFullYear() === hoje.getFullYear()
    && d.getMonth() === hoje.getMonth()
    && d.getDate() === hoje.getDate();
}
const MSG_FILA_CHEIA =
  "A fila de hoje já está cheia no plano gratuito desta loja. " +
  "Volte amanhã ou peça ao dono para renovar o Pro.";
// Bloqueia só a ENTRADA de novos clientes quando o plano gratuito
// atingiu o limite do dia. Quem já está na fila não é expulso.
function atualizarLimiteFila() {
  const cheia = planoLoja() === "gratis" && clientesHojeCount >= limiteGratis();
  if (cheia && !meuId) {
    entrarErro.textContent = MSG_FILA_CHEIA;
    entrarErro.classList.remove("hidden");
    btnEntrar.disabled = true;
  } else {
    if (entrarErro.textContent === MSG_FILA_CHEIA) {
      entrarErro.textContent = "";
      entrarErro.classList.add("hidden");
    }
    btnEntrar.disabled = false;
  }
}

// ---------- Áudio (Web Audio API) ----------
// O AudioContext só é criado depois do clique em "Entrar na Fila",
// que é o gesto do usuário exigido pelo navegador para liberar som.
function garantirAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audioCtx = new AC();
  }
  if (audioCtx && audioCtx.state === "suspended") audioCtx.resume();
}

function beep(freq, inicio, duracao) {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const ganho = audioCtx.createGain();
  osc.type = "triangle";
  osc.frequency.value = freq;
  osc.connect(ganho);
  ganho.connect(audioCtx.destination);
  const t = audioCtx.currentTime + inicio;
  ganho.gain.setValueAtTime(0.0001, t);
  ganho.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
  ganho.gain.exponentialRampToValueAtTime(0.0001, t + duracao);
  osc.start(t);
  osc.stop(t + duracao + 0.05);
}

function vibrar(padrao) {
  if (navigator.vibrate) { try { navigator.vibrate(padrao); } catch (e) { /* sem vibração */ } }
}

function somFaltaUm() {
  // Dois bipes curtos: 880 Hz, 880 Hz
  beep(880, 0, 0.18);
  beep(880, 0.25, 0.18);
  vibrar([150, 100, 150]);
}

function somSuaVez() {
  // Padrão mais longo: 660, 880, 1320 Hz — repetido duas vezes
  beep(660, 0, 0.22);
  beep(880, 0.28, 0.22);
  beep(1320, 0.56, 0.4);
  beep(660, 1.2, 0.22);
  beep(880, 1.48, 0.22);
  beep(1320, 1.76, 0.4);
  vibrar([200, 100, 200, 100, 400]);
}

// Desbloqueia o áudio no primeiro toque em qualquer lugar da página.
// Depois de recarregar, o cliente mantém o lugar pelo localStorage, mas o
// AudioContext só volta a existir com um gesto do usuário — sem isso o
// beep() ficava silencioso quando chegava a vez dele.
function desbloquearAudioNoPrimeiroToque() {
  const desbloquear = () => garantirAudio();
  document.addEventListener("pointerdown", desbloquear, { once: true });
  document.addEventListener("click", desbloquear, { once: true });
}
desbloquearAudioNoPrimeiroToque();

// ---------- Erro ----------
function mostrarErro(msg) {
  erroTexto.textContent = msg;
  erroBox.classList.remove("hidden");
  lojaBox.classList.add("hidden");
}

// ---------- Carregar loja ----------
async function carregarLoja() {
  if (!lojaId) {
    mostrarErro("Link inválido: não encontramos a loja. Escaneie o QR Code da loja novamente.");
    return;
  }
  try {
    const doc = await db.collection("lojas").doc(lojaId).get();
    if (!doc.exists) {
      mostrarErro("Loja não encontrada. O link pode estar desatualizado — escaneie o QR Code da loja novamente.");
      return;
    }
    loja = doc.data();
    lojaNome.textContent = loja.nome;
    lojaInfo.textContent =
      loja.tipo + " • tempo médio de " + loja.tempoMedio + " min por atendimento";
    lojaBox.classList.remove("hidden");

    // Se já estava na fila (recarregou a página), retoma o lugar.
    const salvo = lerLocal();
    if (salvo && salvo.loja === lojaId && salvo.id) {
      meuId = salvo.id;
      meuNome = salvo.nome;
      mostrarStatus();
    }
    ouvirFila();
  } catch (e) {
    mostrarErro("Não foi possível carregar a loja. Verifique sua internet e tente de novo.");
  }
}

// ---------- LocalStorage ----------
function lerLocal() {
  try { return JSON.parse(localStorage.getItem(CHAVE_LOCAL) || "null"); }
  catch (e) { return null; }
}
function salvarLocal() {
  localStorage.setItem(CHAVE_LOCAL, JSON.stringify({ id: meuId, nome: meuNome, loja: lojaId }));
}
function limparLocal() {
  localStorage.removeItem(CHAVE_LOCAL);
}

// ---------- Entrar na fila ----------
btnEntrar.addEventListener("click", async () => {
  const nome = clienteNome.value.trim();
  if (!nome) {
    entrarErro.textContent = "Digite seu nome para entrar na fila.";
    entrarErro.classList.remove("hidden");
    return;
  }
  if (nome.length > 60) {
    entrarErro.textContent = "O nome pode ter no máximo 60 caracteres.";
    entrarErro.classList.remove("hidden");
    return;
  }
  // Limite do plano gratuito: no máximo 10 clientes por dia.
  if (planoLoja() === "gratis" && clientesHojeCount >= limiteGratis()) {
    entrarErro.textContent = MSG_FILA_CHEIA;
    entrarErro.classList.remove("hidden");
    return;
  }
  garantirAudio(); // libera o som a partir deste clique
  btnEntrar.disabled = true;
  btnEntrar.textContent = "Entrando...";
  try {
    const ref = await db.collection("lojas").doc(lojaId).collection("fila").add({
      nome: nome,
      status: "aguardando",
      entrouEm: firebase.firestore.FieldValue.serverTimestamp()
    });
    meuId = ref.id;
    meuNome = nome;
    salvarLocal();
    entrarErro.classList.add("hidden");
    mostrarStatus();
  } catch (e) {
    entrarErro.textContent = "Não foi possível entrar na fila. Verifique a conexão e tente de novo.";
    entrarErro.classList.remove("hidden");
  } finally {
    btnEntrar.disabled = false;
    btnEntrar.textContent = "Entrar na Fila";
  }
});

function mostrarStatus() {
  entrarBox.classList.add("hidden");
  statusBox.classList.remove("hidden");
  seuNome.textContent = "Você entrou como " + meuNome;
}

// Botão de teste de som: toca o alerta da vez, para o cliente conferir
// o volume antes de chegar a vez dele.
if (btnTestarSomCliente) {
  btnTestarSomCliente.addEventListener("click", () => {
    garantirAudio();
    somSuaVez();
  });
}

// ---------- Fila em tempo real ----------
function ouvirFila() {
  if (unsubscribeFila) unsubscribeFila();
  unsubscribeFila = db.collection("lojas").doc(lojaId).collection("fila")
    .orderBy("entrouEm", "asc")
    .onSnapshot((snap) => {
      const todos = snap.docs.map((d) => ({ id: d.id, ...d.data() }));
      const ativos = todos.filter((c) => c.status === "aguardando" || c.status === "chamado");
      const eu = ativos.find((c) => c.id === meuId);

      // Quantos clientes entraram hoje (vale para o limite do plano gratuito).
      clientesHojeCount = todos.filter((c) => ehHoje(c.entrouEm)).length;
      atualizarLimiteFila();

      // Se eu não estou mais na lista (finalizado/removido), volta para o início.
      if (meuId && !eu) {
        const fuiAtendido = todos.find((c) => c.id === meuId && c.status === "finalizado");
        limparLocal();
        meuId = null;
        estadoAnterior = "";
        document.body.classList.remove("alerta-falta-1", "alerta-sua-vez");
        statusBox.classList.add("hidden");
        entrarBox.classList.remove("hidden");
        clienteNome.value = "";
        atualizarLimiteFila(); // a fila pode estar cheia para uma nova entrada
        if (fuiAtendido) {
          entrarErro.textContent = "Seu atendimento foi finalizado. Obrigado!";
          entrarErro.classList.remove("hidden");
        }
        return;
      }
      if (!eu) return; // ainda não entrou na fila

      const posicao = ativos.indexOf(eu) + 1; // 1 = próximo
      const naFrente = ativos.slice(0, posicao - 1);

      let estado = "aguardando";
      if (eu.status === "chamado") estado = "sua-vez";
      else if (posicao === 2) estado = "falta-1";

      // Alertas: disparam exatamente uma vez por transição de estado.
      if (estado !== estadoAnterior) {
        if (estado === "falta-1") somFaltaUm();
        if (estado === "sua-vez") somSuaVez();
        estadoAnterior = estado;
      }

      // Alerta visual: cor da tela muda conforme o estado.
      document.body.classList.remove("alerta-falta-1", "alerta-sua-vez");
      if (estado === "falta-1") document.body.classList.add("alerta-falta-1");
      if (estado === "sua-vez") document.body.classList.add("alerta-sua-vez");

      if (estado === "sua-vez") {
        posicaoNumero.textContent = "É você!";
        posicaoRotulo.textContent = "Chegou a sua vez — dirija-se ao atendimento";
        tempoEstimado.innerHTML = "Tempo estimado: <strong>agora</strong>";
      } else if (estado === "falta-1") {
        posicaoNumero.textContent = "2º";
        posicaoRotulo.textContent = "Falta só 1 pessoa — fique atento!";
        tempoEstimado.innerHTML =
          "Tempo estimado: <strong>" + loja.tempoMedio + " min</strong>";
      } else {
        posicaoNumero.textContent = posicao + "º";
        posicaoRotulo.textContent =
          posicao === 1 ? "Você é o próximo da fila" : "Você é o " + posicao + "º da fila";
        tempoEstimado.innerHTML =
          "Tempo estimado: <strong>" + ((posicao - 1) * loja.tempoMedio) + " min</strong>";
      }

      // Quem está na frente (só o primeiro nome, sem expor dados).
      listaFrente.innerHTML = "";
      if (naFrente.length === 0) {
        const li = document.createElement("li");
        li.className = "vazio";
        li.textContent = "Ninguém na sua frente.";
        listaFrente.appendChild(li);
      } else {
        naFrente.forEach((c, i) => {
          const li = document.createElement("li");
          const pos = document.createElement("div");
          pos.className = "posicao";
          pos.textContent = i + 1;
          const info = document.createElement("div");
          info.className = "info";
          const nomeEl = document.createElement("strong");
          nomeEl.textContent = (c.nome || "").trim().split(" ")[0];
          const statusEl = document.createElement("span");
          statusEl.textContent = c.status === "chamado" ? "Sendo atendido agora" : "Aguardando";
          info.appendChild(nomeEl);
          info.appendChild(statusEl);
          const badge = document.createElement("span");
          badge.className = "badge " + (c.status === "chamado" ? "chamado" : "aguardando");
          badge.textContent = c.status === "chamado" ? "Chamado" : "Aguardando";
          li.appendChild(pos);
          li.appendChild(info);
          li.appendChild(badge);
          listaFrente.appendChild(li);
        });
      }
    });
}

// ---------- Sair da fila ----------
btnSairFila.addEventListener("click", async () => {
  if (!meuId) return;
  if (!confirm("Sair da fila? Você vai perder sua posição.")) return;
  try {
    await db.collection("lojas").doc(lojaId).collection("fila").doc(meuId).delete();
  } catch (e) {
    alert("Não foi possível sair da fila. Tente de novo.");
    return;
  }
  limparLocal();
  meuId = null;
  estadoAnterior = "";
  document.body.classList.remove("alerta-falta-1", "alerta-sua-vez");
  statusBox.classList.add("hidden");
  entrarBox.classList.remove("hidden");
  clienteNome.value = "";
});

carregarLoja();
