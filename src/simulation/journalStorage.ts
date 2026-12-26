import type {EditionId} from '../data/editions';
import {EDITION_KEY} from './selectedEdition';
export {EDITION_KEY};
import type {CanonData} from '../data/types';
import type {Journal} from './types';
import {createJournal, restoreJournal} from './world';
import {decodeBrowserSave, encodeBrowserSave, needsSaveCodec} from './journalEncoding';

// Pre-80 timelines are deliberately separate. They are never replayed as new games.
export const STORAGE_KEY = 'daguanyuan.simulation.after80.v1';
export const editionStorageKey = (id: EditionId) => id === 'original80' ? STORAGE_KEY : STORAGE_KEY + '.' + id;

type Protection = 'unreadable-backup' | 'before-migration';
type Session = {raw: string | null; protect?: Protection};
const sessions = new WeakMap<Storage, Map<string, Session>>();
function session(storage: Storage) {
  if (!sessions.has(storage)) sessions.set(storage, new Map());
  return sessions.get(storage)!;
}
const conflict = '此版本已在其他页面更改。为防误覆，已暂停写入。请先导出本页进度，再刷新。';
export const storageFailure = '浏览器空间不足或禁止存储。请先导出本页存档，以免关闭后丢失。';
export class SaveError extends Error {}

export function readLocalJournal(data: CanonData, id: EditionId) {
  const key = editionStorageKey(id);
  try {
    if (needsSaveCodec(key)) return {journal: createJournal(data, id), storageNotice: '存档工具未载入，原档已保留。请刷新后重试。'};
    const raw = localStorage.getItem(key);
    const entry: Session = {raw};
    session(localStorage).set(key, entry);
    if (raw === null) return {journal: createJournal(data, id), storageNotice: ''};
    try {
      const {journal, changes} = restoreJournal(raw, data);
      if ((journal.editionId ?? 'original80') !== id) throw Error();
      if (changes.length) entry.protect = 'before-migration';
      return {journal, storageNotice: changes.length ? changes.join('。') + '。原始存档可在推演设置中导出。' : ''};
    } catch {
      entry.protect = 'unreadable-backup';
      return {journal: createJournal(data, id), storageNotice: '原档未通过校验，暂用新世界。原始存档可在推演设置中导出。'};
    }
  } catch {
    return {journal: createJournal(data, id), storageNotice: storageFailure};
  }
}

function put(key: string, json: string) {
  const encoded = encodeBrowserSave(json);
  try { localStorage.setItem(key, encoded); return encoded; }
  catch (error) {
    if (encoded !== json) throw error;
    const smaller = encodeBrowserSave(json, true);
    localStorage.setItem(key, smaller);
    return smaller;
  }
}

/** Never discard an earlier recovery copy just to make room for another. */
function protectOriginal(key: string, entry: Session) {
  if (!entry.protect || entry.raw === null) return;
  const base = key + '.' + entry.protect;
  let backup = base;
  for (let index = 2; localStorage.getItem(backup) !== null; index++) backup = base + '.' + index;
  if (entry.protect === 'unreadable-backup') localStorage.setItem(backup, entry.raw);
  else put(backup, decodeBrowserSave(entry.raw));
  delete entry.protect;
}

/** The browser replaces each individual key atomically. Manual import writes
 * its undo copy first, and restores the previous undo slot if replacement fails.
 * An old open tab must not silently overwrite another tab's newer world. */
export function writeLocalJournal(journal: Journal, replacing?: Journal) {
  const id = journal.editionId ?? 'original80', key = editionStorageKey(id);
  const storage = localStorage, seen = session(storage);
  const entry = seen.get(key) ?? {raw: null};
  if (storage.getItem(key) !== entry.raw) throw new SaveError(conflict);
  protectOriginal(key, entry);
  const undoKey = key + '.before-import';
  const previous = replacing ? storage.getItem(undoKey) : null;
  if (replacing) {
    if ((replacing.editionId ?? 'original80') !== id) throw new SaveError('导入的文学版本不同。');
    put(undoKey, JSON.stringify(replacing));
  }
  try {
    entry.raw = put(key, JSON.stringify(journal));
    seen.set(key, entry);
  } catch (error) {
    if (replacing) {
      if (previous === null) storage.removeItem(undoKey);
      else storage.setItem(undoKey, previous);
    }
    throw error;
  }
  try { storage.setItem(EDITION_KEY, id); }
  catch { return '本版存档已保存。下次进入时，请手动选择此版本。'; }
  return '';
}

export type RecoveryCopy = {key: string; label: string; undo: boolean};
export function recoveryCopies(id: EditionId): RecoveryCopy[] {
  try {
    const key = editionStorageKey(id);
    const names = new Set(['before-import', 'before-migration', 'unreadable-backup']);
    for (let i = 0; i < localStorage.length; i++) {
      const name = localStorage.key(i);
      if (name?.startsWith(key + '.')) {
        const suffix = name.slice(key.length + 1);
        if (/^(before-migration|unreadable-backup)\.\d+$/.test(suffix)) names.add(suffix);
      }
    }
    const copies: RecoveryCopy[] = [];
    for (const name of names) {
      const fullKey = key + '.' + name;
      if (localStorage.getItem(fullKey) === null) continue;
      const undo = name === 'before-import', [type, number] = name.split('.');
      const title = undo ? '上次替换前的存档' : type === 'before-migration' ? '迁移前原档' : '未通过校验的原档';
      copies.push({key: fullKey, label: number ? title + ' ' + number : title, undo});
    }
    if (session(localStorage).get(key)?.protect) copies.push({key, label: '尚未替换的原档', undo: false});
    return copies;
  } catch { return []; }
}
export function recoveryJson(id: EditionId, key: string) {
  const copy = recoveryCopies(id).find(c => c.key === key);
  if (!copy) throw new SaveError('备份已变化，请重新选择。');
  const raw = localStorage.getItem(key);
  if (raw === null) throw new SaveError('未找到这份备份。');
  try { return decodeBrowserSave(raw); } catch { return raw; }
}
