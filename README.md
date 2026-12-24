# Not Filed

For Dallas County homeowners: type your address and see if a homestead exemption is on record this year and in the last two.

## What runs today

- `npm run load` reads the 2024, 2025 and 2026 certified data files from the Dallas Central Appraisal District and keeps one line per home.
- `npm run count` applies the rules to every home and writes the county count.
- `npm run dev` serves one page. Type an address. The card shows each year's verdict. A home is flagged only when the owner is a person and the tax bill is mailed to the home. After you answer "I lived here on January 1" it shows the last day to claim each year and a filled state Form 50-114.
- `npm test` runs the rule tests.
- `npm run spike` prints one real account across the three years, the form's field names and the statute sentence.

## What it does not do yet

- No dollar figure. School tax rates are not loaded, so the page says so.
- No public link. The page reads a local extract, and says so on screen.
- The Spanish page text has not been checked by a fluent speaker. The filled form is the English one.

## Data and law

- Roll files: https://www.dallascad.org/DataProducts.aspx. Unzip each year into `data/raw/<year>/x/`.
- Late claims: Tax Code 11.431(a). Delinquency date: Tax Code 31.02(a). School amount: Tax Code 11.13(b).
- Form: https://comptroller.texas.gov/forms/50-114.pdf, saved to `data/forms/`.

AI helped write this code.
