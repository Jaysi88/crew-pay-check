# Crew Pay Check

"See how your pay compares — built by crew, for crew."

A free, static, one-page tool for cruise ship, casino and hospitality crew. Pick a department, role, where you work and experience, enter monthly pay (USD, SGD, MYR, PHP, AED or MMK), and see whether you are below, around or above the typical range from public salary sources. Each result shows the range, the source, and a short "how to earn more" tip.

A Next Wave Fusion project. Independent; not affiliated with or endorsed by any cruise line, casino or employer.

## Files
- `index.html`, `style.css`, `app.js` - the page (no frameworks, no external fonts)
- `data.json` - roles, ranges, sources (URL + date for every range), fixed FX rates
- `sw.js` - small cache so the page works offline after the first load
- `test.js` - logic and data checks: `node test.js`

## Coverage (33 ranges)
- Cruise ships: casino dealer, senior dealer, inspector, pit boss, casino shift manager, waiter, bartender, cabin steward, cook, front desk receptionist, deck rating (AB/bosun), engine rating (oiler/motorman). Source: Crew Life at Sea salary guides.
- Singapore (land): casino dealer, gaming supervisor, casino operations manager, cage cashier, waiter, bartender, housekeeping attendant, cook, hotel receptionist. Sources: Singapore MOM Occupational Wages 2025 (25th-75th percentile gross), Jobstreet SG for cage cashier.
- Las Vegas (land): gambling dealers, supervisors of gambling services, gambling managers, waiters, bartenders, housekeeping cleaners, hotel desk clerks, cooks. Source: US BLS May 2025 via O*NET, Las Vegas metro, annual 25th-75th percentile / 12.
- Philippines (land): bartender, room attendant, cook, receptionist. Source: Jobstreet PH.

Not included because no reliable public range was found: Macau (only an average for dealers is published), UAE, Cambodia, Myanmar, casino dealer in the Philippines, cruise slot technician and cruise casino cashier (only single job ads), and salary splits by experience.

FX: fixed rates from 16 Dec 2026 (open.er-api.com). Update `fx` in data.json when refreshing.

## Changing the CV review offer
In `index.html`, the CTA card has the price `$9` and the link `mailto:jaytun2025@gmail.com?subject=CV%20review`.

## Ads
A commented `<!-- Future ad unit ... -->` slot sits between the result and the CTA card.

## Local preview
`python3 -m http.server 8765` then open http://localhost:8765/ (opening the file directly will not load data.json).

## Deploy
GitHub Pages from `main`, root folder.
