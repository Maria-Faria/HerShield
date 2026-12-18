import { useEffect, useState } from 'react';

/** Rolagem mínima para mostrar a borda inferior do cabeçalho fixo. */
const LIMIAR_BORDA = 4;
/**
 * Histerese da versão compacta: entra acima de 48 px e só sai abaixo de 8 px.
 * Compactar tira 26 px da página; com a folga, a página nunca fica "pulando"
 * entre compacto e normal quando ela é só um pouco maior que a tela.
 */
const ENTRA_COMPACTO = 48;
const SAI_COMPACTO = 8;

/** Estado visual do cabeçalho fixo conforme a rolagem da página. */
export function useCabecalhoFixo() {
  const [estado, setEstado] = useState({ rolou: false, compacto: false });

  useEffect(() => {
    function medir() {
      const y = window.scrollY;
      setEstado((atual) => {
        const rolou = y > LIMIAR_BORDA;
        const compacto = atual.compacto ? y >= SAI_COMPACTO : y > ENTRA_COMPACTO;
        return rolou === atual.rolou && compacto === atual.compacto ? atual : { rolou, compacto };
      });
    }
    medir();
    window.addEventListener('scroll', medir, { passive: true });
    return () => window.removeEventListener('scroll', medir);
  }, []);

  return estado;
}
