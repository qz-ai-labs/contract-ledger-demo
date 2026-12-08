import { useState } from 'react';
import { basisDate, daysUntil } from '../../lib/dates.ts';
import { confirmedRows } from '../../lib/ledger.ts';
import { documentNames, excludedAmendmentNote, fictionalParty, futureNotice, futureReview, reviewKey, reviewSummary } from '../../lib/presentation.ts';
import type { Ledger } from '../../lib/types.ts';
import { buildWorkbook, ledgerColumns, noticeOverview, reflectLedger, unreflectedLabel } from '../../lib/workbook.ts';
import { documentTitles, originalLedger } from '../data/demo.ts';
import { RecordTable } from './record-table.tsx';

const excelType = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const analyticsModule = '/shared/analytics.mjs';

export function Output({ ledger }: { ledger: Ledger }) {
  const [saveStatus, setSaveStatus] = useState('');
  const rows = confirmedRows(ledger);
  const reflected = reflectLedger(originalLedger, ledger);
  const deadlines = noticeOverview(reflected, ledger);
  const pending = deadlines.filter(item => item.pending);
  const nearEnd = reflected.filter(row => {
    const remaining = daysUntil(basisDate, row.endDate);
    return remaining >= 0 && remaining <= 30;
  });
  const summary = reviewSummary(ledger.reviews);

  function download() {
    try {
      const bytes = buildWorkbook(originalLedger, ledger, documentTitles);
      const url = URL.createObjectURL(new Blob([bytes], { type: excelType }));
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = '契約管理台帳（反映後）.xlsx';
      anchor.click();
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
      setSaveStatus('契約管理台帳のダウンロードを開始しました。');
      void import(/* webpackIgnore: true */ /* turbopackIgnore: true */ analyticsModule).then(({ track }) => {
        track('demo_complete');
        track('demo_export', { file_type: 'xlsx' });
      }).catch(() => { /* 計測なしでもExcelを保存する。 */ });
    } catch {
      setSaveStatus('Excelを作成できませんでした。もう一度保存を試してください。');
    }
  }

  return (
    <>
      {summary && <p>{summary}</p>}
      <p>台帳に反映した契約は{rows.length}件です。担当とメモは元のままです。</p>
      {pending.length > 0 && <p className="ledger-attention">
        未確認の契約は今の値のまま残しました。{pending.map(({ row }) => row.number).join('、')}
      </p>}
      {nearEnd.map(row => <p key={row.number} className="ledger-attention ledger-near-end">
        <strong>終了が近い</strong>　{row.number} {row.endDate} に終了（あと{daysUntil(basisDate, row.endDate)}日）
      </p>)}
      <h3>反映後の契約管理台帳</h3>
      <RecordTable label="反映後の契約管理台帳" columns={ledgerColumns.map(([, label]) => label)} titleColumn={0} wide
        rows={reflected.map((row, index) => {
          const before = originalLedger[index];
          const changed = ledgerColumns.flatMap(([key], column) => row[key] !== before[key] ? [column] : []);
          return {
            key: row.number, changed,
            cells: ledgerColumns.map(([key], column) => (
              <>{key === 'party' ? fictionalParty(row.party) : row[key] || '—'}
                {changed.includes(column) && <small>変更前：{before[key] || '空欄'}</small>}</>
            )),
          };
        })} />
      <h3>解約の通知期限が近い順</h3>
      {pending.length > 0 && <p>台帳の日付と計算した候補のうち、早い日付で並べています。</p>}
      <RecordTable label="解約の通知期限が近い順の一覧" columns={['解約の通知期限', '契約・相手先', '終了日', '自動更新', '通知方法']} titleColumn={1}
        rows={deadlines.map(({ row, pending, candidates }) => ({
          key: row.number,
          cells: [
            <>
              <strong>{pending ? unreflectedLabel : row.deadline || '通知不要'}</strong>
              {pending && <small>台帳の期限　{row.deadline || '空欄'}</small>}
              {row.deadline && row.deadline < basisDate && <small>台帳の期限は経過</small>}
              {candidates.length > 0 && <small>計算した候補　{candidates.join('、')}</small>}
            </>,
            <>{row.number}　{fictionalParty(row.party)}<small>{row.title}</small></>,
            row.endDate, row.renewal, row.method || '不要',
          ],
        }))} />
      {ledger.rows.some(row => row.future.length) && <>
        <h3>適用予定の覚書と期限の候補</h3>
        <RecordTable label="適用予定の覚書と期限の候補" columns={['契約番号', '覚書', '適用予定日', '変更後の期限候補', '確認すること']} titleColumn={0}
          rows={ledger.rows.flatMap(row => row.future.map(change => ({
            key: row.contract.id + change.effectiveFrom,
            cells: [row.contract.number.value, change.amendments.map(amendment => amendment.title.value).join('、'),
              change.effectiveFrom, futureNotice(change), futureReview(change) || '—'],
          })))} />
      </>}
      <h3>人が確かめて選んだこと</h3>
      {ledger.reviews.length > 0
        ? <RecordTable label="人が確かめて選んだこと" columns={['契約番号', '項目', '選んだ値', '参照PDF', '確認したこと']} titleColumn={0}
          rows={ledger.reviews.map(review => ({
            key: reviewKey(review),
            cells: [review.excluded ? '台帳の対象外' : review.number, review.item, review.value,
              documentNames(review.documents, documentTitles), review.excluded ? excludedAmendmentNote : review.note],
          }))} />
        : <p>人が確かめた内容は、ここに表示されます。</p>}
      <p>Excelには契約管理台帳、通知期限順の一覧、根拠・変更履歴の3シートを保存します。</p>
      <button id="ledger-save" type="button" className="button primary" onClick={download}>反映後の台帳をExcelで保存</button>
      <p id="ledger-save-status" role="status">{saveStatus}</p>
    </>
  );
}
