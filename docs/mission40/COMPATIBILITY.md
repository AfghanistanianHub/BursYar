# Browsers and devices

| Browser or device | Status | What ran |
| --- | --- | --- |
| Chromium 159, desktop, headless | Tested | All browser suites, memory, network and crash tests |
| Chromium with phone-size windows (320 and 360 pixels) | Tested as a window size only | Layout, reading direction, accessibility |
| WebKit on Linux (Playwright) | Tested: all 21 checks passed (WebKit 27.2). No memory, network or crash tests | `test:mission40-browser` in CI, job `scan-webkit` |
| Safari on macOS | **Pending** | None. WebKit on Linux is not Safari |
| Safari on a real iPhone or iPad | **Pending** | None |
| Chrome on a real Android phone | **Pending** | None |
| Firefox | Not tested in this mission | None |

No simulated run is counted as a device test. No real device was available.

## Checklist for the first real devices

Use one Android phone with 3 GB of memory or less, and one iPhone. Use made-up
documents.

1. Read a photo taken with the phone's own camera at its default size.
2. Read a 19-page scan in standard mode, then with "Use less memory".
3. Switch to another app for a minute during a reading, then return.
4. Stop a reading half way. Check that finished pages stay.
5. Repeat step 2 in Dari and in Pashto.
6. Record the model, browser version, whether it finished, and the time.
