import type { SequenceEditorHandle, SequenceLayoutModel } from '../types';

export interface MountSequenceEditorOptions {
  onChange?: (model: SequenceLayoutModel) => void;
  isActive?: () => boolean;
  onScaleChange?: (scale: number) => void;
}

export declare function mountEditor(
  containerEl: HTMLElement,
  initialModel: SequenceLayoutModel,
  options?: MountSequenceEditorOptions,
): SequenceEditorHandle;
