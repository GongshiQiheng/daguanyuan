export interface EnsembleCard {
 id:string;name:string;aliases:string[];addressAt80?:string;
 eligibility:'contextual'|'restricted';role:string;recent:string;
 witnessed:string;entryCondition:string;limits:string;chapters:number[];
}
export const eligible:EnsembleCard[];
export function cardFor(id:string):EnsembleCard|undefined;
export const ensembleStates:readonly ['active','left','died'];
export const ensembleCues:readonly ['none','turn','observe','talk','read','write'];
export function supportsEnsemble(edition:string,source?:unknown):boolean;
export function validLedger(ledger:unknown,sequence:number):boolean;
export function validEnsembleInput(p:unknown):boolean;
export function directMessage(beat:unknown,fact:unknown,places?:readonly {id:string;name:string}[]):boolean;
export function checkAction(beat:unknown,narrative:string,places:readonly {id:string;name:string}[]):string|undefined;
export const checkRecordedAction:typeof checkAction;
export function recordedCue(beat:unknown,narrative:string,places:readonly {id:string;name:string}[]):boolean;
export function inQuotation(before:string):boolean;
export function ensembleIssues(result:unknown,payload:unknown):string[];
export function ensembleBrief(payload:unknown):string;
