import { describe, expect, it } from 'vitest';
import {
  computeMachineFrameBox,
  formatProtocolAwareTransitionLabel,
  resolveMachineFrameSpec,
} from '../../src/editor/smdFrameAndProtocol';
import type { StateMachineDocument } from '../../src/types/graph';

function makeDoc(overrides?: Partial<StateMachineDocument>): StateMachineDocument {
  return {
    schemaVersion: '1.1',
    layoutApplied: true,
    nodes: [],
    edges: [],
    regions: [],
    ...overrides,
  };
}

describe('smdFrameAndProtocol', () => {
  it('renders stm frame header with {protocol} designation when protocol mode is enabled', () => {
    const doc = makeDoc({
      meta: { name: 'CheckoutProtocol', context: { isProtocol: true } },
    });
    const spec = resolveMachineFrameSpec(doc);
    expect(spec.visible).toBe(true);
    expect(spec.isProtocol).toBe(true);
    expect(spec.headerText).toBe('stm CheckoutProtocol {protocol}');
  });

  it('keeps protocol precondition and postcondition distinct from effect', () => {
    const label = formatProtocolAwareTransitionLabel(
      {
        triggers: ['submitOrder'],
        guard: 'items.length > 0',
        effect: 'reserveStock()',
        precondition: 'cartValidated',
        postcondition: 'orderCreated',
      },
      { preferSource: false, isProtocolMachine: true },
    );

    expect(label).toContain('submitOrder [items.length > 0] / reserveStock()');
    expect(label).toContain('[pre: cartValidated]');
    expect(label).toContain('[post: orderCreated]');
  });

  it('expands frame box to accommodate header tab and padding', () => {
    const frame = computeMachineFrameBox({ x: 10, y: 20, width: 200, height: 100 });
    expect(frame.x).toBe(-10);
    expect(frame.y).toBe(-22);
    expect(frame.width).toBe(240);
    expect(frame.height).toBe(162);
  });
});