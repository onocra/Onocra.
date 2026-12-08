/* DP07 progressive enhancement: nothing stored or tracked. */
(() => {
  const root = document.querySelector("[data-digital-parenting]");
  if (!root || root.dataset.dpReady) return;
  root.dataset.dpReady = "yes";
  const abort = new AbortController();
  const on = (target, event, listener) => target?.addEventListener(event, listener, {signal: abort.signal});
  const one = (s) => root.querySelector(s);
  const all = (s) => [...root.querySelectorAll(s)];
  const dlg = one("[data-dp-dialog]");
  const body = one("[data-dp-dialog-content]");
  const title = one("[data-dp-dialog-title]");
  let active = null;
  const support = dlg && typeof dlg.showModal === "function";
  function restore(focus = true) {
    if (!active) return;
    const {details, content, trigger} = active;
    active = null;
    details.appendChild(content);
    details.open = false;
    if (focus && trigger?.isConnected) trigger.focus({preventScroll:true});
  }
  function close(focus = true) {
    if (dlg?.open) dlg.close();
    restore(focus);
  }
  function openReading(details, trigger, target) {
    const summary = details?.querySelector(":scope > summary");
    const content = details?.querySelector(":scope > .dp-reading-content");
    if (!support || !summary || !content) return false;
    if (active) close(false);
    title.textContent = summary.textContent.trim();
    active = {details, content, trigger:trigger || summary};
    details.open = true;
    body.replaceChildren(content);
    dlg.showModal();
    body.scrollTop = 0;
    if (target && target !== details) requestAnimationFrame(() => {
      if (dlg.open && body.contains(target)) target.scrollIntoView({block:"start"});
    });
    one("[data-dp-close]")?.focus({preventScroll:true});
    return true;
  }
  all("[data-dp-close]").forEach(b => on(b,"click",()=>close()));
  on(dlg,"close",()=>{if(!dlg.open) restore();});
  on(dlg,"click",e=>{
    if(e.target!==dlg)return;
    const r=dlg.getBoundingClientRect();
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)close();
  });
  const query = one("[data-dp-query]");
  const age = one("[data-dp-age]");
  const reset = one("[data-dp-reset]");
  const topics = all("[data-dp-topic]");
  const questions = all("[data-dp-question]");
  const domains = all("[data-dp-domain-card]");
  const status = one("[data-dp-matches]");
  let chosen = null;
  const norm = s => String(s||"").normalize("NFKD").replace(/\p{Diacritic}/gu,"").toLowerCase();
  function filterQuestions() {
    const words=norm(query.value).trim().split(/\s+/).filter(Boolean);
    const ids=chosen?.dataset.questionIds.split(" ");
    const filtering=Boolean(words.length||age.value||ids);
    let count=0;
    for(const q of questions){
      const hay=norm(q.textContent+" "+q.dataset.aliases);
      const match=(!ids||ids.includes(q.dataset.questionId))&&(!age.value||q.dataset.ages.split(" ").includes(age.value))&&words.every(w=>hay.includes(w));
      q.hidden=!match;
      if(match)count++;
    }
    for(const d of domains){
      d.hidden=!Array.from(d.querySelectorAll("[data-dp-question]")).some(q=>!q.hidden);
      const more=d.querySelector("[data-dp-more]");
      if(more){
        const has=Array.from(more.querySelectorAll("[data-dp-question]")).some(q=>!q.hidden);
        more.hidden=!has;
        if(filtering)more.open=has;else more.open=false;
      }
    }
    topics.forEach(b=>b.setAttribute("aria-pressed",String(b===chosen)));
    status.textContent=count+" "+status.dataset.label;
  }
  for(const element of [query,age,reset,...topics]) if(element) element.disabled=false;
  function resetFilters(){query.value="";age.value="";chosen=null;filterQuestions();}
  on(query,"input",filterQuestions);on(age,"change",filterQuestions);on(reset,"click",resetFilters);
  for(const b of topics)on(b,"click",()=>{chosen=chosen===b?null:b;filterQuestions();});
  const region=one("[data-dp-region]");
  const policy=one("[data-dp-policy-filter]");
  function filterPolicies(){
    for(const panel of all("[data-dp-region-panel]")){
      panel.hidden=!!region.value&&panel.dataset.dpRegionPanel!==region.value;
      for(const article of panel.querySelectorAll("[data-policy-domain]"))article.hidden=!!policy.value&&article.dataset.policyDomain!==policy.value;
      for(const group of panel.querySelectorAll(".dp-policy-group"))group.hidden=!Array.from(group.querySelectorAll("[data-policy-domain]")).some(a=>!a.hidden);
    }
  }
  on(region,"change",filterPolicies);on(policy,"change",filterPolicies);
  const motion=one("[data-dp-motion-theme]");
  const panels=all("[data-dp-motion-panel]");
  const pause = el => el.querySelectorAll("video").forEach(v=>{v.pause();});
  function filterMotion(){for(const p of panels){p.hidden=p.dataset.dpMotionPanel!==motion.value;if(p.hidden)pause(p);}}
  on(motion,"change",filterMotion);
  if(motion) filterMotion();
  for(const select of all("[data-dp-film-select]")){
    const films=Array.from(select.closest(".dp-film-list").querySelectorAll("[data-dp-film]"));
    const change=()=>films.forEach(f=>{f.hidden=f.dataset.dpFilm!==select.value;if(f.hidden)pause(f);});
    on(select,"change",change);change();
  }
  function getTarget(hash){try{return document.getElementById(decodeURIComponent(hash.slice(1)));}catch{return null;}}
  function reveal(target, trigger, requestedDomain){
    if(!target||!root.contains(target))return false;
    if(active)close(false);
    if(target.closest("[data-dp-question]")?.hidden||target.closest("[data-dp-domain-card]")?.hidden)resetFilters();
    if(target.closest("[data-policy-id]")){
      const record=target.closest("[data-policy-id]");
      region.value=record.closest("[data-dp-region-panel]").dataset.dpRegionPanel;
      policy.value="";filterPolicies();
    }else if(target.id==="regional-policies"||target.closest("[data-dp-region-panel]")){
      region.value=target.closest("[data-dp-region-panel]")?.dataset.dpRegionPanel||"";
      policy.value=requestedDomain||"";filterPolicies();
    }
    for(let el=target.parentElement;el&&el!==root;el=el.parentElement)if(el.tagName==="DETAILS")el.open=true;
    const reading=target.closest("details[data-dp-reading]");
    if(reading&&openReading(reading,trigger,target))return true;
    if(target.tagName==="DETAILS")target.open=true;
    target.scrollIntoView({block:"start"});
    return true;
  }
  on(root,"click",e=>{
    if(e.defaultPrevented||e.button!==0||e.ctrlKey||e.shiftKey||e.metaKey||e.altKey)return;
    const summary=e.target.closest("summary");
    if(summary?.parentElement?.matches("details[data-dp-reading]")&&openReading(summary.parentElement,summary)){
      e.preventDefault();return;
    }
    const link=e.target.closest("a");
    if(!link)return;
    if(link.dataset.dpLocale&&location.hash){const next=new URL(link.href);next.hash=location.hash;link.href=next.href;return;}
    const hash=link.getAttribute("href");
    if(!hash?.startsWith("#"))return;
    const target=getTarget(hash);
    if(!target||!root.contains(target))return;
    if(reveal(target,link,link.dataset.dpPolicyDomain)){
      e.preventDefault();
      history.replaceState(null,"",hash);
    }
  });
  on(window,"hashchange",()=>{if(location.hash)reveal(getTarget(location.hash));});
  if(location.hash)requestAnimationFrame(()=>reveal(getTarget(location.hash)));
  on(document,"astro:before-swap",()=>{close(false);pause(root);abort.abort();});
})();
