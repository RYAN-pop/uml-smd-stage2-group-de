import { computeUmlNodeSize } from '../editor/umlGeometry';
import type {
  InternalTransition,
  PseudostateKind,
  RegionNode,
  StateBehaviors,
  StateMachineDocument,
  StateNode,
  TransitionEdge,
} from '../types/graph';

export interface ParsedPaStep {
  id?: string;
  op:
    | 'action'
    | 'seq'
    | 'choice'
    | 'junction'
    | 'fork'
    | 'join'
    | 'shallowHistory'
    | 'deepHistory'
    | 'entryPoint'
    | 'exitPoint'
    | 'terminate'
    | 'final'
    | 'submachine'
    | 'continuation';
  name?: string;
  anonymous?: boolean;
  label?: string;
  triggers?: string[];
  guard?: string;
  effect?: string;
  target?: string;
  branches?: Array<{
    guard?: string;
    isElse?: boolean;
    label?: string;
    regionName?: string;
    regionAnonymous?: boolean;
    steps: ParsedPaStep[];
  }>;
  defaultTarget?: string;
  submachineId?: string;
  entryPointName?: string;
  exitPointName?: string;
  continuation?: 'C' | '©';
  regionId?: string | null;
}

export interface LibraryRecordSet {
  processBehaviors?: Record<
    string,
    {
      entry?: string[];
      do?: string[];
      exit?: string[];
      defer?: string[];
      invariant?: string;
      internalTransitions?: InternalTransition[];
    }
  >;
  submachines?: Record<
    string,
    {
      displayName?: string;
      entryPoints?: Record<string, string>;
      exitPoints?: Record<string, string>;
    }
  >;
  protocolContracts?: Record<
    string,
    {
      operation: string;
      precondition?: string;
      postcondition?: string;
    }
  >;
}

export interface PaProjectorInput {
  machineName?: string;
  isProtocol?: boolean;
  protocolDesignation?: boolean;
  sourcePaText?: string;
  steps: ParsedPaStep[];
  libraries?: LibraryRecordSet;
}

export interface PaProjectionResult {
  doc: StateMachineDocument;
  namedStateIds: Record<string, string>;
  sourceStale: boolean;
}

function mergeBehaviors(
  base: StateBehaviors | undefined,
  extra: StateBehaviors | undefined,
): StateBehaviors | undefined {
  if (!base && !extra) return undefined;
  const entry = [...(base?.entry ?? []), ...(extra?.entry ?? [])];
  const doActs = [...(base?.do ?? []), ...(extra?.do ?? [])];
  const exit = [...(base?.exit ?? []), ...(extra?.exit ?? [])];
  const defer = Array.from(new Set([...(base?.defer ?? []), ...(extra?.defer ?? [])]));
  const invariant = extra?.invariant ?? base?.invariant;
  return {
    ...(entry.length ? { entry } : {}),
    ...(doActs.length ? { do: doActs } : {}),
    ...(exit.length ? { exit } : {}),
    ...(defer.length ? { defer } : {}),
    ...(invariant !== undefined ? { invariant } : {}),
  };
}

