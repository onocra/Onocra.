// Only comparable groups contribute; never invent a score for an absent group.
export function pilotArea(gl, area){
 const rows=gl?.rows?.filter(r=>r.area===area)??[];
 if(!rows.length||rows.some(r=>!Number.isFinite(r.leap)))return null;
 const weight=rows.reduce((s,r)=>s+r.weight,0);
 return weight>0?rows.reduce((s,r)=>s+r.leap*r.weight,0)/weight:null;
}

const groupLabels={processor:['Processor','Prozessor'],memory:['Memory & storage','Arbeitsspeicher & Speicher'],actual:['Actual performance','Gemessene Leistung'],hardware:['Camera hardware','Kamerahardware'],quality:['Photo & video quality','Foto- und Videoqualität'],endurance:['Battery & endurance','Akku & Laufzeit'],charging:['Charging','Laden'],screen:['Screen technology','Bildschirmtechnik'],brightness:['Brightness','Helligkeit'],longevity:['Software longevity','Software-Langlebigkeit'],security:['Security','Sicherheit'],durability:['Design & durability','Design & Robustheit'],connections:['Connectivity','Konnektivität'],network:['SIM & network','SIM & Mobilfunknetz']};
export function pilotGroupLines(gl){
 return (gl?.rows??[]).filter(r=>groupLabels[r.name]&&Number.isFinite(r.leap)&&Math.abs(r.leap)<=100&&r.coverage>0&&r.coverage<=100).map(r=>({name:r.name,labels:groupLabels[r.name],leap:r.leap,coverage:r.coverage,interpretation:r.leap===0?['Same grade on compared criteria','Gleiche Stufe bei verglichenen Kriterien']:r.leap>0?['Higher grade on compared criteria','Höhere Stufe bei verglichenen Kriterien']:['Lower grade on compared criteria','Niedrigere Stufe bei verglichenen Kriterien']}));
}
