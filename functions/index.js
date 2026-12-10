/* QFila — functions/index.js — Pagamento Pix via Efí (Pix puro)
 *
 * FLUXO:
 * 1. O dono clica em "Pagar com Pix" no painel → o app chama
 *    criarCobrancaPix, que cria uma cobrança Pix de R$ 30,00 na
 *    Efí e devolve o QR Code + código copia-e-cola. O txid da
 *    cobrança fica guardado no documento da loja
 *    (pagamentoPixTxid) até o pagamento confirmar.
 * 2. O dono paga no app do banco dele. A Efí avisa este backend
 *    pelo webhook → efiWebhook identifica a loja pelo txid e
 *    libera o Pro por 30 dias, sozinho. Tudo automático.
 *
 * VARIÁVEIS DE AMBIENTE (nunca coloque segredos no código):
 * - EFI_CLIENT_ID / EFI_CLIENT_SECRET — credenciais da API Efí.
 * - EFI_PIX_KEY — chave Pix do Rafael (quem recebe o pagamento).
 * - EFI_API_URL — opcional, padrão https://api.efipay.com.br
 *   (use o ambiente de homologação da Efí para testes).
 * - EFI_WEBHOOK_TOKEN — token secreto do webhook; a URL do webhook
 *   configurada na Efí deve incluir ?token=<mesmo valor>.
 * - EFI_CERT_P12_BASE64 / EFI_CERT_PASSWORD — opcionais, só se a
 *   conta Efí exigir certificado digital (mTLS) nas chamadas Pix.
 *
 * OBSERVAÇÃO HONESTA: em produção a Efí pode exigir certificado
 * digital (mTLS) para as chamadas da API Pix. Se a sua conta Efí
 * pedir certificado, configure EFI_CERT_P12_BASE64 (conteúdo
 * base64 do .p12) e EFI_CERT_PASSWORD. Sem o certificado exigido,
 * a Efí recusa a criação da cobrança.
 *
 * SEGURANÇA: o Firestore é acessado com o Admin SDK (ignora as
 * regras do Firestore), então estes endpoints NÃO devem aceitar
 * requisições sem as verificações abaixo (token no webhook;
 * lojaId existente e e-mail conferido na criação da cobrança).
 */

const functions = require("firebase-functions");
const admin = require("firebase-admin");

admin.initializeApp();
const db = admin.firestore();

// Pro dura 30 dias a partir da confirmação do Pix.
const DIAS_PRO = 30;
const MS_POR_DIA = 24 * 60 * 60 * 1000;
// A cobrança Pix expira em 1 hora (segundos).
const EXPIRACAO_COBRANCA_SEGUNDOS = 3600;
// Valor do Pro em reais (formato da Efí: string com 2 decimais).
const VALOR_PRO = "30.00";

function baseApiEfi() {
  return (process.env.EFI_API_URL || "https://api.efipay.com.br").replace(/\/$/, "");
}

// Gera um txid único para a cobrança Pix (26-35 caracteres,
// só letras e números — exigência do Banco Central).
function gerarTxid() {
  const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
  let txid = "QFILA";
  for (let i = 0; i < 27; i++) {
    txid += chars[Math.floor(Math.random() * chars.length)];
  }
  return txid;
}

// Agente HTTPS com o certificado Efí (mTLS), quando configurado.
function obterAgenteHttps() {
  const p12 = process.env.EFI_CERT_P12_BASE64;
  if (!p12) return null;
  try {
    const https = require("https");
    return new https.Agent({
      pfx: Buffer.from(p12, "base64"),
      passphrase: process.env.EFI_CERT_PASSWORD || ""
    });
  } catch (e) {
    functions.logger.warn("Certificado Efí inválido, seguindo sem mTLS", e);
    return null;
  }
}

// Uma chamada à API Efí. Sem certificado usa fetch; com certificado
// usa https.request, que respeita o agente mTLS. Devolve
// { status, json }.
async function efiRequest(caminho, metodo, corpo, authHeader) {
  const url = baseApiEfi() + caminho;
  const headers = { "Content-Type": "application/json" };
  if (authHeader) headers.Authorization = authHeader;
  const agente = obterAgenteHttps();
  if (agente) {
    const https = require("https");
    const u = new URL(url);
    return new Promise((resolve, reject) => {
      const req = https.request({
        hostname: u.hostname,
        path: u.pathname + u.search,
        method: metodo,
        headers: headers,
        agent: agente
      }, (res) => {
        let dados = "";
        res.on("data", (c) => { dados += c; });
        res.on("end", () => {
          let json = null;
          try { json = JSON.parse(dados); } catch (e) { /* sem JSON */ }
          resolve({ status: res.statusCode, json: json });
        });
      });
      req.on("error", reject);
      if (corpo) req.write(JSON.stringify(corpo));
      req.end();
    });
  }
  const resp = await fetch(url, {
    method: metodo,
    headers: headers,
    body: corpo ? JSON.stringify(corpo) : undefined
  });
  let json = null;
  try { json = await resp.json(); } catch (e) { /* sem JSON */ }
  return { status: resp.status, json: json };
}

// OAuth da Efí: troca client_id/client_secret por access_token.
async function tokenEfi() {
  const clientId = process.env.EFI_CLIENT_ID || "";
  const clientSecret = process.env.EFI_CLIENT_SECRET || "";
  if (!clientId || !clientSecret) {
    throw new Error("EFI_CLIENT_ID / EFI_CLIENT_SECRET não configurados");
  }
  const basico = Buffer.from(clientId + ":" + clientSecret).toString("base64");
  const resp = await efiRequest("/oauth/token", "POST",
    { grant_type: "client_credentials" }, "Basic " + basico);
  if (!resp.json || !resp.json.access_token) {
    throw new Error("Falha ao autenticar na Efí (HTTP " + resp.status + ")");
  }
  return resp.json.access_token;
}

