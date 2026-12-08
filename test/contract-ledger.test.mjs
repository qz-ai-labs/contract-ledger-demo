import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile } from 'node:fs/promises';
import { basisDate, deadlineReviewReason, holidayName, holidayYears, moveMonths, nextEndDate, noticeDeadline } from '../lib/dates.ts';
import { assembleLedger, byDeadline, confirmedRows, initialDecisions, matchAmendment } from '../lib/ledger.ts';
import { reviewSummary } from '../lib/presentation.ts';
import { buildWorkbook, noticeOverview, reflectLedger, unreflectedLabel } from '../lib/workbook.ts';
import original from '../src/data/original-ledger.json' with { type: 'json' };
import record from '../src/data/ai-record.json' with { type: 'json' };

const { metadata, contracts, amendments } = record;
const [cleaning, printer, storage, delivery, software] = contracts;
const [cleaningChange, printerChange, softwareChange] = amendments;
const fixtures = new URL('../public/fixtures/', import.meta.url);

test('月末と年をまたぐ端数を丸め、うるう年の日数も使う', () => {
  assert.equal(noticeDeadline('2027-03-31', { amount: 1, unit: 'months' }), '2027-02-28');
  assert.equal(noticeDeadline('2028-03-31', { amount: 1, unit: 'months' }), '2028-02-29');
  assert.equal(noticeDeadline('2027-03-31', { amount: 3, unit: 'months' }), '2026-12-31');
  assert.equal(noticeDeadline('2028-03-01', { amount: 1, unit: 'days' }), '2028-02-29');
  assert.equal(moveMonths('2026-01-31', 1), '2026-02-28');
  assert.throws(() => moveMonths('2027-02-29', 1), RangeError);
  assert.equal(nextEndDate('2027-03-31', { months: 6 }), '2027-09-30');
  assert.equal(nextEndDate('2027-03-31', null), null);
});

test('土日・祝日・振替休日・祝日に挟まれた休日を判定する', () => {
  assert.equal(holidayName('2026-05-06'), '振替休日');
  assert.equal(holidayName('2026-09-22'), '祝日に挟まれた休日');
  assert.equal(holidayName('2027-01-01'), '元日（祝日）');
  assert.equal(holidayName('2027-03-22'), '振替休日');
  assert.match(deadlineReviewReason('2027-01-01'), /^元日（祝日）、年末年始/);
  assert.equal(holidayName('2027-01-31'), '日曜日');
  assert.equal(holidayName('2027-01-30'), '土曜日');
  assert.equal(holidayName('2026-12-31'), null);
  assert.deepEqual(holidayYears, [2026, 2027]);
  assert.equal(deadlineReviewReason('2026-12-28'), null);
  assert.equal(deadlineReviewReason('2026-12-29'), '年末年始で相手先が休みの可能性');
  assert.match(deadlineReviewReason('2027-01-03'), /年末年始で相手先が休みの可能性/);
  assert.equal(deadlineReviewReason('2027-01-04'), null);
  assert.equal(deadlineReviewReason('2028-01-04'), '祝日を確かめていない');
});

test('同じ契約の覚書2通を適用開始日順で項目ごとに反映する', () => {
  const later = {
    ...cleaningChange, id: 'later',
    effectiveFrom: { ...cleaningChange.effectiveFrom, value: basisDate },
    changes: { notice: { value: { amount: 35, unit: 'days' }, clause: softwareChange.changes.notice.clause } },
  };
  const [row] = assembleLedger([cleaning], [later, cleaningChange], basisDate).rows;
  assert.equal(row.terms.endDate.value, '2027-03-31');
  assert.equal(row.terms.endDate.clause.documentId, 'a01');
  assert.deepEqual(row.terms.notice.value, { amount: 35, unit: 'days' });
  assert.equal(row.terms.notice.clause.documentId, 'a03');
  assert.equal(row.terms.method.clause.documentId, 'c01');
  assert.equal(row.deadline, '2027-02-24');
  assert.equal(row.nextEnd, '2027-09-30');
  const [before] = assembleLedger([cleaning], [later, cleaningChange], '2026-12-06').rows;
  assert.equal(before.deadline, '2026-12-31');
  assert.equal(before.future[0].previewDeadline, '2027-02-24');
});

