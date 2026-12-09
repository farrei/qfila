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

// ---------------------------------------------------------------------------
// App Check (anti-abuso) — criado em 09/12/2026.
// Atesta que as requisições vêm do site QFila de verdade, e não de um robô
// ou script criando contas em massa para burlar o limite do plano Grátis.
// Provedor registrado no console: Fraud Defense (reCAPTCHA Enterprise).
// A chave abaixo é a CHAVE DO SITE (pública) — pode ficar no código, como
// a apiKey do Firebase. A avaliação no servidor é feita pelo Google Cloud;
// a CHAVE SECRETA não existe nesse fluxo e não vai em lugar nenhum.
// Enquanto o "enforcement" estiver desligado no console, o app funciona
// normalmente mesmo sem o token; com ele ligado, requisições sem token
// válido são recusadas pelo Firebase.
// ---------------------------------------------------------------------------
const RECAPTCHA_V3_SITE_KEY = "6Lf11UMuAAAAALXfSyUXDG4NTiTosd8CWuAxAIjg";
if (typeof firebase.appCheck === "function") {
  firebase.appCheck().activate(
    new firebase.appCheck.ReCaptchaEnterpriseProvider(RECAPTCHA_V3_SITE_KEY),
    true
  );
}
