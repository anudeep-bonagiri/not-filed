# Not Filed

For Dallas County homeowners: see if a homestead exemption is on the county's roll for your home in 2024, 2025 and 2026, the last day each year can still be claimed, and the state form filled in.

Live: https://anudeepb.tech/hackathon/fintech

![Open the mailbox, answer yes, and the page shows $4,180 in school tax still open to claim and 39 days left](docs/media/claim.gif)

![Drag the date forward and the money falls as each year closes](docs/media/closing.gif)

## What the public link does

The public link holds no homes. The appraisal roll names real owners, so no home record is in this repo, on the site or in a database. The link has two things:

- County totals from my own run of the rules over the roll. They are in `lib/county.json`.
- One made-up home, 100 Sample St. It goes through the same rules, dates and form code as a real lookup, so you can see every step, watch the school tax still open to claim fall as each year closes, and download its filled Form 50-114.

There is no address box on the public link, because it could not look anything up. The page links the county's own search instead.

## What runs on a computer with the roll files

- `npm run load` reads the 2024, 2025 and 2026 certified data files from the Dallas Central Appraisal District and keeps one line per home.
- `npm run count` applies the rules to every home and writes the county totals.
- `npm run dev` serves the page with real lookups. Type an address. Each year gets a verdict. A home is flagged only when the owner is a person and the tax bill is mailed to the home. After you answer "I lived here on January 1" it shows the last day to claim each year, the school tax on the value the exemption would have removed, and a filled state Form 50-114.
- `npm test` runs 34 tests on made-up homes. They need no roll files.
- `npm run spike -- <account number>` prints one account across the three years, the form's field names and the statute sentence.

## Where the method is

- [lib/rules.ts](lib/rules.ts): `yearVerdict` decides what one year may say.
- [lib/law.ts](lib/law.ts): `lastDayToClaim` and the school tax rates, each with its source.
- [lib/form.ts](lib/form.ts): `fillForm` fills the state form.
- [scripts/count.ts](scripts/count.ts): the county count.
- [docs/PROOF.md](docs/PROOF.md): the first recorded run.

## The count

Of the homes on the 2026 roll with the same owner in 2025, 56,584 had no homestead exemption in 2025, an owner who is a person and the tax bill mailed to the home. 13,433 homes that changed owner are left out. On the 2026 roll the same rules give 65,850. The Child Poverty Action Lab estimated nearly 57,000 from the 2025 roll, as reported by [NBC DFW](https://www.nbcdfw.com/news/local/thousands-of-dallas-county-homeowners-may-be-missing-a-property-tax-break/4072463/). The totals being close does not show they are the same homes.

## Limits

- This is a student project for learning. It is not the appraisal district and not tax advice.
- The dollar figure is school tax only. City, county and other taxes are not counted. If a late claim is approved, the collector takes the tax off the bill, or refunds it if the bill was paid (Tax Code 11.431(b)).
- The roll cannot show who lives in a home, so the page asks and says "may be missing".
- The Spanish page text has not been checked by a fluent speaker. The filled form is the English one.

## Data and law

- Roll files: https://www.dallascad.org/DataProducts.aspx. Unzip each year into `data/raw/<year>/x/`.
- School tax rates: the 2024, 2025 and 2026 rate sheets at https://www.dallascad.org/TaxRates.aspx.
- Late claims: Tax Code 11.431(a). Delinquency date: Tax Code 31.02(a). School amount: Tax Code 11.13(b).
- Form: https://comptroller.texas.gov/forms/50-114.pdf, saved to `data/forms/`.

AI helped write this code. No AI model runs when you use the page.
