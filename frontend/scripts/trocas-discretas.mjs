/**
 * Tabela de trocas do modo discreto no corpo dos cartões de cuidados
 * (pedido da usuária, 18/12). Revisável pelo curador-conteudo-saude.
 *
 * Aplicada em ordem, como texto literal (sensível a maiúsculas), por
 * gerar-catalogo-publico.mjs. As frases específicas vêm antes das genéricas.
 * Só troca o termo explícito; não muda o sentido nem acrescenta orientação.
 * O gerador falha se sobrar termo explícito na versão discreta.
 */
export const TROCAS_DISCRETAS = [
  // Categoria 01 do relato (/relatar), 18/12; pendente de revisão do curador.
  ['Absorventes indisponíveis', 'Kits indisponíveis'],
  // Frases específicas (gênero, pronome ou adjetivo).
  ['uma camada absorvente integrada', 'uma camada integrada que absorve'],
  ['calcinhas menstruais', 'calcinhas próprias para esses dias'],
  ['calcinha menstrual', 'calcinha própria para esses dias'],
  ['Calcinha menstrual', 'Calcinha própria para esses dias'],
  ['produto menstrual', 'produto'],
  ['mitos menstruais', 'mitos sobre esses dias'],
  ['Se a menstruação começar de surpresa', 'Se esses dias começarem de surpresa'],
  ['durante a menstruação', 'nesses dias'],
  ['primeiro dia da menstruação', 'primeiro dia do período'],
  ['à próxima menstruação. Se ela começar dia 2 e a seguinte', 'ao próximo período. Se ele começar dia 2 e o seguinte'],
  ['fora da menstruação', 'fora do período'],
  ['entre menstruações', 'entre um período e outro'],
  ['o último dia do sangramento', 'o último dia do período'],
  ['sangramentos de escape', 'escapes'],
  ['Se o sangramento vier', 'Se a perda de sangue vier'],
  ['intensidade do fluxo', 'volume'],
  ['o fluxo diário', 'o volume diário'],
  ['Fluxo intenso', 'Perda de sangue intensa'],
  // Sintomas (/saude), 18/12. Pendentes de revisão do curador.
  ['no início da menstruação', 'no início desses dias'],
  ['Fluxo que interfere', 'Perda de sangue que interfere'],
  ['entre os inícios das menstruações', 'entre os inícios dos períodos'],
  ['primeiro dia de cada menstruação', 'primeiro dia de cada período'],
  ['o sangramento parece menstrual', 'a perda de sangue parece ser a desses dias'],
  ['nos dias anteriores à menstruação', 'nos dias anteriores ao período'],
  ['tensão pré-menstrual (TPM)', 'TPM'],
  ['após a menstruação', 'após o período'],
  ['antes da menstruação e melhorar quando ela termina', 'antes do período e melhorar quando ele termina'],
  ['antes da menstruação. Observe se melhoram quando ela começa', 'antes do período. Observe se melhoram quando ele começa'],
  ['transtorno disfórico pré-menstrual', 'TDPM, um transtorno disfórico ligado ao ciclo'],
  ['fluxo intenso', 'perda de sangue intensa'],
  // Genéricas.
  ['Absorventes', 'Produtos'],
  ['absorventes', 'produtos'],
  ['absorvente', 'produto'],
  ['sangramento', 'perda de sangue'],
  ['fluxo', 'volume'],
];
