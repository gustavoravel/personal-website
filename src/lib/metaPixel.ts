/**
 * Pixel da Meta (Facebook/Instagram) — PageView em todas as páginas e
 * `Contact` no botão de WhatsApp das páginas de anúncio.
 *
 * Segue o mesmo padrão do Google Analytics (ver `analytics.ts`): em vez da tag
 * solta no index.html, o script só é carregado depois do "aceitar", e o
 * PageView é disparado por nós a cada troca de rota.
 *
 * Exceção: nas `PAGINAS_SEM_AVISO` o Pixel carrega sem esperar resposta, e o
 * código base vai escrito no HTML (`metaPixelHeadHtml`), porque as verificações
 * da Meta leem a página sem clicar em aviso nenhum. Quem recusar pelo rodapé,
 * ou já tiver recusado em outra página, continua fora.
 *
 * Sem VITE_META_PIXEL_ID no .env, tudo isto vira no-op.
 */
import { getConsent, limparCookiesDeMedicao, STORAGE_KEY } from './consent';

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
    /** Ligado pelo código que vai no HTML: Pixel iniciado e PageView já enviado. */
    __pixelNoHtml?: boolean;
  }
}

const PAGINAS_SEM_AVISO = ['/dentistas'];

function podeMedir(): boolean {
  const consentimento = getConsent();
  if (consentimento !== 'pendente') return consentimento === 'aceito';
  return PAGINAS_SEM_AVISO.includes(window.location.pathname.replace(/\/+$/, ''));
}

function caminhoAtual(): string {
  return window.location.pathname + window.location.search + window.location.hash;
}

/**
 * Código base da Meta para o <head> estático das páginas sem aviso (usado só no
 * build). As opções são as mesmas de `initMetaPixel`; ao mudar uma, mude a outra.
 */
export function metaPixelHeadHtml(): string {
  if (!isEnabled) return '';
  return `<!-- Facebook Pixel Code -->
    <script>
    (function(){
    try{if(localStorage.getItem('${STORAGE_KEY}')==='recusado')return}catch(e){}
    !function(f,b,e,v,n,t,s)
    {if(f.fbq)return;n=f.fbq=function(){n.callMethod?
    n.callMethod.apply(n,arguments):n.queue.push(arguments)};
    if(!f._fbq)f._fbq=n;n.push=n;n.loaded=!0;n.version='2.0';
    n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];
    s.parentNode.insertBefore(t,s)}(window,document,'script',
    'https://connect.facebook.net/en_US/fbevents.js');
    fbq.disablePushState=true;
    fbq.allowDuplicatePageViews=true;
    fbq('set','autoConfig',false,'${META_PIXEL_ID}');
    fbq('init','${META_PIXEL_ID}');
    fbq('track','PageView');
    window.__pixelNoHtml=true;
    })();
    </script>
    <noscript><img height="1" width="1" style="display:none" alt="" src="https://www.facebook.com/tr?id=${META_PIXEL_ID}&amp;ev=PageView&amp;noscript=1"/></noscript>
    <!-- End Facebook Pixel Code -->`;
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
 * Inicializa o Pixel com consentimento, ou sem ele nas `PAGINAS_SEM_AVISO`.
 * Idempotente: chame de novo quando o consentimento ou a página mudar.
 */
export function initMetaPixel(): void {
  if (!isEnabled) return;

  // O código do HTML já iniciou e contou esta página: só assume o controle.
  if (window.__pixelNoHtml && !initialized) {
    initialized = true;
    ultimoCaminho = caminhoAtual();
  }

  if (getConsent() === 'recusado') {
    if (initialized) window.fbq?.('consent', 'revoke');
    limparCookiesDeMedicao('meta');
    return;
  }

  if (!podeMedir()) return;

  if (initialized) {
    window.fbq?.('consent', 'grant');
    trackMetaPageView(caminhoAtual());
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
  trackMetaPageView(caminhoAtual());
}

/** Chamado a cada troca de rota. Ignora repetição do mesmo caminho. */
export function trackMetaPageView(path: string): void {
  if (!initialized || !podeMedir() || path === ultimoCaminho) return;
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
  if (!initialized || !podeMedir()) return;
  window.fbq?.('track', 'Contact', { content_name: pagina });
}
