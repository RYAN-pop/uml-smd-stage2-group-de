import { describe, expect, it } from 'vitest';
import {
  createSvgRoot,
  drawArrowhead,
  drawCombinedFragment,
  drawPentagonTab,
} from '../../src/sequence/renderer/umlPrimitives.js';

// Geometry from Remixfan0912/group_project @ 29f137e, src/messageArrows.js and src/fragments.js.
describe('Group J sequence notation geometry parity (29f137e)', () => {
  it('uses J arrow points and fill at either end of a horizontal message', () => {
    for (const direction of [-1, 1]) {
      for (const filled of [true, false]) {
        const group = createSvgRoot(200, 100, 'reference', null);
        drawArrowhead(group, null, 100, 50, direction, filled);
        const head = group.children.at(-1);
        const back = 100 - direction * 11;
        expect(head.localName).toBe(filled ? 'polygon' : 'polyline');
        expect(head.getAttribute('points')).toBe(
          filled ? `100,50 ${back},45 ${back},55` : `${back},45 100,50 ${back},55`,
        );
        expect(head.getAttribute('fill')).toBe(filled ? '#111' : 'none');
        if (!filled) {
          expect(head.getAttribute('stroke')).toBe('#111');
          expect(head.getAttribute('stroke-width')).toBe('1.6');
        }
      }
    }
  });

  it('matches J operator-tab outline at a known frame origin', () => {
    const path = drawPentagonTab(null, { x: 20, y: 40, width: 80, height: 25, notch: 10 });
    expect(path.getAttribute('d')).toBe('M 20 40 H 100 V 55 L 90 65 H 20 Z');
  });

  it('draws combined fragment tab (height 25, notch 10) and operand separator (6 4 dash, 1.2 stroke)', () => {
    const svg = createSvgRoot(400, 300, 'reference', null);
    drawCombinedFragment(
      svg,
      { id: 'f-alt', type: 'alt', label: 'alt' },
      {
        x: 20,
        y: 40,
        width: 240,
        height: 160,
        tabWidth: 80,
        dividers: [120],
        guards: [{ x: 30, y: 78, text: 'cond1' }],
      },
      { interactive: false },
    );

    const walk = (node, out = []) => {
      out.push(node);
      for (const child of node.children ?? []) walk(child, out);
      return out;
    };
    const nodes = walk(svg);
    const tab = nodes.find((n) => n.getAttribute?.('class') === 'dsd-fragment-tag');
    expect(tab).toBeDefined();
    expect(tab.getAttribute('d')).toBe('M 20 40 H 100 V 55 L 90 65 H 20 Z');

    const dividerGroup = nodes.find((n) => n.getAttribute?.('class') === 'uml-operand-divider');
    expect(dividerGroup).toBeDefined();
    const dividerLine = dividerGroup.children[0];
    expect(dividerLine.getAttribute('stroke-dasharray')).toBe('6 4');
    expect(dividerLine.getAttribute('stroke-width')).toBe('1.2');
  });
});
