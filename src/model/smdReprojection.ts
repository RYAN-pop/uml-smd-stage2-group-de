import type { StateMachineDocument, UmlDiagnostic } from '../types/graph';
import {
  isDocumentSourceStale,
  markDocumentSourceStale,
  projectPaToDocument,
  type PaProjectorInput,
} from './smdPaProjector';
import { validateUmlDocument } from './umlValidation';

export interface ReprojectionOutcome {
  doc: StateMachineDocument;
  diagnostics: UmlDiagnostic[];
  hasErrors: boolean;
  sourceStale: boolean;
}

export function projectAndValidatePa(input: PaProjectorInput): ReprojectionOutcome {
  const { doc } = projectPaToDocument(input);
  const diagnostics = validateUmlDocument(doc);
  return {
    doc,
    diagnostics,
    hasErrors: diagnostics.some((d) => d.severity === 'error'),
    sourceStale: isDocumentSourceStale(doc),
  };
}

export function flagStructuralEdit(doc: StateMachineDocument): StateMachineDocument {
  return markDocumentSourceStale(doc, true);
}