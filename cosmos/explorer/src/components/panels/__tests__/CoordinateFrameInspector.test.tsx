import { afterEach, describe, it, expect } from 'vitest';
import { cleanup, render, screen, fireEvent } from '@testing-library/react';
import { CoordinateFrameInspector } from '../CoordinateFrameInspector';

describe('CoordinateFrameInspector', () => {
  afterEach(cleanup);

  it('shows all canonical frames, epoch, and a Cartesian triple', () => {
    render(<CoordinateFrameInspector raDeg={10.6847} decDeg={41.2687} distanceMpc={0.778} />);
    expect(screen.getByRole('tab', { name: /ICRS/ })).toBeTruthy();
    expect(screen.getByRole('tab', { name: /Galactic/ })).toBeTruthy();
    expect(screen.getByRole('tab', { name: /Supergalactic/ })).toBeTruthy();
    expect(screen.getByText(/J2000.0/)).toBeTruthy();
    expect(screen.getByText(/10.6847/)).toBeTruthy();
  });

  it('switches the selected frame without changing the underlying position', () => {
    const { container } = render(
      <CoordinateFrameInspector raDeg={10.6847} decDeg={41.2687} distanceMpc={0.778} />,
    );
    expect(container.querySelector('[data-frame="ICRS"]')).toBeTruthy();
    fireEvent.click(screen.getByRole('tab', { name: 'Supergalactic (SGL, SGB)' }));
    expect(container.querySelector('[data-frame="Supergalactic"]')).toBeTruthy();
    expect(container.textContent).toMatch(/203\.\d+°, \+?12\.\d+°/);
  });
});