test('同日に競合する変更は人が選択するまで保留する', () => {
  const concurrent = { ...cleaningChange, id: 'other', changes: { notice: softwareChange.changes.notice } };
  const [pending] = assembleLedger([cleaning], [concurrent, cleaningChange], basisDate).rows;
  const issue = pending.issues.find(issue => issue.kind === 'conflict');
  assert.ok(issue);
  const resolved = assembleLedger([cleaning], [cleaningChange, concurrent], basisDate, {
    ...initialDecisions,
    conflicts: { [issue.key]: 'a01' },
  }).rows[0];
  assert.equal(resolved.deadline, '2026-12-31');
  assert.equal(resolved.issues[0].kind, 'holiday');
  assert.equal(resolved.issues[0].holiday, '年末年始で相手先が休みの可能性');
});

test('記載なしの適用日は締結日で代用せず、確認で採用された日から適用する', () => {
  const untouched = assembleLedger([software], [softwareChange], basisDate);
  assert.equal(untouched.rows[0].issues[0].kind, 'effective');
  assert.equal(untouched.rows[0].terms.notice.clause.documentId, 'c05');
  assert.equal(confirmedRows(untouched).length, 0);
  const decisions = { ...initialDecisions, effectiveDates: { a03: '2026-12-01' } };
  const [resolved] = assembleLedger([software], [softwareChange], basisDate, decisions).rows;
  assert.equal(resolved.issues[0].kind, 'holiday');
  assert.equal(resolved.deadline, '2027-01-01');
  assert.equal(resolved.terms.notice.clause.documentId, 'a03');
});

test('契約番号の記載なしは相手先とタイトルの候補に残し、予告期間だけを変える', () => {
  const match = matchAmendment(printerChange, contracts);
  assert.equal(match.target, null);
  assert.deepEqual(match.candidates.map(c => c.id), ['c02']);
  const duplicate = { ...printer, id: 'duplicate', number: { ...printer.number, value: 'C-99' } };
  assert.equal(matchAmendment(printerChange, [printer, duplicate]).candidates.length, 2);
  assert.equal(assembleLedger([printer, duplicate], [printerChange], basisDate).rows.filter(row => row.issues.length).length, 2);
  const decisions = { ...initialDecisions, links: { a02: 'c02' } };
  const [row] = assembleLedger([printer], [printerChange], basisDate, decisions).rows;
  assert.equal(row.terms.notice.clause.documentId, 'a02');
  assert.equal(row.terms.method.clause.documentId, 'c02');
  assert.equal(row.terms.method.value, 'メール');
  assert.equal(row.deadline, '2027-01-31');
  assert.equal(row.issues[0].kind, 'holiday');
  assert.equal(matchAmendment({ ...cleaningChange, targetNumber: { ...cleaningChange.targetNumber, value: 'C-99' } }, contracts).target, null);
});

test('未確定を保持し、選択した休日の扱いだけ適用して通知期限で並べる', () => {
  const initial = assembleLedger(contracts, amendments, basisDate);
  const holiday = initial.rows.find(row => row.contract === delivery).issues[0];
  assert.equal(holiday.kind, 'holiday');
  assert.deepEqual(confirmedRows(initial).map(row => row.contract.id), ['c03']);
  const newYear = initial.rows[0].issues[0];
  assert.equal(newYear.calculated, '2026-12-31');
  assert.equal(initial.rows[2].endsIn, 11);
  const stillPending = assembleLedger(contracts, amendments, basisDate, {
    ...initialDecisions, holidayDeadlines: { [holiday.key]: '2027-03-01' },
  });
  assert.equal(stillPending.rows[3].issues[0].kind, 'holiday');
  const reviewed = assembleLedger(contracts, amendments, basisDate, {
    ...initialDecisions, holidayDeadlines: { [newYear.key]: '2026-12-28', [holiday.key]: '2027-02-26' },
  });
  assert.deepEqual(confirmedRows(reviewed).map(row => row.contract.id), ['c01', 'c04', 'c03']);
  assert.equal(byDeadline(reviewed.rows).at(-1).contract, storage);
  const updated = reflectLedger(original, reviewed);
  assert.equal(updated[0].endDate, '2027-03-31');
  assert.equal(updated[3].deadline, '2027-02-26');
  assert.equal(updated[0].owner, original[0].owner);
  assert.equal(updated[0].note, original[0].note);
  assert.deepEqual(updated[1], original[1]);
  assert.deepEqual(updated[4], original[4]);
});

