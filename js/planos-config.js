/* QFila — js/planos-config.js — Planos e links de pagamento
 *
 * COMO ATIVAR O PAGAMENTO (dono do QFila):
 * 1. Crie um link de assinatura no Asaas (recomendado para SaaS no
 *    Brasil: cobra Pix, boleto e cartão recorrente): entre no painel
 *    do Asaas e crie uma assinatura mensal de R$ 24,90 e outra anual
 *    de R$ 249,00. Se preferir outro provedor, dá para usar PagSeguro,
 *    Stripe ou Efí — o que importa é o link da assinatura.
 * 2. Copie o link de cada assinatura e cole abaixo, no lugar dos
 *    textos COLE_AQUI_...
 * 3. Suba o arquivo no GitHub (mesmo processo dos outros arquivos).
 *
 * Enquanto os links estiverem como COLE_AQUI_..., os botões de
 * assinatura mostram um aviso e não abrem nada.
 */

// Limite do plano gratuito: no máximo 10 clientes por dia por loja.
const LIMITE_GRATIS_DIA = 10;

// Preços exibidos no painel (só texto — o valor cobrado é o do link).
const PRECO_PRO_MENSAL = "R$ 24,90/mês";
const PRECO_PRO_ANUAL = "R$ 249/ano";

// Links de assinatura (cole os links reais aqui).
const LINK_ASSINATURA_MENSAL = "COLE_AQUI_O_LINK_DA_ASSINATURA_MENSAL";
const LINK_ASSINATURA_ANUAL = "COLE_AQUI_O_LINK_DA_ASSINATURA_ANUAL";
