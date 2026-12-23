// SMD-04A: immutable policy catalogue and hypothetical calendar. No scheduling or release authority.
export const PLANNING_VERSION = "SMD-04A-V1.0";
const raw = [
  ["Digital security tips","Tipps zur digitalen Sicherheit",3,"week",7,"security"],
  ["Scam and fraud alerts","Warnungen vor Betrug",null,"event",1,"security"],
  ["Elderly digital independence","Digitale Selbstständigkeit im Alter",2,"week",14,"security"],
  ["Digital parenting guidance","Digitale Erziehung",2,"week",7,"parenting"],
  ["Children and AI awareness","Kinder und KI",1,"week",14,"parenting"],
  ["Household digital empowerment","Digitale Kompetenz im Haushalt",1,"week",14,"household"],
  ["Catch the Leap","Catch the Leap – digitale Fähigkeiten",1,"week",14,"household"],
  ["Phones and tablets comparisons","Smartphone- und Tablet-Vergleiche",2,"week",14,"product"],
  ["Flagship reviews","Tests von Spitzenmodellen",1,"week",7,"product"],
  ["Model of the Month","Modell des Monats",1,"month",30,"product"],
  ["Wi-Fi and internet guidance","WLAN- und Internet-Ratgeber",1,"week",14,"household"],
  ["Computers and laptops guidance","Computer- und Laptop-Ratgeber",1,"week",30,"household"],
  ["AI and robotics developments","Entwicklungen in KI und Robotik",1,"week",7,"technology"],
  ["Cybersecurity developments","Entwicklungen in der Cybersicherheit",1,"week",7,"technology"],
  ["Peer Guidance opportunities","Möglichkeiten zur Peer-Beratung",1,"fortnight",30,"technology"],
  ["Build My Skills resources","Materialien zum Kompetenzaufbau",1,"fortnight",30,"technology"],
  ["Educational quizzes and polls","Lernquiz und Umfragen",1,"week",7,"community"],
  ["Short educational videos","Kurze Lernvideos",3,"week",30,"format"],
  ["Detailed educational videos","Ausführliche Lernvideos",1,"week",30,"format"],
  ["Latest from ONOCRA digest","Aktuelles von ONOCRA",1,"week",7,"community"],
  ["Technology buying checklists","Checklisten zum Technikkauf",1,"fortnight",30,"product"],
  ["ONOCRA philosophy and awareness","ONOCRA-Philosophie und Bewusstsein",1,"fortnight",90,"community"],
  ["Seasonal campaigns","Saisonale Kampagnen",null,"event",null,"community"],
  ["New programme announcements","Ankündigungen neuer Programme",null,"event",null,"community"],
];
export const CATEGORIES = Object.freeze(raw.map(([en,de,count,period,reviewDays,theme],i)=>Object.freeze({
  id:"SM-"+String(i+1).padStart(2,"0"),en,de,count,period,reviewDays,theme,
  state:"planned", sourceReviewAuthoritative:true,
})));
export const ALLOCATION = Object.freeze({security:30,parenting:25,product:20,household:10,technology:10,community:5});
const channels = [
  ["facebook","Facebook Page",5,"summary + canonical link","Zusammenfassung + kanonischer Link","portrait"],
  ["instagram","Instagram",3,"carousel or Reel; approved profile link","Karussell oder Reel; freigegebener Profil-Link","carousel,vertical-video"],
  ["youtube","YouTube",2,"Short; 2 detailed videos/month; approved description link","Short; 2 ausführliche Videos/Monat; freigegebener Link in der Beschreibung","vertical-video,landscape-video"],
  ["pinterest","Pinterest",5,"checklist or infographic + canonical link","Checkliste oder Infografik + kanonischer Link","pin"],
];
export const CHANNELS = Object.freeze(channels.map(([id,label,weekly,en,de,formats])=>Object.freeze({id,label,weekly,en,de,formats,state:"held"})));
export const MEDIA = Object.freeze([
  ["portrait","1080 × 1350","Educational image","Bild zum Lernen"],
  ["carousel","1080 × 1350","5–8 slides","5–8 Folien"],
  ["vertical-video","1080 × 1920","20–60 seconds","20–60 Sekunden"],
  ["landscape-video","1920 × 1080","3–10 minutes","3–10 Minuten"],
  ["pin","1000 × 1500","Checklist / infographic","Checkliste / Infografik"],
].map(([id,dimensions,en,de])=>Object.freeze({id,dimensions,en,de,rights:"required",accessibility:"alt text / relevant captions",state:"held"})));
const copy = {
  en: "[Approved title] — [Reviewed summary]. [One actionable takeaway]. [Approved destination / CTA]. [Disclosure if needed].",
  de: "[Freigegebener Titel] — [Geprüfte Zusammenfassung]. [Ein konkreter Handlungstipp]. [Freigegebenes Ziel / Handlungsaufruf]. [Hinweis falls erforderlich].",
};
export const TEMPLATES = Object.freeze(CHANNELS.flatMap(channel=>["en","de"].map(locale=>Object.freeze({
  id:"SMD-T-"+channel.id+"-"+locale,version:1,platform:channel.id,locale,format:channel[locale],media:channel.formats,
  copy:copy[locale],nativeReviewRequired:locale==="de",state:"draft-held",
}))));
export const MARKETS = Object.freeze([
  {market:"US",locale:"en",zone:"America/New_York",window:"18:00–21:00"},
  {market:"UK",locale:"en",zone:"Europe/London",window:"18:00–20:00"},
  {market:"DE",locale:"de",zone:"Europe/Berlin",window:"18:00–20:00"},
].map(Object.freeze));
// One original package per weekday; weekend items explicitly reuse those packages.
const week = [
  ["SM-01","Security", "original"],["SM-04","Parenting / children and AI","original"],
  ["SM-08","Product guidance","original"],["SM-07","Elderly / household skills","original"],
  ["SM-13","Technology advancement","original"],["SM-17","Review or quiz (reuse)","reuse"],
  ["SM-20","Weekly digest (reuse)","reuse"],
];
const DAY=86400000;
function validDate(date) {
  if(typeof date!=="string"||!/^20\d\d-\d\d-\d\d$/.test(date)) return false;
  const d=new Date(date+"T00:00:00Z");
  return Number.isFinite(d.getTime())&&d.toISOString().slice(0,10)===date;
}
export function nextMonday(now = new Date()) {
  const d = new Date(Date.UTC(now.getUTCFullYear(),now.getUTCMonth(),now.getUTCDate()));
  d.setUTCDate(d.getUTCDate()+((8-d.getUTCDay())%7));
  return d.toISOString().slice(0,10);
}
export function calendar(start) {
  if(!validDate(start)||new Date(start+"T00:00:00Z").getUTCDay()!==1) throw new Error("Select a valid Monday.");
  const first=Date.parse(start+"T00:00:00Z");
  return Array.from({length:28},(_,i)=>{
    const date=new Date(first+i*DAY).toISOString().slice(0,10);
    const [category,theme,kind]=week[i%7];
    return {id:"SMD-SLOT-"+date,date,week:Math.floor(i/7)+1,category,theme,kind,
      sourceId:"",state:"planned-held",approval:"not requested"};
  });
}
export const ALERT_RULES = Object.freeze([
  {id:"SMD-N01",rule:"Scheduled content not prepared",severity:"medium"},
  {id:"SMD-N02",rule:"Authoritative source review overdue",severity:"high"},
  {id:"SMD-N11",rule:"German approval missing",severity:"medium"},
].map(Object.freeze));
const safeCell = value => {
  let s=String(value??"");
  // Prevent formula execution, including leading whitespace/control characters.
  if(/^[\s\u0000-\u001f]*[=+\-@]/u.test(s)||/^[\t\r\n]/u.test(s)) s="'"+s;
  return '"'+s.replaceAll('"','""')+'"';
};
export function exportRows(kind,start) {
  const data = {categories:CATEGORIES,templates:TEMPLATES,media:MEDIA,calendar:kind==="calendar"?calendar(start):[]}[kind];
  if(!data||!["categories","templates","media","calendar"].includes(kind)) throw new Error("Unknown export.");
  const headers=Object.keys(data[0]);
  return "\ufeff"+[headers,...data.map(row=>headers.map(key=>row[key]))].map(row=>row.map(safeCell).join(",")).join("\r\n")+"\r\n";
}
// Pure draft import validation: no stored writes, no approvals or content-source verification.
export function validateDraftRows(rows,start) {
  const allowed=calendar(start);
  if(!Array.isArray(rows)||rows.length>28) return {ok:false,errors:["Expected at most 28 draft rows."],rows:[]};
  const errors=[],seen=new Set(),normalized=[];
  const keys=["slot_id","source_system","source_id","expected_plan_version"];
  for(const [i,row] of rows.entries()){
    const reject=message=>errors.push("Row "+(i+1)+": "+message);
    if(!row||typeof row!=="object"||Array.isArray(row)||Object.keys(row).sort().join("|")!==[...keys].sort().join("|")){reject("Unexpected or missing fields.");continue;}
    if(!allowed.some(s=>s.id===row.slot_id)||seen.has(row.slot_id)){reject("Unknown or duplicate slot.");continue;}
    seen.add(row.slot_id);
    if(row.expected_plan_version!==PLANNING_VERSION){reject("Stale plan version.");continue;}
    if(!["LFA","DG","GALLERY","PARENTING","COMMERCE","BRAND"].includes(row.source_system)||typeof row.source_id!=="string"||!(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,79}$/).test(row.source_id)){reject("Invalid source reference.");continue;}
    normalized.push({...row,state:"draft-held",sourceVerified:false});
  }
  return {ok:errors.length===0,errors,rows:errors.length?[]:normalized};
}
