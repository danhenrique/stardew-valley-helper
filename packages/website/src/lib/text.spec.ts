import { foldText } from './text';

describe('foldText', () => {
  it('should drop accents, lower the case and trim when folding', () => {
    expect(foldText('  João ')).toBe('joao');
    expect(foldText('ÇÃO')).toBe('cao');
  });

  it('should keep hyphens when folding', () => {
    expect(foldText('Peixe-Pedra')).toBe('peixe-pedra');
  });
});
