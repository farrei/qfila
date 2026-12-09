# QFila

Fila virtual para pequenos comércios de bairro — barbearias, pet shops, lava-rápidos, salões e clínicas.

O cliente **não precisa baixar aplicativo nem fazer cadastro**: ele escaneia o QR Code da loja, digita só o nome e acompanha a posição e o tempo estimado em tempo real, com alerta visual e sonoro quando chega a vez dele.

O dono controla tudo em tempo real: chama o próximo, finaliza, pula/remove e adiciona cliente manualmente.

Custo: **R$ 0,00** nos planos gratuitos do Firebase e do GitHub Pages / Vercel.

## Arquivos

| Arquivo | O que é |
|---|---|
| `index.html` | Painel do dono: login/cadastro, configuração da loja, link + QR Code, controle da fila |
| `cliente.html` | Tela do cliente: entra na fila só com o nome, vê posição e tempo em tempo real |
| `css/style.css` | Estilo compartilhado: tema escuro preto + roxo/índigo, responsivo, impressão da plaquinha |
| `js/firebase-config.js` | **Único lugar com as chaves do Firebase — é só colar o `firebaseConfig` aqui** |
| `js/app.js` | Lógica do painel do dono (Auth + Firestore em tempo real) |
| `js/cliente.js` | Lógica da tela do cliente (posição, alertas visuais e sonoros) |
| `js/planos-config.js` | **Planos e pagamento: limite do gratuito e URL da função que cria o Pix (Efí)** |
| `functions/` | **Backend: Cloud Functions que criam o Pix na Efí e ativam o Pro sozinhas quando o Pix confirma** |
| `firestore.rules` | Regras de segurança prontas para copiar e colar no Firebase |

## Como funciona

- **Dono:** entra com e-mail e senha (Firebase Authentication), configura nome, tipo e tempo médio de atendimento. O app gera o link exclusivo da loja (`cliente.html?loja=ID_DA_LOJA`) e o QR Code, com plaquinha pronta para imprimir.
- **Cliente:** abre o link pelo QR Code, digita o nome e entra na fila. A tela atualiza sozinha: posição, tempo estimado (`(posição − 1) × tempo médio`) e quem está na frente (só o primeiro nome).
- **Alertas:** quando falta 1 pessoa a tela fica âmbar e toca 2 bipes; quando chega a vez, a tela fica verde/roxa pulsando e toca 3 bipes. O som só é liberado depois do clique em "Entrar na Fila", como o navegador exige.
- **Se atualizar a página,** o cliente mantém o lugar (o documento da fila fica salvo no `localStorage`).

## Modelo de dados (Firestore)

```
lojas/{uid-do-dono}
  nome: string
  tipo: string (Barbearia, Pet Shop, Lava-rápido, Salão de Beleza, Clínica, Outro)
  tempoMedio: number (minutos)
  plano: "gratis" | "pro" (loja nova nasce "gratis"; só o dono do QFila muda, no Console)
  planoExpiraEm: timestamp ou null (fim dos 30 dias do Pro; sem ele, o Pro não vale)
  donoEmail: string (e-mail do dono — o webhook da Efí usa ele para achar a loja)
  pagamentoPixTxid: string ou null (txid da cobrança Pix pendente; só o backend grava)
  donoUid: string
  criadoEm: timestamp

  fila/{id-do-cliente}
    nome: string (1–60 caracteres)
    status: "aguardando" | "chamado" | "finalizado"
    entrouEm: timestamp
    chamadoEm: timestamp (só quando é chamado)
```

## Planos e pagamento (só Pix, via Efí)

| Plano | Preço | O que inclui |
|---|---|---|
| **Grátis** | R$ 0 | 1 loja, até **10 clientes por dia** |
| **Pro** | R$ 24,90 por **30 dias** | Clientes **ilimitados** por dia |

O pagamento é **só Pix, via Efí** (antiga Gerencianet — Pix puro). Não há boleto ou cartão: o dono paga o Pix no app do banco dele e o Pro libera sozinho.

**Por que a Efí?** Pagar direto na chave Pix do Rafael **não** confirma pagamento sozinho — o banco não avisa o app quando o Pix cai. Por isso existe a Efí, que é só Pix e avisa o nosso sistema por webhook quando o pagamento é confirmado.

Toda loja nova nasce no plano Grátis. Quando o limite de 10 clientes por dia é atingido, o dono não consegue adicionar mais clientes manualmente e novos clientes não conseguem entrar na fila — a tela avisa e mostra como pagar o Pro. Quem já está na fila não é expulso. Se o Pro expirou (ou nunca teve expiração), a loja volta a ser Grátis automaticamente e o limite de 10 por dia volta a valer.

### Como o dono da loja paga (fluxo automático)

1. No painel, ele abre **Seu plano → Ver planos** e clica em **Pagar com Pix — R$ 24,90**.
2. O app gera o QR Code e o código copia-e-cola da cobrança Pix (válida por 1 hora).
3. Ele escaneia o QR Code ou copia o código e paga R$ 24,90 no app do banco dele.
4. A Efí confirma o Pix e avisa o backend → o Pro libera **automaticamente por 30 dias**, sem ninguém mexer em nada. Para renovar, ele paga de novo quando vencer.

### Como ligar a cobrança (Rafael, dono do QFila)

