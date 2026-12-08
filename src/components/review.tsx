import { useState } from 'react';
import type { FormEvent, RefObject } from 'react';
import { basisDate, deadlineReviewReason, isCalendarDate, noticeDeadline } from '../../lib/dates.ts';
import { documentNames, excludedAmendmentNote, fictionalParty, noticeText, reviewKey, reviewSummary, termText } from '../../lib/presentation.ts';
import type { Clause, Decisions, Ledger, LedgerRow, ReviewIssue, ReviewRecord } from '../../lib/types.ts';
import { EvidenceQuote, PdfLink } from './evidence.tsx';
import { issueReason } from './conditions.tsx';
import { documentTitles } from '../data/demo.ts';

type DecisionUpdate = (previous: Decisions) => Decisions;

function DateConfirmation({ label, earliest, latest, submitLabel, onConfirm, workingDay = false }: {
  label: string; earliest?: string; latest?: string; submitLabel: string;
  onConfirm: (date: string) => void; workingDay?: boolean;
}) {
  const [value, setValue] = useState('');
  const [error, setError] = useState('');
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!isCalendarDate(value) || (earliest && value < earliest) || (latest && value > latest)) {
      setError('指定された範囲の日付を入力してください。');
      return;
    }
    if (workingDay && deadlineReviewReason(value)) {
      setError('土日・祝日・年末年始を避け、祝日を確認できる年の日付を指定してください。');
      return;
    }
    onConfirm(value);
  }

  return (
    <form className="ledger-date-form" onSubmit={submit}>
      <label>{label}<input type="date" min={earliest} max={latest} required value={value} onChange={event => {
        setValue(event.target.value);
        setError('');
      }} /></label>
      {error && <p role="alert">{error}</p>}
      <button type="submit" className="button">{submitLabel}</button>
    </form>
  );
}

function LinkReview({ issue, decide }: { issue: Extract<ReviewIssue, { kind: 'link' }>; decide: (update: DecisionUpdate) => void }) {
  const { amendment, candidates } = issue;
  return (
    <div className="ledger-two-panes">
      <div>
        <EvidenceQuote clause={amendment.targetTitle.clause} label={amendment.title.value} />
        {candidates.map(candidate => <EvidenceQuote key={candidate.id} clause={candidate.number.clause} label={`${fictionalParty(candidate.party.value)}・${candidate.title.value}`} />)}
      </div>
      <div data-ledger-decision="">
        {candidates.map(candidate => (
          <button className="button" type="button" key={candidate.id} onClick={() =>
            decide(previous => ({ ...previous, links: { ...previous.links, [amendment.id]: candidate.id } }))
          }>この覚書を {candidate.number.value}（{candidate.title.value}）の変更として扱う</button>
        ))}
        <button className="button" type="button" onClick={() => decide(previous => ({
          ...previous, links: { ...previous.links, [amendment.id]: null },
        }))}>{candidates.length ? 'どの候補にも当たらない' : '対象が台帳にないと確認'}</button>
      </div>
    </div>
  );
}

