# Mission 07 independent intake review (2026-12-18)

Status: **evaluation package only; not approved for production integration.**
Target: PR #160 release-candidate branch, initially reviewed at `be64181626544fed3c0c4d933817c757c17d8c8b`; intake base advanced to `77e7c67428915eead8c0eb5068dbf1794dc79231`. GitHub comparison showed 6 newer commits, including the earlier 22-case V4 package. All first 22 JSON case objects are identical in the supplied 30-case package; cases 023–030 are additions, the schema adds the per-section domain, and the test suite expands existing assertions. The comparison reports no changes to engine, plan, or evaluation-adapter dependencies used in the independent tests.
Source archive SHA-256: `e41b64d77dc78d5aa2d7e1c019c2f72fc78845e9ab2f509fa410531a4351130e`.

## Verified independently

- ZIP integrity and all 8 original file checksums passed. The five original repository deliverables are unchanged; delivery metadata is retained under docs/mission07.
- Python jsonschema Draft 2020-12 validation of the 30-case fixture set succeeded.
- Node 24.24 executed all seven non-Ajv tests from the supplied test suite against the engine, plan and adapter files fetched at the exact RC SHA: 7 passed, 0 failed. Temporary local copy omitted only the Ajv import/compiler and schema-specific test because Ajv is unavailable in this workspace. This is not a claim that the original eight-test command or full npm test/build passed here.
- Independently executed all 30 fixtures with default and enabled policy options: 60/60 statuses passed, plus all defined reason and metadata assertions.
- Original suite explicitly reproduces historical defects and asserts six known baseline mismatches. When Phase A/B/C are implemented, revise those assertions into positive safety regressions and retire baseline mismatch expectations only with evidence. Do not make historical buggy behavior a release requirement.
- No production engine, profile schema, data, configuration, or non-V4 test was changed. Four previously imported V4 files are upgraded only on this isolated review branch; the RC branch itself is untouched. Archive checksum manifest under docs/mission07 retains original ZIP-relative paths. Full CI/build must run in a real checkout; direct clone failed certificate verification here and no TLS bypass was attempted.

## Additional counterexamples: do not port the reference helper verbatim

These are synthetic direct calls to `evaluateV4Rule`, independently executed with the supplied reference evaluator. The reference is a test helper, not a trusted production policy engine.

| ID | Input / counterexample | Observed | Required conservative behavior |
| --- | --- | --- | --- |
| V4-INT-01 | Applicant cohort value is an empty object; round requires non-EU residence | not_met / no_eligible_round_for_cohort | unknown when required cohort dimensions are missing; never infer exclusion |
| V4-INT-02 | Deadline belongs to programme A; legacy submission receipt explicitly belongs to B | met / submitted_before_deadline | unknown; preserve existing production programme binding; validate new receipt binding too |
| V4-INT-03 | TOEFL per-section writing minimum 99 on a 0–30 scale, otherwise qualifying score | met / test_thresholds_met | unknown for malformed threshold map, do not ignore invalid configured thresholds |
| V4-INT-04 | GRE quantitativeMin is a nonnumeric string, valid applicant score 150 | met / gre_thresholds_met | unknown for invalid thresholds; validate reviewed rule before comparing |
| V4-INT-05 | User-declared, unverified held substitute matches accepted substitute | met / accepted_substitute_documented | unknown until appropriate documentary evidence is available |
| V4-INT-06 | Supposed reviewed taxonomy code 9999 has applicant-supplied parent 071; accepted code 071 | met / field_taxonomy_subsumed | unknown; derive/validate ancestry against versioned trusted taxonomy, never trust supplied parent codes |
| V4-INT-07 | Work history is an empty array, requirement 12 months, completeness not established | not_met / work_experience_not_met | unknown unless positive evidence establishes a complete insufficient history |
| V4-INT-08 | Round has explicit future opensAt and later cutoff; evaluation time is before opening | met / applicable_round_open | do not claim open before opening; define and validate round opening field/precision in reviewed contract; unsupported opening metadata must fail closed |

Also review: conflicting legacy/new submission receipts, minute precision on new receipts, source precedence binding to the exact winning rule, ambiguous overlapping track definitions, future employment, malformed nested rule shapes, and in-progress degree level binding. These are review targets, not additional verified failures.

## Release gates

1. Preserve unknown semantics and all current trusted provenance/source gates.
2. Phase A/B production edits need separate tests and review coordinated with Freebuff. Fixes must not weaken the existing minimum-degree contradiction guard or programme-specific deadline guard.
3. Owner approval of unresolved policy decisions in POLICY-DECISIONS.md is not implied by import. Keep declared unavailability and self-reported nationality policy disabled; approved date semantics and UI labels require explicit sign-off.
4. Resolve the eight counterexamples above, add executable regressions, run real checkout full Node/evaluation/evidence tests, research freshness, build and app integration checks before enabling production V4.
5. Draft review branch targets the release candidate; never merge into main or deploy from this package intake alone.