1. **Crie uma conta na Efí** ([efipay.com.br](https://efipay.com.br)) e, no painel da Efí, obtenha o `client_id` e o `client_secret` da API, e a chave Pix que vai receber os pagamentos.
2. **Instale o Firebase CLI e faça login:** `npm install -g firebase-tools` e `firebase login`.
3. **Configure as variáveis de ambiente das Functions** (nunca coloque segredos no código):
   ```
   firebase functions:config:set efi.client_id="SEU_CLIENT_ID" efi.client_secret="SEU_CLIENT_SECRET" efi.pix_key="SUA_CHAVE_PIX" efi.webhook_token="UM_TOKEN_SECRETO_QUALQUER"
   ```
   Ou, com o Firebase mais novo, defina as variáveis `EFI_CLIENT_ID`, `EFI_CLIENT_SECRET`, `EFI_PIX_KEY` e `EFI_WEBHOOK_TOKEN` no Console do Firebase → Functions → Configuração. (O código lê `process.env`, então use o método de variáveis de ambiente do seu projeto.)
4. **Implante as Functions** (precisa do **plano Blaze** do Firebase — Functions não roda no plano Spark gratuito):
   ```
   cd functions && npm install
   firebase deploy --only functions
   ```
   O deploy mostra as URLs, por exemplo `https://us-central1-qfila-2a1d8.cloudfunctions.net/criarCobrancaPix`.
5. **Cole a URL da função em `js/planos-config.js`** (`URL_CRIAR_COBRANCA_PIX`) e suba o arquivo no GitHub como os outros arquivos.
6. **Configure o webhook na Efí:** no painel da Efí, cadastre a URL da função `efiWebhook` com `?token=<o mesmo EFI_WEBHOOK_TOKEN>` no final, para a Efí avisar quando o Pix for pago.
7. **Publique as regras novas do Firestore** (`firestore.rules`) no Console (Firestore → Regras → Publicar) — elas impedem o dono da loja de mudar o plano, a expiração e o txid do Pix pendente.

> **Atenção — o que ainda falta para funcionar de verdade:** sem o deploy das Functions (passo 4), não há ativação automática — o botão "Pagar com Pix" vai mostrar aviso de pagamento não configurado. O deploy precisa da conta Efí, das credenciais da API e do plano Blaze do Firebase. Em produção, a Efí pode exigir certificado digital (mTLS) nas chamadas da API Pix — nesse caso, configure `EFI_CERT_P12_BASE64` e `EFI_CERT_PASSWORD` como variáveis de ambiente (ver o comentário no topo de `functions/index.js`).

## Checklist — do zero até o ar (para iniciante)

1. **Crie o projeto no Firebase:** [console.firebase.google.com](https://console.firebase.google.com) → Adicionar projeto → dê um nome (ex.: `qfila`) → conclua.
2. **Ative o login por e-mail/senha:** no menu, Authentication → Primeiros passos → Provedor de login → E-mail/senha → Ativar → Salvar.
3. **Crie o banco Firestore:** Firestore Database → Criar banco de dados → **Modo de produção** → escolha a região (ex.: `southamerica-east1`) → Ativar.
4. **Cole as regras de segurança:** Firestore Database → Regras → apague o conteúdo → cole o arquivo `firestore.rules` inteiro → Publicar.
5. **Copie as chaves do app Web:** Configurações do projeto (engrenagem) → Seus apps → ícone `</>` (Web) → dê um apelido → Registrar app → copie o objeto `firebaseConfig`.
6. **Cole as chaves no ÚNICO lugar certo:** abra `js/firebase-config.js` e substitua os valores `SUA_API_KEY`, `SEU_PROJETO` etc. pelos seus. Não cole em nenhum outro arquivo.
7. **Suba os arquivos no ar — escolha uma opção:**
   - *GitHub Pages:* crie um repositório, suba todos os arquivos, vá em Settings → Pages → Branch `main`, pasta `/ (root)` → Save. O site fica em `https://SEU-USUARIO.github.io/NOME-DO-REPO/`.
   - *Vercel:* arraste a pasta do projeto em [vercel.com/new](https://vercel.com/new) → Deploy.
8. **Teste o fluxo do dono:** abra o site, crie a conta, configure a loja e confira se o link e o QR Code aparecem.
9. **Imprima a plaquinha:** no painel, clique em "Imprimir plaquinha" e coloque na entrada da loja.
10. **Teste o fluxo do cliente:** escaneie o QR com o celular, entre com um nome de teste e confira a posição, o tempo e os botões Chamar / Finalizar no painel.

## Observações

- Sem o `firebaseConfig` real, as telas carregam, mas mostram erro de conexão — isso é esperado. Cole as chaves (passo 6) para funcionar.
- O QR Code é gerado pela API pública `api.qrserver.com` a partir do link completo da loja, incluindo o caminho da subpasta (importante no GitHub Pages).
- Os dados ficam só no seu projeto Firebase. Nada é enviado para nenhum outro servidor.

## Proteção contra abuso (App Check)

O site usa o **Firebase App Check** com o provedor **Fraud Defense (reCAPTCHA Enterprise)** para atestar que as requisições vêm do site QFila de verdade — e não de um robô ou script criando contas em massa para burlar o limite de 10 clientes/dia do plano Grátis.

- Chave do site (pública) criada em 09/12/2026 para os domínios `farrei.github.io` e `qfila.is-a.dev`; fica em `js/firebase-config.js` (`RECAPTCHA_V3_SITE_KEY`).
- O app Web `qfila` está registrado no Console do Firebase → App Check (projeto `qfila-2a1d8`).
- A proteção só passa a bloquear de verdade quando o **enforcement** é ativado no console (aba APIs, para Firestore e Authentication). Antes de ativar, confira nas métricas do App Check se os tokens do site estão sendo validados.
- O App Check não impede uma pessoa de criar várias contas manualmente, uma por uma — ele trava a criação em massa por robôs/scripts. Para travar também o abuso manual, o próximo passo é a verificação por celular na criação da loja (precisa do plano Blaze, pois o SMS é cobrado).
- Cota gratuita do reCAPTCHA Enterprise: 10.000 avaliações/mês; acima disso, há cobrança por avaliação.
