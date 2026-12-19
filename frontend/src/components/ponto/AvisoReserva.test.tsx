import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { AvisoReserva } from './AvisoReserva';

describe('"Fechado agora" em vermelho (pedido da usuária, 19/12)', () => {
  it('usa o token perigo; a palavra continua escrita (não depende só da cor)', () => {
    render(<AvisoReserva motivo={{ tipo: 'fechado', detalhe: 'abre amanhã às 08h', previsto: true }} />);
    expect(screen.getByText('Fechado agora')).toHaveClass('text-perigo');
  });
});
