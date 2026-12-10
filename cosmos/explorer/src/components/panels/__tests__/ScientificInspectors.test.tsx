import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { ScientificInspectors } from '../ScientificInspectors';
import type { CosmicObject } from '@/types/cosmos';

const observed: CosmicObject = {
  id: 'virgo-fixture',
  name: 'Virgo Fixture',
  aliases: ['Virgo'],
  type: 'cluster',
  evidence: 'observed',
  boundaryKind: 'physical',
  positionMpc: { x: 16, y: 2, z: 3 },
  ra: 187.7,
  dec: 12.34,
  distanceMpc: { value: 16.5, unit: 'Mpc', low: 16.4, high: 16.6 },
  massMsun: { value: 1.2e15, unit: 'Msun' },
  radiusMpc: 2.2,
  observations: [{
    band: 'Optical (HST ACS)',
    survey: 'ACS Virgo Cluster Survey',
    quantity: 'distance',
    value: { value: 16.5, unit: 'Mpc', low: 16.4, high: 16.6 },
  }],
  sources: [{ dataset: 'Mei et al. 2007', release: 'ApJ 655', accessedAt: '2026-12-10' }],
};

describe('ScientificInspectors', () => {
  afterEach(cleanup);

  it('separates object, coordinate, density, uncertainty and wavelength tabs', () => {
    const { container } = render(<ScientificInspectors obj={observed} frame="comoving" />);
    expect(screen.getByRole('tab', { name: 'বস্তু' })).toBeTruthy();
    expect(screen.getByText('Mei et al. 2007 · ApJ 655')).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'স্থানাঙ্ক' }));
    expect(container.querySelector('[data-inspector-panel="coordinate"]')).toBeTruthy();
    expect(screen.getByRole('tab', { name: 'ICRS (RA/Dec)' })).toBeTruthy();

    fireEvent.click(screen.getByRole('tab', { name: 'ঘনত্ব' }));
    expect(container.querySelector('[data-inspector-panel="density"]')).toBeTruthy();
    expect(document.body.textContent).toContain('derived');

    fireEvent.click(screen.getByRole('tab', { name: 'অনিশ্চয়তা' }));
    expect(document.body.textContent).toContain('16.5');

    fireEvent.click(screen.getByRole('tab', { name: 'তরঙ্গদৈর্ঘ্য' }));
    expect(document.body.textContent).toContain('Optical (HST ACS)');
  });

  it('does not invent sky coordinates or band values when they are absent', () => {
    const sparse: CosmicObject = { ...observed, id: 'sparse', ra: undefined, dec: undefined, observations: undefined };
    render(<ScientificInspectors obj={sparse} frame="comoving" />);
    fireEvent.click(screen.getByRole('tab', { name: 'স্থানাঙ্ক' }));
    expect(document.body.textContent).toContain('বানানো হয়নি');
    fireEvent.click(screen.getByRole('tab', { name: 'তরঙ্গদৈর্ঘ্য' }));
    expect(document.body.textContent).toContain('ইনজেস্ট করা হয়নি');
  });

  it('keeps simulated geometry labelled as non-observed in the density tab', () => {
    render(<ScientificInspectors obj={{ ...observed, evidence: 'simulated' }} frame="comoving" />);
    fireEvent.click(screen.getByRole('tab', { name: 'ঘনত্ব' }));
    expect(document.body.textContent).toContain('পর্যবেক্ষণ নয়');
    expect(document.body.textContent).toContain('VIS/SIM');
  });
});
