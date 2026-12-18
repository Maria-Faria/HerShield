type Props = {
  src: string;
  /** Lado em px. */
  tamanho: number;
  className?: string;
};

/**
 * Ícone decorativo: o texto ao lado já diz o que ele significa.
 * Nunca recebe aria-label, para o leitor de tela não ler "absorvente"
 * no modo discreto. Ícone com significado próprio deve usar outro componente,
 * com nome acessível vindo do dicionário (chave `icone.*`).
 */
export function Icone({ src, tamanho, className }: Props) {
  return (
    <img
      src={src}
      alt=""
      aria-hidden="true"
      width={tamanho}
      height={tamanho}
      className={className}
      draggable={false}
    />
  );
}
