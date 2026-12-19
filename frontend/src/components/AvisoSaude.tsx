/**
 * Aviso de limite do conteúdo de saúde (skill conteudo-saude-seguro, item 3),
 * visível sem rolar, no topo de /cuidados e de cada artigo. O SAMU é um link
 * de telefone. Texto fixo de `observacoes` do catálogo; não escrever outro.
 *
 * `rodape`: faixa fixa no pé da tela, como na arte de sintomas
 * (Screens/symptoms.png), sempre visível sem rolar.
 */
export function AvisoSaude({ rodape = false }: { rodape?: boolean }) {
  return (
    <p
      data-aviso-saude=""
      className={
        rodape
          ? 'sticky bottom-0 z-10 -mx-margem-pagina mt-4 border-t border-[#DDCDE1] bg-fundo px-margem-pagina py-2 text-center text-[14px] leading-5 text-tinta'
          : 'mt-3 rounded-[16px] border border-[#C6A3D5] bg-white px-4 py-3 text-[16px] leading-[22px] text-tinta'
      }
    >
      Conteúdo educativo. Não substitui avaliação profissional. Em emergências no Brasil, ligue para o{' '}
      <a href="tel:192" className="foco rounded font-bold text-[#79218F] underline underline-offset-2">
        SAMU 192
      </a>
      .
    </p>
  );
}
