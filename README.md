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
| `js/planos-config.js` | **Planos e pagamento: limite do gratuito e links de assinatura (Asaas ou outro provedor)** |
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
  donoUid: string
  criadoEm: timestamp

  fila/{id-do-cliente}
    nome: string (1–60 caracteres)
    status: "aguardando" | "chamado" | "finalizado"
    entrouEm: timestamp
    chamadoEm: timestamp (só quando é chamado)
```

## Planos e pagamento

| Plano | Preço | O que inclui |
|---|---|---|
| **Grátis** | R$ 0 | 1 loja, até **10 clientes por dia** |
| **Pro** | R$ 24,90/mês ou R$ 249/ano (2 meses grátis) | Clientes **ilimitados** por dia |

Toda loja nova nasce no plano Grátis. Quando o limite de 10 clientes por dia é atingido, o dono não consegue adicionar mais clientes manualmente e novos clientes não conseguem entrar na fila — a tela avisa e mostra os planos. Quem já está na fila não é expulso.

### Como ligar a cobrança (dono do QFila)

**Opção recomendada — Asaas:** o Asaas é feito para SaaS no Brasil e cobra Pix, boleto e cartão recorrente. No painel do Asaas, crie uma assinatura mensal de R$ 24,90 e outra anual de R$ 249,00, copie o link de cada uma e cole em `js/planos-config.js` (`LINK_ASSINATURA_MENSAL` e `LINK_ASSINATURA_ANUAL`). Se preferir outro provedor, dá para usar PagSeguro, Stripe ou Efí — o app só precisa do link da assinatura.

**Opção mais simples, sem gateway — Pix manual mensal:** o dono da loja paga todo mês via Pix para a chave do Rafael, envia o comprovante (WhatsApp/e-mail) e o Rafael ativa o Pro manualmente (abaixo). Não precisa de nenhuma conta em provedor de pagamento para começar.

Depois de colar os links, suba o `js/planos-config.js` no GitHub como os outros arquivos.

### Como ativar o Pro manualmente

No Console do Firebase → Firestore Database → coleção `lojas` → documento da loja (o UID do dono) → edite o campo `plano` para `"pro"` e salve. Para voltar ao Grátis, mude de volta para `"gratis"`. O dono da loja **não** consegue mudar o próprio plano: as regras do Firestore (`firestore.rules`) bloqueiam isso — só quem tem acesso ao Console consegue.

> **Atenção:** a ativação do Pro nesta versão é manual. A ativação automática depois do pagamento (o provedor avisar o app que o pagamento foi confirmado) precisa de um pequeno backend/webhook e **não** está incluída aqui.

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
