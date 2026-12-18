import '@testing-library/jest-dom/vitest';
import { cleanup, configure } from '@testing-library/react';
import { afterEach, vi } from 'vitest';
import { usarCatalogo } from '../dados/pontos';
import { usarServicoLocal } from '../reserva/servicoReserva';

// findBy*/waitFor esperam até 1 s por padrão. A busca tem debounce de 300 ms e,
// com a máquina ocupada, a renderização seguinte passava de 1 s e o teste falhava
// de forma intermitente. 5 s dá folga sem esconder erro real (o que nunca
// aparece continua falhando, só que mais devagar).
configure({ asyncUtilTimeout: 5000 });

// O jsdom não implementa window.scrollTo (só avisa no console). O Layout rola ao
// topo a cada tela nova; aqui vira um espião para os testes conferirem.
window.scrollTo = vi.fn() as unknown as typeof window.scrollTo;

afterEach(() => {
  cleanup();
  window.sessionStorage.clear();
  window.localStorage.clear();
  usarCatalogo();
  usarServicoLocal();
  vi.useRealTimers();
  vi.mocked(window.scrollTo).mockClear();
});
