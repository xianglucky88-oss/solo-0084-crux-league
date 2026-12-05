import { byId } from './dom.js';
import { download } from './download.js';
import { reportFailure } from './notice.js';
import { restore, serialize } from '../domain/record.js';
import { viewRecordFormat, restoreView } from '../domain/view-record.js';

// session() 返回当前模式的保存/恢复能力，保证下载与加载跟随当前比赛模式。
export function attachRecordFiles(session) {
  byId('save').onclick = () => {
    const current = session();
    download(current.filename, current.save(), 'application/json');
  };
  const input = byId('load');
  input.onchange = () => reportFailure(async () => {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    if (file.size > 64000) throw new Error('记录文件太大。');
    const text = await file.text();
    let head;
    try { head = JSON.parse(text); } catch { throw new Error('记录文件不是有效的 JSON。'); }
    if (head?.format === viewRecordFormat) session().restore(text);
    else session().restoreClassic(restore(text));
  });
}
