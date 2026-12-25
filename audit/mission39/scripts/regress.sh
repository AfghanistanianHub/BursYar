#!/bin/bash
# usage: regress.sh <root> <outdir> <group>
export PATH=/opt/node24/bin:$PATH PLAYWRIGHT_BROWSERS_PATH=/opt/pwb
cd $1; mkdir -p $2
r(){ n=$1; shift; s=$(date +%s); timeout 900 "$@" > $OUT/$n.log 2>&1; c=$?; echo "$n exit=$c $(( $(date +%s)-s ))s" >> $OUT/summary-$G.txt; }
OUT=$2; G=$3; : > $OUT/summary-$G.txt
V=verification
case $G in
node) r evaluation npm run -s test:evaluation; r m34-storage npm run -s test:mission34-storage; r m34-capacity npm run -s test:mission34-capacity; r release-check npm run -s release:check; r mission38 npm run -s test:mission38; r mission37 node --test $(ls tests/*mission37* engine/tests/*mission37* 2>/dev/null); r trafilatura-na true;;
emu) for t in test:emulator test:auth-emulator test:auth-browser test:auth-mission22-browser test:mission33-email test:mission34-public-beta test:mission24-journey test:mission25-persistence test:workspace; do r ${t//:/-} npm run -s $t; done;;
b1) r typography node $V/typography-probe.mjs; r browser npm run -s test:browser; for t in dashboard-browser dashboard-visual auth-feedback-browser auth-linking-browser signed-out-browser research-browser semantic-search-cancellation; do r $t node $V/$t.mjs; done;;
b2) for t in document-review-browser document-library-browser local-pdf-browser; do r $t node $V/$t.mjs; done; r m24-browser npm run -s test:mission24-browser; r m24-widths npm run -s test:mission24-widths; r doc-ocr-integration node $V/document-ocr-integration.mjs; r m25-pdf npm run -s test:mission25-pdf; r m27 npm run -s test:mission27-browser; r m31 npm run -s test:mission31-browser; r m33-two-tab npm run -s test:mission33-two-tab; r document-preview node $V/document-preview-browser.mjs; for t in public-route-matrix animation-accessibility responsive-probe document-production-gate-browser audit-remediation-browser pathfinder-map-browser; do r $t node $V/$t.mjs; done; r m38-browser npm run -s test:mission38-browser;;
esac
echo DONE >> $OUT/summary-$G.txt
