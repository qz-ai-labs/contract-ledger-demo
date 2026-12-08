import type { ReactNode } from 'react';

export const entryPath = '/contract-ledger/';
export const appPath = entryPath + 'app/';
export const articlePath = '/columns/contract-renewal-ledger/';
const title = '総務：契約書の期限を台帳に';

export function PageHeading({ app = false, children }: { app?: boolean; children: ReactNode }) {
  const divider = <span className="breadcrumb-divider" aria-hidden="true">{app ? '／' : '/'}</span>;
  return (
    <>
      <nav className="breadcrumb-nav qz-breadcrumb-start" aria-label="パンくず">
          {/* / は別のサイト入口のため通常のリンクを使う。 */}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/">ホーム</a>
          {divider}
          {/* eslint-disable-next-line @next/next/no-html-link-for-pages */}
          <a href="/#demos">業務デモ</a>
          {divider}
          {app ? <>
            <a href={entryPath}>{title}</a>
            {divider}
            <span aria-current="page">デモ画面</span>
          </> : <span aria-current="page">{title}</span>}
      </nav>
      {children}
    </>
  );
}
