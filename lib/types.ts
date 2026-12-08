export interface Clause {
  documentId: string;
  page: number;
  section: string;
  quote: string;
}

export interface Evidence<T> {
  value: T;
  clause: Clause;
}

export interface NoticePeriod {
  amount: number;
  unit: 'months' | 'days';
}

export interface Renewal {
  months: number;
}

export interface Terms {
  startDate: Evidence<string>;
  endDate: Evidence<string>;
  renewal: Evidence<Renewal | null>;
  notice: Evidence<NoticePeriod | null>;
  method: Evidence<string | null>;
}

export const termFields = ['startDate', 'endDate', 'renewal', 'notice', 'method'] as const;
export type TermField = typeof termFields[number];

interface DocumentReading {
  id: string;
  title: Evidence<string>;
  party: Evidence<string>;
}

export interface Contract extends DocumentReading {
  number: Evidence<string>;
  terms: Terms;
}

export interface Amendment extends DocumentReading {
  targetNumber: Evidence<string> | null;
  targetTitle: Evidence<string>;
  effectiveFrom: Evidence<string> | null;
  changes: Partial<Terms>;
}

export interface LedgerTemplateRow {
  number: string;
  party: string;
  title: string;
  startDate: string;
  endDate: string;
  renewal: string;
  deadline: string;
  method: string;
  owner: string;
  note: string;
}

export type ReviewIssue =
  | { kind: 'link'; amendment: Amendment; candidates: readonly Contract[] }
  | { kind: 'effective'; amendment: Amendment }
  | { kind: 'conflict'; key: string; field: TermField; choices: readonly Amendment[] }
  | { kind: 'holiday'; key: string; calculated: string; holiday: string };

export interface Decisions {
  links: Readonly<Record<string, string | null>>;
  effectiveDates: Readonly<Record<string, string | null>>;
  conflicts: Readonly<Record<string, string>>;
  holidayDeadlines: Readonly<Record<string, string>>;
}

export interface LedgerRow {
  contract: Contract;
  terms: Terms;
  deadline: string | null;
  calculatedDeadline: string | null;
  nextEnd: string | null;
  endsIn: number;
  issues: readonly ReviewIssue[];
  applied: readonly Amendment[];
  future: readonly FutureChange[];
}

export interface FutureChange {
  amendments: readonly Amendment[];
  effectiveFrom: string;
  previewDeadline: string | null;
  holiday: string | null;
  beforeEffective: boolean;
  conflicts: readonly TermField[];
}

export interface ReviewRecord {
  number: string;
  excluded?: true;
  item: string;
  documents: string;
  value: string;
  note: string;
}

export interface Ledger {
  rows: readonly LedgerRow[];
  unassigned: readonly Extract<ReviewIssue, { kind: 'link' }>[];
  reviews: readonly ReviewRecord[];
}
