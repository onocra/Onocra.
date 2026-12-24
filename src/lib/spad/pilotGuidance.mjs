import {pilotGroupLines} from './pilotPresentation.mjs';
// Internal pilot only: advice describes compared grades, not unmeasured outcomes.
export function pilotGuidance(gl, priorities=[], profile='adult') {
 const preferred=new Set(Array.isArray(priorities)?priorities:[]);
 const areas={memory:'performance',processor:'performance',actual:'performance',hardware:'camera',quality:'camera',endurance:'battery',charging:'battery',screen:'display',brightness:'display',longevity:'software',security:'software',durability:'connectivity',connections:'connectivity',network:'connectivity'};
 const rows=pilotGroupLines(gl).sort((a,b)=>Number(preferred.has(areas[b.name]))-Number(preferred.has(areas[a.name]))||Math.abs(b.leap)-Math.abs(a.leap));
 const tip=profile==='creator'?['Check selected storage and sustained performance for your editing workflow.','Prüfen Sie Speicher und Dauerleistung für Ihre Bearbeitung.']:['Check the features you use most, actual price and remaining security support.','Prüfen Sie Ihre wichtigsten Funktionen, den tatsächlichen Preis und verbleibende Sicherheitsupdates.'];
 return {gains:rows.filter(r=>r.leap>0).slice(0,3),same:rows.filter(r=>r.leap===0).slice(0,3),losses:rows.filter(r=>r.leap<0).slice(0,3),tip};
}
