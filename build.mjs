// Builds the multi-page site from one layout, so nav, footer and head stay identical on every page.
//   node build.mjs
// Layout: src/layout.html. Pages: src/pages/<slug>.html. Output: index.html and <slug>/index.html.
// Placeholders inside pages: {{ROOT}} (relative path to site root), {{CTA}} (shared closing band),
// {{MARQUEE:a,b,c}} (looping marquee track).
//
// Production (biddlesystems.com, repo mwb05/biddlesystems):
//   node build.mjs --prod --out=C:\Sites\biddlesystems
// Same pages and assets, minus the preview-only bits: the noindex robots tag and the "Preview" chip.
// The CSS/JS/fonts/favicon are copied next to the pages. Every link is relative, so the same output
// works at the domain root and under the GitHub Pages subpath.
import { readFileSync, writeFileSync, mkdirSync, copyFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const read = (p) => readFileSync(new URL(p, import.meta.url), 'utf8');
const HERE = fileURLToPath(new URL('.', import.meta.url));
const PROD = process.argv.includes('--prod');
const OUT = resolve(process.argv.find((a) => a.startsWith('--out='))?.slice(6) || HERE);
const ASSETS = ['styles.css', 'theme.css', 'site.css', 'heroes.css', 'script.js', 'fx.js', 'calc.js', 'favicon.svg',
  '.nojekyll', 'fonts/inter-latin.woff2', 'fonts/inter-tight-latin.woff2',
  // Home page ride (round 23): ride.js loads the vendor libraries itself, only when motion is on.
  'ride.css', 'ride.js', 'pay.js', 'consent.js', 'vendor/gsap.min.js', 'vendor/ScrollTrigger.min.js', 'vendor/lenis.min.js'];
// Analytics (2026-12-09): one Google Analytics 4 property, loaded by consent.js ONLY after the visitor
// presses Accept on the banner. The measurement ID lives in analytics.json ("ga4MeasurementId":
// "G-XXXXXXXXXX", from GA4 Admin > Data streams > Web). Empty = no banner and no tracking at all.
const GA4_ID = (JSON.parse(read('./analytics.json')).ga4MeasurementId || '').trim();
if (GA4_ID && !/^G-[A-Z0-9]{4,15}$/.test(GA4_ID)) throw new Error(`analytics.json: "${GA4_ID}" is not a GA4 measurement ID (G-XXXXXXXXXX)`);
// Google tag (2026-12-11, Matt's container GTM-M8SM3V48, destination G-JLE07D8SSP): when set, consent.js loads
// googletagmanager.com/gtm.js?id=<this> after Accept instead of gtag/js?id=<GA4 ID>. Still nothing before Accept.
const TAG_ID = (JSON.parse(read('./analytics.json')).googleTagId || '').trim();
if (TAG_ID && !/^(GTM|GT)-[A-Z0-9]{4,15}$/.test(TAG_ID)) throw new Error(`analytics.json: "${TAG_ID}" is not a Google tag ID (GTM-XXXXXXX)`);
if (TAG_ID && !GA4_ID) throw new Error('analytics.json: googleTagId needs ga4MeasurementId too (used for the opt-out flag)');
let layout = read('./src/layout.html');
if (PROD) {
  layout = layout
    .replace(/<!-- PREVIEW BUILD:[^>]*-->\r?\n/, '')
    .replace(/<meta name="robots" content="noindex, nofollow">\r?\n/, '')
    .replace(/\s*<span class="chip">Preview<\/span>/, '');
  if (/noindex|class="chip">Preview/.test(layout)) throw new Error('Preview-only markup left in the production layout');
}

const PAGES = [
  { slug: 'home', path: '', nav: 'Home', title: 'Biddle Systems | AI automation that gives small businesses their week back',
    og: 'Biddle Systems | Get your week back',
    desc: 'Done-for-you AI automation for small businesses: tell us the chore, and we build the automation, run it every day and fix it before you notice. You don\'t manage any of it.' },
  // Round 19: each service is its own page with its own hero animation (they used to be three
  // anchors on one services page). services/ stays as the side-by-side overview.
  { slug: 'automation', path: 'automation/', nav: 'Automation', title: 'Automation services | Biddle Systems',
    og: 'We build it. You get the hours back. | Biddle Systems',
    desc: 'Done-for-you automation for small businesses: we find the repetitive work, build automations inside the systems you already use, run them every day and fix problems before you notice.' },
  { slug: 'courses', path: 'courses/', nav: 'AI courses', title: 'AI proficiency courses | Biddle Systems',
    og: 'Your team, confident with AI | Biddle Systems',
    desc: 'An add-on to our automation service: hands-on AI training built around your team\'s real work: where AI fits, how to ask for what you need, how to check the result, and what never goes in.' },
  // Archer (the client portal) is off the site for now (Matt, 2026-11-19: not client facing yet).
  // src/pages/tool.html is kept so it can come back; add this entry and its SERVICES card again.
  /* { slug: 'tool', path: 'tool/', nav: 'Archer', title: 'Archer, your automation portal | Biddle Systems',
    og: 'Archer: say what you need. We build it. | Biddle Systems',
    desc: 'Archer is your automation portal: see every automation Biddle Systems runs for you, when it ran and that it is healthy, and ask for the next one by text or voice.' }, */
  { slug: 'services', path: 'services/', nav: 'All services', navHide: true, title: 'Services | Biddle Systems',
    og: 'Done for you, start to finish | Biddle Systems',
    desc: 'Done-for-you automation: we build custom automations, run and monitor them for you, and fix problems before you notice. AI courses for your team are an add-on.' },
  { slug: 'savings', path: 'savings/', nav: 'Savings', navHide: true, title: 'Savings calculator | Biddle Systems',
    og: 'How many hours are you buying back? | Biddle Systems',
    desc: 'Slide in the hours your team spends on invoices, reports, inbox and follow-ups and see the hours and dollars automation hands back each week and year.' },
  { slug: 'process', path: 'process/', nav: 'How it works', title: 'How it works | Biddle Systems',
    og: 'Days, not months | Biddle Systems',
    desc: 'From a free 30-minute audit call to your first automation running live, one task at a time, inside the systems you already use.' },
  { slug: 'proof', path: 'proof/', nav: 'Proof', title: 'Proof: Our AI Assistant | Biddle Systems',
    og: 'Proven on real businesses first | Biddle Systems',
    desc: 'Matt Biddle built his own AI agent system and uses it every day in his family\'s business. Everything Biddle Systems sells, it already does.' },
  { slug: 'about', path: 'about/', nav: 'About', title: 'About | Biddle Systems',
    og: 'The person who builds it answers the email | Biddle Systems',
    desc: 'Who Biddle Systems is, who it is a good fit for, the industries we work with, how we keep your data private, and the AI tools we build with.' },
  { slug: 'contact', path: 'contact/', nav: 'Contact', title: 'Contact | Biddle Systems',
    og: 'Tell us where the hours go | Biddle Systems',
    desc: 'Book a free 30-minute automation audit. Email support@biddlesystems.com and get a reply within a business day.' },
  // Billing (2026-11-24): pay an invoice, start the Run plan, manage a subscription. In the menu and
  // the footer, not the top bar. The forms post to the client portal, which sends the browser on to
  // Stripe Checkout; pay/success/ is where Stripe sends people back (linked from nowhere, noindex).
  { slug: 'pay', path: 'pay/', nav: 'Billing', navHide: true, title: 'Billing | Biddle Systems',
    og: 'Pay Biddle Systems | Biddle Systems',
    desc: 'Pay a Biddle Systems invoice, start the monthly Run plan or manage your subscription. Payment is taken on Stripe\'s secure checkout page.' },
  { slug: 'pay-success', path: 'pay/success/', nav: null, foot: null, noindex: true, title: 'Payment received | Biddle Systems',
    og: 'Payment received | Biddle Systems',
    desc: 'Your payment to Biddle Systems went through. Your receipt is on its way by email.' },
  // Legal pages: linked from the footer only (nav: null keeps them out of the main menu). No closing CTA band.
  { slug: 'privacy', path: 'privacy/', nav: null, foot: 'Privacy Policy', title: 'Privacy Policy | Biddle Systems',
    og: 'Privacy Policy | Biddle Systems',
    desc: 'What Biddle Systems collects when you use biddlesystems.com or the contact form, why, who processes it, and how to ask for a copy or deletion. No cookies, no ad tracking.' },
  { slug: 'terms', path: 'terms/', nav: null, foot: 'Terms of Use', title: 'Terms of Use | Biddle Systems',
    og: 'Terms of Use | Biddle Systems',
    desc: 'The terms for using biddlesystems.com: what the site is for, calculator estimates, intellectual property, disclaimers and limitation of liability.' },
  { slug: 'accessibility', path: 'accessibility/', nav: null, foot: 'Accessibility', title: 'Accessibility Statement | Biddle Systems',
    og: 'Accessibility Statement | Biddle Systems',
    desc: 'Biddle Systems aims for WCAG 2.1 Level AA across biddlesystems.com. What we do for keyboard, screen reader, contrast and motion, known limits, and how to report a problem.' },
  { slug: 'sms-terms', path: 'sms-terms/', nav: null, foot: 'SMS Terms', title: 'SMS Terms and Conditions | Biddle Systems',
    og: 'SMS Terms and Conditions | Biddle Systems',
    desc: 'Terms for the Biddle Systems SMS assistant program: who can join, how to opt in and out, message frequency and cost, and how messages are handled.' },
];
const NAV_PAGES = PAGES.filter((p) => p.nav);
const LEGAL_PAGES = PAGES.filter((p) => !p.nav && p.foot);
const FOOT_SLUGS = ['services', 'process', 'proof', 'about', 'contact', 'pay'];

const marquee = (list) => {
  const run = list.split(',').map((w) => `<span>${w.trim()}</span><span class="mq-sep">/</span>`).join('');
  return `<div class="mq-track">${run}${run}</div>`;
};

// Cross-links at the foot of each service page to the other two.
const SERVICES = [
  { slug: 'automation', num: '01 / Done for you', name: 'Automation services', text: 'We build the automations, run them every day and fix problems before you notice.' },
  { slug: 'courses', num: 'Add-on / For your team', name: 'AI proficiency courses', text: 'Hands-on training so your team uses AI well and safely.' },
];
const others = (slug) => `  <section class="section section-tight" aria-labelledby="others-title">
    <div class="container">
      <div class="section-head rv">
        <p class="eyebrow">More from Biddle Systems</p>
        <h2 class="h-display" id="others-title">Keep going.</h2>
      </div>
      <div class="explore-grid explore-2">
${SERVICES.filter((x) => x.slug !== slug).map((x, i) => `        <a class="xcard rv" href="{{ROOT}}${x.slug}/" style="--d:${i * 80}ms">
          <span class="x-num">${x.num}</span>
          <h3>${x.name}</h3>
          <p>${x.text}</p>
          <span class="x-go" aria-hidden="true"></span>
        </a>`).join('\n')}
      </div>
    </div>
  </section>`;

const cta = `  <section class="cta-band" aria-labelledby="cta-title">
    <div class="cta-glow" aria-hidden="true"></div>
    <div class="floor-wrap floor-wrap-cta" aria-hidden="true"><div class="floor"></div></div>
    <div class="container cta-inner rv">
      <p class="eyebrow">Free automation audit</p>
      <h2 class="cta-title" id="cta-title">See what could run <span class="hl">on its own</span>.</h2>
      <p class="lede-sm">A 30-minute call about your business. You leave knowing which tasks we can take off your plate, build, and run for you.</p>
      <div class="cta-row">
        <a class="btn btn-primary" href="{{ROOT}}contact/" data-magnet>Book the free audit</a>
        <a class="btn btn-ghost" href="mailto:support@biddlesystems.com">support@biddlesystems.com</a>
      </div>
    </div>
  </section>`;

for (const page of PAGES) {
  const root = '../'.repeat(page.path.split('/').filter(Boolean).length);
  const links = (indent, cls) => NAV_PAGES.filter((p) => (p.slug !== 'home' || cls === 'menu') && !(p.navHide && cls === 'nav'))
    .map((p, i) => `${indent}<a${cls === 'menu' ? ` style="--i:${i}"` : ''} href="${root}${p.path}"${p.slug === page.slug ? ' aria-current="page"' : ''}>${p.nav}</a>`).join('\n');
  let content = read(`./src/pages/${page.slug}.html`)
    .replace('{{CTA}}', cta)
    .replace('{{OTHERS}}', () => others(page.slug))
    .replace(/\{\{MARQUEE:([^}]+)\}\}/g, (m, list) => marquee(list));
  const vals = {
    GA_ID: GA4_ID, TAG_ID,
    TITLE: page.title, OG_TITLE: page.og, DESC: page.desc, PATH: page.path, SLUG: page.slug,
    NAV: links('      ', 'nav').split('\n').filter((l) => !l.includes('contact/')).join('\n'),
    MENU: links('    ', 'menu'),
    // Footer keeps a short list (Matt: "too many are listed out"); the service pages are one click away via Services.
    FOOTNAV: links('        ', 'foot').split('\n').filter((l) => FOOT_SLUGS.some((s) => l.includes(`href="${root}${s}/"`))).join('\n')
      .replace('>All services<', '>Services<'),
    LEGALNAV: LEGAL_PAGES.map((p) => `        <a href="${root}${p.path}"${p.slug === page.slug ? ' aria-current="page"' : ''}>${p.foot}</a>`).join('\n'),
    SCRIPTS: page.slug === 'savings' ? `<script src="${root}calc.js?v=12" defer></script>`
      : page.slug === 'home' ? `<script src="${root}ride.js?v=1" defer></script>`
      : page.slug.startsWith('pay') ? `<script src="${root}pay.js?v=1" defer></script>` : '',
    HEAD: page.slug === 'home' ? `<link rel="stylesheet" href="${root}ride.css?v=4">`
      : page.noindex && PROD ? '<meta name="robots" content="noindex">' : '',
    CONTENT: content,
  };
  const html = layout
    .replace(/\{\{([A-Z_]+)\}\}/g, (m, k) => {
      if (k === 'ROOT') return m;
      if (!(k in vals)) throw new Error(`No value for ${k} in ${page.slug}`);
      return vals[k];
    })
    .replace(/\{\{ROOT\}\}/g, root);
  if (/\{\{[A-Z_:]+/.test(html)) throw new Error(`Unreplaced placeholder in ${page.slug}`);
  const dir = join(OUT, page.path);
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.html'), html);
  console.log(`built ${join(dir, 'index.html')}`);
}

if (OUT !== resolve(HERE)) {
  for (const a of ASSETS) {
    mkdirSync(join(OUT, a, '..'), { recursive: true });
    copyFileSync(join(HERE, a), join(OUT, a));
    console.log(`copied ${a}`);
  }
}
