# Mission 20 — Remaining human acceptance

These conditions turn the CONDITIONAL GO into a GO. None of them can be met by automation.

1. **Owner visual acceptance against Mission 16 (M20-05, M20-01).** Compare `evidence/screenshots/before-after/` and decide whether to keep these changes:
   - scholarship cards on warm paper instead of white (`card-*.png`)
   - the "How can I trust these results?" panel on paper instead of a blue tint (`check-fa-390.png`)
   - the hero "Example analysis" pill, the larger hero labels, and the extra 24–70 px above the hero card on phones (`home-en-390.png`)
2. **Native Afghan Dari and Pashto review.** Check that these read naturally as two-line headings:
   - FA «با آنچه دارید / شروع کنید.» (documents and closing)
   - PS «له هغه څه پیل کړئ / چې لرئ.» (documents and closing)
   - the reused pill labels «ادامه به پروفایل» and «پروفایل ته دوام ورکړئ» shown above the sign-in box

   The Mission 19 `LANGUAGE-REVIEW-PENDING.md` list also applies. No approval is claimed here.
3. **Real assistive-technology smoke test.** Use VoiceOver (iOS/macOS) or NVDA on the steps in `docs/mission19/ACCESSIBILITY-REPORT.md` §4. Also check that the new "Continue to profile" pill announces as a link and moves the reading position to the profile section.
4. **One authenticated check of the AI consent states (M20-03).** On the preview or the emulator, with an unenrolled account and with `/api/ai-consent` failing, confirm the compact bar. Then confirm the full Amazon Bedrock disclosure appears before any consent can be given. Decide whether the heading should stay "Optional AI reading with Amazon Bedrock" while it is unavailable (M20-02).
5. **Carried over from Mission 18, unchanged by Mission 19:** the RC owner decisions recorded in `docs/mission18/OWNER-APPROVALS.md`, and research rows falling due on 2026-12-25 and 2026-12-28. `npm test` fails once one of them is overdue.
