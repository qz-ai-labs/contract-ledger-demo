import { daysUntil, deadlineReviewReason, isCalendarDate, nextEndDate, noticeDeadline } from './dates.ts';
import { fieldLabels, termText } from './presentation.ts';
import { termFields } from './types.ts';
import type { Amendment, Contract, Decisions, FutureChange, Ledger, LedgerRow, ReviewIssue, ReviewRecord, TermField, Terms } from './types.ts';

const normalize = (value: string) => value.normalize('NFKC').replace(/\s+/gu, '').toUpperCase();
const valuesMatch = (left: string, right: string) => normalize(left) === normalize(right);
export const initialDecisions: Decisions = { links: {}, effectiveDates: {}, conflicts: {}, holidayDeadlines: {} };

export function matchAmendment(amendment: Amendment, contracts: readonly Contract[]) {
  const number = amendment.targetNumber?.value;
  if (number) {
    const matches = contracts.filter(contract => valuesMatch(contract.number.value, number));
    const target = matches.length === 1 && valuesMatch(matches[0].party.value, amendment.party.value) ? matches[0] : null;
    return { target, candidates: target ? [] : matches };
  }
  const candidates = contracts.filter(contract =>
    valuesMatch(contract.party.value, amendment.party.value) && valuesMatch(contract.title.value, amendment.targetTitle.value),
  );
  return { target: null, candidates };
}

type Conflict = Extract<ReviewIssue, { kind: 'conflict' }>;
type Link = Extract<ReviewIssue, { kind: 'link' }>;

function choicesFor(amendments: readonly Amendment[], field: TermField) {
  return amendments.filter(amendment => amendment.changes[field]).sort((a, b) => a.id.localeCompare(b.id));
}

function agree(choices: readonly Amendment[], field: TermField): boolean {
  return new Set(choices.map(amendment =>
    amendment.changes[field]?.value === null ? null : termText(amendment.changes, field),
  )).size <= 1;
}

function futureChanges(
  terms: Terms, dates: Map<string, Amendment[]>, uncertain: readonly TermField[], currentDeadline: string | null,
): FutureChange[] {
  const preview = { ...terms };
  const unresolved = new Set(uncertain);
  return [...dates].sort(([a], [b]) => a.localeCompare(b)).map(([effectiveFrom, amendments]) => {
    for (const field of termFields) {
      const choices = choicesFor(amendments, field);
      if (!choices.length) continue;
      if (agree(choices, field)) {
        Object.assign(preview, { [field]: choices[0].changes[field] });
        unresolved.delete(field);
      } else {
        unresolved.add(field);
      }
    }
    const conflicts = termFields.filter(field => unresolved.has(field));
    const sameDeadlineTerms = preview.endDate.value === terms.endDate.value
      && termText(preview, 'notice') === termText(terms, 'notice');
    const previewDeadline = conflicts.length ? null
      : sameDeadlineTerms ? currentDeadline : noticeDeadline(preview.endDate.value, preview.notice.value);
    return {
      amendments: [...amendments].sort((a, b) => a.id.localeCompare(b.id)), effectiveFrom, previewDeadline, conflicts,
      holiday: previewDeadline ? deadlineReviewReason(previewDeadline) : null,
      beforeEffective: Boolean(previewDeadline && previewDeadline < effectiveFrom),
    };
  });
}

