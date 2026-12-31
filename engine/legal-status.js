// Single source of truth for the Privacy Policy and Terms of Service state.
// The owner supplies and approves the final text separately. Until this record
// names that approval, the pages stay marked as review-only drafts and the
// server refuses public-beta enrollment, whatever the environment says.
// Never fill these fields from an automated change: approval is a human act.
export const legalStatus=Object.freeze({
 approved:false,
 version:'review-draft-2026-12-24',
 approvedBy:null,
 approvedAt:null
});
export function isLegalTextApproved(status=legalStatus){
 return status?.approved===true
  &&typeof status.version==='string'&&/^[a-z0-9][a-z0-9.-]{2,63}$/.test(status.version)&&!/draft/i.test(status.version)
  &&typeof status.approvedBy==='string'&&status.approvedBy.trim().length>1
  &&typeof status.approvedAt==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(status.approvedAt)&&Number.isFinite(Date.parse(status.approvedAt));
}
