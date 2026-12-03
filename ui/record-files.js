import { byId } from './dom.js';
import { download } from './download.js';
import { reportFailure } from './notice.js';
import { restore, serialize } from '../domain/record.js';

export function attachRecordFiles(current, replace) {
  byId('save').onclick = () => download('crux-match.json', serialize(current()), 'application/json');
  const input = byId('load');
  input.onchange = () => reportFailure(async () => {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    if (file.size > 32000) throw new Error('记录文件太大。');
    replace(restore(await file.text()));
  });
}
