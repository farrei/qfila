/* ============================================================================
   QFila — js/firebase-config.js
   ============================================================================
   ⚠️  COLE SEU firebaseConfig AQUI — ÚNICO LUGAR QUE VOCÊ PRECISA EDITAR  ⚠️
   ============================================================================
   Este é o ÚNICO arquivo com as chaves do Firebase. Não cole o firebaseConfig
   em nenhum outro lugar.

   Onde pegar as chaves:
   Console do Firebase > Seu projeto > Configurações do projeto
   > "Seus apps" > App da Web (</>) > firebaseConfig

   Depois de colar, NÃO precisa mudar mais nada. O app já funciona.
   ========================================================================== */

// COLE SEU firebaseConfig AQUI — substitua os valores abaixo pelos seus:
const firebaseConfig = {
  apiKey: "SUA_API_KEY",
  authDomain: "SEU_PROJETO.firebaseapp.com",
  projectId: "SEU_PROJETO",
  storageBucket: "SEU_PROJETO.appspot.com",
  messagingSenderId: "SEU_SENDER_ID",
  appId: "SEU_APP_ID"
};

// Não edite nada abaixo desta linha.
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
