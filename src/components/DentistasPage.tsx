import React, { useEffect, useState } from 'react';
import {
  Armchair,
  BellRing,
  Eye,
  HandCoins,
  Headset,
  IdCard,
  KeyRound,
  MessageCircleQuestion,
  Smile,
  UserX,
} from 'lucide-react';
import type { SiteSettings } from '../types';
import { applyHead, dentistasHead } from '../lib/seo';
import { trackWhatsAppClick } from '../lib/analytics';
import { getConsent, setConsent } from '../lib/consent';
import { trackMetaContact } from '../lib/metaPixel';
import { hasWhatsApp, whatsAppUrl } from '../lib/contact';
import { WhatsAppIcon } from './icons/WhatsAppIcon';

/**
 * /dentistas — destino do botão "Saiba mais" dos anúncios da Meta.
 *
 * - Sem o menu e o rodapé do site: quem vem do anúncio tem um caminho só, o
 *   WhatsApp. Eles também levariam a preço e prazo, que não valem para esta
 *   oferta (ainda não foram decididos).
 * - O HTML estático desta página sai deste mesmo componente (ver
 *   `staticRender.ts`), então nada aqui pode ler `window` durante o render.
 */

interface DentistasPageProps {
  settings: SiteSettings;
  onOpenPrivacy: () => void;
}

const MENSAGEM =
  'Olá, Gustavo! Vi a página para dentistas e quero ver como ficaria no meu consultório.';

const DORES = [
  {
    icon: MessageCircleQuestion,
    title: 'O paciente perguntou o preço e sumiu',
    text: 'Você estava atendendo e só viu a mensagem horas depois. Quando respondeu, ele já tinha procurado outro dentista.',
  },
  {
    icon: Armchair,
    title: 'A cadeira ficou vazia',
    text: 'O paciente marcou, esqueceu e não avisou. O horário estava no caderninho, e não deu tempo de chamar outra pessoa.',
  },
  {
    icon: BellRing,
    title: 'O celular vibra no meio do procedimento',
    text: 'Você está de luva, com o paciente na cadeira, e o celular não para. Você não olha, mas já perdeu o sossego.',
  },
  {
    icon: UserX,
    title: 'Já deixaram você na mão',
    text: 'Você pagou um freelancer para arrumar isso. Ele sumiu e deixou o trabalho pela metade. Desconfiar do próximo é natural.',
  },
];

const PASSOS = [
  {
    title: 'A gente conversa',
    text: 'Você me conta como atende, o que os pacientes mais perguntam e quais horários quer deixar abertos.',
  },
  {
    title: 'Você vê funcionando',
    text: 'Eu mostro o caminho do paciente: ele pergunta o preço, marca o horário e recebe o lembrete. Só depois você decide.',
  },
  {
    title: 'Eu configuro no seu número',
    text: 'Monto tudo no WhatsApp que o consultório já usa. O paciente continua chamando no mesmo lugar.',
  },
  {
    title: 'Você atende com sossego',
    text: 'O horário marcado aparece na agenda do seu celular. Se quiser continuar anotando no caderninho também, pode.',
  },
];

const GARANTIAS = [
  {
    icon: Eye,
    title: 'Você vê funcionando antes de fechar',
    text: 'Primeiro eu mostro. Depois você decide, com calma.',
  },
  {
    icon: IdCard,
    title: 'As contas são do consultório',
    text: 'Tudo fica no nome e no e-mail do consultório. Se um dia você não quiser mais trabalhar comigo, continua dono de tudo.',
  },
  {
    icon: KeyRound,
    title: 'Eu não peço a sua senha',
    text: 'Quando for preciso autorizar alguma coisa, você mesmo autoriza, na tela do seu celular.',
  },
  {
    icon: Headset,
    title: 'O suporte é direto comigo',
    text: 'Precisou de ajuda, é só me chamar no WhatsApp. Quem configurou é quem responde.',
  },
  {
    icon: HandCoins,
    title: 'Custo de ferramenta, eu aviso antes',
    text: 'Se alguma ferramenta for paga, você fica sabendo o valor antes. Nada é contratado sem o seu sim.',
  },
  {
    icon: Smile,
    title: 'Você não precisa aprender nada',
    text: 'Quem configura sou eu. Você continua cuidando dos seus pacientes.',
  },
];

