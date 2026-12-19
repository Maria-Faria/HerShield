import { useRef, useState, type FormEvent } from 'react';
import logo from '../../assets/marca/HerShield-Logo.svg';
import { BotaoPrimario, BotaoTexto } from '../../components/Botoes';
import { apiPainel, ErroPainel } from '../api';
import { ResultadoPainel, TituloPainel } from '../componentes';
import { useSessaoPainel } from '../SessaoPainel';

/** Login do painel (painel.md §3). A senha só existe no estado do campo. */
const CAMPO =
  'foco mt-1 min-h-12 w-full rounded-xl border-2 border-borda-campo bg-white px-3 text-corpo text-tinta aria-[invalid=true]:border-perigo';

function mensagemErro(e: unknown): string {
  if (e instanceof ErroPainel) {
    if (e.status === 401) return 'E-mail ou senha incorretos. Confira e tente de novo.';
    if (e.status === 429) return `Muitas tentativas. Espere ${e.minutos ? `${e.minutos} minutos` : 'alguns minutos'} e tente de novo.`;
    if (e.status === 400) return 'Não foi possível entrar. Confira os campos.';
    if (e.status === 403) return 'Não foi possível concluir. Atualize a página e tente de novo.';
  }
  return 'Sem conexão com o servidor. Tente de novo em instantes.';
}

export function Login({ aviso }: { aviso: 'expirou' | 'saiu' | null }) {
  const { entrar } = useSessaoPainel();
  const [email, setEmail] = useState('');
  const [senha, setSenha] = useState('');
  const [verSenha, setVerSenha] = useState(false);
  const [faltam, setFaltam] = useState<{ email?: boolean; senha?: boolean }>({});
  const [erro, setErro] = useState<string | null>(null);
  const [enviando, setEnviando] = useState(false);
  const emailRef = useRef<HTMLInputElement>(null);
  const senhaRef = useRef<HTMLInputElement>(null);

  async function enviar(e: FormEvent) {
    e.preventDefault();
    if (enviando) return;
    const f = { email: !email.trim(), senha: !senha };
    setFaltam(f);
    if (f.email || f.senha) {
      (f.email ? emailRef : senhaRef).current?.focus();
      return;
    }
    setErro(null);
    setEnviando(true);
    try {
      entrar(await apiPainel.login(email.trim(), senha));
    } catch (falha) {
      setErro(mensagemErro(falha));
      setSenha('');
      senhaRef.current?.focus();
    } finally {
      setEnviando(false);
    }
  }

  return (
    <main id="conteudo" className="mx-auto flex max-w-[480px] flex-col px-margem-pagina py-8">
      <img src={logo} alt="HerShield" className="h-10 w-auto self-start" />
      <div className="mt-6">
        <TituloPainel texto="Entrar no painel" />
      </div>
      <p className="mt-2 text-corpo text-tinta">Acesso só para a equipe dos pontos de apoio.</p>
      {aviso && (
        <p role="status" className="mt-4 rounded-cartao bg-superficie p-3 text-corpo text-tinta">
          {aviso === 'expirou' ? 'Sua sessão terminou. Entre de novo para continuar.' : 'Você saiu do painel.'}
        </p>
      )}
      <form noValidate onSubmit={enviar} className="mt-4 flex flex-col gap-4">
        <div>
          <label htmlFor="email" className="text-corpo font-bold text-tinta">
            E-mail
          </label>
          <input
            id="email"
            ref={emailRef}
            type="email"
            autoComplete="username"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            aria-invalid={faltam.email || undefined}
            aria-describedby={faltam.email ? 'erro-email' : undefined}
            className={CAMPO}
          />
          {faltam.email && (
            <p id="erro-email" className="mt-1 text-corpo font-bold text-perigo">
              Digite o e-mail.
            </p>
          )}
        </div>
        <div>
          <label htmlFor="senha" className="text-corpo font-bold text-tinta">
            Senha
          </label>
          <input
            id="senha"
            ref={senhaRef}
            type={verSenha ? 'text' : 'password'}
            autoComplete="current-password"
            required
            value={senha}
            onChange={(e) => setSenha(e.target.value)}
            aria-invalid={faltam.senha || undefined}
            aria-describedby={faltam.senha ? 'erro-senha' : undefined}
            className={CAMPO}
          />
          {faltam.senha && (
            <p id="erro-senha" className="mt-1 text-corpo font-bold text-perigo">
              Digite a senha.
            </p>
          )}
          <BotaoTexto className="mt-1" onClick={() => setVerSenha((v) => !v)}>
            {verSenha ? 'Ocultar senha' : 'Mostrar senha'}
          </BotaoTexto>
        </div>
        {erro && (
          <ResultadoPainel variante="indisponivel" icone="x" titulo="Não foi possível entrar" alerta>
            {erro}
          </ResultadoPainel>
        )}
        <BotaoPrimario type="submit" grande aria-disabled={enviando || undefined}>
          {enviando ? 'Entrando…' : 'Entrar'}
        </BotaoPrimario>
      </form>
    </main>
  );
}
