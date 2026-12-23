'use client';

import Link from 'next/link';
import { ArrowRight, Menu } from 'lucide-react';
import { useState } from 'react';
import styles from './LandingPage.module.css';

const features = [
  { title: 'Evidence', heading: 'Trace every requirement to its source.', text: 'Review the original wording alongside each requirement. Approve, reject or edit the interpretation before using it in your scope.', steps: ['Client request', 'Verbatim quote', 'Human review'] },
  { title: 'Decisions', heading: 'Keep open decisions visible.', text: 'Prepare focused questions for missing details. Unstated budgets, dates and revision limits remain To be confirmed.', steps: ['Missing detail', 'Client question', 'Your decision'] },
  { title: 'Studio', heading: 'Review the brief in one place.', text: 'Work through the preview, discuss a line and edit the handoff in the Studio workspace.', steps: ['Preview', 'Discuss', 'Edit'] },
  { title: 'Chat', heading: 'Discuss a line with your assistant.', text: 'Ask questions about the active brief and review suggested edits before applying them.', steps: ['Select a line', 'Ask a question', 'Review reply'] },
  { title: 'Library', heading: 'Return to your saved briefs.', text: 'Find saved briefs in your library and open, rename, duplicate or export them.', steps: ['Save a brief', 'Find in library', 'Open again'] },
  { title: 'Handoff', heading: 'Prepare a handoff you can review.', text: 'Review the prompt, questionnaire, AI README and code package before exporting.', steps: ['Reviewed scope', 'Handoff files', 'Export'] },
];

function BrandMark() {
  return <svg viewBox="0 0 40 30" aria-hidden="true"><path d="M20 15c-3.4-5.2-6-8-10-8a8 8 0 0 0 0 16c4 0 6.6-2.8 10-8s6-8 10-8a8 8 0 0 1 0 16c-4 0-6.6-2.8-10-8" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" /></svg>;
}

function Artwork() {
  const colors = ['#bfe83d', '#a7bea8', '#a9ddf0', '#fa895f', '#f3bb71', '#e9e9e7'];
  const rows = [[2,0,5,3,5,0,1,0,3,4,5,1],[1,0,4,3,2,3,2,1,1,0,5,2],[1,0,1,1,3,1,0,2,4,0,5,0]];
  return <svg className={styles.art} viewBox="0 0 1200 300" aria-hidden="true">
    {rows.flatMap((row, y) => row.map((color, x) => {
      const n = y * 12 + x;
      const shape = n % 9 === 1 ? 'M50 0a50 50 0 1 0 0 100A50 50 0 0 0 50 0z' :
        n % 13 === 6 ? 'm50 0 50 50-50 50L0 50z' :
        n % 11 === 4 ? 'M0 0h100v38a62 62 0 0 1-62 62H0z' :
        color === 3 ? 'M0 100 100 0v100z' : 'M0 0h100v100H0z';
      return <g key={n} transform={`translate(${x * 100} ${y * 100})`} fill={colors[color]}><path d={shape} /></g>;
    }))}
  </svg>;
}

