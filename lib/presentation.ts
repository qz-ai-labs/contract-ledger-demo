import type { FutureChange, LedgerRow, NoticePeriod, Renewal, ReviewRecord, TermField, Terms } from './types.ts';

export const fictionalParty = (party: string) => `${party}（架空）`;

export const excludedAmendmentNote = 'この覚書は台帳のどの契約にも反映しません（原本の確認を続けてください）';

export function reviewKey({ number, item, documents, value, note }: ReviewRecord): string {
  return JSON.stringify([number, item, documents, value, note]);
}

export function reviewSummary(reviews: readonly ReviewRecord[]): string {
  const contracts = new Set(reviews.filter(review => !review.excluded).map(review => review.number)).size;
  const excluded = reviews.filter(review => review.excluded).length;
  const summary = contracts ? `${contracts}件の契約で、${reviews.length - excluded}つの確認が済みました。` : '';
  const excludedSummary = excluded ? `台帳の対象外と確かめた覚書は${excluded}通です。` : '';
  return summary + excludedSummary;
}

export function documentNames(ids: string, titles: ReadonlyMap<string, string>): string {
  return ids.split('、').map(id => titles.get(id) ?? id).join('、');
}

export function endingSoon(row: LedgerRow): string | null {
  if (row.endsIn < 0 || row.endsIn > 30) return null;
  return `${row.terms.endDate.value} に終了（あと${row.endsIn}日）`;
}

export function futureNotice(change: FutureChange) {
  return change.conflicts.length ? '保留' : change.previewDeadline ?? '通知不要';
}

export function futureReview(change: FutureChange): string {
  if (change.conflicts.length) return `要確認：覚書で異なる条件（${change.conflicts.map(field => fieldLabels[field]).join('、')}）`;
  const reasons = [change.holiday, change.beforeEffective ? '適用開始前に期限が来る' : null].filter(Boolean);
  return reasons.length ? `要確認：${reasons.join('、')}` : '';
}

export const fieldLabels: Record<TermField, string> = {
  startDate: '契約開始日', endDate: '契約終了日', renewal: '自動更新',
  notice: '予告期間', method: '通知方法',
};

export const noticeText = (notice: NoticePeriod | null) =>
  notice ? `${notice.amount}${notice.unit === 'months' ? 'か月' : '日'}前まで` : '不要';

export const renewalText = (renewal: Renewal | null) => {
  if (!renewal) return 'なし';
  const duration = renewal.months % 12 === 0 ? `${renewal.months / 12}年` : `${renewal.months}か月`;
  return `あり・${duration}`;
};

export function termText(terms: Partial<Terms>, field: TermField): string {
  switch (field) {
    case 'renewal': return terms.renewal ? renewalText(terms.renewal.value) : '変更なし';
    case 'notice': return terms.notice ? noticeText(terms.notice.value) : '変更なし';
    case 'method': return terms.method ? (terms.method.value ?? '不要') : '変更なし';
    default: return terms[field]?.value ?? '変更なし';
  }
}
