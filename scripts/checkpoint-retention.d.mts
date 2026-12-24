export interface CheckpointRange { offset: number; length: number }
export interface RetirementPlan {
  states: number; kept: number; branches: number; bytes: number; retireBytes:number;
  retire: (CheckpointRange & { id: string })[];
}
export function planCheckpointRetirement<T extends {type:string;id?:string;parentId?:string|null}>(entries: readonly T[], referenceForEntry:(entry:T)=>CheckpointRange|undefined):RetirementPlan;
