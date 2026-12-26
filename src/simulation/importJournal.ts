import {editionFor} from '../data/editions';
import {useGarden} from '../state/store';
import {useSimulation} from './store';
import {currentWorld, restoreJournal} from './world';
import {MAX_JOURNAL_BYTES, prepareSaveCodec} from './journalEncoding';
import {recoveryJson, SaveError, writeLocalJournal} from './journalStorage';
import {readable, requiredChapter} from './readingLimit';
import type {Journal} from './types';

function description(journal: Journal, limit: number | null) {
  const world = currentWorld(journal);
  const title = journal.active === 'main' ? '主故事' : 'IF 分支';
  const progress = readable(world, limit) ? '第 ' + requiredChapter(world) + ' 回 · 第 ' + world.tick + ' 步' : '超出阅读进度，内容将隐藏';
  return title + ' · ' + progress + ' · ' + journal.archives.length + ' 条历史线';
}

export interface ImportPreview {
  edition: string;
  before: string;
  after: string;
  changes: string[];
  privateSource: boolean;
  confirm: () => void;
}

/** Only non-narrative metadata leaves the preview. Loading a JSON file does
 * not contact a server, switch editions, open private scenes or save anything. */
export async function previewJournal(input: File | string): Promise<ImportPreview> {
  const {journal: current, editionId} = useSimulation.getState();
  const {data, spoilerLimit} = useGarden.getState();
  if (!current || !data) throw new SaveError('请稍候，园中资料正在载入。');
  const check = () => {
    const state = useSimulation.getState(), garden = useGarden.getState();
    if (state.phase !== 'ready' || state.preview || state.automatic) throw new SaveError('请先停止自动续演，等当前操作完成。');
    if (state.journal !== current || editionId !== state.editionId || garden.data !== data || garden.spoilerLimit !== spoilerLimit)
      throw new SaveError('进度已变化，请重新选择存档。');
  };
  check();
  let loaded: ReturnType<typeof restoreJournal>;
  try {
    let raw: string;
    if (typeof input === 'string') {
      await prepareSaveCodec();
      raw = recoveryJson(editionId, input);
    }
    else {
      if (!/\.json$/i.test(input.name) || !input.size || input.size > MAX_JOURNAL_BYTES) throw new SaveError('请选择不超过 64 MB 的 JSON 存档。');
      raw = new TextDecoder('utf-8', {fatal:true}).decode(await input.arrayBuffer());
      if (!raw.trimStart().startsWith('{')) throw new SaveError('请选择导出的 JSON 存档。');
    }
    loaded = restoreJournal(raw, data);
  } catch (error) {
    if (error instanceof SaveError) throw error;
    throw new SaveError('存档的格式、世界线、时点或道路位置未通过校验。当前进度未更改。');
  }
  check();
  const {journal, changes} = loaded;
  const edition = journal.editionId ?? 'original80', editionTitle = editionFor(edition, data.editionCatalog).title;
  if (edition !== editionId) throw new SaveError('这是《' + editionTitle + '》的存档，请先切换文学版本。');
  const privateSource = [journal.main, journal.if, ...journal.archives.map(a => a.branch)]
    .some(b => b?.snapshots.some(s => s.worldState.continuation?.source.imported));
  return {
    edition: editionTitle, before: description(current, spoilerLimit), after: description(journal, spoilerLimit), privateSource, changes,
    confirm() {
      check();
      let storageNotice: string;
      try { storageNotice = writeLocalJournal(journal, current); }
      catch (error) {
        if (error instanceof SaveError) throw error;
        throw new SaveError('未能保存替换前的备份或新存档。原进度未更改，请检查浏览器存储空间。');
      }
      const world = currentWorld(journal);
      const focused = Object.values(world.agents).find(a => a.alive)?.id ?? null;
      useSimulation.setState(state => ({
        journal, editionJournals: {...state.editionJournals, [editionId]: journal},
        unsavedEditions:state.unsavedEditions.filter(id=>id!==editionId),
        preview: null, storageNotice, error: '', automatic: false, ifComposerOpen: false,
        comicCue: null, conversationDrafts: {}, focused, inspectionTarget: null,
        sceneRevision: state.sceneRevision + 1, focusRevision: state.focusRevision + 1,
        recordView: 'events', backgroundNotice: '',
      }));
    },
  };
}
