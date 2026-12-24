// Descriptive comparisons are separate from approved GL scoring.
export const units={ram:'GB',storage:'GB',capacity:'mAh',refresh:'Hz',ppi:'ppi',hbm:'nits',wired:'W',wireless:'W'};
export function observedComparison(rows){
 return rows.filter(r=>Object.hasOwn(units,r.id)&&[r.existing,r.proposed].every(c=>c&&Number.isFinite(c.value)&&c.value>0&&typeof c.source==='string'&&c.source.trim())&&r.existing.basis&&r.existing.basis===r.proposed.basis).map(r=>({...r,unit:units[r.id],difference:r.proposed.value-r.existing.value,percent:100*(r.proposed.value-r.existing.value)/r.existing.value}));
}
