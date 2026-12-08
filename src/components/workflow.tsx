'use client';

import { useEffect, useRef, useState } from 'react';
import { basisDate } from '../../lib/dates.ts';
import { assembleLedger, initialDecisions } from '../../lib/ledger.ts';
import { reviewKey } from '../../lib/presentation.ts';
import type { Decisions } from '../../lib/types.ts';
import { amendments, contracts } from '../data/demo.ts';
import { Conditions } from './conditions.tsx';
import { Inbox, Readings } from './intake.tsx';
import { Output } from './output.tsx';
import { Review } from './review.tsx';

const steps = ['届いた書類', 'AIが読んだ結果', '覚書を反映した条件', '人が確かめる', '台帳に反映'] as const;
const nextButtonIds = [undefined, 'ledger-to-conditions', 'ledger-to-review', 'ledger-apply'];

export function Workflow() {
  const [step, setStep] = useState(0);
  const [furthest, setFurthest] = useState(0);
  const [history, setHistory] = useState<Decisions[]>([initialDecisions]);
  const heading = useRef<HTMLHeadingElement>(null);
  const reviewStatus = useRef<HTMLParagraphElement>(null);
  const focus = useRef<'step' | 'review' | null>(null);
  const ledger = assembleLedger(contracts, amendments, basisDate, history[history.length - 1]);

  const previous = step === 3 && history.at(-2);
  const previousReviews = previous && assembleLedger(contracts, amendments, basisDate, previous).reviews.map(reviewKey);
  const lastReview = previousReviews ? ledger.reviews.find(review => !previousReviews.includes(reviewKey(review))) : undefined;

  useEffect(() => {
    if (focus.current === 'step') heading.current?.focus();
    if (focus.current === 'review') reviewStatus.current?.focus({ preventScroll: true });
    focus.current = null;
  }, [step, history]);

  function goTo(next: number) {
    if (next === step || next < 0 || next >= steps.length) return;
    focus.current = 'step';
    setStep(next);
    setFurthest(previous => Math.max(previous, next));
  }

  function decide(update: (previous: Decisions) => Decisions) {
    focus.current = 'review';
    setHistory(past => [...past, update(past[past.length - 1])]);
  }

  function undo() {
    focus.current = 'review';
    setHistory(past => past.slice(0, -1));
  }

  return (
    <>
      <nav aria-label="デモの進み方">
        <ol className="ledger-steps">
          {steps.map((name, index) => (
            <li key={name}>
              <button type="button" aria-current={index === step ? 'step' : undefined} disabled={index > furthest && !(step === 3 && index === 4)} onClick={() => goTo(index)}>
                <span aria-hidden="true">{index + 1}</span>{name}
              </button>
            </li>
          ))}
        </ol>
      </nav>
      <section className={step === 4 ? 'ledger-stage ledger-output' : 'ledger-stage'} aria-labelledby="stage-title">
        <div className="ledger-stage-head">
          <div><p className="column-kicker">{step === 3 ? '人が確かめる所' : '自動でする所'}</p>
            <h2 id="stage-title" tabIndex={-1} ref={heading}>{steps[step]}</h2>
          </div>
          {step === 0 && <button id="receive" type="button" className="button primary" onClick={() => goTo(1)}>AIの読み取りを見る</button>}
        </div>
        {step === 0 && <Inbox />}
        {step === 1 && <Readings />}
        {step === 2 && <Conditions ledger={ledger} />}
        {step === 3 && <Review ledger={ledger} decide={decide} undo={history.length > 1 ? undo : undefined} focusRef={reviewStatus} lastReview={lastReview} />}
        {step === 4 && <Output ledger={ledger} />}
        {step === 3 && <p>未確認の契約は今の値のまま残し、印を付けて反映します。</p>}
        <div className="column-actions ledger-stage-actions">
          {step > 0 && <button type="button" className="button" onClick={() => goTo(step - 1)}>前の段階へ</button>}
          {step < steps.length - 1 && <button id={nextButtonIds[step]} type="button" className="button primary" onClick={() => goTo(step + 1)}>
            {['AIの読み取りを見る', '覚書を反映した条件を見る', '要確認の行を確かめる', '台帳に反映する'][step]}
          </button>}
        </div>
      </section>
    </>
  );
}
