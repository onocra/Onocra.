// Internal pilot: VM indices are relative to the proposed model, neutral at 50.
const labels=[['Price','Preis'],['Performance value','Leistung fürs Geld'],['Useful features','Nützliche Funktionen'],['Battery value','Akku fürs Geld']];
export function pilotValueGuidance(vm){
 return labels.flatMap((label,i)=>{
  const value=vm?.parts?.[i]; const coverage=vm?.coverage?.[i]??(vm?.partial?0:1);
  if(!Number.isFinite(value)||value<0||value>100||!Number.isFinite(coverage)||coverage<=0||coverage>1)return [];
  const direction=value>=55?'proposed':value<=45?'existing':'comparable';
  return [{label,value,coverage,direction,interpretation:direction==='proposed'?['Favours the primary model','Spricht für das Hauptmodell']:direction==='existing'?['Favours the alternative','Spricht für die Alternative']:['Comparable value','Vergleichbarer Wert']}];
 });
}
