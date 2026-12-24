const notes={
 ppi:{en:'Sharper text and images may help everyday reading.',de:'Schärfere Texte und Bilder können das Lesen im Alltag erleichtern.'},
 hbm:{en:'Improved outdoor brightness may help with reading messages outside.',de:'Eine höhere Helligkeit im Freien kann das Lesen von Nachrichten erleichtern.'},
 securityYears:{en:'Longer security support is valuable for banking and personal information.',de:'Längerer Sicherheitssupport ist für Bankgeschäfte und persönliche Daten wertvoll.'},
 activeHours:{en:'Longer comparable usage time may reduce charging interruptions.',de:'Eine längere vergleichbare Nutzungsdauer kann Ladeunterbrechungen reduzieren.'},
 userProtection:{en:'Review the verified improvements in spam, privacy and scam protection.',de:'Prüfen Sie die bestätigten Verbesserungen beim Spam-, Datenschutz- und Betrugsschutz.'}
};
export function guidance(result,existing,proposed,profile,lang='en'){
 const relevant=[],warnings=[];
 for(const r of result.rows)for(const f of r.features){
 if(f.comparable&&f.proposed>f.existing&&notes[f.id]&&['elder','child','teen','adult'].includes(profile)) relevant.push({id:f.id,text:notes[f.id][lang]??notes[f.id].en});
 }
 if(proposed.securityYears?.approved===true&&proposed.securityYears.value===0)warnings.push({id:'expired-security',text:lang==='de'?'Sicherheitssupport abgelaufen. Vor sensiblen Aktivitäten berücksichtigen.':'Security support has expired. Consider this before sensitive activities.'});
 return {relevant,warnings};
}