test('確認前の反映でも台帳の期限と計算した候補を画面用一覧とExcelに残す', () => {
  const ledger = assembleLedger(contracts, amendments, basisDate);
  const reflected = reflectLedger(original, ledger);
  assert.deepEqual(reflected, original);
  const overview = noticeOverview(reflected, ledger);
  assert.deepEqual(overview.map(({ row, pending, candidates, sortDate }) => [
    row.number, row.deadline, pending, candidates, sortDate,
  ]), [
    ['C-01', '2026-11-30', true, ['2026-12-31'], '2026-11-30'],
    ['C-02', '2026-12-28', true, ['2026-12-28', '2027-01-31'], '2026-12-28'],
    ['C-05', '2027-01-16', true, ['2027-01-01', '2027-01-16'], '2027-01-01'],
    ['C-04', '', true, ['2027-02-28'], '2027-02-28'],
    ['C-03', '', false, [], ''],
  ]);
  const xml = new TextDecoder().decode(buildWorkbook(original, ledger)).match(/<worksheet[^>]*>[\s\S]*?<\/worksheet>/g);
  assert.equal(xml.length, 3);
  assert.equal(xml[1].split(unreflectedLabel).length - 1, 4);
  for (const id of ['C-02', 'C-04', 'C-05']) assert.ok(xml[1].includes(id));
  assert.ok(xml[1].includes('2027-02-28'));
  assert.doesNotMatch(xml[0], /要確認|2027-02-28<\/t>/);
});

test('終了日と予告期間が同時に競合するときは個別に選んだ場合の期限も残す', () => {
  const first = { ...cleaningChange, changes: {
    endDate: { ...cleaningChange.changes.endDate, value: '2027-06-30' },
    notice: { ...cleaningChange.changes.notice, value: { amount: 1, unit: 'months' } },
  } };
  const second = { ...first, id: 'another', changes: {
    endDate: { ...first.changes.endDate, value: '2027-08-31' },
    notice: { ...first.changes.notice, value: { amount: 2, unit: 'months' } },
  } };
  const [row] = original;
  const ledger = assembleLedger([cleaning], [first, second], basisDate);
  const [entry] = noticeOverview(reflectLedger([row], ledger), ledger);
  assert.equal(entry.pending, true);
  assert.ok(entry.candidates.includes('2027-04-30'));
  assert.deepEqual(entry.row, row);
});

test('確認した契約数と項目数を分け、確かめ直すと値と一覧の印を戻す', () => {
  const initial = assembleLedger(contracts, amendments, basisDate);
  const choices = { ...initialDecisions, links: { a02: 'c02' }, effectiveDates: { a03: '2026-12-01' } };
  const partial = assembleLedger(contracts, amendments, basisDate, choices);
  assert.equal(reviewSummary(initial.reviews), '');
  assert.equal(reviewSummary(partial.reviews), '2件の契約で、2つの確認が済みました。');
  assert.equal(noticeOverview(reflectLedger(original, partial), partial).filter(item => item.pending).length, 4);
  const holidayDeadlines = Object.fromEntries(partial.rows.flatMap(row =>
    row.issues.filter(issue => issue.kind === 'holiday').map(issue => [issue.key, issue.calculated])));
  const reviewed = assembleLedger(contracts, amendments, basisDate, { ...choices, holidayDeadlines });
  assert.equal(reviewSummary(reviewed.reviews), '4件の契約で、6つの確認が済みました。');
  const overview = noticeOverview(reflectLedger(original, reviewed), reviewed);
  assert.equal(overview.length, original.length);
  assert.equal(overview.filter(item => item.pending).length, 0);
  assert.equal(overview.find(({ row }) => row.number === 'C-04').row.deadline, '2027-02-28');
  const restored = assembleLedger(contracts, amendments, basisDate, choices);
  assert.deepEqual(noticeOverview(reflectLedger(original, restored), restored),
    noticeOverview(reflectLedger(original, partial), partial));
  const excluded = assembleLedger(contracts, amendments, basisDate, { ...initialDecisions, links: { a02: null } });
  assert.equal(reviewSummary(excluded.reviews), '台帳の対象外と確かめた覚書は1通です。');
});

