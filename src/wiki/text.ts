/** Text helpers that turn a Wikipedia intro into short, card-sized copy. */

const ABBR = new Set(['av', 'apr', 'J.-C', 'St', 'Ste', 'M', 'Mme', 'Mlle', 'Dr', 'cf', 'env', 'vol', 'no', 'etc', 'Jr', 'Sr', 'p', 'pp', 'éd', 'dir', 'ca', 'c', 'Mgr']);

export function stripParentheses(s: string): string {
  let prev = '';
  while (prev !== s) {
    prev = s;
    s = s.replace(/\s*\([^()]*\)/g, '').replace(/\s*\[[^[\]]*\]/g, '');
  }
  return s.replace(/\s+/g, ' ').replace(/\s+([,.;:])/g, '$1').trim();
}

export function sentences(s: string): string[] {
  const out: string[] = [];
  let start = 0;
  const rx = /[.!?…]\s+(?=[A-ZÀ-ÖØ-Ý«"0-9])/g;
  let m: RegExpExecArray | null;
  while ((m = rx.exec(s))) {
    const before = s.slice(start, m.index);
    const word = before.split(' ').pop() ?? '';
    const tail = word.replace(/\.$/, '').split('.').pop() ?? '';
    if (ABBR.has(word) || ABBR.has(tail) || tail.length <= 1 || word.endsWith('J.-C')) continue;
    out.push(s.slice(start, m.index + 1).trim());
    start = m.index + m[0].length;
  }
  const rest = s.slice(start).trim();
  if (rest) out.push(rest);
  return out;
}

/** First sentence (two if the first is very short), parentheses removed, capped for a card. */
export function cardBlurb(extract: string, max = 200): string {
  const para = (extract.split('\n')[0] ?? '').trim();
  const ss = sentences(stripParentheses(para));
  let d = ss[0] ?? '';
  if (d.length < 70 && ss[1]) d += ' ' + ss[1];
  if (d.length > max) d = d.slice(0, max - 2).replace(/\s+\S*$/, '').replace(/[,;:]$/, '') + '…';
  return d;
}

const SENSITIVE = /pornograph|érotique|tueur en série|massacre|génocide|attentat|terroris|pédocriminel|nazi|assassinat|meurtre|suicide|viol\b/i;
export const isSensitive = (title: string, label: string, extract: string) => SENSITIVE.test(title) || SENSITIVE.test(label) || SENSITIVE.test(extract.slice(0, 200));

export const normalize = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
