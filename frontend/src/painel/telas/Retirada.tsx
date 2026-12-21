import { useRef, useState, type FormEvent, type ReactNode } from 'react';
import { Link } from 'react-router';
import { BotaoPrimario, BotaoTexto } from '../../components/Botoes';
import { apiPainel, ErroPainel, type Situacao } from '../api';
import { ResultadoPainel, TituloPainel, type IconePainel, type VariantePainel } from '../componentes';
import { useAdmin } from '../SessaoPainel';
import { carregarPontos } from '../../dados/pontos';

/** Validar retirada (painel.md §4). O código fica só no estado do campo. */
type Resultado = { variante: VariantePainel; icone: IconePainel; titulo: string; alerta: boolean; texto: ReactNode };

export function resumoSaldo(s: Pick<Situacao, 'saldo_fisico' | 'reservas_ativas' | 'kits_disponiveis'>): string {
  return `No ponto agora: ${s.saldo_fisico} kits · ${s.reservas_ativas} reservados · ${s.kits_disponiveis} disponíveis`;
}

/** "482913" → "482 913" (mantém o que a pessoa digitou fora dos dígitos). */
function formatar(v: string): string {
  const d = v.replace(/\D/g, '').slice(0, 6);
  return d.length > 3 ? `${d.slice(0, 3)} ${d.slice(3)}` : d;
}

export function Retirada() {
  const admin = useAdmin();
  const [codigo, setCodigo] = useState('');
  const [erroCampo, setErroCampo] = useState(false);
  const [enviando, setEnviando] = useState(false);
  const [resultado, setResultado] = useState<Resultado | null>(null);
  const campo = useRef<HTMLInputElement>(null);

  function erro(e: unknown, aoTentar: () => void): Resultado {
    const st = e instanceof ErroPainel ? e.status : 0;
    const cod = e instanceof ErroPainel ? e.erro : null;
    if (st === 404)
      return {
        variante: 'indisponivel',
        icone: 'x',
        titulo: 'Código não encontrado',
        alerta: true,
        texto: admin.geral
          ? 'Confira os números com a pessoa.'
          : 'Confira os números com a pessoa. Códigos de outros pontos não valem aqui.',
      };
    if (cod === 'ja_retirada')
      return { variante: 'indisponivel', icone: 'x', titulo: 'Este kit já foi retirado', alerta: true, texto: 'Este código já foi usado. Não entregue outro kit com ele.' };
    if (st === 410)
      return {
        variante: 'nao_informado',
        icone: 'relogio',
        titulo: 'Reserva vencida',
        alerta: true,
        texto: 'O prazo para retirar acabou e o kit voltou para o estoque. Se houver kits, a pessoa pode fazer uma nova reserva.',
      };
    if (cod === 'cancelada')
      return { variante: 'nao_informado', icone: 'x', titulo: 'Reserva cancelada', alerta: true, texto: 'A pessoa cancelou esta reserva. O código não vale mais.' };
    if (cod === 'inconsistencia_estoque')
      return {
        variante: 'indisponivel',
        icone: 'exclamacao',
        titulo: 'Estoque não confere',
        alerta: true,
        texto: (
          <>
            O sistema não tem kit registrado para esta reserva. Confira o estoque antes de entregar.{' '}
            <Link to="/equipe/estoque" className="foco font-bold text-destaque underline">
              Ir para Estoque
            </Link>
          </>
        ),
      };
    if (st === 429)
      return {
        variante: 'nao_informado',
        icone: 'relogio',
        titulo: 'Muitas tentativas',
        alerta: true,
        texto: `Espere ${e instanceof ErroPainel && e.minutos ? `${e.minutos} minutos` : 'alguns minutos'} para validar outro código.`,
      };
    if (st === 403)
      return { variante: 'nao_informado', icone: 'exclamacao', titulo: 'Não deu para validar', alerta: true, texto: 'Não foi possível concluir. Atualize a página e tente de novo.' };
    return {
      variante: 'nao_informado',
      icone: 'exclamacao',
      titulo: 'Não deu para validar',
      alerta: true,
      texto: (
        <>
          Sem conexão com o servidor. Não entregue o kit até confirmar.
          <span className="mt-1 block">
            <BotaoTexto onClick={aoTentar}>Tentar de novo</BotaoTexto>
          </span>
        </>
      ),
    };
  }

  async function validar() {
    if (enviando) return;
    if (codigo.replace(/\D/g, '').length !== 6) {
      setErroCampo(true);
      setResultado(null);
      campo.current?.focus();
      return;
    }
    setErroCampo(false);
    setEnviando(true);
    try {
      const s = await apiPainel.retirar(codigo);
      const nome = admin.geral ? ((await carregarPontos().catch(() => [])).find((p) => p.id === s.ponto_id)?.nome ?? null) : null;
      setResultado({
        variante: 'disponivel',
        icone: 'visto',
        titulo: 'Retirada confirmada',
        alerta: false,
        texto: (
          <>
            Entregue 1 kit.{nome && ` Ponto: ${nome}.`}
            <span className="block">{resumoSaldo(s)}</span>
          </>
        ),
      });
      setCodigo('');
      campo.current?.focus();
    } catch (e) {
      if (e instanceof ErroPainel && e.status === 401) return;
      setResultado(erro(e, () => void validar()));
      campo.current?.select();
    } finally {
      setEnviando(false);
    }
  }

  function enviar(e: FormEvent) {
    e.preventDefault();
    void validar();
  }

  return (
    <>
      <TituloPainel texto="Validar retirada" />
      <p className="mt-2 text-corpo text-tinta">Digite o código de 6 dígitos que a pessoa mostrar.</p>
      <form noValidate onSubmit={enviar} className="mt-4 flex flex-col gap-3">
        <div className="flex flex-wrap items-center gap-x-[16px] gap-y-[8px]">
          <label htmlFor="codigo" className="text-corpo font-bold text-tinta">
            Código de retirada
          </label>
          <input
            id="codigo"
            ref={campo}
            value={codigo}
            onChange={(e) => {
              setCodigo(formatar(e.target.value));
              setErroCampo(false);
            }}
            inputMode="numeric"
            autoComplete="off"
            spellCheck={false}
            maxLength={7}
            enterKeyHint="done"
            aria-invalid={erroCampo || undefined}
            aria-describedby={erroCampo ? 'erro-codigo' : undefined}
            className="foco min-h-14 w-full max-w-xs rounded-xl border-2 border-borda-campo bg-white px-3 text-[28px] font-extrabold tracking-[0.15em] text-tinta tabular-nums aria-[invalid=true]:border-perigo"
          />
          {erroCampo && (
            <p id="erro-codigo" className="basis-full flex items-center gap-1 text-corpo font-bold text-perigo">
              <span aria-hidden="true">✕</span> O código tem 6 dígitos.
            </p>
          )}
        </div>
        <BotaoPrimario type="submit" grande aria-disabled={enviando || undefined}>
          {enviando ? 'Confirmando…' : 'Confirmar retirada'}
        </BotaoPrimario>
      </form>
      {resultado && (
        <ResultadoPainel variante={resultado.variante} icone={resultado.icone} titulo={resultado.titulo} alerta={resultado.alerta}>
          {resultado.texto}
        </ResultadoPainel>
      )}
    </>
  );
}
