import { isCalendarDate, noticeDeadline } from './dates.ts';
import { confirmedRows } from './ledger.ts';
import { documentNames, fieldLabels, futureNotice, futureReview, renewalText, termText } from './presentation.ts';
import { termFields } from './types.ts';
import type { Ledger, LedgerRow, LedgerTemplateRow } from './types.ts';
import { zipStore } from './zip.ts';

export const ledgerColumns = [
  ['number', '契約番号'], ['party', '相手先'], ['title', '契約名'], ['startDate', '開始日'],
  ['endDate', '終了日'], ['renewal', '自動更新'], ['deadline', '解約の通知期限'],
  ['method', '通知方法'], ['owner', '担当'], ['note', 'メモ'],
] as const satisfies readonly (readonly [keyof LedgerTemplateRow, string])[];

export function reflectLedger(original: readonly LedgerTemplateRow[], ledger: Ledger) {
  const byNumber = new Map(confirmedRows(ledger).map(row => [row.contract.number.value, row]));
  return original.map(row => {
    const confirmed = byNumber.get(row.number);
    if (!confirmed) return row;
    const { terms } = confirmed;
    return {
      ...row,
      startDate: terms.startDate.value,
      endDate: terms.endDate.value,
      renewal: renewalText(terms.renewal.value),
      deadline: confirmed.deadline ?? '',
      method: terms.method.value ?? '',
    };
  });
}

export const unreflectedLabel = '要確認（未反映）';

function deadlineCandidates(result: LedgerRow): string[] {
  const { terms } = result;
  const endDates: string[] = [];
  const noticePeriods: LedgerRow['terms']['notice']['value'][] = [];
  const candidates = new Set<string>();
  for (const issue of result.issues) {
    if (issue.kind === 'link' || issue.kind === 'effective') {
      const proposed = { ...terms, ...issue.amendment.changes };
      const date = noticeDeadline(proposed.endDate.value, proposed.notice.value);
      if (date) candidates.add(date);
    }
    if (issue.kind === 'conflict' && issue.field === 'endDate') {
      for (const { changes } of issue.choices) if (changes.endDate) endDates.push(changes.endDate.value);
    }
    if (issue.kind === 'conflict' && issue.field === 'notice') {
      for (const { changes } of issue.choices) if (changes.notice) noticePeriods.push(changes.notice.value);
    }
  }
  for (const endDate of endDates.length ? endDates : [terms.endDate.value]) {
    for (const notice of noticePeriods.length ? noticePeriods : [terms.notice.value]) {
      const date = noticeDeadline(endDate, notice);
      if (date) candidates.add(date);
    }
  }
  if (result.deadline) candidates.add(result.deadline);
  return [...candidates].sort();
}

export function noticeOverview(reflected: readonly LedgerTemplateRow[], ledger: Ledger) {
  const results = new Map(ledger.rows.map(result => [result.contract.number.value, result]));
  return reflected.map(row => {
    const result = results.get(row.number);
    const pending = !!result && (result.issues.length > 0 || ledger.unassigned.length > 0);
    const candidates = pending && result ? deadlineCandidates(result) : [];
    return {
      row, pending, candidates,
      sortDate: [row.deadline, ...candidates].filter(Boolean).sort()[0] ?? '',
      nextEnd: pending ? null : result?.nextEnd ?? null,
    };
  }).sort((a, b) => (a.sortDate || '9999-12-31').localeCompare(b.sortDate || '9999-12-31')
    || a.row.endDate.localeCompare(b.row.endDate) || a.row.number.localeCompare(b.row.number));
}

type Cell = string | { date: string };
interface Sheet {
  name: string;
  rows: readonly (readonly Cell[])[];
  widths: readonly number[];
}

const namespace = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const officeRel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
const packageRel = 'http://schemas.openxmlformats.org/package/2006/relationships';
const declaration = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const xmlEscape = (value: string) => value.replace(/_(?=x[0-9a-f]{4}_)/gi, '_x005F_')
  .replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' })[character]!);
const dateNumber = (value: string) => {
  if (!isCalendarDate(value)) throw new RangeError('Excelに保存する日付が不正です。');
  return (Date.parse(value + 'T00:00:00Z') - Date.UTC(1899, 11, 30)) / 86400000 - (value < '1900-03-01' ? 1 : 0);
};
const dateCell = (value: string): Cell => value ? { date: value } : '';

function sheetXml(sheet: Sheet): string {
  const columns = sheet.widths.map((width, index) =>
    `<col min="${index + 1}" max="${index + 1}" width="${width}" customWidth="1"/>`).join('');
  const rows = sheet.rows.map((row, rowIndex) => {
    const cells = row.map((value, column) => {
      const ref = String.fromCharCode(65 + column) + (rowIndex + 1);
      return typeof value === 'string'
        ? `<c r="${ref}" t="inlineStr" s="${rowIndex === 0 ? 1 : 0}"><is><t xml:space="preserve">${xmlEscape(value)}</t></is></c>`
        : `<c r="${ref}" s="2"><v>${dateNumber(value.date)}</v></c>`;
    }).join('');
    return `<row r="${rowIndex + 1}">${cells}</row>`;
  }).join('');
  const range = `A1:${String.fromCharCode(64 + sheet.widths.length)}${sheet.rows.length}`;
  return declaration + `<worksheet xmlns="${namespace}"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${columns}</cols><sheetData>${rows}</sheetData><autoFilter ref="${range}"/></worksheet>`;
}

