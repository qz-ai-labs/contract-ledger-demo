import type { Metadata } from 'next';
import { SiteShell } from '../src/components/site-shell.tsx';
import { PageHeading, appPath, articlePath } from '../src/components/page-heading.tsx';

export const metadata: Metadata = {
  title: '契約書の更新・解約の期限をExcel台帳にまとめるデモ | Qz AI Labs',
  description: '原契約と変更の覚書をAIが読み取った記録から、契約終了日・自動更新・解約の通知期限と方法を整理し、根拠の条文とともに今のExcel台帳へ反映するデモです。',
};

const cards = [
  ['原契約と覚書を見比べる', '終了日や予告期間の変更を、原本の条文で確かめられます。'],
  ['期限と要確認の項目を見る', '土日・祝日や年末年始にあたる期限と、終了が近い契約を表示します。'],
  ['今の台帳に反映する', '確かめた条件を台帳に戻し、通知期限順の一覧と人が選んだ内容もExcelに保存します。'],
];

export default function Page() {
  return (
    <SiteShell imageDialog>
      <main id="main" className="qz-public qz-content-width qz-demo-theme ledger-entry">
        <PageHeading>
          <section className="demo-hero" aria-labelledby="demo-title">
            <div>
              <p className="column-kicker">総務の業務デモ・契約管理台帳</p>
              <h1 id="demo-title">契約書の期限を、<br /><em className="entry-phrase">今のExcel台帳に。</em></h1>
              <p className="demo-lead">原契約と変更の覚書から、終了日と解約の通知期限を整理します。原本を見て確かめた値を、今の台帳に戻せます。</p>
              <p className="entry-actions"><a className="button primary qz-link-mark" href={appPath}>デモを開く</a></p>
            </div>
            <figure className="ledger-example">
              <figcaption>清掃業務委託契約の例</figcaption>
              <dl>
                <div><dt>契約終了日</dt><dd><del>2027年1月31日</del> → <strong>2027年3月31日</strong><small>覚書 第1条</small></dd></div>
                <div><dt>解約の通知期限</dt><dd><strong>2026年12月31日</strong><small>覚書 第2条の「3か月前」から計算</small><strong className="ledger-date-mark">要確認　年末年始で相手先が休みの可能性</strong></dd></div>
                <div><dt>通知方法</dt><dd>書面<small>原契約 第9条</small></dd></div>
              </dl>
            </figure>
          </section>
        </PageHeading>
        <section className="entry-journey" aria-labelledby="flow-title">
          <h2 id="flow-title">デモの流れ</h2>
          <div className="journey ledger-journey">
            <figure className="entry-visual">
              <button className="journey-image" type="button" aria-label="原契約と今の条件を並べた図を拡大" aria-haspopup="dialog">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src="/assets/top/contract-ledger-1.webp" alt="契約書と覚書を照合し、今の条件と原契約を並べたデモ画面" loading="lazy" />
                <span className="zoom-hint">押すと拡大</span>
              </button>
            </figure>
            <ol>
              <li><strong>届いた書類を読む。</strong> AIが架空の契約書5通と覚書3通を読んだ結果を表示します。</li>
              <li><strong>覚書を反映して期限を計算する。</strong> 今日までに適用が始まった覚書の条件で、終了日と通知期限を整理します。</li>
              <li><strong>必要な箇所を人が確かめる。</strong> 覚書が指す契約や適用開始日、休日にあたる通知期限を原本と見比べます。</li>
              <li><strong>台帳に反映する。</strong> 変更箇所を確認し、根拠と変更履歴を含めてExcelに保存します。</li>
            </ol>
          </div>
          <p className="fine">このページでは、AIが架空のPDFを読んだ結果を使います。操作中にAIは動きません。祝日の確認は2026年・2027年の期限が対象です。</p>
        </section>
        <section className="try-list" aria-labelledby="try-title">
          <h2 id="try-title">このデモで試せること</h2>
          <ul className="try-grid">{cards.map(([title, description]) => (
            <li key={title}><h3 className="qz-card-title">{title}</h3><p>{description}</p></li>
          ))}</ul>
        </section>
        <section className="entry-trial" aria-labelledby="trial-title">
          <h2 id="trial-title">小さく試す例</h2>
          <table className="entry-trial-table">
            <tbody>
              <tr><th scope="row">入力</th><td>契約書と覚書のPDF、今お使いの契約管理台帳の列と書式。デモは架空の資料で試します。</td></tr>
              <tr><th scope="row">できあがるもの</th><td>契約管理台帳、通知期限順の一覧、根拠・変更履歴が入ったExcel。</td></tr>
              <tr><th scope="row">含めないこと</th><td>期限が近づいたときに知らせる仕組み（メール・カレンダーへの登録）は、このデモに入っていません。最初の小さな版（試作）を作るときに、今の使い方に合わせて決めます。</td></tr>
              <tr><th scope="row">確かめること</th><td>原本から必要な条文を読めるか、覚書の対象と適用開始日が合っているか、確認した条件を今の台帳に戻せるか。</td></tr>
            </tbody>
          </table>
        </section>
        <section aria-labelledby="scope-title">
          <h2 id="scope-title">自分の会社で使うとき</h2>
          <p>契約書と覚書のPDFを置く場所は、今お使いの共有フォルダなどを見ながら、ご相談で決めます。誰がいつ読み取りを始め、原本を確かめるかも、普段の仕事の流れに合わせて決めます。</p>
          <p>受け取るのは、今の列と書式に合わせた契約管理台帳、通知期限順の一覧、根拠と変更履歴が入ったExcelです。期限が近づいたときにメールやカレンダーで知らせる仕組みは、このデモに含まれません。最初の小さな版（試作）を作るときに、今の使い方に合わせて決めます。</p>
        </section>
        <section className="demo-faq qz-faq" aria-labelledby="faq-title" data-faq="">
          <h2 id="faq-title">よくある質問</h2>
          <details><summary>スキャンしたPDFや印鑑のあるPDFでも読めますか？</summary>
            <p>最初の小さな版（試作）で、お手元のサンプルから必要な条文を読めるか確かめます。</p></details>
          <details><summary>契約書をAIに渡して大丈夫ですか？</summary>
            <p>最初の小さな版（試作）では、個人や取引先が分からないよう加工したサンプルなどを、Qz AI Labsが用意する作業用の環境で扱います。実際の業務で使う段階では、読み取りに必要な部分だけを、貴社が契約するAIのサービスに送ります。送る範囲は使い始める前に貴社と確認して決めます。</p>
            <p><a href="/data-handling/">業務データとAIの扱い</a></p></details>
        </section>
        <section className="demo-price" aria-labelledby="price-title">
          <h2 id="price-title">費用と期間の目安</h2>
          <p>ご相談・お見積りは無料で、オンラインで承ります。</p>
          <p>最初の小さな版（試作）は10万円（税込）から、内容・範囲に応じてお見積りします。範囲に応じて1〜2週間で、納品と試作のあとの振り返りまでを行います。前払いはなく、納品の確認後のお支払いです。</p>
          <p><a className="column-text-link" href="/delivery/#costs">費用と期間の考え方を見る →</a></p>
        </section>
        <section className="demo-consult" aria-labelledby="consult-title">
          <h2 id="consult-title">今の台帳と書類に合わせて相談する</h2>
          <h3>最初に伺いたいこと</h3>
          <p>今の台帳で管理している項目、PDFの置き場所、いつ誰が台帳を更新し、どの条件を原本で確かめているかを伺います。普段のやり方に合わせて、試す範囲を一緒に決めます。</p>
          <a className="button primary" href="/contact/">相談する →</a>
        </section>
        <section className="demo-related" aria-labelledby="related-title">
          <h2 id="related-title">関連の記事</h2>
          <p><a className="column-text-link" href={articlePath}>契約書の更新・解約の期限を管理する台帳の作り方 →</a></p>
        </section>
      </main>
    </SiteShell>
  );
}
