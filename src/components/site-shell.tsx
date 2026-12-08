import type { ReactNode } from 'react';
import Script from 'next/script';
import { sharedChrome } from '../site-chrome.ts';

export function SiteShell({ children, imageDialog = false }: { children: ReactNode; imageDialog?: boolean }) {
  const { header, footer } = sharedChrome();
  return (
    <>
      <a className="skip-link" href="#main">本文へ移動</a>
      <div className="ledger-chrome" dangerouslySetInnerHTML={{ __html: header }} />
      {children}
      <div className="ledger-chrome" dangerouslySetInnerHTML={{ __html: footer }} />
      {process.env.QZ_CONTRACT_CHROME && (
        <>
          {/* 共通の計測とメニュー（/script.js）は、ほかの公開ページと同じく HTML に書いて読む（qa/sales.test.mjs の
              「表示の知らせの処理を読み込む」が HTML の script を見るため。12/7 プレビューで落ちた）。書き換えるのは
              dangerouslySetInnerHTML の中のヘッダー・フッターだけで、React はその中身を照合しない。 */}
          <script src="/script.js" defer />
          <Script type="module" src="/shared/ai-desk.mjs" strategy="afterInteractive" />
          {imageDialog && <Script type="module" src="/shared/image-dialog.mjs" strategy="afterInteractive" />}
        </>
      )}
    </>
  );
}
