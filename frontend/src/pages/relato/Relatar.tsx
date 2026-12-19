import { useMemo, useRef, useState, type FormEvent } from 'react';
import { BlocoTitulo } from '../../components/BlocoTitulo';
import { BotaoPrimario, LinkTexto } from '../../components/Botoes';
import { LinkVoltar } from '../../components/LinkVoltar';
import relato from '../../data/relato-publico.json';
import type { PontoApoio } from '../../dados/pontos';
import { usePontos } from '../../dados/usePontos';
import { useModoDiscreto } from '../../discreto/useModoDiscreto';
import { ErroRelato, enviarRelato, type FalhaRelato } from '../../relato/servicoRelato';
import { ROTAS } from '../../rotas';
import { SeletorPonto } from './SeletorPonto';

/**
 * Relato de dificuldade (/relatar). Visual: Screens/complaining.png.
 *
 * Privacidade (skill privacidade-dados-minimos): sem cadastro e sem campo de
 * dado pessoal. Ponto, categorias e textos vão só no corpo do POST
 * /api/relatos (nada na URL). Nada vai para storage ou console. O estado do
 * formulário é só de memória.
 *
 * Fora da arte, encaixados no estilo dela: o campo "Especifique" (só com
 * "Outros"), a descrição opcional com contador e aviso, e as mensagens de erro.
 */
export const MAX_TEXTO = 300;
const ID_OUTROS = '08';
const AVISO_DADOS = 'Não inclua nome, CPF, telefone, e-mail ou outros dados pessoais.';

const MENSAGEM: Record<FalhaRelato | 'sem-ponto' | 'sem-categoria', string> = {
  'sem-ponto': 'Escolha o ponto de apoio onde aconteceu.',
  'sem-categoria': 'Marque pelo menos uma opção em "O que aconteceu?".',
  especificar: 'Conte em poucas palavras o que aconteceu em "Outros".',
  'dado-pessoal':
    'O texto parece ter um dado pessoal (e-mail, CPF ou telefone). Reescreva sem ele e envie de novo.',
  'texto-longo': `O texto passou de ${MAX_TEXTO} caracteres. Encurte e envie de novo.`,
  categoria: 'Uma das opções não foi aceita. Recarregue a página e tente de novo.',
  limite: 'Muitos relatos enviados agora. Tente de novo daqui a alguns minutos.',
  generico: 'Não foi possível enviar agora. Tente de novo.',
};

const CLASSE_CAMPO =
  // Foco como no CampoBusca (borda-foco + contorno de 1 px colado). spellCheck desligado nos
  // campos: o corretor do Edge (Microsoft Editor) desenhava um pontinho azul ao digitar e
  // pode mandar o texto para a nuvem (pedido da usuária, 18/12).
  'mt-1 w-full rounded-[16px] border-2 border-borda-campo bg-white px-4 py-3 text-[16px] text-tinta outline-none focus-visible:border-foco focus-visible:outline-1 focus-visible:outline-offset-0 focus-visible:outline-solid focus-visible:outline-foco aria-[invalid=true]:border-[#8A1C1C]';

function Contador({ id, valor }: { id: string; valor: string }) {
  return (
    <p id={id} className="mt-1 text-right text-[14px] text-tinta">
      {valor.length}/{MAX_TEXTO}
      <span className="sr-only"> caracteres</span>
    </p>
  );
}