// ---------- (1) Criar cobrança Pix ----------
exports.criarCobrancaPix = functions.https.onRequest(async (req, res) => {
  res.set("Access-Control-Allow-Origin", "*");
  res.set("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") { res.status(204).send(""); return; }
  if (req.method !== "POST") { res.status(405).send("Method Not Allowed"); return; }

  const corpo = req.body || {};
  const lojaId = corpo.lojaId || "";
  if (!lojaId) { res.status(400).json({ erro: "lojaId obrigatório" }); return; }

  try {
    const lojaRef = db.collection("lojas").doc(lojaId);
    const lojaDoc = await lojaRef.get();
    if (!lojaDoc.exists) { res.status(404).json({ erro: "loja não encontrada" }); return; }
    // Se o e-mail veio, confere com o dono da loja (proteção básica).
    const email = (corpo.email || "").trim().toLowerCase();
    const donoEmail = (lojaDoc.data().donoEmail || "").trim().toLowerCase();
    if (email && donoEmail && email !== donoEmail) {
      res.status(403).json({ erro: "e-mail não confere com o dono da loja" });
      return;
    }

    const chavePix = process.env.EFI_PIX_KEY || "";
    if (!chavePix) {
      res.status(500).json({ erro: "EFI_PIX_KEY não configurada" });
      return;
    }

    const token = await tokenEfi();
    const txid = gerarTxid();

    // Cria a cobrança Pix imediata de R$ 30,00, válida por 1 hora,
    // com o nosso txid (PUT /v2/cob/{txid}).
    const cob = await efiRequest("/v2/cob/" + txid, "PUT", {
      calendario: { expiracao: EXPIRACAO_COBRANCA_SEGUNDOS },
      valor: { original: VALOR_PRO },
      chave: chavePix,
      solicitacaoPagador: "QFila Pro - 30 dias"
    }, "Bearer " + token);
    if (!cob.json || !cob.json.pixCopiaECola) {
      functions.logger.error("Efí: resposta inesperada ao criar cobrança", cob.json);
      res.status(502).json({ erro: "Efí não retornou o Pix" });
      return;
    }

    // Busca a imagem do QR Code (a Efí devolve em base64).
    let qrcode = "";
    const locId = cob.json.loc && cob.json.loc.id;
    if (locId) {
      const qr = await efiRequest("/v2/loc/" + locId + "/qrcode", "GET", null, "Bearer " + token);
      if (qr.json && qr.json.imagemQrcode) qrcode = qr.json.imagemQrcode;
    }

    // Guarda o txid pendente na loja: é ele que o webhook usa
    // para saber qual loja liberar quando o Pix confirmar.
    await lojaRef.set({ pagamentoPixTxid: txid }, { merge: true });

    res.status(200).json({
      qrcode: qrcode,
      copiaECola: cob.json.pixCopiaECola,
      txid: txid
    });
  } catch (e) {
    functions.logger.error("criarCobrancaPix: erro", e);
    res.status(500).json({ erro: "não foi possível gerar o Pix" });
  }
});

// ---------- (2) Webhook da Efí: Pix confirmado → libera o Pro ----------
exports.efiWebhook = functions.https.onRequest(async (req, res) => {
  if (req.method !== "POST") { res.status(405).send("Method Not Allowed"); return; }

  // Verificação do token: vale ?token=... na URL ou o cabeçalho
  // x-webhook-token. Sem o token certo, recusa.
  const tokenEsperado = process.env.EFI_WEBHOOK_TOKEN || "";
  const tokenRecebido = req.query.token
    || req.get("x-webhook-token")
    || "";
  if (!tokenEsperado || tokenRecebido !== tokenEsperado) {
    functions.logger.warn("efiWebhook: token inválido ou ausente");
    res.status(401).send("Unauthorized");
    return;
  }

  const corpo = req.body || {};
  // Teste de webhook da Efí: responde 200 sem fazer nada.
  if (corpo.evento === "teste_webhook" || corpo.event === "teste_webhook") {
    res.status(200).send("ok");
    return;
  }

  // A Efí avisa o Pix pago numa lista "pix" com o txid de cada um.
  const listaPix = Array.isArray(corpo.pix) ? corpo.pix : [];
  if (listaPix.length === 0) {
    res.status(200).send("ignored");
    return;
  }

  try {
    for (const pix of listaPix) {
      const txid = pix.txid || "";
      if (!txid) continue;
      const snap = await db.collection("lojas")
        .where("pagamentoPixTxid", "==", txid)
        .limit(1)
        .get();
      if (snap.empty) {
        functions.logger.warn("efiWebhook: nenhum Pro pendente para o txid", { txid: txid });
        continue;
      }
      const lojaRef = snap.docs[0].ref;
      const agora = new Date();
      const expiraEm = new Date(agora.getTime() + DIAS_PRO * MS_POR_DIA);
      await lojaRef.set({
        plano: "pro",
        planoExpiraEm: admin.firestore.Timestamp.fromDate(expiraEm),
        pagamentoPixTxid: admin.firestore.FieldValue.delete()
      }, { merge: true });
      functions.logger.info("efiWebhook: Pro ativado por 30 dias", {
        lojaId: snap.docs[0].id,
        txid: txid,
        expiraEm: expiraEm.toISOString()
      });
    }
    res.status(200).send("ok");
  } catch (e) {
    functions.logger.error("efiWebhook: erro ao ativar o Pro", e);
    res.status(500).send("error");
  }
});