export function projectPaToDocument(input: PaProjectorInput): PaProjectionResult {
  const nodes: StateNode[] = [];
  const edges: TransitionEdge[] = [];
  const regions: RegionNode[] = [];

  const namedStateIds: Record<string, string> = {};
  const nodeMap = new Map<string, StateNode>();
  let anonCounter = 0;
  let edgeCounter = 1;

  const registerNode = (
    partial: Omit<StateNode, 'x' | 'y' | 'width' | 'height' | 'isUserCreated'>,
  ): StateNode => {
    const existing = nodeMap.get(partial.id);
    if (existing) {
      const mergedBehaviors = mergeBehaviors(existing.behaviors, partial.behaviors);
      if (mergedBehaviors) existing.behaviors = mergedBehaviors;
      if (partial.label !== undefined && !existing.label) existing.label = partial.label;
      if (partial.submachine) existing.submachine = { ...existing.submachine, ...partial.submachine };
      if (partial.internalTransitions?.length) {
        existing.internalTransitions = [
          ...(existing.internalTransitions ?? []),
          ...partial.internalTransitions,
        ];
      }
      return existing;
    }

    const base: StateNode = {
      ...partial,
      x: 0,
      y: 0,
      width: 120,
      height: 50,
      isUserCreated: false,
    };
    const sized = { ...base, ...computeUmlNodeSize(base) };
    nodeMap.set(sized.id, sized);
    nodes.push(sized);
    return sized;
  };

  const addEdge = (params: {
    id?: string;
    source: string;
    target: string;
    label?: string;
    triggers?: string[];
    guard?: string;
    effect?: string;
    sourceText?: string;
  }): TransitionEdge => {
    const id = params.id ?? `pa_edge_${edgeCounter++}`;
    const edge: TransitionEdge = {
      id,
      source: params.source,
      target: params.target,
      label: params.label,
      triggers: params.triggers,
      guard: params.guard,
      effect: params.effect,
      sourceText: params.sourceText,
      waypoints: [],
      isUserCreated: false,
    };
    edges.push(edge);
    return edge;
  };

  const ensureStateNode = (params: {
    id?: string;
    name?: string;
    anonymous?: boolean;
    regionId?: string | null;
    kind?: 'state' | 'submachine' | 'final' | 'pseudostate';
    pseudostateKind?: PseudostateKind;
  }): StateNode => {
    const regionId = params.regionId ?? null;
    const isAnon = Boolean(params.anonymous || !params.name || !params.name.trim());
    if (!isAnon && params.name && (!params.kind || params.kind === 'state')) {
      const trimmed = params.name.trim();
      const existingId = namedStateIds[trimmed];
      if (existingId && nodeMap.has(existingId)) {
        return nodeMap.get(existingId)!;
      }
      const created = registerNode({
        id: params.id ?? `pa_state_${trimmed}`,
        label: trimmed,
        anonymous: false,
        umlKind: 'state',
        regionId,
        behaviors: input.libraries?.processBehaviors?.[trimmed]
          ? mergeBehaviors(undefined, input.libraries.processBehaviors[trimmed])
          : undefined,
        internalTransitions: input.libraries?.processBehaviors?.[trimmed]?.internalTransitions
          ? structuredClone(input.libraries.processBehaviors[trimmed].internalTransitions)
          : undefined,
      });
      namedStateIds[trimmed] = created.id;
      return created;
    }

    anonCounter += 1;
    const nodeId = params.id ?? `pa_${params.pseudostateKind ?? params.kind ?? 'anon'}_${anonCounter}`;
    const libBehaviors =
      params.name && input.libraries?.processBehaviors?.[params.name]
        ? mergeBehaviors(undefined, input.libraries.processBehaviors[params.name])
        : undefined;

    return registerNode({
      id: nodeId,
      label: isAnon ? '' : params.name?.trim(),
      anonymous: isAnon,
      umlKind: params.kind ?? 'state',
      pseudostateKind: params.pseudostateKind,
      regionId,
      behaviors: libBehaviors,
    });
  };

  const buildSequence = (
    steps: ParsedPaStep[],
    regionId: string | null,
    startAnchorId?: string,
  ): string | undefined => {
    let currentSourceId = startAnchorId;

    for (const step of steps) {
      if (step.op === 'final') {
        const finalNode = ensureStateNode({
          id: step.id,
          name: step.name,
          anonymous: true,
          regionId,
          kind: 'final',
        });
        if (currentSourceId) {
          addEdge({
            source: currentSourceId,
            target: finalNode.id,
            label: step.label,
            triggers: step.triggers,
            guard: step.guard,
            effect: step.effect,
          });
        }
        currentSourceId = finalNode.id;
        continue;
      }

      if (step.op === 'terminate') {
        const termNode = ensureStateNode({
          id: step.id,
          name: step.name,
          anonymous: true,
          regionId,
          kind: 'pseudostate',
          pseudostateKind: 'terminate',
        });
        if (currentSourceId) {
          addEdge({
            source: currentSourceId,
            target: termNode.id,
            label: step.label,
            triggers: step.triggers,
            guard: step.guard,
            effect: step.effect,
          });
        }
        currentSourceId = termNode.id;
        continue;
      }

      if (
        step.op === 'choice' ||
        step.op === 'junction' ||
        step.op === 'fork' ||
        step.op === 'join' ||
        step.op === 'shallowHistory' ||
        step.op === 'deepHistory' ||
        step.op === 'entryPoint' ||
        step.op === 'exitPoint'
      ) {
        const pseudoKind: PseudostateKind = step.op;
        const pseudoNode = ensureStateNode({
          id: step.id,
          name: step.name,
          anonymous: !step.name,
          regionId,
          kind: 'pseudostate',
          pseudostateKind: pseudoKind,
        });

        if (currentSourceId) {
          addEdge({
            source: currentSourceId,
            target: pseudoNode.id,
            label: step.label,
            triggers: step.triggers,
            guard: step.guard,
            effect: step.effect,
          });
        }

        if (step.defaultTarget) {
          const defTarget = ensureStateNode({ name: step.defaultTarget, regionId });
          addEdge({ source: pseudoNode.id, target: defTarget.id });
        }

        if (step.branches?.length) {
          for (const branch of step.branches) {
            const branchGuard = branch.isElse ? '[else]' : branch.guard;
            const branchTargetId = buildSequence(branch.steps, regionId, undefined);
            if (branchTargetId) {
              addEdge({
                source: pseudoNode.id,
                target: branchTargetId,
                label: branch.label ?? branchGuard,
                triggers: branch.label ? [branch.label] : undefined,
                guard: branchGuard,
              });
            }
          }
        }

        currentSourceId = pseudoNode.id;
        continue;
      }

      if (step.op === 'submachine') {
        const subId = step.submachineId ?? step.name ?? `sub_${anonCounter + 1}`;
        const libSub = input.libraries?.submachines?.[subId];
        const boundEntry = step.entryPointName
          ? libSub?.entryPoints?.[step.entryPointName] ?? step.entryPointName
          : undefined;
        const boundExit = step.exitPointName
          ? libSub?.exitPoints?.[step.exitPointName] ?? step.exitPointName
          : undefined;

        const subNode = registerNode({
          id: step.id ?? `pa_sub_${subId}_${++anonCounter}`,
          label: step.name ?? libSub?.displayName ?? subId,
          anonymous: false,
          umlKind: 'submachine',
          regionId,
          submachine: {
            id: subId,
            displayName: libSub?.displayName ?? step.name ?? subId,
          },
          behaviors: mergeBehaviors(
            undefined,
            boundEntry || boundExit
              ? {
                  invariant: [
                    boundEntry ? `entryPt=${boundEntry}` : '',
                    boundExit ? `exitPt=${boundExit}` : '',
                  ]
                    .filter(Boolean)
                    .join(', '),
                }
              : undefined,
          ),
        });

        if (currentSourceId) {
          addEdge({
            source: currentSourceId,
            target: subNode.id,
            label: step.label,
            triggers: step.triggers,
            guard: step.guard,
            effect: step.effect,
          });
        }
        currentSourceId = subNode.id;
        continue;
      }

      if (step.op === 'continuation') {
        continue;
      }

      if (!currentSourceId) {
        const initNode = ensureStateNode({
          anonymous: true,
          regionId,
          kind: 'pseudostate',
          pseudostateKind: 'initial',
        });
        currentSourceId = initNode.id;
      }

      const targetNode = ensureStateNode({
        name: step.target,
        anonymous: !step.target,
        regionId: step.regionId ?? regionId,
      });

      const contract =
        step.label && input.libraries?.protocolContracts?.[step.label]
          ? input.libraries.protocolContracts[step.label]
          : undefined;

      const effectiveGuard =
        step.guard ?? (contract?.precondition ? `[${contract.precondition}]` : undefined);
      const effectiveEffect =
        step.effect ?? (contract?.postcondition ? `post: ${contract.postcondition}` : undefined);
      const effectiveLabel = step.label ?? (step.continuation ? `${step.continuation}` : undefined);

      addEdge({
        source: currentSourceId,
        target: targetNode.id,
        label: effectiveLabel,
        triggers: step.triggers ?? (step.label ? [step.label] : undefined),
        guard: effectiveGuard,
        effect: effectiveEffect,
        sourceText: input.sourcePaText,
      });

      currentSourceId = targetNode.id;
    }

    return currentSourceId;
  };

  const distinctRegions = Array.from(
    new Set(input.steps.map((s) => s.regionId).filter((r): r is string => Boolean(r))),
  );
  for (const rId of distinctRegions) {
    if (!regions.some((r) => r.id === rId)) {
      regions.push({
        id: rId,
        label: rId,
        parentId: null,
        x: 0,
        y: 0,
        width: 320,
        height: 200,
        collapsed: false,
        collapsedRadius: 36,
        role: 'orthogonal-region',
      });
    }
  }

  buildSequence(input.steps, distinctRegions[0] ?? null, undefined);

  const isProtocol = Boolean(input.isProtocol || input.protocolDesignation);
  const doc: StateMachineDocument = {
    schemaVersion: '1.1',
    layoutApplied: false,
    nodes,
    edges,
    regions,
    metadata: {
      sourceStale: false,
      ...(isProtocol ? { protocol: true, machineClassification: 'protocol' } : {}),
      ...(input.libraries ? { libraryRecords: structuredClone(input.libraries) } : {}),
    },
    meta: {
      name: input.machineName ?? 'ProjectedStateMachine',
      source: input.sourcePaText,
      context: {
        isProtocol,
        generatedBy: 'smdPaProjector',
      },
    },
  };

  return {
    doc,
    namedStateIds,
    sourceStale: false,
  };
}

export function markDocumentSourceStale(doc: StateMachineDocument, stale = true): StateMachineDocument {
  return {
    ...doc,
    metadata: {
      ...(doc.metadata ?? {}),
      sourceStale: stale,
    },
  };
}

export function isDocumentSourceStale(doc: StateMachineDocument): boolean {
  return Boolean(doc.metadata?.sourceStale);
}