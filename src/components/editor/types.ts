export type ElementType = 'action' | 'character' | 'dialogue' | 'slugline' | 'parenthetical' | 'transition';

export interface ScriptBlock {
  id: string;
  type: ElementType;
  content: string;
}