function buildRow(
  contract: Contract, amendments: readonly Amendment[], links: readonly Link[],
  asOf: string, decisions: Decisions, reviews: ReviewRecord[],
): LedgerRow {
  const issues: ReviewIssue[] = [...links];
  const active = new Map<string, Amendment[]>();
  const future = new Map<string, Amendment[]>();
  const number = contract.number.value;
  for (const amendment of amendments) {
    const input = decisions.effectiveDates[amendment.id];
    const effectiveFrom = amendment.effectiveFrom?.value ?? input;
    if (!amendment.effectiveFrom && (input === null || (input && isCalendarDate(input)))) {
      reviews.push({
        number, item: '適用開始日', documents: amendment.id,
        value: input ?? '今の条件を使う', note: input ? '担当者が入力した日付' : '担当者が覚書の適用を保留',
      });
    }
    if (effectiveFrom === null) continue;
    if (!effectiveFrom || !isCalendarDate(effectiveFrom)) {
      issues.push({ kind: 'effective', amendment });
      continue;
    }
    const dates = effectiveFrom > asOf ? future : active;
    const group = dates.get(effectiveFrom) ?? [];
    group.push(amendment);
    dates.set(effectiveFrom, group);
  }

  const terms = { ...contract.terms };
  const applied = new Set<Amendment>();
  const conflicts: Conflict[] = [];
  const activeDates = [...active.keys()].sort((a, b) => b.localeCompare(a));
  // 項目ごとに最新の適用日を探す。後の覚書が上書きした項目に過去の競合は残さない。
  for (const field of termFields) {
    for (const date of activeDates) {
      const choices = choicesFor(active.get(date)!, field);
      if (!choices.length) continue;
      const key = `${contract.id}/${field}/${date}`;
      const agreed = agree(choices, field);
      const chosen = agreed ? choices[0] : choices.find(amendment => decisions.conflicts[key] === amendment.id);
      if (chosen) {
        Object.assign(terms, { [field]: chosen.changes[field] });
        applied.add(chosen);
        if (!agreed) reviews.push({
          number, item: fieldLabels[field], documents: chosen.id,
          value: termText(chosen.changes, field), note: `担当者が ${date} 適用の覚書から選択`,
        });
      } else {
        conflicts.push({ kind: 'conflict', key, field, choices });
      }
      break;
    }
  }
  issues.push(...conflicts);

  const calculatedDeadline = noticeDeadline(terms.endDate.value, terms.notice.value);
  let deadline = calculatedDeadline;
  const holiday = calculatedDeadline && deadlineReviewReason(calculatedDeadline);
  // 先に覚書の対象・日付・競合を確かめ、期限が定まったときだけ休日の確認を出す。
  if (calculatedDeadline && holiday && !issues.length) {
    const { endDate, notice } = terms;
    const key = [contract.id, calculatedDeadline, endDate.clause.documentId, notice.clause.documentId].join('/');
    const selected = decisions.holidayDeadlines[key];
    if (selected === calculatedDeadline || (selected && isCalendarDate(selected) && selected < calculatedDeadline && !deadlineReviewReason(selected))) {
      deadline = selected;
      reviews.push({
        number, item: '解約の通知期限', documents: [...new Set([endDate.clause.documentId, notice.clause.documentId])].join('、'),
        value: selected, note: selected === calculatedDeadline ? `計算どおりの日付を確認（${holiday}）`
          : `計算した ${calculatedDeadline} より早い日を指定（${holiday}）`,
      });
    } else {
      issues.push({ kind: 'holiday', key, calculated: calculatedDeadline, holiday });
    }
  }

  return {
    contract, terms, deadline, calculatedDeadline, issues, applied: [...applied],
    nextEnd: nextEndDate(terms.endDate.value, terms.renewal.value),
    endsIn: daysUntil(asOf, terms.endDate.value),
    future: futureChanges(terms, future, conflicts.map(issue => issue.field), deadline),
  };
}

export function assembleLedger(
  contracts: readonly Contract[],
  amendments: readonly Amendment[],
  asOf: string,
  decisions: Decisions = initialDecisions,
): Ledger {
  const byContract = new Map<string, Amendment[]>();
  const pending: Link[] = [];
  const reviews: ReviewRecord[] = [];
  for (const amendment of amendments) {
    const { target, candidates } = matchAmendment(amendment, contracts);
    const choice = decisions.links[amendment.id];
    const chosen = target ?? candidates.find(candidate => candidate.id === choice);
    if (chosen) {
      const linked = byContract.get(chosen.id) ?? [];
      linked.push(amendment);
      byContract.set(chosen.id, linked);
      if (!target) reviews.push({
        number: chosen.number.value, item: '覚書の対象', documents: amendment.id,
        value: chosen.title.value, note: '担当者がこの契約の変更として扱うと確認',
      });
    } else if (choice === null) {
      reviews.push({
        number: candidates.map(candidate => candidate.number.value).join('、') || '対象なし',
        excluded: true,
        item: '覚書の対象', documents: amendment.id,
        value: 'どの候補にも当たらない', note: '担当者が台帳の対象外と確認',
      });
    } else {
      pending.push({ kind: 'link', amendment, candidates });
    }
  }
  return {
    rows: contracts.map(contract => buildRow(
      contract,
      byContract.get(contract.id) ?? [],
      pending.filter(issue => issue.candidates.includes(contract)),
      asOf,
      decisions,
      reviews,
    )),
    unassigned: pending.filter(issue => issue.candidates.length === 0),
    reviews,
  };
}

export function byDeadline(rows: readonly LedgerRow[]): LedgerRow[] {
  return [...rows].sort((a, b) =>
    (a.deadline ?? '9999-12-31').localeCompare(b.deadline ?? '9999-12-31')
      || a.terms.endDate.value.localeCompare(b.terms.endDate.value)
      || a.contract.number.value.localeCompare(b.contract.number.value),
  );
}

export function confirmedRows(ledger: Ledger): LedgerRow[] {
  return ledger.unassigned.length ? [] : byDeadline(ledger.rows.filter(row => row.issues.length === 0));
}