const BotaoWhatsApp: React.FC<{
  settings: SiteSettings;
  origem: string;
  children: React.ReactNode;
  className?: string;
}> = ({ settings, origem, children, className = '' }) => (
  // Link de verdade, e não window.open: o anúncio abre dentro do navegador do
  // Instagram/Facebook, que costuma bloquear janela aberta por script. Em outra
  // aba, para a página não fechar antes de o evento do Pixel ser enviado.
  <a
    href={whatsAppUrl(settings, MENSAGEM) ?? '/#contato'}
    target="_blank"
    rel="noopener noreferrer"
    onClick={() => {
      const temWhatsApp = hasWhatsApp(settings);
      trackWhatsAppClick(origem, { destino: temWhatsApp ? 'whatsapp' : 'formulario' });
      if (temWhatsApp) trackMetaContact('dentistas');
    }}
    className={`inline-flex items-center justify-center gap-3 rounded-xl bg-emerald-700 px-6 py-4 text-center text-lg font-bold leading-snug text-white transition-colors hover:bg-emerald-600 ${className}`}
  >
    <WhatsAppIcon className="h-6 w-6 shrink-0" />
    <span>{children}</span>
  </a>
);

const Balao: React.FC<{ de: 'paciente' | 'consultorio'; children: React.ReactNode }> = ({
  de,
  children,
}) => (
  <p
    className={`w-fit max-w-[85%] rounded-2xl px-4 py-3 text-base leading-snug ${
      de === 'paciente'
        ? 'rounded-tl-sm bg-surface-container-highest text-on-surface'
        : 'ml-auto rounded-tr-sm bg-emerald-900 text-white'
    }`}
  >
    <span className="sr-only">{de === 'paciente' ? 'Paciente: ' : 'Consultório: '}</span>
    {children}
  </p>
);

/**
 * No lugar do aviso de cookies, que nesta página não aparece: diz o que é
 * registrado e deixa recusar com um toque.
 */
const AvisoDoPixel: React.FC = () => {
  const [recusado, setRecusado] = useState(false);

  useEffect(() => {
    setRecusado(getConsent() === 'recusado');
  }, []);

  if (recusado) {
    return <p role="status">Certo. As suas visitas não são registradas neste navegador.</p>;
  }

  return (
    <p>
      Esta página usa uma ferramenta do Facebook e do Instagram (Pixel da Meta), que registra a sua
      visita para eu medir e mostrar os meus anúncios por lá.{' '}
      <button
        type="button"
        onClick={() => {
          setConsent('recusado');
          setRecusado(true);
        }}
        className="text-primary underline hover:no-underline"
      >
        Não quero que registre
      </button>
    </p>
  );
};

