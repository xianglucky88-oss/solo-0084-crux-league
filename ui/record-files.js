import { byId } from './dom.js';
import { download } from './download.js';
import { reportFailure } from './notice.js';
import { restoreAny, serialize } from '../domain/record.js';
import { serializePractice } from '../domain/practice-record.js';

// getCurrent() 返回 { kind: 'match', match } 或 { kind: 'practice', session }。
export function attachRecordFiles(getCurrent, replace) {
  byId('save').onclick = () => {
    const current = getCurrent();
    if (current.kind === 'practice') {
      download('crux-practice.json', serializePractice(current.session), 'application/json');
    } else {
      download('crux-match.json', serialize(current.match), 'application/json');
    }
  };
  const input = byId('load');
  input.onchange = () => reportFailure(async () => {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    if (file.size > 32000) throw new Error('记录文件太大。');
    replace(restoreAny(await file.text()));
  });
}