test('PDFのバイトと読み取り記録、Excelの反映前と出力内容を照合する', async () => {
  assert.equal(Object.keys(metadata.inputHashes).length, 8);
  for (const [name, expected] of Object.entries(metadata.inputHashes)) {
    const bytes = await readFile(new URL(name, fixtures));
    assert.equal(createHash('sha256').update(bytes).digest('hex'), expected, name);
  }
  assert.deepEqual(buildWorkbook(original), new Uint8Array(await readFile(new URL('ledger.xlsx', fixtures))));
  const [originalCleaning] = assembleLedger([cleaning], [cleaningChange], basisDate).rows;
  const ledger = assembleLedger(contracts, amendments, basisDate, {
    ...initialDecisions, holidayDeadlines: { [originalCleaning.issues[0].key]: '2026-12-31' },
  });
  const text = new TextDecoder().decode(buildWorkbook(original, ledger));
  for (const sheet of ['契約管理台帳', '通知期限順', '根拠・変更履歴']) assert.ok(text.includes(`name="${sheet}"`));
  assert.ok(text.includes(cleaningChange.changes.endDate.clause.quote));
  assert.ok(text.includes(cleaning.terms.method.clause.quote));
  assert.ok(!text.includes(softwareChange.changes.notice.clause.quote));
});


test('C-02を結び付けた後の日曜の期限は、人が確認するまで台帳に反映しない', () => {
  const linked = { ...initialDecisions, links: { a02: 'c02' } };
  const ledger = assembleLedger(contracts, amendments, basisDate, linked);
  const [issue] = ledger.rows[1].issues;
  assert.deepEqual([issue.kind, issue.calculated, issue.holiday], ['holiday', '2027-01-31', '日曜日']);
  assert.deepEqual(reflectLedger(original, ledger)[1], original[1]);
  const reviewed = assembleLedger(contracts, amendments, basisDate, {
    ...linked, holidayDeadlines: { [issue.key]: '2027-01-29' },
  });
  assert.equal(reflectLedger(original, reviewed)[1].deadline, '2027-01-29');
  assert.deepEqual(reviewed.reviews.filter(entry => entry.number === 'C-02').map(entry => entry.value),
    [printer.title.value, '2027-01-29']);
});

test('候補がある覚書を明示的に対象外とすると、元の条件で反映できる', () => {
  const ledger = assembleLedger([printer], [printerChange], basisDate, { ...initialDecisions, links: { a02: null } });
  assert.deepEqual(ledger.rows[0].issues, []);
  assert.equal(ledger.rows[0].terms.notice.clause.documentId, 'c02');
  assert.equal(ledger.reviews[0].value, 'どの候補にも当たらない');
});

test('同じ日の将来の覚書は順不同でまとめ、競合が上書きされるまで候補を保留する', () => {
  const first = { ...cleaningChange, effectiveFrom: { ...cleaningChange.effectiveFrom, value: '2026-12-08' } };
  const second = { ...first, id: 'second', changes: { notice: softwareChange.changes.notice } };
  const third = { ...first, id: 'third', effectiveFrom: { ...first.effectiveFrom, value: '2026-12-09' }, changes: { method: cleaning.terms.method } };
  const fourth = { ...first, id: 'fourth', effectiveFrom: { ...first.effectiveFrom, value: '2026-12-10' }, changes: { notice: first.changes.notice } };
  const build = items => assembleLedger([cleaning], items, basisDate).rows[0];
  const row = build([first, second, third, fourth]);
  assert.deepEqual(row, build([fourth, third, second, first]));
  assert.equal(row.terms.endDate.value, cleaning.terms.endDate.value);
  assert.deepEqual(row.future.map(change => [change.effectiveFrom, change.conflicts, change.previewDeadline]), [
    ['2026-12-08', ['notice'], null],
    ['2026-12-09', ['notice'], null],
    ['2026-12-10', [], '2026-12-31'],
  ]);
  assert.match(row.future[2].holiday, /年末年始/);
});

