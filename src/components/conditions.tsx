import { basisDate, deadlineReviewReason, holidayYears, noticeDeadline } from '../../lib/dates.ts';
import { endingSoon, fictionalParty, fieldLabels, futureNotice, futureReview, termText } from '../../lib/presentation.ts';
import { termFields } from '../../lib/types.ts';
import type { Ledger, LedgerRow, ReviewIssue } from '../../lib/types.ts';
import { EvidenceQuote } from './evidence.tsx';
import { RecordTable } from './record-table.tsx';

export function issueReason(issue: ReviewIssue): string {
  switch (issue.kind) {
    case 'link': return issue.amendment.targetNumber ? '契約番号と相手先で対象を確定できません。' : '覚書に契約番号がありません。相手先と題名から候補を確認してください。';
    case 'effective': return '覚書に適用開始日がありません。いつから適用するかを確かめてください。';
    case 'conflict': return `適用開始日が同じ覚書で「${fieldLabels[issue.field]}」が異なります。`;
    case 'holiday': return `通知期限 ${issue.calculated} は要確認（${issue.holiday}）。`;
  }
}

function BeforeAfter({ row }: { row: LedgerRow }) {
  const before = row.contract.terms;
  const beforeDeadline = noticeDeadline(before.endDate.value, before.notice.value);
  const deadlineReason = row.deadline && deadlineReviewReason(row.deadline);
  return (
    <div className="ledger-comparison">
      <RecordTable label={row.contract.number.value + ' の変更前後'} columns={['項目', '原契約', '覚書を反映した今の条件']} titleColumn={0}
        rows={[
          ...termFields.map(field => ({
            key: field,
            cells: [fieldLabels[field], termText(before, field),
              <><strong>{termText(row.terms, field)}</strong><small>根拠　{row.terms[field].clause.documentId === row.contract.id ? '原契約' : '覚書'} {row.terms[field].clause.section}</small></>],
          })),
          {
            key: 'deadline',
            cells: ['解約の通知期限', beforeDeadline ?? '不要', <>
              <strong>{row.deadline ?? '不要'}</strong>
              {row.issues.length > 0 && <small>要確認（まだ確定していません）</small>}
              {deadlineReason && <small className="ledger-date-mark">{deadlineReason}</small>}
              <small>根拠　{row.deadline !== row.calculatedDeadline ? '担当者が早めの通知日を指定' : '契約終了日と予告期間'}</small>
            </>],
          },
        ]} />
      {row.nextEnd && <p>自動更新した場合の次の終了日 <strong>{row.nextEnd}</strong></p>}
      {row.applied.map(amendment => <p key={amendment.id}>反映した覚書　{amendment.title.value}</p>)}
      {row.future.map(change => <p key={change.effectiveFrom}>
        {change.amendments.map(amendment => amendment.title.value).join('、')}は {change.effectiveFrom} から適用予定。
        覚書を適用すると {futureNotice(change)}、今の条件では {row.deadline ?? '通知不要'}。
        {futureReview(change) && <strong className="ledger-date-mark">{futureReview(change)}</strong>}
      </p>)}
      <details className="ledger-expand">
        <summary>項目ごとの根拠の条文を見る</summary>
        <div>{termFields.map(field => <EvidenceQuote key={field} clause={row.terms[field].clause} label={fieldLabels[field]} />)}</div>
      </details>
    </div>
  );
}

export function Conditions({ ledger }: { ledger: Ledger }) {
  return (
    <>
      <p>今日（2026年12月7日）までに適用が始まった覚書を反映します。祝日の確認は {holidayYears[0]}年・{holidayYears[1]}年の期限が対象です。</p>
      {ledger.unassigned.map(issue => <p key={issue.amendment.id} className="ledger-attention">要確認　{issue.amendment.title.value}　{issueReason(issue)}</p>)}
      {ledger.rows.map(row => (
        <details className="ledger-expand" key={row.contract.id} open={row.applied.length ? true : undefined}>
          <summary>{row.contract.number.value}　{fictionalParty(row.contract.party.value)} <small>{row.issues.length ? '要確認' : row.applied.length ? '覚書を反映' : '原契約の条件'}</small>{endingSoon(row) && <strong className="ledger-date-mark">終了が近い　{endingSoon(row)}</strong>}</summary>
          <div>
            {row.issues.length > 0 && <ul className="ledger-attention">{row.issues.map(issue => <li key={'key' in issue ? issue.key : issue.amendment.id}>{issueReason(issue)}</li>)}</ul>}
            {!row.terms.renewal.value && <p>自動更新なし。この契約は {row.terms.endDate.value} に満了{row.terms.endDate.value < basisDate ? 'しました' : 'します'}。</p>}
            <BeforeAfter row={row} />
          </div>
        </details>
      ))}
    </>
  );
}
