import { useSyncExternalStore } from 'react';
import { interactionManager } from './interactionManager';
import type { WorkspaceState } from '../types/workspace';

export function useWorkspaceStore<T>(selector: (state: WorkspaceState) => T): T {
  return useSyncExternalStore(
    interactionManager.subscribe,
    () => selector(interactionManager.getState()),
    () => selector(interactionManager.getState())
  );
}
