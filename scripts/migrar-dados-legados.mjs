/**
 * Script seguro e não-destrutivo para migrar todos os dados legados da versão
 * single-user (`convites/*`, `escalas/*`, `importacoes/*` e `configuracoes/app`)
 * para uma conta de tripulante no BordoLive (`tripulantes/{uid}/...`).
 *
 * - Não apaga os documentos antigos (apenas copia com merge).
 * - Preserva todos os códigos, rótulos e status dos convites já criados.
 * - Vincula os links antigos (`/?convite=CODIGO`) ao novo `/t/{slug}` automaticamente.
 *
 * Uso:
 *   node --env-file=.env.local scripts/migrar-dados-legados.mjs <email-da-conta> [slug-desejado]
 *
 * Exemplo:
 *   node --env-file=.env.local scripts/migrar-dados-legados.mjs felipe@seudominio.com felipe
 */
import { cert, initializeApp } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const email = process.argv[2]?.trim();
const slugArg = process.argv[3]?.trim();
const nomeArg = process.argv[4]?.trim();

if (!email) {
  console.error(
    'Uso: node --env-file=.env.local scripts/migrar-dados-legados.mjs <email> [slug] [nome-exibicao]'
  );
  process.exit(1);
}

const projectId = process.env.FIREBASE_PROJECT_ID;
const clientEmail = process.env.FIREBASE_CLIENT_EMAIL;
const privateKey = process.env.FIREBASE_PRIVATE_KEY?.replace(/\\n/g, '\n');
const databaseId =
  process.env.FIREBASE_DATABASE_ID?.trim() ||
  process.env.NEXT_PUBLIC_FIREBASE_DATABASE_ID?.trim();

if (!projectId || !clientEmail || !privateKey) {
  console.error(
    'Defina FIREBASE_PROJECT_ID, FIREBASE_CLIENT_EMAIL e FIREBASE_PRIVATE_KEY no .env.local.'
  );
  process.exit(1);
}

function normalizarSlug(valor) {
  return String(valor || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 32);
}

const app = initializeApp({
  credential: cert({ projectId, clientEmail, privateKey }),
});

const auth = getAuth(app);
const db = databaseId ? getFirestore(app, databaseId) : getFirestore(app);

const user = await auth.getUserByEmail(email);
const uid = user.uid;
console.log(`Conta localizada: ${user.email} (UID: ${uid})`);

// 1. Lê configurações legadas (se houver)
const cfgLegadaRef = db.doc('configuracoes/app');
const cfgLegadaSnap = await cfgLegadaRef.get();
const cfgLegada = cfgLegadaSnap.exists ? cfgLegadaSnap.data() : {};

// 2. Garante perfil em tripulantes/{uid} + slug em slugs/{slug}
const userRef = db.doc(`tripulantes/${uid}`);
const userSnap = await userRef.get();
const perfilAtual = userSnap.exists ? userSnap.data() : {};

const emailPrefix = email.split('@')[0];
const nomeAtualEhAuto =
  !perfilAtual.nomeExibicao ||
  perfilAtual.nomeExibicao === 'Tripulante' ||
  perfilAtual.nomeExibicao === emailPrefix;

const nomeExibicao =
  nomeArg ||
  (nomeAtualEhAuto
    ? cfgLegada.nomePiloto || user.displayName || emailPrefix
    : perfilAtual.nomeExibicao);

const slugFinal = normalizarSlug(
  slugArg || perfilAtual.slug || nomeExibicao || `crew-${uid.slice(0, 6)}`
);

if (!slugFinal || slugFinal.length < 3) {
  console.error('Slug inválido. Informe um slug com pelo menos 3 caracteres.');
  process.exit(1);
}

const slugRef = db.doc(`slugs/${slugFinal}`);
const slugSnap = await slugRef.get();
if (slugSnap.exists && slugSnap.data()?.uid !== uid) {
  console.error(
    `O slug "/t/${slugFinal}" já está em uso por outra conta. Informe outro slug no 2º argumento.`
  );
  process.exit(1);
}