export function LandingPage() {
  const [active, setActive] = useState(0);
  const [menuOpen, setMenuOpen] = useState(false);
  const [tour, setTour] = useState<'overview' | 'workflow'>('overview');
  const feature = features[active] ?? features[0]!;
  return <div className={styles.page}>
    <header className={styles.header}>
      <Link href="/welcome" className={styles.brand}><BrandMark /> BriefReady</Link>
      <nav className={menuOpen ? styles.navOpen : styles.nav} aria-label="Product navigation">
        {[['#why','Why BriefReady'],['#features','Features'],['#workflow','Workflow'],['#pricing','Pricing'],['#faq','FAQ']].map(([href, label]) =>
          <a key={href} href={href} onClick={() => setMenuOpen(false)}>{label}</a>)}
      </nav>
      <div className={styles.actions}>
        <Link href="/signin" className={styles.outline}>Sign in</Link>
        <Link href="/#new" className={styles.dark}>Open studio <ArrowRight size={16} /></Link>
        <button className={styles.menu} type="button" aria-label="Toggle navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}><Menu size={20} /></button>
      </div>
    </header>
    <main>
      <section className={styles.hero}>
        <div className={styles.heroHead}><h1>One workspace for<br />your project briefs.</h1><p>Turn client conversations into evidence-linked scope, clear decisions and a handoff you can review.</p></div>
        <div className={styles.artFrame}><div className={styles.artLabels}><span>Evidence</span><span>Decisions</span></div><Artwork /><div className={styles.artLabels}><span>Handoff</span><span>Review</span></div></div>
      </section>
      <section id="why" className={styles.section}><small>01 / Why BriefReady</small><div className={styles.split}><h2>Less time piecing together a scope.</h2><p>Keep the original request, requirements and open questions together while you review the brief.</p></div></section>
      <section id="features" className={styles.section}><small>02 / Features</small><h2>Everything around the brief.</h2>
        <div className={styles.tabs} role="group" aria-label="Explore features">{features.map((f, i) => <button key={f.title} type="button" aria-pressed={active === i} onClick={() => setActive(i)}>{f.title}</button>)}</div>
        <div className={styles.feature}><div><small>0{active + 1} / 06</small><h3>{feature.heading}</h3><p>{feature.text}</p><Link href="/#new" className={styles.dark}>Open studio <ArrowRight size={16} /></Link></div>
          <div className={styles.diagram}>{feature.steps.map((step, i) => <div key={step}><small>0{i + 1}</small><strong>{step}</strong></div>)}</div>
        </div>
      </section>
      <section id="workflow" className={styles.section}><small>03 / Workflow</small><h2>From request to review.</h2>
        <div className={styles.steps}>{[['Capture','Paste the request or attach source material.'],['Review','Check the source quotes and edit each interpretation.'],['Decide','Resolve open questions with the client.'],['Export','Prepare the reviewed brief and handoff.']].map(([title, text], i) => <article key={title}><small>0{i + 1}</small><h3>{title}</h3><p>{text}</p></article>)}</div>
      </section>
      <section id="tour" className={styles.section}><small>04 / Product tour</small><h2>See the workflow in action.</h2>
        <div className={styles.tabs}>{(['overview','workflow'] as const).map(t => <button key={t} type="button" aria-pressed={tour === t} onClick={() => setTour(t)}>{t === 'overview' ? 'Overview tour' : 'Workflow tour'}</button>)}</div>
        <video key={tour} className={styles.video} controls playsInline preload="metadata" poster={`/media/briefread-${tour}.png`} aria-label="BriefReady product tour">
          <source src={`/media/briefread-${tour}.mp4`} type="video/mp4" /><track kind="captions" src={`/media/briefread-${tour}.vtt`} srcLang="en" label="English" />
        </video>
      </section>
      <section id="examples" className={styles.section}><small>05 / Examples</small><h2>Explore a project brief.</h2>
        <div className={styles.steps}>{['E-commerce website','Promotional video','Student hostel app','SaaS brand identity'].map((name, i) => <article key={name}><small>0{i + 1}</small><h3>{name}</h3></article>)}</div>
        <Link href="/#samples" className={styles.dark}>Browse samples <ArrowRight size={16} /></Link>
      </section>
      <section id="pricing" className={styles.section}><small>06 / Pricing</small><h2>Plan details.</h2><p>Pricing and subscription terms are To be confirmed.</p><Link href="/signin" className={styles.outline}>Sign in</Link></section>
      <section id="guide" className={styles.section}><small>07 / Product guide</small><h2>Explore the workspace.</h2>
        <div className={styles.steps}>{[['Capture','/#new'],['Review','/#new'],['Studio','/#studio'],['Library','/#saved']].map(([name,href]) => <article key={name}><h3>{name}</h3><Link href={href!}>Explore</Link></article>)}</div>
      </section>
      <section id="faq" className={styles.section}><small>08 / FAQ</small><h2>Good questions.</h2>
        <details><summary>What happens when a detail is missing?</summary><p>Unstated details remain To be confirmed until you resolve them.</p></details>
        <details><summary>Can I review the source of a requirement?</summary><p>Yes. Confirmed requirements retain their source quotes and can be reviewed and edited.</p></details>
        <details><summary>Can I export my brief?</summary><p>Use the Studio handoff tools to review and export available artifacts.</p></details>
        <details><summary>How does voice input work?</summary><p>Use the microphone in a supported browser, review the transcription, then send it yourself.</p></details>
        <details><summary>Can I start without signing in?</summary><p>Yes. You can begin a brief as a guest.</p></details>
      </section>
    <section className={styles.cta}><small>BriefReady Studio</small><h2>Ready to scope your next project?</h2><Link href="/#new" className={styles.dark}>Open studio <ArrowRight size={16} /></Link></section>
    </main>
    <footer className={styles.footer}><strong>BriefReady</strong><div><Link href="/policies">Policies</Link><a href="#why">Why BriefReady</a><a href="#features">Features</a><a href="#faq">FAQ</a></div></footer>
  </div>;
}
