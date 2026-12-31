# Top five quick wins

Together about one day of development, plus regression checks. Full details and code are in `ISSUE-REGISTER.md`.

| # | Fix | Effort | Why it comes first |
|---|---|---|---|
| 1 | **BY-01** Darker border on form fields, through a new `--control-line` token | Half a day | A WCAG AA failure on every form, fixed mostly by one token. Needs the owner's approval of the colour |
| 2 | **BY-02** Remove the blank warning bars by landing #207 | Already written | On the main discovery screen, and it undermines trust in the real warnings |
| 3 | **BY-03** Visible focus in high-contrast mode | Under an hour | One four-line rule restores keyboard use for people who depend on that mode |
| 4 | **BY-07** Keep the uncertain-text bullet inside its panel in Dari and Pashto | Under an hour | One property, in the step where students check OCR mistakes. Pairs with the padding fix (BY-06) already in #207 |
| 5 | **BY-10** One-row tab bar in landscape | Under an hour | Gives back 50px of a 375px-high screen while reading documents |

Fixes 1, 3 and 5 were tried on the running page and worked in English, Dari and Pashto. Fix 4 was tried on an equivalent list. Fix 2 was measured on the #207 build.
