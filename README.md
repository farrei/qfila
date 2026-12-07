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
  donoUid: string
  criadoEm: timestamp

  fila/{id-do-cliente}
    nome: string (1–60 caracteres)
    status: "aguardando" | "chamado" | "finalizado"
    entrouEm: timestamp
    chamadoEm: timestamp (só quando é chamado)
```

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
