/* QFila — js/planos-config.js — Planos e pagamento Pix (Efí)
 *
 * PAGAMENTO: só Pix, via Efí (antiga Gerencianet — Pix puro). O
 * dono da loja clica em "Pagar com Pix" no painel; o app chama a
 * Cloud Function "criarCobrancaPix" (em functions/), que cria a
 * cobrança Pix de R$ 24,90 na Efí e devolve o QR Code e o código
 * copia-e-cola. Quando o Pix é confirmado, a Efí avisa a função
 * "efiWebhook" e o Pro libera sozinho por 30 dias.
 *
 * POR QUE A EFÍ: pagar direto na chave Pix do Rafael NÃO confirma
 * nada sozinho — o banco não avisa o app quando o Pix cai. A Efí
 * é só Pix e avisa via webhook quando o pagamento é confirmado.
 *
 * COMO CONFIGURAR (Rafael, dono do QFila):
 * 1. Crie uma conta na Efí e obtenha client_id e client_secret
 *    (painel Efí → API). Guarde-os como variáveis de ambiente das
 *    Functions (nunca cole segredos neste arquivo).
 * 2. Implante as Cloud Functions (ver README, "Planos e pagamento")
 *    e configure o webhook na Efí apontando para a URL da função
 *    "efiWebhook", com o token EFI_WEBHOOK_TOKEN.
 * 3. Cole abaixo a URL da função "criarCobrancaPix" que o deploy
 *    mostrar, no lugar de COLE_AQUI_A_URL_DA_CLOUD_FUNCTION_criarCobrancaPix.
 * 4. Suba este arquivo no GitHub (mesmo processo dos outros arquivos).
 *
 * Enquanto a URL estiver como COLE_AQUI_..., o botão de pagar
 * mostra um aviso e não gera QR Code.
 */

// Limite do plano gratuito: no máximo 10 clientes por dia por loja.
const LIMITE_GRATIS_DIA = 10;

// Preço do Pro: R$ 24,90 por 30 dias (pagamento via Pix).
const PRECO_PRO_MENSAL = "R$ 24,90/mês";

// URL da Cloud Function que cria a cobrança Pix na Efí.
const URL_CRIAR_COBRANCA_PIX = "COLE_AQUI_A_URL_DA_CLOUD_FUNCTION_criarCobrancaPix";
