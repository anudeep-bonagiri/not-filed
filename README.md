# Not Filed

For Dallas County homeowners: see how much school tax you can still claim back for 2024, 2025 and 2026 if your homestead exemption was never filed, the last day for each year, and the state form filled in.

Live: https://anudeepb.tech/hackathon/fintech

Dallas County homeowners may be overpaying up to $73 million a year in school tax, if every home I counted qualifies. The City of Dallas runs its libraries on [about $43 million](https://dallascityhall.com/government/citymanager/Documents/Council%20Materials/26-2959A%20Ordinance.pdf).

![Up to $73 million a year in school tax, and what a homeowner gets from the county's home search, a web search and Not Filed](docs/media/ours-vs-theirs.png)

![Open the mailbox, answer yes, and the page shows $4,180 in school tax still open to claim, with 38 days left](docs/media/claim.gif)

## Use your own home

![Pick a school district, type a value, answer year by year, and the mailbox opens on your own years](docs/media/own.gif)

Press **Use my own home**. Pick your school district, type about what the home is worth, and answer for each year: did you own it and live there on January 1? You get the school tax still open to claim, the day to send it by, and the state's Form 50-114 with your answers filled in.

Nothing you type leaves the page. The form is filled in your browser. The only thing it asks the server for is the state's empty form.

It also asks if this is your main home and if you claim a homestead anywhere else, and stops if the answer means you should not send the form. If you bought after January 1, it says you may get part of that year and sends you to the district.

## The last day

The appraisal district's [homestead notice](https://www.dallascad.org/News.aspx?ID=1) says 2024 can be filed late until January 31, 2027. That is a Sunday, so the page says to send it by Friday, January 29. I use January 31 for the later years too.

The law reads one day later. Tax Code 11.431(a) allows two years after the tax became late, and 31.02(a) puts that at February 1. The district decides, so the page goes by the earlier day. Page 3 of the form says two years after the filing deadline, and that deadline is April 30. Read that way, 2024 would already be closed. The law and the district both count from the day the tax became late.

![Drag the date forward and the money falls as each year closes](docs/media/closing.gif)

## Why there is no address search on the link

The appraisal roll names real owners, so no home record is in this repo, on the site or in a database. The link holds county totals (`lib/county.json`) and one made-up home, 100 Sample St, which goes through the same rules, dates and form code. The district has [its own search](https://www.dallascad.org/SearchAddr.aspx).

On a computer that has the roll files:

- `npm run load` reads the 2024, 2025 and 2026 certified data files from the Dallas Central Appraisal District and keeps one line per home.
- `npm run count` applies the rules to every home and writes the county totals.
- `npm run dev` serves the page with real lookups. A home is flagged only when the owner is a person and the tax bill is mailed to the home.
- `npm test` runs 43 tests on made-up homes. They need no roll files.
- `npm run spike -- <account number>` prints one account across the three years, the form's field names and the statute sentence.

## Where the method is

- [lib/law.ts](lib/law.ts): the last day, the day to send by, and the school tax rates, each with its source.
- [lib/claim.ts](lib/claim.ts): what a person's answers mean for each year.
- [lib/form.ts](lib/form.ts): fills the state form.
- [lib/rules.ts](lib/rules.ts): `yearVerdict` decides what one year on the roll may say.
- [scripts/count.ts](scripts/count.ts): the county count.
- [docs/PROOF.md](docs/PROOF.md): the first recorded run.

## The count, and what is wrong with it

Of the homes on the 2026 roll with the same owner in 2025, 56,584 had no homestead exemption in 2025, an owner who is a person and the tax bill mailed to the home. On the 2026 roll the same rules give 65,850.

The money: 2025 school tax on the value the exemption takes off, at each home's own district rate, up to its value, and only the first owner's share when several own it.

| Tax year | All the homes counted | Without shared owner names |
|---|---|---|
| 2024 | $55.9 million, 51,441 homes | $48.6 million, 44,669 homes |
| 2025 | $83.7 million, 56,584 homes | $73.1 million, 49,289 homes |
| 2026 | $98.0 million, 65,850 homes | $86.3 million, 57,737 homes |

[scripts/count.ts](scripts/count.ts) adds it up from the extract. [scripts/check_money.py](scripts/check_money.py) counts again from the raw files and the district's rate sheets, and lands within $1 of it for every year (`npm run check-money`).

The table in the picture was checked on December 24, 2026. The county's page for a home, tried on one owned by a company, shows no amount to claim, no last day, and prints a form with the account number but no tax years. Two web searches gave the last day for 2024, average savings and no filled form. The county also takes claims [online](https://www.dallascad.org/SearchAddr.aspx), for free.

The Child Poverty Action Lab estimated nearly 57,000 from the 2025 roll, as reported by [NBC DFW](https://www.nbcdfw.com/news/local/thousands-of-dallas-county-homeowners-may-be-missing-a-property-tax-break/4072463/). They also have [a map](https://dallashomesteads.tools.cpal.org). The totals being close does not show they are the same homes.

It may count too many. The roll cannot show who lives in a home. 7,295 of the 56,584 share an owner name with a home that already has a homestead: some are second homes, some are just common names.

It may miss some. Homes owned by a trust, an estate or a company are left out, though some trusts and heirs do qualify. So are 13,433 homes that changed owner. The roll is one snapshot a year, so it cannot tell a home that never had the exemption from one that lost it.

## Limits

- This is a student project for learning. It is not the appraisal district and not tax advice.
- The dollar figure is school tax only. City, county and other taxes are not counted. If a late claim is approved, the collector takes the tax off the bill, or refunds it if the bill was paid (Tax Code 11.431(b)).
- It handles the general homestead exemption. People 65 or older or disabled can get more, and the page tells them to tick that box too.
- The form still needs your ID number, birth date, a few yes or no answers and your signature. The page lists what is left.
- The Spanish page text has not been checked by a fluent speaker. The filled form is the English one.

## Data and law

- Roll files: https://www.dallascad.org/DataProducts.aspx. Unzip each year into `data/raw/<year>/x/`.
- School tax rates: the 2024, 2025 and 2026 rate sheets at https://www.dallascad.org/TaxRates.aspx.
- Late claims: Tax Code 11.431. Delinquency date: 31.02(a). School amount: 11.13(b). Bought after January 1: 11.42(f) and 11.43(d). Taxed back: 11.43(i).
- Form: https://comptroller.texas.gov/forms/50-114.pdf, saved to `data/forms/`.

AI helped write this code. No AI model runs when you use the page.
