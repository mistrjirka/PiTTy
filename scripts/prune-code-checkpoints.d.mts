import type {CheckpointRange} from "./checkpoint-retention.mjs";
export function copyWithoutRetiredStates(source:string,target:string,ranges:readonly CheckpointRange[],expectedGeneration?:string):void;
