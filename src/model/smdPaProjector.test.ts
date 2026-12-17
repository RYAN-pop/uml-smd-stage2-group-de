import { describe, expect, it } from 'vitest';
import {
  isDocumentSourceStale,
  markDocumentSourceStale,
  projectPaToDocument,
} from '../../src/model/smdPaProjector';

describe('projectPaToDocument', () => {
  it('reuses a named shared target state without duplicating it or numbering steps S1/S2', () => {
    const { doc, namedStateIds } = projectPaToDocument({
      machineName: 'OrderWorkflow',
      steps: [
        { op: 'action', label: 'submit', target: 'Reviewing' },
        { op: 'action', label: 'rework', target: 'Reviewing' },
      ],
    });

    const reviewingNodes = doc.nodes.filter((n) => n.label === 'Reviewing');
    expect(reviewingNodes).toHaveLength(1);
    expect(namedStateIds['Reviewing']).toBe(reviewingNodes[0].id);
    expect(doc.nodes.some((n) => n.label === 'S1' || n.label === 'S2')).toBe(false);
    expect(doc.layoutApplied).toBe(false);
  });

  it('keeps two anonymous states distinct with empty display labels', () => {
    const { doc } = projectPaToDocument({
      machineName: 'AnonTest',
      steps: [
        { op: 'action', label: 'stepA', anonymous: true },
        { op: 'action', label: 'stepB', anonymous: true },
      ],
    });

    const anonStates = doc.nodes.filter((n) => n.umlKind === 'state' && n.anonymous);
    expect(anonStates).toHaveLength(2);
    expect(anonStates[0].id).not.toBe(anonStates[1].id);
    expect(anonStates[0].label).toBe('');
    expect(anonStates[1].label).toBe('');
  });

  it('tracks sourceStale flag when marked stale', () => {
    const { doc } = projectPaToDocument({
      machineName: 'ProtocolSM',
      isProtocol: true,
      steps: [{ op: 'action', label: 'authorize', target: 'Authorized' }],
      libraries: {
        protocolContracts: {
          authorize: {
            operation: 'authorize',
            precondition: 'tokenValid',
            postcondition: 'sessionActive',
          },
        },
      },
    });

    expect(doc.metadata?.protocol).toBe(true);
    expect(isDocumentSourceStale(doc)).toBe(false);

    const updated = markDocumentSourceStale(doc, true);
    expect(isDocumentSourceStale(updated)).toBe(true);
  });
});