import type { ReactNode } from 'react';

interface TableRow {
  key: string;
  cells: readonly ReactNode[];
  changed?: readonly number[];
}

export function RecordTable({ label, columns, rows, titleColumn, wide = false }: {
  label: string; columns: readonly string[]; rows: readonly TableRow[]; titleColumn: number; wide?: boolean;
}) {
  return (
    <>
      <div className="comparison-table-wrap ledger-scroll ledger-desktop-table" role="region" tabIndex={0} aria-label={label}>
        <table className={wide ? 'comparison-table ledger-wide' : 'comparison-table'}>
          <thead><tr>{columns.map(column => <th key={column} scope="col">{column}</th>)}</tr></thead>
          <tbody>{rows.map(({ key, cells, changed }) => (
            <tr key={key}>{cells.map((cell, index) => index === titleColumn
              ? <th scope="row" key={columns[index]}>{cell}</th>
              : <td key={columns[index]} className={changed?.includes(index) ? 'ledger-changed' : undefined}>{cell}</td>)}</tr>
          ))}</tbody>
        </table>
      </div>
      <ul className="ledger-mobile-cards" aria-label={label}>
        {rows.map(({ key, cells, changed = [] }) => {
          const body = columns.map((_, index) => index).filter(index => index !== titleColumn);
          const fields = [...changed, ...body.filter(index => !changed.includes(index))];
          return (
            <li key={key}>
              <p className="ledger-card-title">{cells[titleColumn]}</p>
              <dl>{fields.map(index => (
                <div key={columns[index]} className={changed.includes(index) ? 'ledger-changed' : undefined}>
                  <dt>{columns[index]}</dt><dd>{cells[index]}</dd>
                </div>
              ))}</dl>
            </li>
          );
        })}
      </ul>
    </>
  );
}
