import type { Metadata } from 'next';
import { SiteShell } from '../../src/components/site-shell.tsx';
import { PageHeading, entryPath, articlePath } from '../../src/components/page-heading.tsx';
import { Workflow } from '../../src/components/workflow.tsx';

export const metadata: Metadata = {
  title: '契約書の期限をExcel台帳にまとめるデモ画面 | Qz AI Labs',
  description: '架空の契約書と覚書の読取結果から、原本を確認し、契約終了日と解約の通知期限をExcel台帳に反映する操作デモです。',
  robots: { index: false, follow: false },
};

const appStyles = ['/order-intake/shared/app-chrome.css', '/shared/demo-consult.css'];

export default function AppPage() {
  return (
    <SiteShell>
      {appStyles.map(href => <link key={href} rel="stylesheet" href={href} precedence="app" />)}
      <main id="main" className="qz-public qz-content-width qz-demo-theme ledger-app demo-app">
        <PageHeading app>
          <div className="ledger-app-intro">
            <h1>契約書の期限を台帳に</h1>
            <p className="demo-return"><a href={entryPath}>説明のページに戻る →</a></p>
            <p>今日を <time dateTime="2026-12-07">2026年12月7日</time> として計算します。</p>
          </div>
        </PageHeading>
        <details className="demo-disclosure">
          <summary>架空データとAIの読み取り記録について</summary>
          <p>AI（OpenAI の GPT-6）が2026年12月7日に架空のPDFを読んだ結果を、そのまま見せています。このページで AI は動きません。操作した値は、このページを開いている間だけ保持します。</p>
          <p><a href="/contract-ledger/fixtures/ai-record.json">AI が読んだ結果のデータ（JSON・技術者向け）</a></p>
        </details>
        <div className="ledger-workspace">
          <Workflow />
          <section className="qz-demo-consult" aria-label="この作業の相談">
            <p>今お使いの台帳や書類に合わせて試せるか、ご相談いただけます。</p>
            <a className="qz-demo-consult-link" href="/contact/" data-demo-consult="">この作業を自分の会社でも → 相談する</a>
          </section>
          <p className="fine"><a href={articlePath}>契約書の更新・解約の期限を管理する台帳の作り方（コラム）→</a></p>
          <p className="demo-return"><a href={entryPath}>説明のページに戻る →</a></p>
        </div>
      </main>
    </SiteShell>
  );
}