test('適用予定の期限は今日の台帳に入れず、人が入力した適用日とともにExcelの両シートに載せる', () => {
  const decisions = { ...initialDecisions, effectiveDates: { a03: '2026-12-08' } };
  const oneOriginal = [original.find(row => row.number === 'C-05')];
  const [current] = assembleLedger([software], [softwareChange], basisDate, decisions).rows;
  const ledger = assembleLedger([software], [softwareChange], basisDate, {
    ...decisions, holidayDeadlines: { [current.issues[0].key]: '2027-01-16' },
  });
  assert.equal(reflectLedger(oneOriginal, ledger)[0].deadline, '2027-01-16');
  assert.equal(ledger.rows[0].future[0].previewDeadline, '2027-01-01');
  assert.match(ledger.rows[0].future[0].holiday, /祝日/);
  const xml = new TextDecoder().decode(buildWorkbook(oneOriginal, ledger)).match(/<worksheet[^>]*>[\s\S]*?<\/worksheet>/g);
  assert.equal(xml.length, 3);
  assert.doesNotMatch(xml[0], /適用予定/);
  assert.match(xml[1], /適用予定日/);
  assert.match(xml[1], /要確認：元日（祝日）/);
  assert.match(xml[1], /a03/);
  assert.match(xml[2], /2027-01-01/);
  assert.match(xml[2], /2026-12-08/);
  assert.match(xml[2], /担当者が入力した日付/);
  assert.match(xml[2], /要確認：元日（祝日）/);
});

test('祝日表の対象外は平日でも通知期限を保留し、人が確認できる', () => {
  const later = { ...printer, terms: { ...printer.terms,
    endDate: { ...printer.terms.endDate, value: '2028-02-04' },
    notice: { ...printer.terms.notice, value: { amount: 1, unit: 'months' } },
  } };
  const ledger = assembleLedger([later], [], basisDate);
  const issue = ledger.rows[0].issues[0];
  assert.deepEqual([issue.kind, issue.calculated, issue.holiday], ['holiday', '2028-01-04', '祝日を確かめていない']);
  assert.equal(confirmedRows(ledger).length, 0);
  const reviewed = assembleLedger([later], [], basisDate, {
    ...initialDecisions, holidayDeadlines: { [issue.key]: '2028-01-04' },
  });
  assert.equal(confirmedRows(reviewed)[0].deadline, '2028-01-04');
});


test('適用予定日が期限より後なら要確認とし、期限の条件が同じなら確認済みの通知日を引き継ぐ', () => {
  const softwareLedger = assembleLedger([software], [softwareChange], basisDate, {
    ...initialDecisions, effectiveDates: { a03: '2027-02-01' },
  });
  assert.equal(softwareLedger.rows[0].future[0].beforeEffective, true);
  const baseline = assembleLedger([cleaning], [cleaningChange], basisDate).rows[0];
  const methodChange = { ...cleaningChange, id: 'later-method',
    effectiveFrom: { ...cleaningChange.effectiveFrom, value: '2026-12-20' },
    changes: { method: printer.terms.method },
  };
  const [row] = assembleLedger([cleaning], [methodChange, cleaningChange], basisDate, {
    ...initialDecisions, holidayDeadlines: { [baseline.issues[0].key]: '2026-12-28' },
  }).rows;
  assert.equal(row.future[0].previewDeadline, '2026-12-28');
  assert.equal(row.future[0].holiday, null);
});
