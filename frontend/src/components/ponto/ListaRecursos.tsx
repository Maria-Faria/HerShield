import {
  RECURSOS_BANHEIRO,
  statusRecurso,
  type Banheiro,
  type StatusRecurso,
} from '../../dados/pontos';

import { ROTAS } from '../../rotas';
import { BadgeStatus } from '../BadgeStatus';
import { LinkTexto } from '../Botoes';

import aguaCorrente from '../../assets/banheiro/agua-corrente.svg';
import sabonete from '../../assets/banheiro/sabonete.svg';
import papelHigienico from '../../assets/banheiro/papel-higienico.svg';
import lixeira from '../../assets/banheiro/lixeira.svg';
import tranca from '../../assets/banheiro/tranca.svg';
import acessibilidade from '../../assets/banheiro/acessibilidade.svg';
import privacidade from '../../assets/banheiro/privacidade.svg';
import disponivel from '../../assets/banheiro/disponivel.svg';
import indisponivel from '../../assets/banheiro/indisponivel-36x36.svg';
import naoInformado from '../../assets/banheiro/nao-informado-36x36.svg';

const ICONES: Record<string, string> = {
  'Água corrente': aguaCorrente,
  'Sabonete': sabonete,
  'Papel higiênico': papelHigienico,
  'Lixeira': lixeira,
  'Tranca na porta': tranca,
  'Acessibilidade': acessibilidade,
  'Privacidade': privacidade,
};

const ORDEM = Object.keys(ICONES);

const ROTULO_STATUS: Record<StatusRecurso, string> = {
  disponivel: 'Disponível',
  indisponivel: 'Indisponível',
  nao_informado: 'Não informado',
};

const ESTILO_STATUS: Record<StatusRecurso, string> = {
  disponivel: 'bg-[#CCFADD] text-[#105723]',
  indisponivel: 'bg-[#FCE4E7] text-[#A62632]',
  nao_informado: 'bg-[#EEEEEE] text-[#505050]',
};

function StatusBanheiro({ status }: { status: StatusRecurso }) {
  return (
    <span
      className={`
        inline-flex h-[34px] w-[152px] shrink-0
        items-center justify-center gap-1
        rounded-full text-[16px] font-bold leading-5
        max-[399px]:w-[136px]
        max-[399px]:text-[14px]
        ${ESTILO_STATUS[status]}
      `}
    >
      <img
        src={status === 'disponivel' ? disponivel : status === 'indisponivel' ? indisponivel : naoInformado}
        alt=""
        aria-hidden="true"
        className="h-6 w-6 shrink-0"
      />

      {ROTULO_STATUS[status]}
    </span>
  );
}

export function ListaRecursos({
  id,
  banheiro,
}: {
  id: string;
  banheiro: Banheiro;
}) {
  let conteudo;

  if (banheiro.possui === false) {
    conteudo = (
      <div className="flex flex-col items-start gap-2 text-lg text-tinta">
        <BadgeStatus variante="indisponivel">
          Sem banheiro
        </BadgeStatus>

        <p>Este ponto não tem banheiro.</p>

        <LinkTexto to={ROTAS.banheiros} className="-ml-2">
          Ver pontos com banheiro
        </LinkTexto>
      </div>
    );
  } else if (banheiro.possui === null) {
    conteudo = (
      <BadgeStatus variante="nao_informado">
        Banheiro: não informado
      </BadgeStatus>
    );
  } else {
    conteudo = (
      <ul className="w-full divide-y divide-[#DCC5DF]">
        {[...RECURSOS_BANHEIRO]
          .sort(
            (a, b) =>
              ORDEM.indexOf(a.nome) - ORDEM.indexOf(b.nome)
          )
          .map((r) => {
            const status = statusRecurso(
              banheiro.recursos?.[r.id]
            );

            return (
              <li
                key={r.id}
                data-recurso={r.id}
                className="
                  flex min-h-[71px] items-center
                  justify-between gap-2 py-3
                "
              >
                <div className="flex min-w-0 items-center gap-[18px] max-[399px]:gap-3">
                  {ICONES[r.nome] && (
                    <img
                      src={ICONES[r.nome]}
                      alt=""
                      aria-hidden="true"
                      width={36}
                      height={36}
                      className="h-9 w-9 shrink-0"
                    />
                  )}

                  <span
                    className="
                      text-[20px] font-bold leading-6
                      text-tinta max-[399px]:text-[18px]
                    "
                  >
                    {r.nome}
                    <span className="sr-only">: </span>
                  </span>
                </div>

                <StatusBanheiro status={status} />
              </li>
            );
          })}
      </ul>
    );
  }

  return (
    <section aria-labelledby={id} className="flex flex-col gap-3">
      <h2 id={id} className="text-2xl font-bold text-tinta">
        Banheiro
      </h2>

      {conteudo}
    </section>
  );
}