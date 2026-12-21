/**
 * Pixel da Meta (Facebook/Instagram) — PageView em todas as páginas e
 * `Contact` no botão de WhatsApp das páginas de anúncio.
 *
 * Segue o mesmo padrão do Google Analytics (ver `analytics.ts`): em vez da tag
 * solta no index.html, o script só é carregado depois do "aceitar", e o
 * PageView é disparado por nós a cada troca de rota.
 *
 * O <noscript><img></noscript> do código da Meta ficou de fora de propósito:
 * ele dispararia sem consentimento, e sem JavaScript o site nem abre.
 *
 * Sem VITE_META_PIXEL_ID no .env, tudo isto vira no-op.
 */
import { getConsent, limparCookiesDeMedicao } from './consent';

export const META_PIXEL_ID: string = (import.meta.env.VITE_META_PIXEL_ID || '').trim();

/** Em desenvolvimento os acessos são meus, não de cliente: não poluem o relatório. */
const isEnabled = META_PIXEL_ID !== '' && !import.meta.env.DEV;

interface Fbq {
  (...args: unknown[]): void;
  callMethod?: (...args: unknown[]) => void;
  queue: unknown[][];
  push: Fbq;
  loaded: boolean;
  version: string;
  disablePushState?: boolean;
  allowDuplicatePageViews?: boolean;
}

declare global {
  interface Window {
    fbq?: Fbq;
    _fbq?: Fbq;
  }
}

let initialized = false;
let ultimoCaminho: string | null = null;

/** Equivalente legível do trecho que a Meta manda colar no <head>. */
function carregarScript(): Fbq {
  if (window.fbq) return window.fbq;

  const fbq = function (...args: unknown[]) {
    if (fbq.callMethod) fbq.callMethod(...args);
    else fbq.queue.push(args);
  } as Fbq;
  fbq.queue = [];
  fbq.push = fbq;
  fbq.loaded = true;
  fbq.version = '2.0';
  window.fbq = fbq;
  if (!window._fbq) window._fbq = fbq;

  const script = document.createElement('script');
  script.async = true;
  script.src = 'https://connect.facebook.net/en_US/fbevents.js';
  document.head.appendChild(script);

  return fbq;
}

/**
 * Inicializa o Pixel **somente com consentimento**. Idempotente: chame de novo
 * quando o consentimento mudar.
 */
export function initMetaPixel(): void {
  if (!isEnabled) return;

  if (getConsent() !== 'aceito') {
    if (initialized) window.fbq?.('consent', 'revoke');
    limparCookiesDeMedicao();
    return;
  }

  if (initialized) {
    window.fbq?.('consent', 'grant');
    return;
  }

  const fbq = carregarScript();
  // O script da Meta também escuta a troca de rota por conta própria. Como o
  // PageView é disparado por nós, sem isto cada página contaria em dobro.
  fbq.disablePushState = true;
  // E, por padrão, ele descarta o segundo PageView do mesmo carregamento: sem
  // isto, só a primeira página de cada visita seria contada. A repetição do
  // mesmo caminho quem barra é o `trackMetaPageView`.
  fbq.allowDuplicatePageViews = true;
  // Só os eventos que nós disparamos: desliga a captura automática de cliques em botões e de dados
  // da página, que a Meta liga por padrão. É o que a política promete.
  fbq('set', 'autoConfig', false, META_PIXEL_ID);
  fbq('init', META_PIXEL_ID);
  initialized = true;

  // Quem aceita no aviso já está na página: conta essa visita na hora.
  trackMetaPageView(window.location.pathname + window.location.search + window.location.hash);
}

/** Chamado a cada troca de rota. Ignora repetição do mesmo caminho. */
export function trackMetaPageView(path: string): void {
  if (!initialized || getConsent() !== 'aceito' || path === ultimoCaminho) return;
  ultimoCaminho = path;
  window.fbq?.('track', 'PageView');
}

/**
 * Conversão dos anúncios: clique no botão que abre o WhatsApp.
 *
 * É `Contact`, e não `Lead`, porque o clique não garante que a mensagem foi
 * enviada. `pagina` separa os públicos no Gerenciador de Eventos.
 */
export function trackMetaContact(pagina: string): void {
  if (!initialized || getConsent() !== 'aceito') return;
  window.fbq?.('track', 'Contact', { content_name: pagina });
}
