import type { ReactNode } from 'react';
import { sharedChrome } from '../src/site-chrome.ts';

export default function RootLayout({ children }: { children: ReactNode }) {
  const { styles } = sharedChrome();
  return (
    <html lang="ja" data-qz-static-export="next">
      <head>
        {[...styles, '/order-intake/shared/entry.css', '/shared/demo-journey.css',
          '/contract-ledger/ledger.css'].map(href => <link key={href} rel="stylesheet" href={href} />)}
        <link rel="icon" type="image/png" href="/assets/brand/qz-mark-a-180.png" />
        <link rel="apple-touch-icon" href="/assets/brand/qz-mark-a-180.png" />
      </head>
      <body className="demo-entry">{children}</body>
    </html>
  );
}
