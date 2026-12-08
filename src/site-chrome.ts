interface Chrome {
  header: string;
  footer: string;
  styles: string[];
}

export function sharedChrome(): Chrome {
  const shared = process.env.QZ_CONTRACT_CHROME;
  if (!shared) {
    return {
      header: '<header><p>契約書から契約管理台帳を作るデモ</p><a href="https://qz-ai-labs.com/contract-ledger/">本番のデモ</a></header>',
      footer: '<footer><a href="https://qz-ai-labs.com/">Qz AI Labs</a></footer>',
      styles: [],
    };
  }
  return JSON.parse(shared);
}
