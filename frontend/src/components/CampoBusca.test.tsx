import { render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { CampoBusca } from './CampoBusca';

describe('CampoBusca', () => {
  it('foco colado na borda: borda #411942 e contorno sem afastamento', () => {
    render(
      <CampoBusca id="b" rotulo="Cidade, bairro ou local" valor="" aoMudar={() => {}} aoLimpar={() => {}} aoConfirmar={() => {}} />,
    );
    const moldura = screen.getByTestId('campo-busca-moldura');
    const classes = moldura.className.split(/\s+/);
    expect(classes).toContain('has-[input:focus-visible]:border-foco');
    expect(classes).toContain('has-[input:focus-visible]:outline-offset-0');
    expect(classes).toContain('has-[input:focus-visible]:outline-solid');
    expect(moldura.className).not.toMatch(/outline-offset-2/);
    // A borda não muda de largura no foco: a altura do campo fica igual.
    expect(moldura.className).not.toMatch(/focus-visible\]:border-(\d|\[)/);
  });
});
