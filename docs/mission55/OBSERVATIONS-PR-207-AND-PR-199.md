# Observations on PR 207 and PR 199

Found during Mission 54. Recorded for their owners. **Mission 55 fixes none of them.**

## PR 207: Pashto overlap on phones

[PR 207](https://github.com/AfghanistanianHub/BursYar/pull/207), `bccdba6941de8b976274aa43357dd4a8cc7671db`.

- **What happens:** at 390px wide in Pashto, the story counter (`.v0-story-count`) covers the last chapter link, "ناڅرګندتیا", when it has keyboard focus.
- **Cause:** the pull request sets the counter to 12px at 768px and below, with `!important`.
- **Where:** reproduced on PR 207 alone. Not seen at 320, 360 or 414px, nor in English or Dari.
- **Effect:** a keyboard user cannot fully see which link is focused.
- **Possible fix:** PR 208 met the same overlap and solved it by keeping the counter at 8px on phones. Moving the counter would keep the larger text.

Also seen, cause not investigated:

- Its Vercel previews show ERROR.
- `mission52b-low-bandwidth.mjs` exits with an error when run on PR 207 alone.

## PR 199: Admin Studio

[PR 199](https://github.com/AfghanistanianHub/BursYar/pull/199), `1e917436cedb3a2074a605f1a630eda640e90e1c`. It is based on `main`, not on the V4 candidate.

1. **Four colour settings do nothing.** `success`, `error`, `accent` and `secondary` are checked and saved but never applied to the public page. An administrator would see a successful save and no change.
2. **Text size overrides too much.** `#app p{font-size:…!important}` also resizes captions and small print.
3. **Only the first navigation link can be edited.** The `.editorial-nav a` selector replaces just the first match.
4. **Its browser check stops at the Audit screen.** `admin/browser.mjs` expects Tab to reach a control, and that screen has none.
5. **`package.json` conflicts with the candidate.** On that branch the file is a single line. [PR 201](https://github.com/AfghanistanianHub/BursYar/pull/201) builds on it and conflicts too. Keep the `overrides` from the V4 side when resolving, or the advisories come back.
