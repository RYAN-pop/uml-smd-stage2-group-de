import type { SequenceLayoutModel, SequenceRawDiagram } from '../types';

export declare function computeInitialLayout(
  rawDiagram: SequenceRawDiagram,
  userConfig?: Record<string, unknown>,
): SequenceLayoutModel;