export function Relatar() {
  const { discreto, t } = useModoDiscreto();
  const pontos = usePontos();
  const lista = useMemo(
    () => (pontos.status === 'pronto' ? [...pontos.pontos].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR')) : []),
    [pontos],
  );
  const [ponto, setPonto] = useState<PontoApoio | undefined>(undefined);
  const [marcadas, setMarcadas] = useState<string[]>([]);
  const [especificar, setEspecificar] = useState('');
  const [descricao, setDescricao] = useState('');
  const [erro, setErro] = useState<keyof typeof MENSAGEM | null>(null);
  const [enviando, setEnviando] = useState(false);
  const [enviado, setEnviado] = useState(false);

  const pontoRef = useRef<HTMLButtonElement>(null);
  const primeiraRef = useRef<HTMLInputElement>(null);
  const especificarRef = useRef<HTMLInputElement>(null);
  const descricaoRef = useRef<HTMLTextAreaElement>(null);
  const confirmacaoRef = useRef<HTMLHeadingElement>(null);

  const temOutros = marcadas.includes(ID_OUTROS);

  function alternar(cat: string) {
    setMarcadas((m) => (m.includes(cat) ? m.filter((x) => x !== cat) : [...m, cat].sort()));
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    if (!ponto) {
      setErro('sem-ponto');
      pontoRef.current?.focus();
      return;
    }
    if (marcadas.length === 0) {
      setErro('sem-categoria');
      primeiraRef.current?.focus();
      return;
    }
    if (temOutros && especificar.trim() === '') {
      setErro('especificar');
      especificarRef.current?.focus();
      return;
    }
    setErro(null);
    setEnviando(true);
    try {
      await enviarRelato({
        ponto_id: ponto.id,
        categorias_ids: marcadas,
        ...(descricao.trim() ? { descricao: descricao.trim() } : {}),
        ...(temOutros ? { especificar_outros: especificar.trim() } : {}),
      });
      setEnviado(true);
      setPonto(undefined);
      setMarcadas([]);
      setEspecificar('');
      setDescricao('');
      requestAnimationFrame(() => confirmacaoRef.current?.focus());
    } catch (falha) {
      const motivo = falha instanceof ErroRelato ? falha.motivo : 'generico';
      setErro(motivo);
      if (motivo === 'dado-pessoal' || motivo === 'texto-longo') {
        (descricao.trim() ? descricaoRef : especificarRef).current?.focus();
      } else if (motivo === 'especificar') {
        especificarRef.current?.focus();
      }
    } finally {
      setEnviando(false);
    }
  }

  const textoInvalido = erro === 'dado-pessoal' || erro === 'texto-longo';

  return (
    <div className="mt-2 flex flex-col">
      <LinkVoltar to={ROTAS.inicio} />

      <div className="mt-3">
        <BlocoTitulo
          id="titulo-relatar"
          tituloDocumento="Relatar"
          alinhamento="esquerda"
          classeBloco="px-5 py-1 min-[400px]:px-9"
          classeTitulo="text-[34px] leading-[40px] font-extrabold"
        >
          {t('menu.barreira')}
        </BlocoTitulo>
      </div>

      {enviado ? (
        <section aria-labelledby="relato-enviado" className="mt-6 flex flex-col gap-4 text-tinta">
          <h2 id="relato-enviado" ref={confirmacaoRef} tabIndex={-1} className="text-[24px] font-extrabold leading-7 outline-none">
            Relato enviado
          </h2>
          <p role="status" className="text-[18px] leading-6">
            {relato.confirmacao}
          </p>
          <LinkTexto to={ROTAS.inicio}>Voltar ao início</LinkTexto>
        </section>
      ) : (
        <form noValidate onSubmit={enviar} className="flex flex-col">
          <h2 id="onde-foi" className="mt-4 text-[24px] font-extrabold leading-7 text-tinta">
            Onde foi?
          </h2>
          <SeletorPonto
            pontos={lista}
            valor={ponto}
            aoEscolher={(p) => {
              setPonto(p);
              if (erro === 'sem-ponto') setErro(null);
            }}
            idRotulo="onde-foi"
            invalido={erro === 'sem-ponto'}
            idErro="erro-relato"
            botaoRef={pontoRef}
          />

          <fieldset className="mt-5" aria-describedby="dica-categorias">
            <legend className="text-[24px] font-extrabold leading-7 text-tinta">O que aconteceu?</legend>
            <p id="dica-categorias" className="text-[16px] leading-5 text-tinta">
              Marque uma ou mais opções
            </p>
            <ul className="mt-3 flex flex-col gap-1">
              {relato.categorias.map((c, i) => (
                <li key={c.id}>
                  <label className="flex min-h-11 cursor-pointer items-center gap-3 text-[16px] text-tinta">
                    <input
                      ref={i === 0 ? primeiraRef : undefined}
                      type="checkbox"
                      checked={marcadas.includes(c.id)}
                      onChange={() => alternar(c.id)}
                      aria-invalid={erro === 'sem-categoria' || undefined}
                      className="foco h-5 w-5 shrink-0 cursor-pointer accent-[#79218F]"
                    />
                    {discreto ? c.discreto : c.nome}
                  </label>
                </li>
              ))}
            </ul>
          </fieldset>

          {temOutros && (
            <div className="mt-3">
              <label htmlFor="especificar" className="text-[16px] font-bold text-tinta">
                Especifique o que aconteceu
              </label>
              <input
                id="especificar"
                ref={especificarRef}
                type="text"
                value={especificar}
                maxLength={MAX_TEXTO}
                autoComplete="off"
                spellCheck={false}
                autoCorrect="off"
                autoCapitalize="off"
                onChange={(e) => setEspecificar(e.target.value)}
                aria-invalid={erro === 'especificar' || (textoInvalido && !descricao.trim()) || undefined}
                aria-describedby="aviso-especificar contador-especificar"
                className={CLASSE_CAMPO}
              />
              <p id="aviso-especificar" className="mt-1 text-[14px] text-tinta">
                {AVISO_DADOS}
              </p>
              <Contador id="contador-especificar" valor={especificar} />
            </div>
          )}

          <div className="mt-4">
            <label htmlFor="descricao" className="text-[16px] font-bold text-tinta">
              Quer contar mais? (opcional)
            </label>
            <textarea
              id="descricao"
              ref={descricaoRef}
              value={descricao}
              maxLength={MAX_TEXTO}
              rows={3}
              autoComplete="off"
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              onChange={(e) => setDescricao(e.target.value)}
              aria-invalid={(textoInvalido && !!descricao.trim()) || undefined}
              aria-describedby="aviso-descricao contador-descricao"
              className={`${CLASSE_CAMPO} resize-none`}
            />
            <p id="aviso-descricao" className="mt-1 text-[14px] text-tinta">
              {AVISO_DADOS}
            </p>
            <Contador id="contador-descricao" valor={descricao} />
          </div>

          <p className="mt-6 text-[14px] text-tinta">Você não precisa se identificar</p>

          <div role="alert" id="erro-relato" className="empty:hidden mt-3 rounded-[16px] bg-[#FDE4E4] px-4 py-3 text-[16px] font-bold text-[#8A1C1C]">
            {erro ? MENSAGEM[erro] : null}
          </div>

          <BotaoPrimario type="submit" grande className="mt-6" aria-disabled={enviando || undefined}>
            {enviando ? 'Enviando…' : 'Enviar relato'}
          </BotaoPrimario>
        </form>
      )}
    </div>
  );
}
