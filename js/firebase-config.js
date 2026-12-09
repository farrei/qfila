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

// Configuração do projeto Firebase "qfila" (criado em 07/12/2026).
// Chaves do app Web registradas no Firebase Console.
const firebaseConfig = {
  apiKey: "AIzaSyAJKC3vyidnefYFLfKITAMipqiViirHHys",
  authDomain: "qfila-2a1d8.firebaseapp.com",
  projectId: "qfila-2a1d8",
  storageBucket: "qfila-2a1d8.firebasestorage.app",
  messagingSenderId: "770057968736",
  appId: "1:770057968736:web:dadabd3b328d555180f705"
};

// Não edite nada abaixo desta linha.
firebase.initializeApp(firebaseConfig);
const auth = firebase.auth();
const db = firebase.firestore();
