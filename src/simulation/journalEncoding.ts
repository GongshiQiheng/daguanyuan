// Saves share a small browser quota. Long journals repeat most memories, source
// material and recent episodes across snapshots. Exports remain ordinary JSON.
const prefix = 'daguanyuan.gzip.v1,';
export {prefix as journalPrefix};
export const MAX_JOURNAL_BYTES = 64 * 1024 * 1024;

let codec: typeof import('./journalCompression') | undefined;
export async function prepareSaveCodec() {
  codec ??= await import('./journalCompression');
}
export function needsSaveCodec(key: string) {
  try { return !codec && !!localStorage.getItem(key)?.startsWith(prefix); }
  catch { return false; }
}
export function encodeBrowserSave(json: string, force = false) {
  if (!codec || !force && json.length < 256 * 1024) return json;
  return prefix + codec.pack(json);
}
export function decodeBrowserSave(raw: string) {
  if (!raw.startsWith(prefix)) return raw;
  if (!codec) throw Error('尚未载入存档解压工具。');
  return codec.unpack(raw.slice(prefix.length));
}
