---
name: modo-discreto
description: Regras e padrão de implementação do modo discreto do HerShield (vocabulário neutro, troca de ícones, botão do cabeçalho, ocultar e mostrar o código de retirada). Use sempre que for criar ou alterar qualquer tela, componente, texto, ícone ou rótulo visível da área pública, inclusive o cabeçalho, o menu inicial, cartões, o fluxo de reserva e a tela do código, e ao revisar se um texto ou ícone explícito ficou de fora do modo discreto, mesmo que o pedido não mencione o modo discreto.
---

# Modo discreto

Em público, a usuária pode querer que quem olha a tela não perceba que ela está buscando absorvente. O modo discreto troca termos e ícones explícitos por alternativas neutras **sem mudar nenhuma ação**. Critério de aceite (§7): *"Modo discreto troca todos os termos e ícones sem recarregar a página."*

## Regras

1. **O botão mostra a ação, não o estado.** É o ponto que mais confunde, então releia antes de mexer:

   | Modo atual | Botão exibido | Ícone | Ação ao tocar |
   | --- | --- | --- | --- |
   | Normal | **Modo discreto** | olho riscado | Ativa o modo discreto |
   | Discreto | **Modo normal** | olho aberto | Restaura textos e ícones originais |

2. Fica no **cabeçalho**, visível em todas as telas públicas.
3. A troca é **imediata**: sem recarregar, sem modal de confirmação, sem animação longa. É só estado no React.
4. **As ações são as mesmas** nos dois modos. Rotas, botões, filtros e ordem não mudam; mudam só rótulos e ícones.
5. **Cobertura total:** todo texto ou ícone explícito da área pública passa pelo dicionário. String explícita escrita direto no JSX é bug.
6. Preserve a escolha durante a navegação (contexto no topo da árvore). Persistir em `sessionStorage` (chave `hershield.discreto`) é opcional e aceitável. Não use cookie nem servidor: não é dado da usuária que deva sair do aparelho.
7. **Leitor de tela (decisão D5, tomada pela usuária em 17/12/2026):** o nome acessível do botão é o texto visível, que mostra a ação. **Não use `aria-pressed`.** Depois do toque, escreva um aviso curto numa região `aria-live="polite"`: **"Textos discretos ativados"** ou **"Textos originais ativados"**. O foco continua no botão.

   Por que sem `aria-pressed`: a WAI-ARIA (APG, padrão *Button*) diz que o rótulo de um botão de alternância **não deve mudar** quando o estado muda. Aqui o README exige o contrário (o rótulo mostra a ação e muda). Com os dois juntos, no modo discreto o leitor diria "Modo normal, botão de alternância, pressionado", e não fica claro se "pressionado" quer dizer que o modo normal está ativo. Ou o rótulo muda, ou se usa `aria-pressed`, nunca os dois. Como o rótulo que muda é regra do produto, o estado vai para o aviso `aria-live`.

## Vocabulário (README)

| Chave sugerida | Modo normal | Modo discreto |
| --- | --- | --- |
| `menu.absorvente` | Preciso de absorvente | Preciso de um kit |
| `menu.higiene` | Preciso me higienizar | Encontrar banheiro |
| `menu.cuidados` | Dúvidas sobre cuidados | Cuidados pessoais |
| `menu.sintomas` | Tenho dúvidas sobre sintomas | Informações de saúde |
| `menu.barreira` | Não consegui atendimento | Relatar dificuldade |
| `reserva.confirmada` | Kit reservado! | Reserva confirmada |

**D24 (decidida pela usuária em 17/12/2026):** o título da tela de reserva no modo normal é **"Kit reservado!"**, como no mock; no modo discreto continua "Reserva confirmada". A tabela do README ainda cita "Kit menstrual reservado"; a fonte do vocabulário é `frontend/src/discreto/termos.ts`.

Essa é a lista mínima. Qualquer texto novo com "absorvente", "menstrual", "menstruação", "kit menstrual", "fluxo", "cólica" etc. que apareça fora dos cartões educativos também precisa de uma versão neutra. Exemplos: "kits de absorvente disponíveis" → "kits disponíveis"; "Retirar absorvente" → "Retirar kit". Os cartões de cuidados e de sintomas são conteúdo que a usuária escolheu abrir; os títulos deles no menu seguem o dicionário, e o corpo pode ficar como está.

## Ícones

| Uso | Normal | Discreto |
| --- | --- | --- |
| Produto | `Icons/absorvente-36x36.svg` (fluxo de reserva: `Icons/HerShield-reserva-36x36/absorvente.svg`) | `Icons/caixa-36x36.svg` |
| Botão do cabeçalho | `Icons/olho-riscado.svg` + "Modo discreto" | `Icons/olho-normal.svg` + "Modo normal" |
| Código de retirada | `Icons/HerShield-reserva-36x36/ocultar-codigo.svg` (código visível) | `Icons/HerShield-reserva-36x36/mostrar-codigo.svg` (código oculto) |

Também existem `Icons/HerShield-reserva-36x36/modo-discreto.svg`, `modo-normal.svg` e `Icons/modo-discreto-36x36.svg`. Use um único par no cabeçalho (o README define olho riscado / olho aberto) e não misture os dois.

Todo ícone com significado precisa de `aria-label` (ou `alt`) **também traduzido pelo dicionário**. Um leitor de tela dizendo "absorvente" em voz alta anula o modo discreto. Ícones decorativos levam `aria-hidden="true"`.

## Código de retirada

