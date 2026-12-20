# Manual research maintenance

Run `npm run research:monitor -- --help` for available options. The monitor only reads public scholarship sources; it prepares a review queue, not catalog updates. Use `--dry-run` when inspecting results without writing monitor state. State, queue, and audit output default to gitignored `artifacts/research-monitor/`. Official dates and eligibility must be checked by a reviewer before any catalog update; the existing freshness gate is unchanged.

This change does not install a schedule or provision AWS services. It uses the existing SSRF-guarded source-fetch boundary. The separate recheck tool validates each redirect and limits wire and decompressed sizes. No live student or provider data is involved.
