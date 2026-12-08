import { fictionalParty, fieldLabels, termText } from '../../lib/presentation.ts';
import { termFields } from '../../lib/types.ts';
import type { Clause } from '../../lib/types.ts';
import { ledgerColumns } from '../../lib/workbook.ts';
import { amendments, contracts, documents, fixturePath, originalLedger } from '../data/demo.ts';
import { EvidenceQuote, PdfLink } from './evidence.tsx';

export function Inbox() {
  return (
    <>
      <p>みどりの丘食品（架空）の共有フォルダに届いた架空の書類です。</p>
      <ul className="ledger-inbox" aria-label="届いた書類の一覧">
        {documents.map(document => (
          <li key={document.id}>
            <span className="ledger-file-type">{'number' in document ? '原契約' : '覚書'}</span>
            <div><strong>{document.title.value}</strong><small>{fictionalParty(document.party.value)}</small></div>
            <PdfLink id={document.id} label={`${document.title.value}のPDFを開く`}>PDFを開く</PdfLink>
          </li>
        ))}
        <li>
          <span className="ledger-file-type">Excel</span>
          <div><strong>今の契約管理台帳</strong><small>5件・既存の10列</small></div>
          <a href={fixturePath + 'ledger.xlsx'} download="契約管理台帳（反映前）.xlsx">今の台帳（反映前）を保存</a>
        </li>
      </ul>
      <details className="ledger-expand">
        <summary>今の台帳の列と値を見る</summary>
        <div className="comparison-table-wrap ledger-scroll" role="region" tabIndex={0} aria-label="今の契約管理台帳">
          <table className="comparison-table ledger-wide">
            <thead><tr>{ledgerColumns.map(([key, label]) => <th key={key} scope="col">{label}</th>)}</tr></thead>
            <tbody>{originalLedger.map(row => (
              <tr key={row.number}>{ledgerColumns.map(([key]) => key === 'number'
                ? <th key={key} scope="row">{row[key]}</th>
                : <td key={key}>{key === 'party' ? fictionalParty(row.party) : row[key] || '—'}</td>)}</tr>
            ))}</tbody>
          </table>
        </div>
      </details>
    </>
  );
}

function ReadingEvidence({ entries }: { entries: readonly { clause: Clause; label: string }[] }) {
  const groups = new Map<string, { clause: Clause; labels: string[] }>();
  for (const { clause, label } of entries) {
    const key = JSON.stringify([clause.documentId, clause.page, clause.section, clause.quote]);
    const group = groups.get(key) ?? { clause, labels: [] };
    group.labels.push(label);
    groups.set(key, group);
  }
  return [...groups].map(([key, { clause, labels }]) => (
    <EvidenceQuote key={key} clause={clause} label={labels.join(' ／ ')} />
  ));
}

export function Readings() {
  return (
    <>
      <p>AIがPDFから読み取った値と、該当する条文です。記載がなかった項目は「記載なし」と表示します。</p>
      <div className="ledger-reading-list">
        {contracts.map(contract => (
          <details key={contract.id} className="ledger-expand">
            <summary>{contract.number.value}　{contract.title.value} <small>{fictionalParty(contract.party.value)}</small></summary>
            <div>
              <dl className="ledger-facts">
                <div><dt>契約番号</dt><dd>{contract.number.value}</dd></div>
                <div><dt>相手先</dt><dd>{fictionalParty(contract.party.value)}</dd></div>
                <div><dt>契約名</dt><dd>{contract.title.value}</dd></div>
              </dl>
              <PdfLink id={contract.id} page={1}>表題・前文を原本で見る</PdfLink>
              <ReadingEvidence entries={termFields.map(field => ({
                clause: contract.terms[field].clause, label: `${fieldLabels[field]} ${termText(contract.terms, field)}`,
              }))} />
            </div>
          </details>
        ))}
        {amendments.map(amendment => (
          <details key={amendment.id} className="ledger-expand">
            <summary>{amendment.title.value} <small>{fictionalParty(amendment.party.value)}</small></summary>
            <div>
              <dl className="ledger-facts">
                <div><dt>相手先</dt><dd>{fictionalParty(amendment.party.value)}</dd></div>
                <div><dt>対象の契約番号</dt><dd>{amendment.targetNumber?.value ?? '記載なし'}</dd></div>
                <div><dt>対象の契約名</dt><dd>{amendment.targetTitle.value}</dd></div>
              </dl>
              {!amendment.effectiveFrom && <p>適用開始日：記載なし</p>}
              <ReadingEvidence entries={[
                { clause: amendment.targetTitle.clause, label: '対象の原契約' },
                ...(amendment.effectiveFrom ? [{
                  clause: amendment.effectiveFrom.clause, label: `適用開始日 ${amendment.effectiveFrom.value}`,
                }] : []),
                ...termFields.flatMap(field => {
                  const evidence = amendment.changes[field];
                  return evidence ? [{ clause: evidence.clause, label: `${fieldLabels[field]} ${termText(amendment.changes, field)}` }] : [];
                }),
              ]} />
            </div>
          </details>
        ))}
      </div>
    </>
  );
}
