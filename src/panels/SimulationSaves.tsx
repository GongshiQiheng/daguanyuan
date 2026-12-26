import {Download, RotateCcw} from 'lucide-react';
import {useRef, useState} from 'react';
import {previewJournal, type ImportPreview} from '../simulation/importJournal';
import {recoveryCopies, recoveryJson} from '../simulation/journalStorage';
import {downloadJournal, exportJournal, useSimulation} from '../simulation/store';
import {editionFor} from '../data/editions';

export default function SimulationSaves() {
  const {editionId, phase, automatic} = useSimulation();
  const [preview, show] = useState<ImportPreview | null>(null);
  const [message, report] = useState('');
  const [reading, setReading] = useState(false);
  const request = useRef(0);
  const disabled = reading || phase !== 'ready' || automatic;
  const begin = async (input: File | string) => {
    const pending = ++request.current;
    report(''); show(null); setReading(true);
    try {
      const result = await previewJournal(input);
      if (pending === request.current) show(result);
    } catch (error) {
      if (pending === request.current) report((error as Error).message);
    } finally {
      if (pending === request.current) setReading(false);
    }
  };
  const confirm = () => {
    if (!preview || disabled) return;
    try { preview.confirm(); report('已恢复存档。可在这里换回替换前的进度。'); }
    catch (error) { report((error as Error).message); }
    show(null);
  };
  return <section className="sim-save-files" aria-label="本机存档">
    <h3>{editionFor(editionId).shortTitle} · 本机存档</h3>
    <p className="sim-note">JSON 包含本版所有世界线、对话与已保存的私人前情。请自行保管，只导入可信的文件。</p>
    <button type="button" className="sim-export" onClick={exportJournal}><Download size={15}/>导出存档</button>
    <label>从文件恢复进度
      <input type="file" accept=".json,application/json" disabled={disabled} onChange={event => {
        const file = event.target.files?.[0];
        if (file) void begin(file);
        event.target.value = '';
      }}/>
    </label>
    {automatic && <p className="sim-note">请先停止自动续演。</p>}
    {recoveryCopies(editionId).map(copy => <div key={copy.key}>
      <button type="button" className="sim-export" onClick={() => {
        try { downloadJournal(recoveryJson(editionId, copy.key), '大观园-' + editionId + '-' + copy.label + '.json'); }
        catch { report('读取备份失败。浏览器中的原档未更改。'); }
      }}><Download size={15}/>导出{copy.label}</button>
      {copy.undo && <button type="button" className="sim-export" disabled={disabled} onClick={() => void begin(copy.key)}><RotateCcw size={15}/>换回替换前的进度</button>}
    </div>)}
    {reading && <p role="status">正在本机核验存档…</p>}
    {preview && <div className="sim-save-confirm">
      <strong>替换《{preview.edition}》的进度？</strong>
      <p>当前 {preview.before}</p>
      <p>将恢复 {preview.after}</p>
      {preview.changes.map(text => <p key={text}>{text}。</p>)}
      {preview.privateSource && <p>含私人前情。在线续演时会发送摘要和原文末段。</p>}
      <p>仅在本机操作。当前进度将替换上一份撤销备份。其他文学版本不受影响。</p>
      <div className="sim-file-actions">
        <button type="button" onClick={() => show(null)}>取消</button>
        <button type="button" disabled={disabled} onClick={confirm}>备份当前进度并替换</button>
      </div>
    </div>}
    {message && <p role="status">{message}</p>}
  </section>;
}
