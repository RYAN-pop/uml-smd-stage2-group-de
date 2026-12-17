import type { StateMachineDocument, TransitionEdge } from '../types/graph';
import type { RectBox } from './umlGeometry';

export interface MachineFrameSpec {
  visible: boolean;
  headerText: string;
  isProtocol: boolean;
  machineName: string;
}

export function resolveMachineFrameSpec(doc: StateMachineDocument | null | undefined): MachineFrameSpec {
  if (!doc) {
    return {
      visible: false,
      headerText: '',
      isProtocol: false,
      machineName: '',
    };
  }

  const machineName =
    (typeof doc.metadata?.machineName === 'string' && doc.metadata.machineName.trim()) ||
    (typeof doc.metadata?.displayName === 'string' && doc.metadata.displayName.trim()) ||
    doc.meta?.name?.trim() ||
    'StateMachine';

  const metaContext = doc.meta?.context;
  const isProtocol = Boolean(
    doc.metadata?.protocol === true ||
      doc.metadata?.machineClassification === 'protocol' ||
      (metaContext && metaContext.isProtocol === true),
  );

  const protocolSuffix = isProtocol ? ' {protocol}' : '';
  return {
    visible: true,
    headerText: `stm ${machineName}${protocolSuffix}`,
    isProtocol,
    machineName,
  };
}

export function formatProtocolAwareTransitionLabel(
  edge: Pick<TransitionEdge, 'label' | 'triggers' | 'guard' | 'effect' | 'sourceText'> & {
    precondition?: string;
    postcondition?: string;
  },
  options?: { preferSource?: boolean; isProtocolMachine?: boolean },
): string {
  const preferSource = options?.preferSource ?? true;
  const baseLabel =
    preferSource && edge.sourceText !== undefined && edge.sourceText !== ''
      ? edge.sourceText
      : [
          edge.triggers?.filter(Boolean).join(', ') ?? '',
          edge.guard ? `[${edge.guard}]` : '',
          edge.effect ? `/ ${edge.effect}` : '',
        ]
          .filter(Boolean)
          .join(' ') || edge.label || '';

  const pre = edge.precondition?.trim();
  const post = edge.postcondition?.trim();
  if (!pre && !post) {
    return baseLabel;
  }

  const contractParts: string[] = [];
  if (pre) contractParts.push(`[pre: ${pre}]`);
  if (post) contractParts.push(`[post: ${post}]`);
  const contractStr = contractParts.join(' ');

  return baseLabel ? `${baseLabel} ${contractStr}` : contractStr;
}

export function computeMachineFrameBox(
  contentBounds: RectBox,
  options?: { padding?: number; tabHeight?: number },
): RectBox {
  const padding = options?.padding ?? 20;
  const tabHeight = options?.tabHeight ?? 22;
  const topPad = padding + tabHeight;
  return {
    x: contentBounds.x - padding,
    y: contentBounds.y - topPad,
    width: contentBounds.width + padding * 2,
    height: contentBounds.height + padding + topPad,
  };
}