import { ErroApi, fonteDados, postJson } from '../api/cliente';

/**
 * Envio do relato de dificuldade (POST /api/relatos, api/src/Relatos.php).
 * Corpo só com ponto_id, categorias_ids e os textos opcionais; nada vai na URL,
 * no armazenamento ou no console. Na fonte `local`, o envio é simulado.
 */
export type CorpoRelato = {
  ponto_id: string;
  categorias_ids: string[];
  descricao?: string;
  especificar_outros?: string;
};

export type FalhaRelato =
  | 'dado-pessoal'
  | 'texto-longo'
  | 'especificar'
  | 'categoria'
  | 'limite'
  | 'generico';

export class ErroRelato extends Error {
  constructor(readonly motivo: FalhaRelato) {
    super(motivo);
  }
}

export function motivoDoErro(e: unknown): FalhaRelato {
  if (!(e instanceof ErroApi)) return 'generico';
  if (e.status === 429) return 'limite';
  switch (e.erro) {
    case 'possivel_dado_pessoal':
      return 'dado-pessoal';
    case 'texto_longo':
      return 'texto-longo';
    case 'especificar_obrigatorio':
    case 'especificar_sem_outros':
      return 'especificar';
    case 'categoria_invalida':
      return 'categoria';
    default:
      return 'generico';
  }
}

type Envio = (corpo: CorpoRelato) => Promise<void>;

const envioApi: Envio = async (corpo) => {
  try {
    await postJson('/api/relatos', corpo);
  } catch (e) {
    throw new ErroRelato(motivoDoErro(e));
  }
};

/** Simulação: aceita e descarta (nada é guardado). */
const envioLocal: Envio = async () => {};

let envio: Envio = fonteDados() === 'api' ? envioApi : envioLocal;

export function enviarRelato(corpo: CorpoRelato): Promise<void> {
  return envio(corpo);
}

/** Testes: troca a fonte (API com fetch mockado ou simulação). */
export function usarRelatoApi(api: boolean) {
  envio = api ? envioApi : envioLocal;
}