export const DentistasPage: React.FC<DentistasPageProps> = ({ settings, onOpenPrivacy }) => {
  useEffect(() => {
    applyHead(dentistasHead());
  }, []);

  return (
    <div>
      <header className="border-b border-outline-variant px-gutter py-4">
        <p className="mx-auto max-w-[1100px] leading-tight">
          <span className="block text-lg font-bold text-on-surface">Gustavo Ravel</span>
          <span className="text-base font-semibold text-primary">Tecnologia Sem Complicação</span>
        </p>
      </header>

      <section className="mx-auto grid max-w-[1132px] items-center gap-12 px-gutter py-10 md:py-16 lg:grid-cols-[1.15fr_1fr]">
        <div className="space-y-6">
          <p className="text-base font-semibold text-primary">Para dentista com consultório próprio</p>
          <h1 className="text-4xl font-extrabold leading-[1.12] tracking-tight text-on-surface md:text-5xl">
            Hora livre, sossego e cadeira ocupada
          </h1>
          <p className="max-w-xl text-lg leading-relaxed text-on-surface-variant md:text-xl">
            Doutor, doutora: enquanto você atende, quem pergunta o preço no WhatsApp recebe a
            resposta na hora. O paciente marca sozinho por um link e recebe um lembrete, o que ajuda
            a diminuir as faltas.
          </p>
          <p className="max-w-xl text-lg font-semibold leading-relaxed text-on-surface">
            Eu configuro tudo no número que o consultório já usa.
          </p>
          <div className="space-y-3">
            <BotaoWhatsApp settings={settings} origem="dentistas-abertura" className="w-full sm:w-auto">
              Conversar no WhatsApp
            </BotaoWhatsApp>
            <p className="text-base text-on-surface-variant">Quem responde sou eu, Gustavo.</p>
          </div>
        </div>

        <figure className="space-y-3">
          <div className="space-y-3 rounded-2xl border border-outline-variant bg-surface-container-low p-5">
            <p className="border-b border-outline-variant pb-3 text-base font-bold text-on-surface">
              WhatsApp do consultório
            </p>
            <Balao de="paciente">Boa tarde! Quanto custa uma limpeza?</Balao>
            <Balao de="consultorio">
              Boa tarde! Os valores estão nesta lista. Para marcar, é só escolher o melhor horário
              neste link.
            </Balao>
            <Balao de="paciente">Marquei quinta, às 15h. Obrigada!</Balao>
            <p className="rounded-xl border border-primary/40 bg-primary/10 px-4 py-3 text-base font-semibold text-on-surface">
              Na sua agenda: quinta-feira, 15h, limpeza
            </p>
          </div>
          <figcaption className="text-base text-on-surface-variant">
            Exemplo de conversa. Você só viu depois, quando terminou de atender.
          </figcaption>
        </figure>
      </section>

      <section className="bg-surface-container-low px-gutter py-14 md:py-20">
        <div className="mx-auto max-w-[1100px] space-y-10">
          <h2 className="max-w-2xl text-3xl font-extrabold leading-tight text-on-surface md:text-4xl">
            Isso acontece no seu consultório?
          </h2>
          <ul className="grid gap-x-12 gap-y-9 md:grid-cols-2">
            {DORES.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <Icon className="mt-1 h-7 w-7 shrink-0 text-amber-400" aria-hidden="true" />
                <div className="space-y-1.5">
                  <h3 className="text-xl font-bold leading-snug text-on-surface">{title}</h3>
                  <p className="text-lg leading-relaxed text-on-surface-variant">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-gutter py-14 md:py-20">
        <div className="mx-auto max-w-[1100px] space-y-10">
          <h2 className="text-3xl font-extrabold leading-tight text-on-surface md:text-4xl">
            Como funciona
          </h2>
          <ol className="grid gap-x-12 gap-y-9 md:grid-cols-2">
            {PASSOS.map(({ title, text }, i) => (
              <li key={title} className="flex gap-4">
                <span
                  className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-primary text-xl font-extrabold text-on-primary"
                  aria-hidden="true"
                >
                  {i + 1}
                </span>
                <div className="space-y-1.5 pt-1.5">
                  <h3 className="text-xl font-bold leading-snug text-on-surface">{title}</h3>
                  <p className="text-lg leading-relaxed text-on-surface-variant">{text}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="bg-surface-container-low px-gutter py-14 md:py-20">
        <div className="mx-auto max-w-[1100px] space-y-10">
          <h2 className="max-w-2xl text-3xl font-extrabold leading-tight text-on-surface md:text-4xl">
            Para você ficar tranquilo antes de decidir
          </h2>
          <ul className="grid gap-x-12 gap-y-9 md:grid-cols-2">
            {GARANTIAS.map(({ icon: Icon, title, text }) => (
              <li key={title} className="flex gap-4">
                <Icon className="mt-1 h-7 w-7 shrink-0 text-emerald-400" aria-hidden="true" />
                <div className="space-y-1.5">
                  <h3 className="text-xl font-bold leading-snug text-on-surface">{title}</h3>
                  <p className="text-lg leading-relaxed text-on-surface-variant">{text}</p>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="px-gutter py-14 md:py-20">
        <div className="mx-auto flex max-w-[1100px] flex-col gap-8 md:flex-row md:items-center md:gap-12">
          <img
            src="/gustavo.jpg"
            alt="Foto de Gustavo Ravel"
            width={208}
            height={208}
            loading="lazy"
            className="h-40 w-40 shrink-0 rounded-2xl object-cover md:h-52 md:w-52"
          />
          <div className="space-y-5">
            <h2 className="text-3xl font-extrabold leading-tight text-on-surface md:text-4xl">
              Me conte como está a agenda do seu consultório
            </h2>
            <p className="max-w-2xl text-lg leading-relaxed text-on-surface-variant">
              Diga o que mais atrapalha hoje: a mensagem que ficou sem resposta, a falta ou o celular
              que não para. Eu mostro como ficaria no seu caso, e você decide com calma.
            </p>
            <BotaoWhatsApp settings={settings} origem="dentistas-final" className="w-full sm:w-auto">
              Conversar no WhatsApp
            </BotaoWhatsApp>
          </div>
        </div>
      </section>

      <footer className="border-t border-outline-variant px-gutter py-8">
        <div className="mx-auto max-w-[1100px] space-y-5 text-base text-on-surface-variant">
          <AvisoDoPixel />
          <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
          <p>Gustavo Ravel · Tecnologia Sem Complicação · @ravel.tech</p>
          <a
            href="/privacidade"
            onClick={(event) => {
              if (event.metaKey || event.ctrlKey || event.shiftKey) return;
              event.preventDefault();
              onOpenPrivacy();
            }}
            className="text-primary underline hover:no-underline"
          >
            Política de Privacidade
          </a>
          </div>
        </div>
      </footer>
    </div>
  );
};
