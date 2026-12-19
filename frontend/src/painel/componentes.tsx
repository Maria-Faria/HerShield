import { useEffect, useRef, type ReactNode } from 'react';
import { useLocation } from 'react-router';
import { BotaoTexto } from '../components/Botoes';
import { MenosDe5 } from './contagens';

/** <h1> da tela do painel: título da aba "{Título} · Equipe HerShield" e foco ao trocar de tela (§2.2). */
export function TituloPainel({ children, texto }: { children?: ReactNode; texto: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  const { key } = useLocation();
  useEffect(() => {
    document.title = `${texto} · Equipe HerShield`;
  }, [texto]);
  useEffect(() => {
    if (key !== 'default') ref.current?.focus();
  }, [key]);
  return (
    <h1 ref={ref} tabIndex={-1} className="text-titulo-tela text-tinta focus:outline-hidden">
      {children ?? texto}
    </h1>
  );
}

export type VariantePainel = 'disponivel' | 'indisponivel' | 'nao_informado';
export type IconePainel = 'visto' | 'x' | 'relogio' | 'exclamacao';

const COR: Record<VariantePainel, string> = {
  disponivel: 'border-disponivel-texto text-disponivel-texto',
  indisponivel: 'border-indisponivel-texto text-indisponivel-texto',
  nao_informado: 'border-nao-informado-texto text-nao-informado-texto',
};

export function IconeEstado({ icone, tamanho = 32 }: { icone: IconePainel; tamanho?: number }) {
  return (
    <svg width={tamanho} height={tamanho} viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" className="shrink-0" data-icone={icone}>
      <circle cx="18" cy="18" r="15" />
      {icone === 'visto' && <path d="M11 18.5L16 23.5L25.5 13" />}
      {icone === 'x' && <path d="M12.5 12.5L23.5 23.5M23.5 12.5L12.5 23.5" />}
      {icone === 'relogio' && <path d="M18 10V18L23 21" />}
      {icone === 'exclamacao' && <path d="M18 10V20M18 25.5V25.6" />}
    </svg>
  );
}

/** ResultadoPainel (design system 4.25): ícone + título + texto; status no sucesso, alert no erro. */
export function ResultadoPainel({
  variante,
  icone,
  titulo,
  alerta,
  children,
}: {
  variante: VariantePainel;
  icone: IconePainel;
  titulo: string;
  alerta: boolean;
  children?: ReactNode;
}) {
  return (
    <div
      role={alerta ? 'alert' : 'status'}
      data-variante={variante}
      className={`mt-4 flex gap-3 rounded-cartao border-l-[6px] bg-superficie p-4 ${COR[variante]}`}
    >
      <IconeEstado icone={icone} />
      <div className="flex flex-col gap-1 text-tinta">
        <p className="text-2xl font-bold">{titulo}</p>
        {children && <div className="text-corpo">{children}</div>}
      </div>
    </div>
  );
}

/** CartaoKpi (4.30): rótulo, número grande e "de {total}". */
export function CartaoKpi({ rotulo, valor, de, sufixo }: { rotulo: string; valor: number | string; de?: number; sufixo?: string }) {
  const protegido = typeof valor === 'string';
  return (
    <div className="flex flex-col rounded-cartao bg-white p-4">
      <span className="text-corpo text-tinta-suave">{rotulo}</span>
      <span className="text-[32px] font-extrabold leading-10 text-tinta tabular-nums">{protegido ? <MenosDe5 /> : valor}</span>
      {de !== undefined && (
        <span className="text-corpo text-tinta">
          de {de}
          {sufixo ? ` ${sufixo}` : ''}
          {!protegido && de > 0 ? ` (${Math.round(((valor as number) / de) * 100)}%)` : ''}
        </span>
      )}
    </div>
  );
}

/** Selo "Dados simulados" (4.29): texto real, sempre visível no topo de Indicadores. */
export function SeloDadosSimulados() {
  return (
    <span className="inline-flex min-h-8 items-center gap-1.5 self-start rounded-full border border-aviso-texto bg-aviso-fundo px-3 text-corpo font-bold text-aviso-texto">
      <IconeEstado icone="exclamacao" tamanho={20} />
      Dados simulados
    </span>
  );
}

/** EsqueletoPainel (4.30): blocos sem animação + "Carregando…" para leitor de tela. */
export function EsqueletoPainel() {
  return (
    <div className="mt-4 flex flex-col gap-3">
      <p role="status" className="sr-only">
        Carregando…
      </p>
      <div className="h-16 rounded-cartao bg-lilas-50" />
      <div className="h-32 rounded-cartao bg-lilas-50" />
    </div>
  );
}

/** Erro de carga comum (§9). */
export function ErroCarga({ aoTentar, texto = 'Sem conexão com o servidor.' }: { aoTentar: () => void; texto?: string }) {
  return (
    <>
      <ResultadoPainel variante="nao_informado" icone="exclamacao" titulo="Não deu para carregar" alerta>
        {texto}
      </ResultadoPainel>
      <div className="mt-2">
        <BotaoTexto onClick={aoTentar}>Tentar de novo</BotaoTexto>
      </div>
    </>
  );
}

/** Seletor de ponto do admin geral (§5): <select> nativo, ordem alfabética. */
export function SeletorPontoAdmin({
  pontos,
  valor,
  aoMudar,
}: {
  pontos: readonly { id: string; nome: string }[];
  valor: string;
  aoMudar: (id: string) => void;
}) {
  const ordenados = [...pontos].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
  return (
    <div className="mt-4 flex flex-col gap-1">
      <label htmlFor="ponto-admin" className="text-corpo font-bold text-tinta">
        Ponto de apoio
      </label>
      <select
        id="ponto-admin"
        value={valor}
        onChange={(e) => aoMudar(e.target.value)}
        className="foco min-h-12 rounded-xl border-2 border-borda-campo bg-white px-3 text-corpo text-tinta"
      >
        {ordenados.map((p) => (
          <option key={p.id} value={p.id}>
            {p.nome}
          </option>
        ))}
      </select>
    </div>
  );
}

/** Opção do GrupoRadio (4.26): label de 48 px com borda; foco em volta do label inteiro. */
export const CLASSE_OPCAO =
  'flex min-h-12 cursor-pointer items-center gap-2 rounded-xl border-2 border-borda-campo bg-white px-3 text-corpo text-tinta has-[:checked]:border-[3px] has-[:checked]:border-destaque has-[:checked]:font-bold has-[:focus-visible]:outline-3 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-foco';

export function GrupoRadio<T extends string>({
  legenda,
  nome,
  opcoes,
  valor,
  aoMudar,
  emLinha,
}: {
  legenda: ReactNode;
  nome: string;
  opcoes: readonly { valor: T; rotulo: string }[];
  valor: T;
  aoMudar: (v: T) => void;
  emLinha?: boolean;
}) {
  return (
    <fieldset className="flex flex-col gap-2">
      <legend className="mb-2 text-corpo font-bold text-tinta">{legenda}</legend>
      <div className={`flex gap-2 ${emLinha ? 'flex-row flex-wrap' : 'flex-col'}`}>
        {opcoes.map((o) => (
          <label key={o.valor} className={CLASSE_OPCAO}>
            <input
              type="radio"
              name={nome}
              value={o.valor}
              checked={valor === o.valor}
              onChange={() => aoMudar(o.valor)}
              className="size-5 accent-destaque focus:outline-hidden"
            />
            {o.rotulo}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
