# GitHub CI

Before this mission, every GitHub Actions job on `2af0a85` (PR #200) was green,
including the jobs that cover D-01 to D-04. This mission added the job
`scan-webkit` and one step to the job `browser`.

The current state is always on the
[pull request's checks page](https://github.com/AfghanistanianHub/BursYar/pull/200/checks).
The final results are written in the pull request description, because a commit
cannot record its own checks. "Amplify Gen 3: bursyar (preview)" is an outside
preview build, not a test.