- **Modo normal:** código visível.
- **Modo discreto:** o código começa **oculto**: 6 pontos em dois grupos, `••• •••`, como o código de 6 dígitos (ex.: 482 913). Os pontos levam `aria-hidden="true"`, e o leitor de tela ouve "Código oculto" (texto `sr-only`), como em `frontend/src/pages/Reserva.tsx`. Ao lado fica o botão **Mostrar código**. Depois de mostrado, o botão vira **Ocultar código**, e a usuária pode alternar sem sair do modo discreto.
- Ao entrar no modo discreto com o código aberto na tela, oculte-o de novo.
- Ocultar é visual: não remova o código do estado, senão ele se perde.
- **D32 (decidida pela usuária em 17/12/2026):** o estado "código visível" fica no `ReservaProvider`. Trocar para o modo discreto esconde o código; voltar ao modo normal **não** o mostra de novo (ele continua oculto até a usuária tocar em "Mostrar código").
- **D29 (decidida pela usuária em 17/12/2026):** a tela de reserva mostra um contador de tempo visível (ex.: "faltam 12 min"), com `role="timer"` e `aria-live="off"`, para o leitor de tela não anunciar cada atualização.

## Padrão React sugerido

```tsx
// src/discreto/termos.ts — fonte única do vocabulário
export const termos = {
  'menu.absorvente': { normal: 'Preciso de absorvente', discreto: 'Preciso de um kit' },
  'menu.higiene':    { normal: 'Preciso me higienizar', discreto: 'Encontrar banheiro' },
  'menu.cuidados':   { normal: 'Dúvidas sobre cuidados', discreto: 'Cuidados pessoais' },
  'menu.sintomas':   { normal: 'Tenho dúvidas sobre sintomas', discreto: 'Informações de saúde' },
  'menu.barreira':   { normal: 'Não consegui atendimento', discreto: 'Relatar dificuldade' },
  'reserva.confirmada': { normal: 'Kit reservado!', discreto: 'Reserva confirmada' }, // D24
  'icone.produto':   { normal: 'absorvente', discreto: 'caixa' },
} as const satisfies Record<string, { normal: string; discreto: string }>;
export type ChaveTermo = keyof typeof termos;

// src/discreto/ModoDiscretoContext.tsx
type Ctx = { discreto: boolean; alternar: () => void; t: (k: ChaveTermo) => string };
const ModoDiscretoContext = createContext<Ctx | null>(null);

export function ModoDiscretoProvider({ children }: { children: ReactNode }) {
  const [discreto, setDiscreto] = useState(() => sessionStorage.getItem('hershield.discreto') === '1');
  const [aviso, setAviso] = useState('');
  const alternar = useCallback(() => {
    const novo = !discreto;
    setDiscreto(novo);
    try { sessionStorage.setItem('hershield.discreto', novo ? '1' : '0'); } catch { /* navegação privada: vale só nesta página */ }
    setAviso(novo ? 'Textos discretos ativados' : 'Textos originais ativados'); // D5
  }, [discreto]);
  const t = useCallback((k: ChaveTermo) => termos[k][discreto ? 'discreto' : 'normal'], [discreto]);
  return (
    <ModoDiscretoContext.Provider value={{ discreto, alternar, t }}>
      {children}
      {/* D5: aviso curto e neutro; fora do dicionário porque não tem termo explícito */}
      <div role="status" aria-live="polite" className="sr-only">{aviso}</div>
    </ModoDiscretoContext.Provider>
  );
}
export const useModoDiscreto = () => {
  const c = useContext(ModoDiscretoContext);
  if (!c) throw new Error('useModoDiscreto fora do provider');
  return c;
};

// Botão do cabeçalho: mostra a AÇÃO. Sem aria-pressed (D5).
function BotaoModo() {
  const { discreto, alternar } = useModoDiscreto();
  const rotulo = discreto ? 'Modo normal' : 'Modo discreto';
  return (
    <button type="button" onClick={alternar}>
      <img src={discreto ? olhoNormal : olhoRiscado} alt="" aria-hidden="true" />
      <span>{rotulo}</span>
    </button>
  );
}
```

**Não** ponha `aria-pressed` nem `aria-label` no botão: o nome é o texto visível (critério 2.5.3), e o estado vem do aviso `aria-live` (regra 7). A região `aria-live` precisa existir no DOM desde o início (vazia), senão o primeiro aviso pode não ser lido. Teste com o Vitest: verifique que o botão não tem o atributo `aria-pressed`, que o `role="status"` mostra "Textos discretos ativados" depois do clique e "Textos originais ativados" depois do segundo clique, e que o foco continua no botão. Também renderize o menu, clique no botão e verifique que **nenhum** texto da coluna "Modo normal" continua no DOM (`queryByText` retorna `null`) e que nenhum `alt` ou `aria-label` contém "absorvente" ou "menstrual".

## Checklist rápido

- [ ] O botão mostra a ação (riscado + "Modo discreto" no modo normal).
- [ ] Sem `aria-pressed`; a troca anuncia "Textos discretos ativados" / "Textos originais ativados" em `aria-live="polite"`, e o foco fica no botão (D5).
- [ ] Troca sem reload e sem confirmação.
- [ ] Todos os textos da tabela trocam, e também os textos novos criados depois.
- [ ] `absorvente` → `caixa` em todo lugar, inclusive no fluxo de reserva.
- [ ] `aria-label` e `alt` também neutros.
- [ ] Código oculto por padrão no modo discreto, com Mostrar e Ocultar alternáveis.
- [ ] Mesmas ações e mesmas rotas nos dois modos.