const agoraIso = new Date().toISOString();
await userRef.set(
  {
    uid,
    slug: slugFinal,
    nomeExibicao,
    cargo: perfilAtual.cargo || 'Comissário(a) de Bordo',
    companhia: perfilAtual.companhia || '',
    baseIata: perfilAtual.baseIata || cfgLegada.baseIata || 'GRU',
    estiloAvatar: perfilAtual.estiloAvatar || 'barba',
    mesAtivo:
      perfilAtual.mesAtivo ||
      cfgLegada.mesAtivo ||
      agoraIso.slice(0, 7),
    modoPrivacidade:
      perfilAtual.modoPrivacidade ?? cfgLegada.modoPrivacidade ?? true,
    atrasoPrivacidadeMinutos:
      perfilAtual.atrasoPrivacidadeMinutos ??
      cfgLegada.atrasoPrivacidadeMinutos ??
      0,
    tempoDeslocamentoMinutos: perfilAtual.tempoDeslocamentoMinutos ?? 0,
    exigirConvite:
      perfilAtual.exigirConvite ?? cfgLegada.exigirConvite ?? false,
    legadoMigrado: true,
    criadoEm: perfilAtual.criadoEm || agoraIso,
    atualizadoEm: agoraIso,
  },
  { merge: true }
);
await slugRef.set({ uid, atualizadoEm: agoraIso }, { merge: true });

// Se trocou de slug, limpa o slug antigo desta mesma conta
if (perfilAtual.slug && perfilAtual.slug !== slugFinal) {
  const antigoRef = db.doc(`slugs/${perfilAtual.slug}`);
  const antigoSnap = await antigoRef.get();
  if (antigoSnap.exists && antigoSnap.data()?.uid === uid) {
    await antigoRef.delete();
  }
}

// 3. Migra convites (/convites -> /tripulantes/{uid}/convites)
let convitesCopiados = 0;
const convitesSnap = await db.collection('convites').get();
const destConvites = db.collection(`tripulantes/${uid}/convites`);
for (let i = 0; i < convitesSnap.docs.length; i += 400) {
  const batch = db.batch();
  for (const d of convitesSnap.docs.slice(i, i + 400)) {
    batch.set(destConvites.doc(d.id), d.data(), { merge: true });
    convitesCopiados++;
  }
  await batch.commit();
}

// 4. Migra escalas (/escalas/{mes}/eventos -> /tripulantes/{uid}/escalas/{mes}/eventos)
let mesesCopiados = 0;
let eventosCopiados = 0;
const escalasRefs = await db.collection('escalas').listDocuments();
for (const mesRef of escalasRefs) {
  const mesId = mesRef.id;
  const mesSnap = await mesRef.get();
  const eventosSnap = await mesRef.collection('eventos').get();
  if (!mesSnap.exists && eventosSnap.empty) continue;

  await db
    .doc(`tripulantes/${uid}/escalas/${mesId}`)
    .set(mesSnap.exists ? mesSnap.data() : { mes: mesId }, { merge: true });
  mesesCopiados++;

  const destEventos = db.collection(
    `tripulantes/${uid}/escalas/${mesId}/eventos`
  );
  for (let i = 0; i < eventosSnap.docs.length; i += 400) {
    const batch = db.batch();
    for (const d of eventosSnap.docs.slice(i, i + 400)) {
      batch.set(destEventos.doc(d.id), d.data(), { merge: true });
      eventosCopiados++;
    }
    await batch.commit();
  }
}

// 5. Migra histórico de importações (/importacoes -> /tripulantes/{uid}/importacoes)
let importacoesCopiadas = 0;
const impSnap = await db.collection('importacoes').get();
const destImp = db.collection(`tripulantes/${uid}/importacoes`);
for (let i = 0; i < impSnap.docs.length; i += 400) {
  const batch = db.batch();
  for (const d of impSnap.docs.slice(i, i + 400)) {
    batch.set(destImp.doc(d.id), d.data(), { merge: true });
    importacoesCopiadas++;
  }
  await batch.commit();
}

// 6. Registra vínculo para redirecionar links antigos /?convite=CODIGO -> /t/{slug}?convite=CODIGO
await cfgLegadaRef.set(
  {
    legadoOwnerUid: uid,
    legadoOwnerSlug: slugFinal,
  },
  { merge: true }
);

console.log('\nMigração concluída com sucesso (os dados originais foram preservados):');
console.log(`- Perfil: ${nomeExibicao} (/t/${slugFinal})`);
console.log(`- Convites migrados: ${convitesCopiados}`);
console.log(`- Meses de escala migrados: ${mesesCopiados} (${eventosCopiados} eventos)`);
console.log(`- Histórico de importações migrado: ${importacoesCopiadas}`);
console.log(`\nLinks antigos /?convite=CODIGO agora redirecionam automaticamente para /t/${slugFinal}?convite=CODIGO.`);
