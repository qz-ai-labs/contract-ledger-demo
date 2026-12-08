import type { Clause } from '../../lib/types.ts';
import { documentTitles, fixturePath } from '../data/demo.ts';

export function PdfLink({ id, page, children, label }: { id: string; page?: number; children: string; label?: string }) {
  return <a href={fixturePath + id + '.pdf' + (page ? '#page=' + page : '')} target="_blank" rel="noopener" aria-label={label}>{children}</a>;
}

export function EvidenceQuote({ clause, label }: { clause: Clause; label?: string }) {
  return (
    <blockquote className="ledger-evidence">
      {label && <strong>{label} </strong>}
      <p>{clause.quote}</p>
      <footer>
        <PdfLink id={clause.documentId} page={clause.page}>
          {`${documentTitles.get(clause.documentId)}・${clause.page}ページ ${clause.section}`}
        </PdfLink>
      </footer>
    </blockquote>
  );
}
