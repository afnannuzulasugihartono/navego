// decisions.json -> site-structured-data-01

import { Link } from 'react-router';
import { seoMeta } from '../lib/seo.js';
import { TOOL_COUNT } from '../lib/tool-count.js';
import { SiteFooter, SiteHeader } from '../components/Chrome';
import { jsonLd } from '../lib/json-ld.js';
import { productPage } from '../lib/structured-data.js';

const PLANS = [
  { name: 'Starter', price: '$1', quota: '1,000 commands/day' },
  { name: 'Basic', price: '$3', quota: '3,000 commands/day' },
  { name: 'Plus', price: '$5', quota: '5,000 commands/day' },
  { name: 'Pro', price: '$7', quota: '7,000 commands/day' },
  { name: 'Advanced', price: '$9', quota: '9,000 commands/day' }
];

export function meta() {
  return seoMeta({
    title: 'Pricing — Navego',
    description: 'One payment for one month. No subscription, no auto-renewal. Pay with PayPal, including without an account, then sign in to claim your order.',
    path: '/en/harga',
    locale: 'en_US'
  });
}

const PLAN_PRICES_USD = PLANS.map((plan) => Number(plan.price.slice(1)));
const PRODUCT_SCHEMA = productPage({
  description: 'Navego pricing: one-time payment, no subscription, no auto-renewal, PayPal accepted. Starter to Advanced from $1 to $9 per month; Business $17 for six months; Enterprise $33 for one year.',
  lowPrice: Math.min(...PLAN_PRICES_USD),
  highPrice: Math.max(...PLAN_PRICES_USD, 17, 33),
  path: '/en/harga'
});

export default function EnglishPricing() {
  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: jsonLd(PRODUCT_SCHEMA) }} />
      <SiteHeader current="/en/harga" />
      <main id="main" lang="en">
        <section className="page-hero">
          <div className="wrap">
            <h1>Prices you can calculate.</h1>
            <p className="lede">One payment, valid for one month. No subscription, no hidden billing. You can pay with PayPal without an account, then sign in to claim the plan.</p>
          </div>
        </section>

        <section className="band">
          <div className="wrap">
            <h2 className="section-title">Plans</h2>
            <div className="plans plans--dense" role="list">
              {PLANS.map((plan) => (
                <section className="card plan" role="listitem" key={plan.name}>
                  <p className="plan-name">{plan.name}</p>
                  <h3 className="plan-price">{plan.price}<small> one payment, valid 1 month</small></h3>
                  <ul>
                    <li>{plan.quota}</li>
                    <li>36 browser primitives</li>
                    <li>All {TOOL_COUNT} MCP tools</li>
                  </ul>
                  <Link className="btn btn-solid btn-sm w-full" to="/en/unduh">Install free</Link>
                </section>
              ))}
            </div>
            <p className="note mt-3">Business ($17 for six months) and Enterprise ($33 for one year) are listed on the <Link to="/harga">Indonesian pricing page</Link> until this page is fully localized. No plan renews automatically.</p>
          </div>
        </section>

        <section className="band band-soft">
          <div className="wrap">
            <h2 className="section-title">What happens after payment</h2>
            <p>Sign in and claim the order once on the <Link to="/harga?checkout=success">claim page</Link>. The model provider you configure bills you directly; Navego adds no token or proxy markup.</p>
            <div className="hero-cta mt-2">
              <Link className="btn btn-solid" to="/en/unduh">Install free</Link>
              <Link className="btn btn-ghost" to="/en">Back to English home</Link>
            </div>
          </div>
        </section>
      </main>
      <SiteFooter />
    </>
  );
}