function workbook(sheets: readonly Sheet[]): Uint8Array<ArrayBuffer> {
  const files: Record<string, string> = {};
  const parts = sheets.map((sheet, index) => ({ sheet, id: index + 1, path: `worksheets/sheet${index + 1}.xml` }));
  files['[Content_Types].xml'] = declaration + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>' +
    parts.map(({ path }) => `<Override PartName="/xl/${path}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') + '</Types>';
  files['_rels/.rels'] = declaration + `<Relationships xmlns="${packageRel}"><Relationship Id="rId1" Type="${officeRel}/officeDocument" Target="xl/workbook.xml"/></Relationships>`;
  files['xl/workbook.xml'] = declaration + `<workbook xmlns="${namespace}" xmlns:r="${officeRel}"><sheets>` +
    parts.map(({ sheet, id }) => `<sheet name="${xmlEscape(sheet.name)}" sheetId="${id}" r:id="rId${id}"/>`).join('') + '</sheets></workbook>';
  files['xl/_rels/workbook.xml.rels'] = declaration + `<Relationships xmlns="${packageRel}">` +
    parts.map(({ path, id }) => `<Relationship Id="rId${id}" Type="${officeRel}/worksheet" Target="${path}"/>`).join('') +
    `<Relationship Id="styles" Type="${officeRel}/styles" Target="styles.xml"/></Relationships>`;
  files['xl/styles.xml'] = declaration + `<styleSheet xmlns="${namespace}">
    <numFmts count="1"><numFmt numFmtId="164" formatCode="yyyy-mm-dd"/></numFmts>
    <fonts count="2"><font><sz val="11"/><name val="Yu Gothic"/></font><font><b/><sz val="11"/><name val="Yu Gothic"/></font></fonts>
    <fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFDDECE2"/><bgColor indexed="64"/></patternFill></fill></fills>
    <borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>
    <cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>
    <cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs>
    <cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles>
  </styleSheet>`;
  for (const { sheet, path } of parts) files['xl/' + path] = sheetXml(sheet);
  return zipStore(files);
}

export function buildWorkbook(original: readonly LedgerTemplateRow[], ledger?: Ledger, titles: ReadonlyMap<string, string> = new Map()): Uint8Array<ArrayBuffer> {
  const rows = ledger ? reflectLedger(original, ledger) : original;
  const sheets: Sheet[] = [{
    name: '契約管理台帳',
    widths: [13, 25, 32, 15, 15, 16, 20, 15, 16, 39],
    rows: [ledgerColumns.map(([, label]) => label), ...rows.map(row =>
      ledgerColumns.map(([key]) => key === 'startDate' || key === 'endDate' || key === 'deadline' ? dateCell(row[key]) : row[key]),
    )],
  }];
  if (ledger) {
    const confirmed = confirmedRows(ledger);
    sheets.push({
      name: '通知期限順',
      widths: [20, 13, 25, 32, 15, 16, 15, 22, 16, 23, 44, 18, 25, 36],
      rows: [
        ['一覧の並び順に使った通知期限', '契約番号', '相手先', '契約名', '終了日', '自動更新', '通知方法', '更新した場合の終了日', '適用予定日', '変更後の期限候補', '確認すること', '覚書ID', '台帳の通知期限', '計算した期限の候補'],
        ...noticeOverview(rows, ledger).map(({ row, pending, candidates, sortDate, nextEnd }) => [
          sortDate ? dateCell(sortDate) : pending ? '未確定' : '通知不要', row.number, row.party, row.title,
          dateCell(row.endDate), row.renewal, row.method || '不要', dateCell(nextEnd ?? ''),
          '', '', pending ? unreflectedLabel : '', '',
          row.deadline ? dateCell(row.deadline) : pending ? '空欄' : '通知不要', candidates.join('、'),
        ]),
        ...ledger.rows.flatMap(row => row.future.map(change => [
          '', row.contract.number.value, row.contract.party.value, row.contract.title.value, '', '', '', '',
          dateCell(change.effectiveFrom), change.previewDeadline ? dateCell(change.previewDeadline) : futureNotice(change),
          futureReview(change), change.amendments.map(amendment => amendment.id).join('、'),
        ])),
      ],
    }, {
      name: '根拠・変更履歴',
      widths: [13, 20, 21, 21, 15, 12, 10, 92, 24, 92],
      rows: [
        ['契約番号', '項目', '原契約の値', '反映した値', '参照PDF', '条番号', 'ページ', '反映した値の原文', '原契約の参照', '原契約の原文'],
        ...confirmed.flatMap(({ contract, terms, deadline, calculatedDeadline }) => {
          const evidence = termFields.map(field => {
            const { clause } = terms[field];
            const originalClause = contract.terms[field].clause;
            return [contract.number.value, fieldLabels[field], termText(contract.terms, field), termText(terms, field),
              documentNames(clause.documentId, titles), clause.section, String(clause.page), clause.quote,
              `${documentNames(originalClause.documentId, titles)} ${originalClause.section}`, originalClause.quote];
          });
          if (!deadline) return evidence;
          return [...evidence, [contract.number.value, '解約の通知期限', calculatedDeadline ?? '', deadline,
            '', '', '', deadline === calculatedDeadline ? '終了日と予告期間から計算' : '担当者が早めの通知日を指定', '', '']];
        }),
        ...ledger.reviews.map(({ number, item, documents, value, note }) => [number, item, '', value,
          documentNames(documents, titles), '', '', note, '', '']),
        ...ledger.rows.flatMap(row => row.future.map(change => [row.contract.number.value, '適用予定の覚書', row.issues.length ? '要確認' : row.deadline ?? '通知不要',
          futureNotice(change), change.amendments.map(amendment => amendment.title.value).join('、'), '', '',
          [change.effectiveFrom + ' から適用予定', futureReview(change)].filter(Boolean).join('。'), '', ''])),
      ],
    });
  }
  return workbook(sheets);
}
