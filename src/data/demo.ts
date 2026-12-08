import type { Amendment, Contract, Evidence, LedgerTemplateRow, NoticePeriod } from '../../lib/types.ts';
import record from './ai-record.json';
import ledger from './original-ledger.json';

function readPeriod(evidence: Evidence<{ amount: number; unit: string } | null>): Evidence<NoticePeriod | null> {
  if (!evidence.value) return { ...evidence, value: null };
  const { amount, unit } = evidence.value;
  if ((unit !== 'days' && unit !== 'months') || !Number.isSafeInteger(amount) || amount < 0) {
    throw new Error('読み取り記録の予告期間が正しくありません。');
  }
  return { ...evidence, value: { amount, unit } };
}

export const { metadata } = record;
export const contracts: readonly Contract[] = record.contracts.map(contract => ({
  ...contract,
  terms: { ...contract.terms, notice: readPeriod(contract.terms.notice) },
}));
export const amendments: readonly Amendment[] = record.amendments.map(amendment => {
  const { notice, ...terms } = amendment.changes;
  return { ...amendment, changes: { ...terms, ...(notice ? { notice: readPeriod(notice) } : {}) } };
});
export const originalLedger: readonly LedgerTemplateRow[] = ledger;
export const documents = [...contracts, ...amendments];
export const documentTitles = new Map(documents.map(document => [document.id, document.title.value]));
export const fixturePath = '/contract-ledger/fixtures/';
