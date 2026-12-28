# AgencyForge

**Find clients. Audit their sites. Close them.**

AgencyForge is a $49/month bundle suite for agencies and freelancers, combining three live Moinul Studio products into one client-getting workflow:

| Step | Product | What it does |
| --- | --- | --- |
| Find | [MintCrawl Pro](https://mintcrawl.moinulstudio.xyz) | Scrape, search, map, crawl, email, extract and batch web data — 25,000 credits/month, REST API + MCP |
| Audit | [TrioForge AI Pro](https://trioforge.moinulstudio.xyz) | Full-site SEO audits (up to 20 pages), competitor comparison, client-ready PDF, fixer + writer tools |
| Close | [ClientForge Pro](https://github.com/moinul-dev/clientforge-skills) | 12 client-getting agent skills for Claude Code / Codex — outreach, proposals, follow-ups |

**Live site:** https://agencyforge.moinulstudio.xyz

## Pricing (honest maths)

- TrioForge AI Pro separately: $29 / 30 days
- MintCrawl Pro separately: $29 / 30 days
- ClientForge Pro separately: $19 one-time (Agensi)
- **AgencyForge bundle: $49 / 30 days** — ClientForge Pro delivered on first activation and yours to keep

Start free: [TrioForge homepage audit](https://trioforge.moinulstudio.xyz) (no login) and [500 free MintCrawl credits](https://mintcrawl.moinulstudio.xyz) every month.

## How activation works

There is no unified login yet — each product keeps its own account, and the site says so plainly. Pay $49 per 30 days by Binance USDT (BEP20 only) or Payoneer (contact first), or ৳3,499 per 30 days by bKash / Nagad / Rocket / Upay in Bangladesh, submit the claim form on the site with your transaction ID, and Pro is activated manually on your TrioForge + MintCrawl accounts (same email on both) with ClientForge Pro delivered by email — usually within 24 hours. No card, no auto-renewal.

## Tech

Static site + Cloudflare Pages `_worker.js` (claim intake stored in KV, hidden owner admin at `/#owner` protected by an admin key). $0-cost stack: Cloudflare Pages free tier. Payment details live in a gitignored `config.js` and are not in this repo.

Built by [Moinul Studio](https://moinulstudio.xyz).
