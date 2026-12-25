# Testing the owner's own 19-page PDF privately

**This test has not been done.** Nobody working on Missions 38 to 40 has had the
file. The 19-page results in these reports are for a made-up document.

The file must never be committed, attached to an issue or pull request, sent in
a chat, or put on staging. Everything below runs on the owner's own computer.

1. Get the code: `git fetch origin claude/project-thread-x63of0`, then
   `git checkout claude/project-thread-x63of0`.
2. Run `npm ci` and `npx playwright install chromium`.
3. Keep the PDF **outside** the repository folder, for example in Documents.
4. Turn off the internet. Reading needs no connection.
5. Run `node verification/private-scan-check.mjs "/full/path/to/file.pdf"`.
   Then run it again with `MODE=high` and with `LOW_MEMORY=1` in front.

The command reads the file in a local browser with the real reader. It prints
only counts, for example:

```
{"pages":19,"read":19,"unfinished":0,"characters":5186,"flagged":3,"seconds":11.5,"outsideRequestsBlocked":0,"uploadsBlocked":0}
```

It prints no text, picture or file name, saves nothing, blocks every request
that would leave the computer, and refuses a file inside the repository. That
line is safe to share. Anything else about the document is not.

This shows whether the file finishes, how long it takes and how many pages need
checking. It does not show whether the numbers are right: only the owner can
compare them, by reading the document in the app, signed in to their own
account, and choosing "Discard extraction" instead of saving.
Please write down only how many numbers were checked and how many were wrong.

A test on a real phone uses the app on the phone. It is still pending, and which
protected address to use is the owner's decision.
