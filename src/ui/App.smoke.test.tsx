// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import { render, cleanup } from '@testing-library/react';
import { App } from './App';

class ResizeObserverStub {
  observe() {}
  unobserve() {}
  disconnect() {}
}
(globalThis as unknown as { ResizeObserver: unknown }).ResizeObserver = ResizeObserverStub;

describe('App smoke', () => {
  it('mounts the dashboard without throwing', () => {
    const { container } = render(<App />);
    // Track diagram SVG present.
    expect(container.querySelector('svg.diagram')).toBeTruthy();
    // Header title present.
    expect(container.textContent).toContain('Miniature Railway Control Simulation');
    cleanup();
  });
});
