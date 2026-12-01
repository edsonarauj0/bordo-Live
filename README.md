# BordoLive

Plataforma web multiusuário em **Next.js (App Router) + React + TypeScript** para comissários de bordo, chefes de cabine e pilotos criarem sua conta, importarem sua escala mensal em PDF e compartilharem um radar ao vivo com família e amigos — combinando a escala publicada com telemetria ADS-B em tempo real (`adsb.lol` / `airplanes.live`).

## Funcionalidades implementadas

### Multiusuário & Contas
- **Landing page (`/`)** com busca rápida por apelido (`/t/{slug}`) e acesso ao radar de demonstração (`/t/demo`).
- **Cadastro e Login (`/entrar`)** via Firebase Auth (Google ou e-mail/senha) com criação automática de perfil e link público exclusivo (`/t/{slug}`).
- **Painel do Tripulante (`/painel`)** isolado por conta (`tripulantes/{uid}/...`):
  - Upload do PDF da escala (`unpdf` no servidor + processador nativo **Crewtopia** + fallback com **Claude AI** `@anthropic-ai/sdk` + validação `zod`) respeitando automaticamente a base operacional do tripulante (`GRU/CGH/VCP`, `GIG/SDU`, `CNF/PLU`, `BSB`, etc.).
  - Tela de revisão com `react-hook-form` para corrigir horários, atrasos manuais, cancelamentos e `icao24` antes de publicar.
  - Compartilhamento rápido do link `/t/{slug}` (copiar link e WhatsApp) + convites revogáveis (`/t/{slug}?convite=CODIGO`).
  - Personalização de perfil: nome exibido, link `/t/{slug}`, cargo, companhia aérea, aeroporto base, cidade de folga ("Em casa") e estilo de avatar no mapa (`Comissária`, `Comissário`, `Com barba` ou `Iniciais`).
  - Privacidade: nunca exibe nome de hotel, suporta atraso opcional de 15, 30 ou 60 minutos e modo somente por convite.

### Radar Público (`/t/[slug]`)
- **Mapa interativo (`MapLibre GL` + `react-map-gl`)** carregado com `ssr: false`, usando **OpenFreeMap** gratuitamente por padrão (ou **MapTiler** se `NEXT_PUBLIC_MAPTILER_KEY` for informada).
- **Motor de status (`lib/status.ts`)**: calcula estado atual (`voo`, `pernoite`, `em-solo`, `folga`, `sobreaviso`, `treinamento`, `sem-escala`), arco geodésico (`@turf/great-circle`, `@turf/along`, `@turf/bearing`, `@turf/length`), progresso e horários locais (`date-fns-tz`).
- **Rastreamento ao vivo ADS-B (`/api/posicao/[id]`)** com cache de 60s isolado por tripulante, consulta apenas dentro da janela do voo (`partida - 1h` até `chegada + 1h`) e fallback suave para o arco estimado quando fora de cobertura.
- **Resumo mensal**, **próximos destinos**, **tema escuro**, **simulador (`?simular=1`)** e **PWA** (`app/manifest.ts`).

---

## Como rodar localmente

```bash
npm install
npm run dev
```

Sem `.env.local`, o BordoLive inicia automaticamente em **Modo Demonstração Local** com suporte a múltiplas contas salvas no navegador:
- Abra `/` para ver a página inicial ou `/t/demo` para visualizar o radar de demonstração (**Marina Costa**).
- Em `/entrar`, faça login com a conta demo (`demo@bordolive.app` / `demo123`) ou crie uma nova conta de comissário para testar o fluxo completo ponta a ponta!

## Configuração de produção (Firebase, Claude e Vercel)

1. Copie `.env.example` para `.env.local` e preencha suas chaves (na Vercel, configure todas no painel de Environment Variables — **nunca** comite chaves reais).
2. No Firebase Console, habilite **Authentication** (provedores *E-mail/senha* e *Google*), **Firestore Database** e **Firebase Storage**.
3. Aplique as regras de segurança multiusuário no console ou via Firebase CLI:
   - `firestore.rules`
   - `storage.rules`
4. *(Opcional — migração da versão anterior)* Se já existiam convites e escalas salvos na estrutura antiga do Firestore, eles são migrados automaticamente no primeiro login da conta administradora original, ou você pode migrar manualmente para qualquer conta com:
   ```bash
   node --env-file=.env.local scripts/migrar-dados-legados.mjs seu@email.com seu-slug
   ```
   Os documentos originais não são apagados e os links antigos `/?convite=CODIGO` redirecionam automaticamente para `/t/{seu-slug}?convite=CODIGO`.

## Testes e build

```bash
npm test
npm run build
```
