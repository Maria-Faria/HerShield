import { useLayoutEffect } from 'react';
import { Outlet, useLocation, useNavigationType } from 'react-router';
import { useModoDiscreto } from '../discreto/useModoDiscreto';
import { Cabecalho } from './Cabecalho';

/** Moldura das telas públicas: pular para o conteúdo, cabeçalho, conteúdo e avisos. */
export function Layout() {
  const { anuncio } = useModoDiscreto();
  const { pathname } = useLocation();
  const tipoNavegacao = useNavigationType();

  // Tela nova abre no topo. <ScrollRestoration /> exige roteador de dados, e o app
  // usa BrowserRouter. useLayoutEffect do pai roda antes do useEffect do TituloTela,
  // então o foco no <h1> vem depois e não é desfeito. Voltar pelo navegador (POP)
  // deixa a rolagem com o navegador. 'auto' = sem animação (prefers-reduced-motion).
  useLayoutEffect(() => {
    if (tipoNavegacao !== 'POP') window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [pathname, tipoNavegacao]);

  return (
    <>
      <a
        href="#conteudo"
        className="foco sr-only rounded-lg bg-white px-4 py-3 text-cabecalho text-tinta focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-30"
      >
        Pular para o conteúdo
      </a>
      <Cabecalho />
      <main id="conteudo" tabIndex={-1} className="mx-auto w-full max-w-md px-margem-pagina pb-8 focus:outline-hidden">
        <Outlet />
      </main>
      <div aria-live="polite" role="status" className="sr-only">
        {anuncio}
      </div>
    </>
  );
}