function ReviewFields({ row, issue, decide }: {
  row: LedgerRow; issue: Exclude<ReviewIssue, { kind: 'link' }>; decide: (update: DecisionUpdate) => void;
}) {
  switch (issue.kind) {
    case 'effective': {
      const { amendment } = issue;
      const candidates = { ...row.terms, ...amendment.changes };
      const previous = noticeDeadline(row.terms.endDate.value, row.terms.notice.value);
      const next = noticeDeadline(candidates.endDate.value, candidates.notice.value);
      function saveEffective(date: string | null) {
        decide(current => ({ ...current, effectiveDates: { ...current.effectiveDates, [amendment.id]: date } }));
      }
      return (
        <div className="ledger-two-panes">
          <div>
            <EvidenceQuote clause={row.terms.notice.clause} label="今の予告期間の根拠" />
            {Object.entries(amendment.changes).map(([field, evidence]) => <EvidenceQuote key={field} clause={evidence.clause} label="覚書の変更条文" />)}
            <p><PdfLink id={amendment.id}>覚書全文で適用開始日の記載を確かめる</PdfLink></p>
          </div>
          <div data-ledger-decision="">
            <p>通知期限は、覚書を適用すると {next ?? '不要'}、適用しないと {previous ?? '不要'}。</p>
            <p>適用日を別途確認できた場合に日付を入力します。今の条件を使う場合は、覚書の適用を保留します。</p>
            <DateConfirmation key={amendment.id} label="確認した適用開始日" earliest="2026-01-01" latest="2027-12-31" submitLabel="この適用開始日で確認" onConfirm={saveEffective} />
            <button type="button" className="button" onClick={() => saveEffective(null)}>今の条件を使う</button>
          </div>
        </div>
      );
    }
    case 'conflict':
      return (
        <div className="ledger-two-panes">
          <div>{issue.choices.map(amendment => {
            const evidence = amendment.changes[issue.field];
            return evidence && <EvidenceQuote key={amendment.id} clause={evidence.clause} label={amendment.title.value} />;
          })}</div>
          <div data-ledger-decision="">{issue.choices.map(amendment => (
            <button className="button" type="button" key={amendment.id} onClick={() => decide(previous => ({
              ...previous, conflicts: { ...previous.conflicts, [issue.key]: amendment.id },
            }))}>{amendment.title.value}の「{termText(amendment.changes, issue.field)}」を使う</button>
          ))}</div>
        </div>
      );
    case 'holiday': {
      const { key } = issue;
      const sources: Clause[] = [row.terms.endDate.clause, row.terms.notice.clause, row.terms.method.clause];
      function saveDeadline(value: string) {
        decide(previous => ({ ...previous, holidayDeadlines: { ...previous.holidayDeadlines, [key]: value } }));
      }
      return (
        <div className="ledger-two-panes">
          <div>
            {sources.map((clause, index) => <EvidenceQuote key={index} clause={clause} label={['契約期間', '予告期間', '通知方法'][index]} />)}
          </div>
          <div data-ledger-decision="">
            <p>終了日 {row.terms.endDate.value} の {noticeText(row.terms.notice.value)}。原本を確かめ、計算どおりにするか、早めに知らせる日を記録してください。</p>
            <button type="button" className="button" onClick={() => saveDeadline(issue.calculated)}>計算どおりの日付で確認</button>
            {issue.calculated > basisDate && <DateConfirmation key={key} label="早めに知らせる日" earliest={basisDate} latest={issue.calculated} workingDay submitLabel="この通知日を台帳に記録" onConfirm={saveDeadline} />}
          </div>
        </div>
      );
    }
  }
}

export function Review({ ledger, decide, undo, focusRef, lastReview }: {
  ledger: Ledger; decide: (update: DecisionUpdate) => void; undo?: () => void;
  focusRef: RefObject<HTMLParagraphElement | null>; lastReview?: ReviewRecord;
}) {
  const pendingRows = ledger.rows.filter(row => row.issues.length > 0);
  const hasPending = pendingRows.length > 0 || ledger.unassigned.length > 0;
  const shownLinks = new Set<string>();
  return (
    <>
      <p ref={focusRef} tabIndex={-1} role="status" className="ledger-review-status">{reviewSummary(ledger.reviews)} {hasPending ? '次の項目を確かめてください。' : '要確認の項目はすべて確認できました。'}</p>
      {pendingRows.map(row => {
        const issue = row.issues[0];
        if (issue.kind === 'link') {
          if (shownLinks.has(issue.amendment.id)) return null;
          shownLinks.add(issue.amendment.id);
        }
        return (
          <article className="ledger-review-card" key={row.contract.id}>
            <h3>{row.contract.number.value}　{fictionalParty(row.contract.party.value)}</h3>
            <p className="ledger-review-remaining">{row.contract.number.value}：あと{row.issues.length}つ{issue.kind === 'link' || issue.kind === 'effective' ? '（選んだ内容によって、次の確認が出ます）' : ''}</p>
            <p className="ledger-attention">{issueReason(issue)}</p>
            {issue.kind === 'link' ? <LinkReview issue={issue} decide={decide} />
              : <ReviewFields key={issue.kind === 'effective' ? issue.amendment.id : issue.key} row={row} issue={issue} decide={decide} />}
          </article>
        );
      })}
      {ledger.unassigned.map(issue => (
        <article className="ledger-review-card" key={issue.amendment.id}>
          <h3>{issue.amendment.title.value}</h3><p className="ledger-attention">{issueReason(issue)}</p>
          <LinkReview issue={issue} decide={decide} />
        </article>
      ))}
      {ledger.reviews.length > 0 && <section className="ledger-review-history" aria-labelledby="ledger-reviewed">
        <h3 id="ledger-reviewed">確かめたこと</h3>
        <ul>{ledger.reviews.map(review => (
          <li key={reviewKey(review)}>
            <strong>{review.excluded ? documentNames(review.documents, documentTitles) : review.number}</strong>　{review.item}　{review.value}
            <small>{review.excluded ? excludedAmendmentNote : review.note}</small>
          </li>
        ))}</ul>
        {undo && <button className="button" type="button" onClick={undo}>
          直前の確認を取り消す{lastReview && `（${lastReview.excluded ? documentNames(lastReview.documents, documentTitles) : lastReview.number}・${lastReview.item}）`}
        </button>}
      </section>}
    </>
  );
}
