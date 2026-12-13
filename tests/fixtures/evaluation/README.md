# Synthetic evaluation fixtures

The fixture JSON and Draft 2020-12 schema come from the verified evaluation kit.
`uncertain-product-rules.md` records policy assumptions that are not settled.
The standalone review application is intentionally not part of this repository.

Run the integration with:

```sh
npm run test:evaluation:kit
```

`tests/helpers/evaluation-adapter.js` translates the synthetic scenarios into
the reviewed-rule/profile shapes accepted by `engine/deterministic.js`, then
passes results through `src/assessment-plan.js`. This is a deterministic engine
evaluation, not a test of natural-language extraction, source authentication,
free-text reasoning, or translation quality. Unsupported criteria remain
`unknown`; the test output lists those status mismatches and limitations.
