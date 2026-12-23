(() => {
"use strict";
const currentNumberLocale = () => window.GKE_I18N?.getLanguage?.()==="fa" ? "fa-IR" : "en-US";
const esc = (v) => String(v ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const prettyNum = (v) => new Intl.NumberFormat(currentNumberLocale()).format(Number(v || 0));
const categoryName = {religion_or_religious_movement:"Ø¯ÛŒÙ† Ùˆ Ø¬Ù†Ø¨Ø´â€ŒÙ‡Ø§ÛŒ Ø¯ÛŒÙ†ÛŒ", culture:"Ù…ÛŒØ±Ø§Ø« ÙØ±Ù‡Ù†Ú¯ÛŒ", philosophy:"ÙÙ„Ø³ÙÙ‡"};
const categoryNameEn = {religion_or_religious_movement:"Religions and religious movements", culture:"Cultural heritage", philosophy:"Philosophy"};
const familyName = {article_or_serial_content:"Ù…Ù‚Ø§Ù„Ù‡ / Ù…Ø­ØªÙˆØ§ÛŒ Ø§Ø¯ÙˆØ§Ø±ÛŒ",book_or_book_component:"Ú©ØªØ§Ø¨ / Ø§Ø¬Ø²Ø§ÛŒ Ú©ØªØ§Ø¨",manuscript_or_inscription:"Ù†Ø³Ø®Ù‡ / Ú©ØªÛŒØ¨Ù‡",newspaper_page:"ØµÙØ­Ù‡Ù” Ø±ÙˆØ²Ù†Ø§Ù…Ù‡",other_scholarly_or_catalogued_work:"Ø³Ø§ÛŒØ± Ø¢Ø«Ø§Ø±",text_edition:"ÙˆÛŒØ±Ø§ÛŒØ´ Ù…ØªÙ†",textual_corpus_group:"Ú¯Ø±ÙˆÙ‡ Ù¾ÛŒÚ©Ø±Ù‡Ù” Ù…ØªÙ†ÛŒ"};
const familyNameEn = {article_or_serial_content:"Article / serial content",book_or_book_component:"Book / book component",manuscript_or_inscription:"Manuscript / inscription",newspaper_page:"Newspaper page",other_scholarly_or_catalogued_work:"Other scholarly or catalogued work",text_edition:"Text edition",textual_corpus_group:"Textual corpus group"};
const categoryTitle = key => (currentNumberLocale()==="en-US"?categoryNameEn:categoryName)[key]||key;
const familyTitle = key => (currentNumberLocale()==="en-US"?familyNameEn:familyName)[key]||key;
const sourceLabels = {OpenAlex:"OpenAlex",Crossref:"Crossref",ProjectGutenberg:"Project Gutenberg",OpenITI:"OpenITI",PapyriInfoDCLP:"Papyri.info DCLP",PerseusCanonical:"Perseus Canonical",LibraryOfCongress:"Library of Congress",InternetArchive:"Internet Archive",ChroniclingAmerica:"Chronicling America",ScaifeATLAS:"Scaife ATLAS",OpenLibrary:"Open Library"};
const state = {data:null,demoMode:false,fullNetworkSnapshot:null,researchNotebook:{},compareIds:[],networkMetrics:new Map(),currentView:"graph",selectedId:null,nodes:[],edges:[],nodeById:new Map(),degreeById:new Map(),isolatedCount:0,positions:[],visibleNodes:[],visibleEdges:[],hovered:null,dragging:null,panning:false,camera:{scale:1,x:0,y:0},pointer:{x:0,y:0},cloud:{base:"https://gke-mobile.gke-global-knowledge.workers.dev",token:""},models:[],editingModelId:null,activeModelId:"",historyCategory:"all",canvasWidth:0,canvasHeight:0,graphReady:false};
function $(id) { return document.getElementById(id); }
function toast(message,duration=3600){const box=document.createElement("div");box.className="toast";box.textContent=message;$("toastRegion").appendChild(box);setTimeout(()=>box.remove(),duration);}
function setStatus(message){$("footerState").textContent=message;}
function dateShort(iso){const locale=window.GKE_I18N?.getLanguage?.()==="fa"?"fa-IR":"en-US";if(!iso)return locale==="en-US"?"Unknown":"Ù†Ø§Ù…Ø´Ø®Øµ";const d=new Date(iso);if(Number.isNaN(d.getTime()))return String(iso).slice(0,10);return new Intl.DateTimeFormat(locale,{year:"numeric",month:"short",day:"numeric",timeZone:"UTC"}).format(d);}
function yearText(value){if(value===null||value===undefined||value==="")return"Ù†Ø§Ù…Ø´Ø®Øµ";const n=Number(value);if(n<0)return `${prettyNum(Math.abs(n))} Ù¾ÛŒØ´ Ø§Ø² Ù…ÛŒÙ„Ø§Ø¯`;if(n===0)return"Ø³Ø§Ù„ ØµÙØ± (Ù†Ø§Ù…Ø¹ØªØ¨Ø± Ø¯Ø± Ù‚Ø±Ø§Ø±Ø¯Ø§Ø¯ ØªØ§Ø±ÛŒØ®)";return `${prettyNum(n)} Ù…ÛŒÙ„Ø§Ø¯ÛŒ`;}
function sourceTitle(k){return sourceLabels[k]||k;}
function clamp(v,a,b){return Math.max(a,Math.min(b,v));}
function computeNetworkMetrics(){
  const ids=state.nodes.map(n=>n.id),neighbors=new Map(ids.map(id=>[id,new Set()])),weightedNeighbors=new Map(ids.map(id=>[id,new Map()])),weights=new Map(ids.map(id=>[id,0]));
  for(const edge of state.edges){
    if(!neighbors.has(edge.source)||!neighbors.has(edge.target))continue;
    const w=Math.max(1,Number(edge.document_frequency)||1);
    neighbors.get(edge.source).add(edge.target);neighbors.get(edge.target).add(edge.source);
    weightedNeighbors.get(edge.source).set(edge.target,w);weightedNeighbors.get(edge.target).set(edge.source,w);
    weights.set(edge.source,weights.get(edge.source)+w);weights.set(edge.target,weights.get(edge.target)+w);
  }
  const count=ids.length,damping=.85;let rank=new Map(ids.map(id=>[id,count?1/count:0]));
  for(let iteration=0;iteration<28;iteration++){
    const next=new Map(ids.map(id=>[id,count?(1-damping)/count:0]));let dangling=0;
    for(const id of ids){const total=weights.get(id)||0;if(!total){dangling+=rank.get(id)||0;continue;}
      const share=damping*(rank.get(id)||0)/total;
      for(const [other,w] of weightedNeighbors.get(id))next.set(other,next.get(other)+share*w);
    }
    if(count&&dangling){const add=damping*dangling/count;for(const id of ids)next.set(id,next.get(id)+add);}
    rank=next;
  }
  const result=new Map();
  for(const id of ids){
    const adjacent=[...neighbors.get(id)],k=adjacent.length;let triangles=0;
    for(let i=0;i<k;i++)for(let j=i+1;j<k;j++)if(neighbors.get(adjacent[i])?.has(adjacent[j]))triangles++;
    result.set(id,{degree:k,weightedDegree:weights.get(id)||0,pageRank:rank.get(id)||0,clustering:k<2?0:(2*triangles)/(k*(k-1))});
  }
  return result;
}
function rebuildNetworkState(){
  if(!state.data?.network)return;
  const source=state.fullNetworkSnapshot||{nodes:state.data.network.nodes||[],edges:state.data.network.edges||[],topK:state.data.network.topK||1000};
  let nodes=source.nodes,edges=source.edges;
  if(state.demoMode){
    nodes=[...source.nodes].sort((a,b)=>(Number(b.source_balanced_score)||Number(b.document_frequency)||0)-(Number(a.source_balanced_score)||Number(a.document_frequency)||0)).slice(0,100);
    const ids=new Set(nodes.map(n=>n.id));
    edges=[...source.edges].filter(e=>ids.has(e.source)&&ids.has(e.target)).sort((a,b)=>(Number(b.document_frequency)||0)-(Number(a.document_frequency)||0)).slice(0,250);
  }
  state.data.network.nodes=nodes;state.data.network.edges=edges;state.data.network.topK=state.demoMode?100:(source.topK||1000);
  state.nodes=nodes.map((n,i)=>({...n,idx:i}));state.edges=edges;
  state.nodeById=new Map(state.nodes.map(n=>[n.id,n]));state.degreeById=new Map(state.nodes.map(n=>[n.id,0]));
  state.edges.forEach(e=>{state.degreeById.set(e.source,(state.degreeById.get(e.source)||0)+1);state.degreeById.set(e.target,(state.degreeById.get(e.target)||0)+1);});
  state.isolatedCount=state.nodes.filter(n=>(state.degreeById.get(n.id)||0)===0).length;state.networkMetrics=computeNetworkMetrics();state.selectedId=chooseInitialNode()?.id||null;state.positions=[];
}
function setDemoMode(enabled,refresh=true){
  state.demoMode=!!enabled;
  if(!state.data)return;
  rebuildNetworkState();
  const topK=$("graphTopK");if(topK){Array.from(topK.options).forEach(o=>{o.disabled=state.demoMode&&Number(o.value)>100;});topK.value=state.demoMode?"100":String(state.data.network.topK||1000);}
  const banner=$("demoBanner");if(banner)banner.hidden=!state.demoMode;
  if($("demoBannerText"))$("demoBannerText").textContent=currentNumberLocale()==="en-US"?"Local sample Â· "+prettyNum(state.nodes.length)+" concepts Â· "+prettyNum(state.edges.length)+" links Â· cloud and AI calls off":"Ù†Ù…ÙˆÙ†Ù‡Ù” Ù…Ø­Ù„ÛŒ Â· "+prettyNum(state.nodes.length)+" Ù…ÙÙ‡ÙˆÙ… Â· "+prettyNum(state.edges.length)+" Ø±Ø§Ø¨Ø·Ù‡ Â· Ù¾Ø±Ø¯Ø§Ø²Ø´ Ø§Ø¨Ø±ÛŒ Ùˆ Ù‡ÙˆØ´ Ù…ØµÙ†ÙˆØ¹ÛŒ ØºÛŒØ±ÙØ¹Ø§Ù„";
  if($("connectionState"))$("connectionState").innerHTML=state.demoMode?"<i style='background:#eabf60'></i> DEMO Â· local only":"<i></i> local data";
  if(refresh){
    if($("isolatedCount"))$("isolatedCount").textContent=prettyNum(state.isolatedCount);
    renderAll();renderModels();
    $("footerCounts").textContent=currentNumberLocale()==="en-US"?prettyNum(state.nodes.length)+" nodes Â· "+prettyNum(state.edges.length)+" links":prettyNum(state.nodes.length)+" Ú¯Ø±Ù‡ Â· "+prettyNum(state.edges.length)+" Ø±Ø§Ø¨Ø·Ù‡";
    setStatus(state.demoMode?"Demo mode Â· local snapshot":"Ø¯Ø§Ø¯Ù‡â€ŒÙ‡Ø§ Ø¢Ù…Ø§Ø¯Ù‡â€ŒØ§Ù†Ø¯");
    state.positions=[];setupCanvas();graphFilter();
  }
}
window.GKE_DEMO={activate:()=>setDemoMode(true),deactivate:()=>setDemoMode(false),isActive:()=>state.demoMode};
async function loadData(){setStatus("Ø¯Ø±ÛŒØ§ÙØª Ø¯Ø§Ø¯Ù‡â€ŒÙ‡Ø§â€¦");try{let data=window.GKE_DATA;if(!data){const res=await fetch(`./data/gke-dashboard.json?v=${Date.now()}`,{cache:"no-store"});if(!res.ok)throw new Error(`HTTP ${res.status}`);data=await res.json();}if(window.GKE_NATIVE){state.cloud.base=window.GKE_NATIVE.getBackendUrl()||state.cloud.base;state.cloud.token=window.GKE_NATIVE.getApiToken()||"";if(typeof window.GKE_NATIVE.getModelProviders==="function"){try{state.models=JSON.parse(window.GKE_NATIVE.getModelProviders()||"[]");}catch(e){state.models=[];}}}state.data=data;state.fullNetworkSnapshot=state.fullNetworkSnapshot||{nodes:[...(data.network.nodes||[])],edges:[...(data.network.edges||[])],topK:data.network.topK||1000};if(state.demoMode)setDemoMode(true,false);if(data.network.minimumEdgeFrequency&&$("edgeThreshold")&&Array.from($("edgeThreshold").options).some(o=>Number(o.value)===Number(data.network.minimumEdgeFrequency)))$("edgeThreshold").value=String(data.network.minimumEdgeFrequency);if(data.network.dateFilter){if(data.network.dateFilter.start_year!==undefined)$("graphStartYear").value=data.network.dateFilter.start_year??"";if(data.network.dateFilter.end_year!==undefined)$("graphEndYear").value=data.network.dateFilter.end_year??"";}rebuildNetworkState();if($("graphTopK")){$("graphTopK").value=state.demoMode?"100":String(state.data.network.topK||1000);Array.from($("graphTopK").options).forEach(o=>{o.disabled=state.demoMode&&Number(o.value)>100;});}if($("isolatedCount"))$("isolatedCount").textContent=prettyNum(state.isolatedCount);renderAll();renderModels();setStatus(state.demoMode?"Demo mode Â· local snapshot":"Ø¯Ø§Ø¯Ù‡â€ŒÙ‡Ø§ Ø¢Ù…Ø§Ø¯Ù‡â€ŒØ§Ù†Ø¯");$("connectionState").innerHTML=state.demoMode?"<i style='background:#eabf60'></i> DEMO Â· local only":"<i></i> Ø¯Ø§Ø¯Ù‡Ù” Ù…Ø­Ù„ÛŒ";if($("localDataLabel"))$("localDataLabel").textContent="Ø¢Ù…Ø§Ø¯Ù‡ Ùˆ Ù…Ø­Ù„ÛŒ";if($("storageTrack"))$("storageTrack").style.width="100%";$("footerCounts").textContent=currentNumberLocale()==="en-US"?prettyNum(state.nodes.length)+" nodes Â· "+prettyNum(state.edges.length)+" links":prettyNum(state.nodes.length)+" Ú¯Ø±Ù‡ Â· "+prettyNum(state.edges.length)+" Ø±Ø§Ø¨Ø·Ù‡";$("graphLoading").classList.add("hidden");state.graphReady=true;setupCanvas();graphFilter();}catch(e){console.error(e);$("graphLoading").textContent="Ø¯Ø§Ø¯Ù‡Ù” Ø¯Ø§Ø´Ø¨ÙˆØ±Ø¯ Ø¨Ø§Ø±Ú¯Ø°Ø§Ø±ÛŒ Ù†Ø´Ø¯Ø› Ø§Ø¨ØªØ¯Ø§ build_dashboard_data.py Ø±Ø§ Ø§Ø¬Ø±Ø§ Ú©Ù†ÛŒØ¯.";setStatus("Ø®Ø·Ø§ Ø¯Ø± Ø¯Ø±ÛŒØ§ÙØª Ø¯Ø§Ø¯Ù‡â€ŒÙ‡Ø§");toast("Ø¨Ø§Ø±Ú¯Ø°Ø§Ø±ÛŒ Ø¯Ø§Ø¯Ù‡ Ù†Ø§Ù…ÙˆÙÙ‚ Ø¨ÙˆØ¯. Ù…Ø³ÛŒØ± web/data Ø±Ø§ Ø¨Ø±Ø±Ø³ÛŒ Ú©Ù†ÛŒØ¯.");}}
function chooseInitialNode(){return state.nodes.find(n=>/relativity|philosophy/i.test(n.label||""))||[...state.nodes].sort((a,b)=>(b.document_frequency||0)-(a.document_frequency||0))[0];}
function renderAll(){renderMiniSources();renderGraphMetrics();renderInspector();renderHistory();renderSources();renderEvidence();}
function renderMiniSources(){const src=Object.entries(state.data.catalogue.recordsBySource||{}).sort((a,b)=>b[1]-a[1]).slice(0,6);$("sourceMiniList").innerHTML=src.map(([name,count])=>`<div class="source-mini-item"><span><i class="source-bullet"></i>${esc(sourceTitle(name))}</span><b>${prettyNum(count)}</b></div>`).join("");}
function renderGraphMetrics(){const n=state.nodes.length,e=state.edges.length;$("graphNodeCount").textContent=prettyNum(n);$("graphEdgeCount").textContent=prettyNum(e);$("graphDate").textContent=`snapshot ${dateShort(state.data.network.generatedAt)}`;$("graphMethod").textContent=(currentNumberLocale()==="en-US"?"Ranking method: ":"Ø±ÙˆØ´ Ø±ØªØ¨Ù‡â€ŒØ¨Ù†Ø¯ÛŒ: ")+state.data.network.rankingMethod;$("edgeMeaning").textContent=state.data.network.edgeSemantics||"";$("localDataLabel").textContent=currentNumberLocale()==="en-US"?prettyNum(n)+" concepts":prettyNum(n)+" Ù…ÙÙ‡ÙˆÙ…";const tree=document.querySelector('.tree-item[data-view="graph"] small');if(tree)tree.textContent=prettyNum(n);window.GKE_I18N?.translateTree(document.querySelector(".main-content"));}
function currentSelected(){return state.nodeById.get(state.selectedId)||chooseInitialNode();}
function renderInspector(){const node=currentSelected();if(!node)return;$("selectedConcept").innerHTML=`<div class="selected-icon">â—ˆ</div><div><span>${currentNumberLocale()==="en-US"?"Selected concept":"Ù…ÙÙ‡ÙˆÙ… Ù…Ù†ØªØ®Ø¨"}</span><strong>${esc(node.label)}</strong></div>`;$("inspectorMetrics").innerHTML=`<div class="metric-box"><strong>${prettyNum(node.document_frequency)}</strong><span>${currentNumberLocale()==="en-US"?"Co-occurrence records":"Ø§Ø³Ù†Ø§Ø¯ Ù‡Ù…â€ŒØ±Ø®Ø¯Ø§Ø¯"}</span></div><div class="metric-box"><strong>${prettyNum(node.source_coverage_count)}</strong><span>${currentNumberLocale()==="en-US"?"Covering sources":"Ù…Ù†Ø¨Ø¹ Ù¾ÙˆØ´Ø´â€ŒØ¯Ù‡Ù†Ø¯Ù‡"}</span></div><div class="metric-box"><strong>${Number(node.corpus_prevalence_pct||0).toLocaleString(currentNumberLocale(),{maximumFractionDigits:3})}%</strong><span>${currentNumberLocale()==="en-US"?"Corpus frequency":"ÙØ±Ø§ÙˆØ§Ù†ÛŒ Ø¯Ø± Ù¾ÛŒÚ©Ø±Ù‡"}</span></div><div class="metric-box"><strong>${Number(node.source_balanced_score||0).toLocaleString(currentNumberLocale(),{maximumFractionDigits:2})}</strong><span>${currentNumberLocale()==="en-US"?"Source-balanced score":"Ø§Ù…ØªÛŒØ§Ø² Ù…ØªÙˆØ§Ø²Ù† Ù…Ù†Ø¨Ø¹"}</span></div>`;const graphMetric=state.networkMetrics.get(node.id)||{degree:0,weightedDegree:0,pageRank:0,clustering:0};$("networkMetrics").innerHTML=`<div class="network-metric"><b>${prettyNum(graphMetric.degree)}</b><span>Degree</span></div><div class="network-metric"><b>${Number(graphMetric.pageRank*1000).toFixed(3)}</b><span>PageRank Ã— 1,000</span></div><div class="network-metric"><b>${Number(graphMetric.clustering).toFixed(2)}</b><span>Clustering</span></div>`;renderResearchActions();const rel=state.edges.filter(e=>e.source===node.id||e.target===node.id).sort((a,b)=>(b.document_frequency||0)-(a.document_frequency||0));$("neighborCount").textContent=prettyNum(rel.length)+" "+(currentNumberLocale()==="en-US"?"links":"Ø±Ø§Ø¨Ø·Ù‡");$("neighbors").innerHTML=rel.slice(0,10).map(e=>{const id=e.source===node.id?e.target:e.source,n=state.nodeById.get(id);return n?`<button class="neighbor-item" data-node="${esc(id)}"><i class="n-dot"></i><span class="n-name">${esc(n.label)}</span><b class="n-value">${prettyNum(e.document_frequency)}</b></button>`:"";}).join("")||`<div class="inspector-note">Ø¨Ø±Ø§ÛŒ Ø§ÛŒÙ† Ù…ÙÙ‡ÙˆÙ… Ø±Ø§Ø¨Ø·Ù‡â€ŒØ§ÛŒ Ø¯Ø± Ø´Ø¨Ú©Ù‡Ù” ÙØ¹Ù„ÛŒ Ø«Ø¨Øª Ù†Ø´Ø¯Ù‡ Ø§Ø³Øª.</div>`;const coverage=Object.entries(state.data.network.sourceDocumentTotals||{}).sort((a,b)=>b[1]-a[1]).slice(0,4);const max=coverage[0]?.[1]||1;$("sourceCoverage").innerHTML=coverage.map(([name,count])=>`<div class="coverage-line"><span>${esc(sourceTitle(name))}</span><b>${prettyNum(count)}</b></div><div class="bar-track"><i class="bar-fill" style="display:block;width:${count/max*100}%"></i></div>`).join("");$("inspectorNote").textContent=currentNumberLocale()==="en-US"?
 "This node is a \""+(node.kind||"concept")+"\". Source-balanced and raw-frequency scores are descriptive indicators; neither measures scientific validity or historical influence.":
 "Ø§ÛŒÙ† Ú¯Ø±Ù‡ Ø§Ø² Ù†ÙˆØ¹ Â«"+(node.kind||"Ù…ÙÙ‡ÙˆÙ…")+"Â» Ø§Ø³Øª. Ø§Ù…ØªÛŒØ§Ø² Ù…ØªÙˆØ§Ø²Ù† Ù…Ù†Ø¨Ø¹ Ùˆ ÙØ±Ø§ÙˆØ§Ù†ÛŒ Ø®Ø§Ù… Ø¯Ùˆ Ø´Ø§Ø®Øµ ØªÙˆØµÛŒÙÛŒ Ù‡Ø³ØªÙ†Ø¯Ø› Ù‡ÛŒÚ†â€ŒÚ©Ø¯Ø§Ù… Ø¨Ù‡â€ŒØªÙ†Ù‡Ø§ÛŒÛŒ Ø§Ø¹ØªØ¨Ø§Ø± Ø¹Ù„Ù…ÛŒ ÛŒØ§ ØªØ£Ø«ÛŒØ± ØªØ§Ø±ÛŒØ®ÛŒ Ø±Ø§ Ø§Ù†Ø¯Ø§Ø²Ù‡ Ù†Ù…ÛŒâ€ŒÚ¯ÛŒØ±Ù†Ø¯.";window.GKE_I18N?.translateTree($("rightInspector"));$("neighbors").querySelectorAll("[data-node]").forEach(b=>b.addEventListener("click",()=>selectNode(b.dataset.node)));}
const RESEARCH_NOTEBOOK_KEY="gke.research-notebook.v1";
function loadResearchNotebook(){try{const saved=JSON.parse(localStorage.getItem(RESEARCH_NOTEBOOK_KEY)||"{}");if(saved.schema==="gke-research-notebook"&&saved.version===1){state.researchNotebook=Object.fromEntries((saved.items||[]).filter(x=>x&&typeof x.id==="string").slice(0,1000).map(x=>[x.id,{id:x.id,label:String(x.label||x.id).slice(0,180),note:String(x.note||"").slice(0,6000),savedAt:x.savedAt||null}]));state.compareIds=Array.isArray(saved.compareIds)?saved.compareIds.filter(id=>typeof id==="string").slice(0,2):[];}}catch(error){console.warn("Research notebook could not be loaded",error);}}
function persistResearchNotebook(){try{localStorage.setItem(RESEARCH_NOTEBOOK_KEY,JSON.stringify({schema:"gke-research-notebook",version:1,items:Object.values(state.researchNotebook),compareIds:state.compareIds,updatedAt:new Date().toISOString()}));return true;}catch(error){toast("Notebook save failed: "+error.message);return false;}}
function renderResearchActions(){const node=currentSelected();if(!node)return;const saved=!!state.researchNotebook[node.id],compared=state.compareIds.includes(node.id);const save=$("saveSelectedConcept"),compare=$("compareSelectedConcept");if(save){save.textContent=saved?"â˜… Saved":"â˜† Save concept";save.setAttribute("aria-pressed",String(saved));save.title=saved?"Remove from research notebook":"Save concept to research notebook";}if(compare){compare.textContent=compared?"âœ“ In comparison":"â‡„ Compare";compare.setAttribute("aria-pressed",String(compared));}}
function toggleSavedConcept(id=state.selectedId){const node=state.nodeById.get(id);if(!node)return;if(state.researchNotebook[id]){delete state.researchNotebook[id];state.compareIds=state.compareIds.filter(x=>x!==id);toast("Concept removed from notebook.");}else{state.researchNotebook[id]={id,label:node.label,note:"",savedAt:new Date().toISOString()};toast("Concept saved to your notebook.");}persistResearchNotebook();renderResearchActions();if(!$('researchModal').hidden)renderResearchDesk();}
function addConceptToComparison(id=state.selectedId){const node=state.nodeById.get(id);if(!node)return;if(state.compareIds.includes(id))state.compareIds=state.compareIds.filter(x=>x!==id);else{if(state.compareIds.length===2)state.compareIds.shift();state.compareIds.push(id);}persistResearchNotebook();renderResearchActions();if(!$('researchModal').hidden)renderResearchDesk();toast(state.compareIds.includes(id)?"Concept added to comparison.":"Concept removed from comparison.");}
function openResearchDesk(){renderResearchDesk();$("researchModal").hidden=false;}
function closeResearchDesk(){$("researchModal").hidden=true;}
function researchCompareIds(){const a=$("compareConceptA").value,b=$("compareConceptB").value;state.compareIds=[a,b].filter((id,i,arr)=>id&&arr.indexOf(id)===i).slice(0,2);persistResearchNotebook();renderResearchActions();renderCompareResults();}
function renderCompareSelectors(){const make=(selected,placeholder)=>'<option value="">'+placeholder+'</option>'+state.nodes.map(n=>`<option value="${esc(n.id)}">${esc(n.label)}</option>`).join("");const a=$("compareConceptA"),b=$("compareConceptB");if(!a||!b)return;const first=state.compareIds[0]||state.selectedId||"",second=state.compareIds[1]||state.nodes.find(n=>n.id!==first)?.id||"";if(!state.compareIds.length&&first&&second)state.compareIds=[first,second];else if(state.compareIds.length===1&&second)state.compareIds=[first,second];a.innerHTML=make(first,"Choose a concept");b.innerHTML=make(second,"Choose a second concept");a.value=first;b.value=second;}
function renderCompareResults(){const out=$("researchCompareResult");if(!out)return;const [aId,bId]=state.compareIds;if(!aId||!bId){out.innerHTML='<p class="research-empty">Choose two different concepts to see their comparison.</p>';return;}if(aId===bId){out.innerHTML='<p class="research-empty">Choose two different concepts.</p>';return;}const a=state.nodeById.get(aId),b=state.nodeById.get(bId);if(!a||!b){out.innerHTML='<p class="research-empty">One concept is outside the currently loaded graph. Load the relevant graph or choose another concept.</p>';return;}
  const neighbors=id=>new Set(state.edges.filter(e=>e.source===id||e.target===id).map(e=>e.source===id?e.target:e.source));const na=neighbors(aId),nb=neighbors(bId),shared=[...na].filter(id=>nb.has(id)).map(id=>state.nodeById.get(id)).filter(Boolean).sort((x,y)=>(state.degreeById.get(y.id)||0)-(state.degreeById.get(x.id)||0));
  const ma=state.networkMetrics.get(aId)||{},mb=state.networkMetrics.get(bId)||{};
  const rows=[["Co-occurrence records",prettyNum(a.document_frequency),prettyNum(b.document_frequency)],["Source coverage",prettyNum(a.source_coverage_count),prettyNum(b.source_coverage_count)],["Corpus frequency",Number(a.corpus_prevalence_pct||0).toFixed(3)+"%",Number(b.corpus_prevalence_pct||0).toFixed(3)+"%"],["Source-balanced score",Number(a.source_balanced_score||0).toFixed(3),Number(b.source_balanced_score||0).toFixed(3)],["Graph degree",prettyNum(ma.degree||0),prettyNum(mb.degree||0)],["PageRank Ã— 1,000",Number((ma.pageRank||0)*1000).toFixed(3),Number((mb.pageRank|{­²Ö­ºÍ
JŒL
KÑš^Y
ÊWKÈÛ\Ý\š[™È‹[X™\ŠXK˜Û\Ý\š[™ß
KÑš^Y
ŠK[X™\ŠX‹˜Û\Ý\š[™ß
KÑš^Y
ŠWWNÂˆÝ]š[›™\’SX]ˆÛ\ÜÏH˜ÛÛ\\™K[Ý™\›\Ý›Û™Ï‰Ü™]S[JÚ\™Y›[™Ý
_OÜÝ›Û™ÏÜ[œÚ\™Y™ZYÚ›Ý\œÏÜÜ[ÛX[‰Ü™]S[J˜KœÚ^™J_HÈ	Ü™]S[J˜‹œÚ^™J_H	ØÝ\œ™[[X™\“ØØ[J
OOOH™[‹UTÈÈÝ[™ZYÚ›Ý\œÈŽˆ¶aöav,ö)öã6aöe6ªvaŸOÜÛX[Ù]]ˆÛ\ÜÏH˜ÛÛ\\™K]X›K]Ü˜\X›HÛ\ÜÏH˜ÛÛ\\™K]X›HXY“YX\Ý\™OÝ‰Ù\ØÊK›X™[
_OÝ‰Ù\ØÊ‹›X™[
_OÝÝÝXY›ÙO‰Ü›ÝÜË›X\
O˜‰Ü–Ì_OÝ‰Ü–ÌW_OÝ‰Ü–Ì—_OÝÝ˜
Kš›Ú[ŠˆŠ_OÝ›ÙOÝX›OÙ]]ˆÛ\ÜÏHœÚ\™Y[™ZYÚ›Ý\œÈÜ[ˆÛ\ÜÏH™^YXœ›ÝÈ”ÒT‘Q‘RQÒ“ÕT”ÏÜÜ[‰ÜÚ\™YœÛXÙJ
K›X\
O˜]ÛˆÛ\ÜÏHœÚ\™Y[™ZYÚ›Ý\ˆˆ\OH˜]Ûˆˆ]K[Ü[‹XÛÛ˜Ù\H‰Ù\ØÊ‹šY
_H‰Ù\ØÊ‹›X™[
_OØ]Û˜
Kš›Ú[ŠˆŠ_	ÏÛ\ÜÏHœ™\ÙX\˜ÚY[\H“›ÈÚ\™Y™ZYÚ›Ý\œÈ[ˆ\ÈÜ˜\Û˜\ÚÝÜ‰ßOÙ]Û\ÜÏHœ™\ÙX\˜ÚY›ÛÝ›ÝHÛÝ[È[™™]ÛÜšÈY]šXÜÈ\ØÜšX™H\ÈØYYÛ˜\ÚÝÛ›Kˆ^HÈ›Ý\ÝX›\ÚØ]\Ø[]K[™›Y[˜ÙHÜˆØÚY[YšXÈ˜[Y]KÜ˜ÂˆÝ]œ]Y\žTÙ[XÝÜ[
–Ù]K[Ü[‹XÛÛ˜Ù\HŠK™›Ü‘XXÚ
]ÛO˜]Û‹˜Y]™[\Ý[™\Š˜ÛXÚÈ‹

OO›Ü[“›ÝX›ÛÚÐÛÛ˜Ù\
]Û‹™]\Ù]›Ü[ÛÛ˜Ù\
JJNÂŸB™[˜Ý[Ûˆ™[™\”™\ÙX\˜Ú\ÚÊ
^ÚYŠ\Ý]K™]J\™]\›ŽØÛÛœÝ\ÝI
œ™\ÙX\˜ÚØ]™Y\ÝŠK][\ÏSØš™XÝ˜[Y\ÊÝ]Kœ™\ÙX\˜Ú›ÝX›ÛÚÊKœÛÜ

KŠOOŠ‹œØ]™Y]ˆŠK›ØØ[PÛÛ\\™JKœØ]™Y]ˆŠJNÉ
œØ]™YÛÛ˜Ù\ÛÝ[ŠK^ÛÛ[\™]S[J][\Ë›[™Ý
NÛ\Ýš[›™\’SZ][\Ë›[™ÝÚ][\Ë›X\
][OO˜\XÛHÛ\ÜÏHœ™\ÙX\˜Ú\Ø]™YZ][Hˆ]K\Ø]™YZYH‰Ù\ØÊ][KšY
_H]ˆÛ\ÜÏHœ™\ÙX\˜Ú\Ø]™YZXY]ÛˆÛ\ÜÏHœ™\ÙX\˜ÚXÛÛ˜Ù\[[šÈˆ\OH˜]Ûˆˆ]K[Ü[‹XÛÛ˜Ù\H‰Ù\ØÊ][KšY
_H‰Ù\ØÊ][K›X™[
_OØ]Û]ˆÛ\ÜÏHœ™\ÙX\˜ÚZ][KXXÝ[ÛœÈ]ÛˆÛ\ÜÏHœ]ZY]XXÝ[Ûˆˆ\OH˜]Ûˆˆ]K]ÙÙÛK[›ÝOH‰Ù\ØÊ][KšY
_H“›ÝOØ]Û]ÛˆÛ\ÜÏHœ]ZY]XXÝ[Ûˆ™[[Ý™KXXÝ[Ûˆˆ\OH˜]Ûˆˆ]K\™[[Ý™K\Ø]™YH‰Ù\ØÊ][KšY
_Hˆ\šXK[X™[H”™[[Ý™HØ]™YÛÛ˜Ù\°åÏØ]ÛÙ]Ù]^\™XHÛ\ÜÏHœ™\ÙX\˜Ú[›ÝKYY]Üˆˆ]K[›ÝKYY]ÜH‰Ù\ØÊ][KšY
_Hˆ›ÝÜÏHŒˆˆX^[™ÝHŒˆXÙZÛ\H”š]˜]H›ÝNˆ]Y\Ý[Û‹ÛÝ\˜ÙHÈÚXÚËÜˆ[\œ™]][Û¸ )ˆ‰Ù\ØÊ][K››ÝJ_OÝ^\™XOØ\XÛO˜
Kš›Ú[ŠˆŠN‰ÏÛ\ÜÏHœ™\ÙX\˜ÚY[\H“›ÈØ]™YÛÛ˜Ù\ÈY]ˆ\ÙH8 'Ø]™HÛÛ˜Ù\8 'H[ˆH[œÜXÝÜ‹Ü‰ÎÂˆ\Ýœ]Y\žTÙ[XÝÜ[
–Ù]K]ÙÙÛK[›ÝWHŠK™›Ü‘XXÚ
]ÛO˜]Û‹˜Y]™[\Ý[™\Š˜ÛXÚÈ‹

OOžØÛÛœÝY]Ü[\Ýœ]Y\žTÙ[XÝÜŠÙ]K[›ÝKYY]ÜH‰ÐÔÔË™\ØØ\J]Û‹™]\Ù]ÙÙÛS›ÝJ_H—X
NÚYŠY]ÜŠ^ÙY]Ü‹˜Û\ÜÓ\ÝÙÙÛJš\Ë[Ü[ˆŠNÚYŠY]Ü‹˜Û\ÜÓ\Ý˜ÛÛZ[œÊš\Ë[Ü[ˆŠJYY]Ü‹™›ØÝ\Ê
Nß_JJNÂˆ\Ýœ]Y\žTÙ[XÝÜ[
–Ù]K\™[[Ý™K\Ø]™YHŠK™›Ü‘XXÚ
]ÛO˜]Û‹˜Y]™[\Ý[™\Š˜ÛXÚÈ‹

OOžØÛÛœÝYX]Û‹™]\Ù]œ™[[Ý™TØ]™YÙ[]HÝ]Kœ™\ÙX\˜Ú›ÝX›ÛÚÖÚYNÜÝ]K˜ÛÛ\\™RYÏ\Ý]K˜ÛÛ\\™RYË™š[\ŠOžOOZY
NÜ\œÚ\Ý™\ÙX\˜Ú›ÝX›ÛÚÊ
NÜ™[™\”™\ÙX\˜Ú\ÚÊ
NÜ™[™\”™\ÙX\˜ÚXÝ[ÛœÊ
NßJJNÂˆ\Ýœ]Y\žTÙ[XÝÜ[
–Ù]K[Ü[‹XÛÛ˜Ù\HŠK™›Ü‘XXÚ
]ÛO˜]Û‹˜Y]™[\Ý[™\Š˜ÛXÚÈ‹

OO›Ü[“›ÝX›ÛÚÐÛÛ˜Ù\
]Û‹™]\Ù]›Ü[ÛÛ˜Ù\
JJNÂˆ\Ýœ]Y\žTÙ[XÝÜ[
–Ù]K[›ÝKYY]Ü—HŠK™›Ü‘XXÚ
Y]ÜOžÚYŠÝ]Kœ™\ÙX\˜Ú›ÝX›ÛÚÖÙY]Ü‹™]\Ù]››ÝQY]Ü—OË››ÝJYY]Ü‹˜Û\ÜÓ\Ý˜Y
š\Ë[Ü[ˆŠNÙY]Ü‹˜Y]™[\Ý[™\Šš[œ]‹

OOžØÛÛœÝ][O\Ý]Kœ™\ÙX\˜Ú›ÝX›ÛÚÖÙY]Ü‹™]\Ù]››ÝQY]Ü—NÚYŠ][J^Ú][K››ÝOYY]Ü‹˜[YKœÛXÙJŒ
NÜ\œÚ\Ý™\ÙX\˜Ú›ÝX›ÛÚÊ
Nß_JNßJNÂˆ™[™\ÛÛ\\™TÙ[XÝÜœÊ
NÜ™[™\ÛÛ\\™T™\Ý[Ê
NÂŸB™[˜Ý[ÛˆÜ[“›ÝX›ÛÚÐÛÛ˜Ù\
Y
^ÚYŠ\Ý]K››ÙPžRYš\ÊY
J^ÝØ\Ý
•\ÈÛÛ˜Ù\\È›Ý™\Ù[[ˆHÝ\œ™[Ü˜\ˆŠNÜ™]\›ŽßXÛÜÙT™\ÙX\˜Ú\ÚÊ
NÜÝÚ]ÚšY]Ê™Ü˜\ŠNÉ
™Ü˜\ÙX\˜ÚŠK˜[YOHˆŽÉ
œÚÝÒ\ÛÛ]YŠK˜ÚXÚÙY]YNÙÜ˜\š[\Š
NØÛÛœÝ›ÙO\Ý]K››ÙPžRY™Ù]
Y
NÙ›ØÝ\Ó›ÙJ›ÙJNßB™[˜Ý[Ûˆ^Ü™\ÙX\˜Ú›ÝX›ÛÚÊ
^ØÛÛœÝ^[ØY^ÜØÚ[XNˆ™ÚÙK\™\ÙX\˜Ú[›ÝX›ÛÚÈ‹™\œÚ[ÛŽŒK^ÜY]›™]È]J
KÒTÓÔÝš[™Ê
K][\Î“Øš™XÝ˜[Y\ÊÝ]Kœ™\ÙX\˜Ú›ÝX›ÛÚÊKÛÛ\\™RYÎœÝ]K˜ÛÛ\\™RYßNÜØ]™QÝÛ›ØY
‘ÒÑK\™\ÙX\˜Ú[›ÝX›ÛÚËšœÛÛˆ‹”ÓÓ‹œÝš[™ÚYžJ^[ØY[ŠJNÝØ\Ý
”™\ÙX\˜Ú›ÝX›ÛÚÈ^ÜYˆŠNßB˜\Þ[˜È[˜Ý[Ûˆ[\Ü™\ÙX\˜Ú›ÝX›ÛÚÊš[J^ÚYŠYš[J\™]\›ŽÝž^ÚYŠš[KœÚ^™OŒ—ÌÌ
]›ÝÈ™]È\œ›ÜŠ“›ÝX›ÛÚÈš[H^ÙYYÈHˆPˆ[Z]ˆŠNØÛÛœÝ^[ØYR”ÓÓ‹œ\œÙJ]ØZ]š[K^

JNÚYŠ^[ØYœØÚ[XHOOH™ÚÙK\™\ÙX\˜Ú[›ÝX›ÛÚÈŸ^[ØY™\œÚ[ÛˆOOL_P\œ˜^Kš\Ð\œ˜^J^[ØYš][\ÊJ]›ÝÈ™]È\œ›ÜŠ•[œÝ\ÜY›ÝX›ÛÚÈ›Ü›X]ˆŠNÛ][\ÜYLÙ›ÜŠÛÛœÝ][HÙˆ^[ØYš][\ËœÛXÙJL
J^ÚYŠZ][_\[Ùˆ][KšYOOHœÝš[™ÈŸZ][KšY][KšY›[™ÝŒŒ
XÛÛ[YNØÛÛœÝÛ\Ý]Kœ™\ÙX\˜Ú›ÝX›ÛÚÖÚ][KšYNÜÝ]Kœ™\ÙX\˜Ú›ÝX›ÛÚÖÚ][KšYO^ÚYš][KšYX™[”Ýš[™Ê][K›X™[ÛË›X™[][KšY
KœÛXÙJN
K›ÝN”Ýš[™Ê][K››Ý_ÛË››Ý_ˆŠKœÛXÙJŒ
KØ]™Y]š][KœØ]™Y]ÛËœØ]™Y]™]È]J
KÒTÓÔÝš[™Ê
_NÚ[\ÜY
ÊÎßZYŠ\œ˜^Kš\Ð\œ˜^J^[ØY˜ÛÛ\\™RYÊJ^ÜÝ]K˜ÛÛ\\™RYÏ\^[ØY˜ÛÛ\\™RYË™š[\ŠYO\[ÙˆYOOHœÝš[™È‰‰šY›[™ÝLŒ
KœÛXÙJŠNß\\œÚ\Ý™\ÙX\˜Ú›ÝX›ÛÚÊ
NÜ™[™\”™\ÙX\˜Ú\ÚÊ
NÜ™[™\”™\ÙX\˜ÚXÝ[ÛœÊ
NÝØ\Ý
	Ü™]S[J[\ÜY
_H›ÝX›ÛÚÈ][\È[\ÜY[™Y\™ÙY˜
NßXØ]Ú
\œ›ÜŠ^ÝØ\Ý
“›ÝX›ÛÚÈ[\Ü˜Z[YˆŠÙ\œ›Ü‹›Y\ÜØYÙKŒ
NßYš[˜[^É
š[\Ü™\ÙX\˜Úš[HŠK˜[YOHˆŽß_B‚™[˜Ý[Ûˆ™[™\’\ÝÜžJ
^ØÛÛœÝ\Ý]K™]Kš\ÝÜžNÉ
š\ÝÜžRÜ\ÈŠKš[›™\’SVÖÚœ™XÛÜ™ÛÝ[¶,vªvb6,v+È6*¶)ö,vã6+¶ã‹‘’ÈÐÐÔÔˆ
ÈS‘TÐÓÈ—KÚ™]Y[\˜[Ë¶*6)ö,¶aöe6,¶av)öa¶ã‹¶*ö*6*¸ #6-6+öaÈ6+ö,H6+ö)ö+öaöe6ava¶*6.H—KÚ™]Y]™[Ë¶,vb6ã6+ö)ö+È6*ö*6*ˆ‹¶,vb6ã6+ö)ö+öaö)öã6,v,öavã6ªv*¶ã6*6aø #6)öã—KÚ[™]YÜ”\X[¶a¶)öav.vã6aˆÈ6a¶)ö`¶-H‹¶a¶ã6)ö,¶ava¶+È6*¶ªvavã6a6`v,v)ö+ö)ö+öaÈ—WK›X\
OO˜]ˆÛ\ÜÏHšÜKXØ\™Ü[‰ØVÌW_OÜÜ[Ý›Û™Ï‰Ü™]S[JVÌJ_OÜÝ›Û™ÏÛX[‰ØVÌ—_OÜÛX[Ù]˜
Kš›Ú[ŠˆŠNØÛÛœÝš[\™YYš[\™Y\ÝÜžJ
NØÛÛœÝÙ[XÝYYš[\™YÌ_œ™XÛÜ™ÖÌNÚYŠÙ[XÝY
\™[™\’\ÝÜžQ]Z[
Ù[XÝY
NÜ™[™\”˜YX[
˜Ø]YÛÜžPÛÝ[ßßJNÜ™[™\˜\œÊ™ØÝ[Y[Ú\‹Øš™XÝ™[šY\ÊÝ]K™]K˜ÛÜœ\Ë™ØÝ[Y[˜[Z[Y\ßßJK›X\

ÚË—JOO–Ù˜[Z[U]JÊK—JK˜›YH‹ÊNØÛÛœÝYÜÏ[™]ÈX\

NÙš[\™Y™›Ü‘XXÚ
OŠ‹YÜß×JK™›Ü‘XXÚ
OYÜËœÙ]

YÜË™Ù]

_
JÌJJJNÜ™[™\˜\œÊYÐÚ\‹Ë‹‹YÜË™[šY\Ê
WKœÛÜ

KŠOO˜–ÌWKXVÌWJKœÛXÙJL
Kˆ‹L
NØÛÛœÝ™YÚ[ÛœÏ[™]ÈX\

NÙš[\™Y™›Ü‘XXÚ
OžØÛÛœÝÏ\‹œ™YÚ[ÛŸ¶a¶)öav-6+¶-HŽÜ™YÚ[ÛœËœÙ]
Ë
™YÚ[ÛœË™Ù]
Ê_
JÌJNßJNÜ™[™\˜\œÊ™Ù[ÐÚ\‹Ë‹‹œ™YÚ[ÛœË™[šY\Ê
WKœÛÜ

KŠOO˜–ÌWKXVÌWJKœÛXÙJL
K˜[X™\ˆ‹L
NÜ™[™\•[YJ™[œÚ]_×JNßB™[˜Ý[Ûˆš[\™Y\ÝÜžJ
^ØÛÛœÝ\Ý]K™]Kš\ÝÜžKœ™XÛÜ™ß×NÜ™]\›ˆÝ]Kš\ÝÜžPØ]YÛÜžOOOH˜[Úš™š[\ŠOœ‹˜Ø]YÛÜžOOO\Ý]Kš\ÝÜžPØ]YÛÜž_
‹˜Ø]YÛÜšY\ß×JKš[˜ÛY\ÊÝ]Kš\ÝÜžPØ]YÛÜžJJNßB™[˜Ý[Ûˆ™[™\’\ÝÜžQ]Z[
Š^É
š\ÝÜžQ]Z[ŠKš[›™\’SX]ˆÛ\ÜÏHœ™XÛÜ™[˜[YH‰Ù\ØÊ‹›˜[YJ_OÙ]Ü[ˆÛ\ÜÏHœ™XÛÜ™XØ]YÛÜžH‰Ù\ØÊØ]YÛÜžU]J‹˜Ø]YÛÜž_ˆŠJ_OÜÜ[]ˆÛ\ÜÏHœ™XÛÜ™[Y]H]Ü[¶-6,vb6.H6*6)ö,¶aÏÜÜ[‰Ù\ØÊ‹™œ›ÛSX™[YX\•^
‹™œ›ÛJJ_OØÙ]]Ü[¶o¶)öã6)öaˆ6*6)ö,¶aÏÜÜ[‰Ù\ØÊ‹ÓX™[YX\•^
‹ÊJ_OØÙ]]Ü[¶ava¶-ö`¶aöe6ava¶*6.OÜÜ[‰Ù\ØÊ‹œ™YÚ[ÛŸ¶a¶)öav-6+¶-HŠ_OØÙ]]Ü[¶a¶b6.H6,vªvb6,v+ÏÜÜ[‰Ù\ØÊ‹\_¶a¶)öav-6+¶-HŠ_OØÙ]Ù]]ˆÛ\ÜÏHœ™XÛÜ™Y^Z[ˆ‰Ù\ØÊ‹š[\œ™]][ÛŸ‹™]P˜\Ú\ß¶*¶`v,öã6,H6*¶)ö,vã6+¶ã6+ö,H6,vªvb6,v+È6avb6+6b6+È6a¶ã6,ö*‹ˆŠ_OÙ]]ˆÛ\ÜÏHœ™XÛÜ™[Y]H]Ü[¶av*6a¶)öã6*¶)ö,vã6+ÜÜ[‰Ù\ØÊ‹™]P˜\Ú\ß¶a¶)öav-6+¶-HŠ_OØÙ]]Ü[¶-6a¶)ö,öaöe6ava¶*6.OÜÜ[‰Ù\ØÊ‹œÛÝ\˜ÙTÛ‘’ÈS‘TÐÓÈŠ_OØÙ]Ù]˜ßB™[˜Ý[Ûˆ™[™\”˜YX[
ÛÝ[Ê^ØÛÛœÝ[šY\ÏSØš™XÝ™[šY\ÊÛÝ[ÊK™š[\ŠO“[X™\ŠÌWJOŒ
KÝ[OY[šY\Ëœ™YXÙJ
K
OO˜JÓ[X™\ŠÌWJK
_KÛÛÜœÏVÈˆÍŽYYL‹ˆÙN˜ÍXÈ‹ˆØMÎMYˆ‹ˆÍ™XX™XÈ—NÛ]Ù™œÙ]LØÛÛœÝš[™ÜÏY[šY\Ë›X\

ÚË—KJOOžØÛÛœÝÝS[X™\ŠŠKÜÝ[JŒLÝ›ÚÙO\ÝÌL
ŒLKŒ‹Ý]XÚ\˜ÛHÞHŒLLˆÞOHŽˆHˆš[H››Û™HˆÝ›ÚÙOH‰ØÛÛÜœÖÚIXÛÛÜœË›[™Ý_HˆÝ›ÚÙK]ÚYHŒMHˆÝ›ÚÙKY\Ú\œ˜^OH‰ÜÝ›ÚÙ_HLKŒˆˆÝ›ÚÙKY\ÚÙ™œÙ]H‰Ë[Ù™œÙ]Hˆ˜[œÙ›Ü›OHœ›Ý]JNLLL
HˆÜXÚ]OH‹ŽLˆ‹Ï˜ÛÙ™œÙ]
Ï\Ý›ÚÙNÜ™]\›ˆÝ]ßJKš›Ú[ŠˆŠNØÛÛœÝYÙ[™ÏY[šY\Ë›X\

ÚË—KJOO˜Ü[ˆÝ[OH™\Ü^Nš[›[™KY›^Ø[YÛ‹Z][\Î˜Ù[\ŽÙØ\\ÛX\™Ú[ŽŒÜÜÙ›Û\Ú^™NŽØÛÛÜŽˆÎYXŒØÌÈHÝ[OHÚYÜÚZYÚÜØ›Ü™\‹\˜Y]\ÎŒœØ˜XÚÙÜ›Ý[™‰ØÛÛÜœÖÚIXÛÛÜœË›[™Ý_HÚO‰Ù\ØÊØ]YÛÜžU]JÊJ_H	Ü™]S[JŠ_OÜÜ[˜
Kš›Ú[ŠˆŠNÉ
œ˜YX[Ú\ŠKš[›™\’SXÝ™ÈšY]Ð›ÞHŒŒŒMÌˆ›ÛOHš[YÈˆ\šXK[X™[H¶*¶,vªvã6*6+ö,ö*¶aø #6aö)ÈÚ\˜ÛHÞHŒLLˆÞOHŽˆHˆÝ›ÚÙOHˆÌLÍÍÈˆÝ›ÚÙK]ÚYHŒMHˆš[H››Û™H‹Ï‰Üš[™ÜßO^HŒLLˆOHŽˆ^X[˜ÚÜH›ZYHˆš[HˆÙXYÙ™ˆˆ›Û\Ú^™OHŒMÈˆ›Û]ÙZYÚHÌ‰Ü™]S[JÝ[J_OÝ^^HŒLLˆOHŒLˆ^X[˜ÚÜH›ZYHˆš[HˆÎNNXYˆ›Û\Ú^™OHŽ¶*6,v¡¶,ö*6+ö,ö*¶aÏÝ^ÜÝ™Ï]ˆÝ[OH^X[YÛŽ˜Ù[\ŽÛ[™KZZYÚŒKˆ‰ÛYÙ[™ßOÙ]˜ßB™[˜Ý[Ûˆ™[™\˜\œÊY][\ËÛÛÜHˆ‹[Z]LL
^ØÛÛœÝ\ÝZ][\Ë™š[\ŠO“[X™\ŠÌWJOŒ
KœÛXÙJ[Z]
KX^SX]›X^
K‹‹›\Ý›X\
O“[X™\ŠÌWJJJNÉ
Y
Kš[›™\’S[\Ý›[™ÝÛ\Ý›X\

Û˜[YK˜[YWJOO˜]ˆÛ\ÜÏH˜˜\‹\›ÝÈˆ]OH‰Ù\ØÊ˜[YJ_Nˆ	Ü™]S[J˜[YJ_HÜ[ˆÛ\ÜÏH˜˜\‹[X™[‰Ù\ØÊ˜[YJ_OÜÜ[Ü[ˆÛ\ÜÏH˜˜\‹]˜XÚÈHÛ\ÜÏH˜˜\‹Yš[	ØÛÛÜŸHˆÝ[OH™\Ü^N˜›ØÚÎÝÚY‰Ó[X™\Š˜[YJKÛX^
ŒLIHÚOÜÜ[ˆÛ\ÜÏH˜˜\‹]˜[YH‰Ü™]S[J˜[YJ_OØÙ]˜
Kš›Ú[ŠˆŠN˜]ˆÛ\ÜÏHš[œÜXÝÜ‹[›ÝH¶+ö)ö+öaø #6)öã6*6,v)öã6`vã6a6*¶,H6)öa¶*¶+¶)ö*8 #6-6+öaÈ6b6+6b6+È6a¶+ö)ö,v+ËÙ]˜ßB™[˜Ý[Ûˆ™[™\•[YJš[œÊ^ØÛÛœÝÏMŒLMŽYLMKšYÚNKÜLL›ÝÛOLŽK\ØX›O]Ë[Y\šYÚ˜\ÙOZX›ÝÛKX^OSX]›X^
K‹‹˜š[œË›X\
O˜‹š[\˜[Ù[žWØÛÝ[
JKX^OSX]›X^
K‹‹˜š[œË›X\
O˜‹›[Ù\›—Ú[œØÜš\[Û—Ù]™[ØÛÝ[
JKÏ]\ØX›KÓX]›X^
Kš[œË›[™Ý
NØÛÛœÝ˜\œÏXš[œË›X\

‹JOOžØÛÛœÝ[Y
ÚJ˜ÊÌKZJ‹š[\˜[Ù[žWØÛÝ[
KÛX^JŒL‹ZJ‹›[Ù\›—Ú[œØÜš\[Û—Ù]™[ØÛÝ[
KÛX^JŒL‹]OX	ÞYX\•^
‹™œ›ÛWÞYX\—ÜÚYÛ™Y
_H6*¶)È	ÞYX\•^
‹×ÞYX\—ÜÚYÛ™Y
_H0­È	Ü™]S[J‹š[\˜[Ù[žWØÛÝ[
_H6*6)ö,¶aÈ0­È	Ü™]S[J‹›[Ù\›—Ú[œØÜš\[Û—Ù]™[ØÛÝ[
_H6,vb6ã6+ö)ö+ØÜ™]\›ˆÏ]O‰Ù\ØÊ]J_OÝ]O™XÝH‰ÞHˆOH‰Ø˜\ÙKZZHˆÚYH‰ÓX]›X^
KËLŠ_HˆZYÚH‰ÚZHˆžHŒHˆš[HˆÍŽMØŒHˆÜXÚ]OH‹Ž‹Ï™XÝH‰ÞHˆOH‰Ø˜\ÙKYZHˆÚYH‰ÓX]›X^
KËLŠ_HˆZYÚH‰ÙZHˆžHŒHˆš[HˆÙNX™XÈˆÜXÚ]OH‰ÙZŒËŽMNŒH‹ÏÙÏ˜ßJKš›Ú[ŠˆŠNØÛÛœÝZ[Xš[œÖÌOË™œ›ÛWÞYX\—ÜÚYÛ™YÏËMŒX^Xš[œÖØš[œË›[™ÝLWOË×ÞYX\—ÜÚYÛ™YÏÌŒ‹XÚÜÏVËMŒKLLMLŒK™š[\ŠOOžO[Z[‰‰žO[X^
NØÛÛœÝXÚÓX\šÝ\]XÚÜË›X\
OOžØÛÛœÝ[Y
Ê
K[Z[ŠKÊX^[Z[ŸJJJ\ØX›NÜ™]\›ˆÏ[™HOH‰ÞHˆLOH‰ÝÜHˆH‰ÞHˆLH‰Ø˜\Ù_HˆÝ›ÚÙOHˆÌŽMLˆˆÝ›ÚÙKY\Ú\œ˜^OHŒˆ‹Ï^H‰ÞHˆOH‰ÚMßHˆš[HˆÍÎLXMHˆ›Û\Ú^™OHŽHˆ^X[˜ÚÜH›ZYH‰ÞOÓX]˜XœÊJJÈˆ6`‹¶aKˆŽžOOOLOÈ¶ìH6aKˆŽž_OÝ^ÙÏ˜ßJKš›Ú[ŠˆŠNÉ
[YPÚ\ŠKš[›™\’SXÝ™ÈšY]Ð›ÞHŒ	ÝßH	ÚHˆ™\Ù\™P\ÜXÝ˜][ÏH››Û™H‰ÝXÚÓX\šÝ\O[™HOH‰ÛYHˆLOH‰Ø˜\Ù_HˆH‰ÝË\šYÚHˆLH‰Ø˜\Ù_HˆÝ›ÚÙOHˆÍÍXM™H‹Ï‰Ø˜\œßOÜÝ™Ï˜ßB™[˜Ý[Ûˆ™[™\”ÛÝ\˜Ù\Ê
^ØÛÛœÝÏ\Ý]K™]K˜ÛÜœ\ËØ]\Ý]K™]K˜Ø][ÙÝYK]Y]\Ý]K™]KœÛÝ\˜ÙP]Y]É
œÛÝ\˜ÙRÜ\ÈŠKš[›™\’SVÖØË˜Ø[›ÛšXØ[ÛÜšÜË¶)ö*ö,H6ã6ªv*¶)È6+ö,H6o¶ã6ªv,vaÈ‹¶o¶,È6)ö,ˆ6`¶b6)ö.v+È6)ö+ö.¶)öaH6`v.va6ã—KÓØš™XÝšÙ^\ÊØ]œ™XÛÜ™ÐžTÛÝ\˜Ù_ßJK›[™Ý¶ava¶*6.H6+ö)ö+öaÈ‹¶+ö)ö,v)öã6,vªvb6,v+È6+ö,H6«ö,¶)ö,v-6o¶b6-6-—KØØ]œ™XÛÜ™ÕÚ]]SY]Y]K¶+ö)ö,v)öã6`v,v)ö+ö)ö+öaöe6*¶)ö,vã6+ˆ‹¶*¶)ö,vã6+¸ #6aö)È6a6,¶b6av)öbÈ6*¶)ö,vã6+ˆ6*¶(öa6ã6`H6a¶ã6,ö*¶a¶+È—KØØ]›[™ÝXYÙ\Ë›[™Ý¶ªv+È6,¶*6)öaˆ6o¶,v*¶ªv,v)ö,H‹¶ìöì6ªv+È6a¶+¶,ö*ˆ6+ö,H6«ö,¶)ö,v-—WK›X\
OO˜]ˆÛ\ÜÏHšÜKXØ\™Ü[‰ØVÌW_OÜÜ[Ý›Û™Ï‰Ü™]S[JVÌJ_OÜÝ›Û™ÏÛX[‰ØVÌ—_OÜÛX[Ù]˜
Kš›Ú[ŠˆŠNØÛÛœÝÛÝ\˜Ù\ÏSØš™XÝ™[šY\ÊØ]œ™XÛÜ™ÐžTÛÝ\˜Ù_ßJKœÛÜ

KŠOO˜–ÌWKXVÌWJNÉ
œÛÝ\˜ÙUX›HŠKš[›™\’SXX›HÛ\ÜÏHœÛÝ\˜ÙK]X›HXY¶ava¶*6.OÝ¶*¶.v+ö)ö+È6,vªvb6,v+ÏÝÝÝXY›ÙO‰ÜÛÝ\˜Ù\Ë›X\

ÚË—JOO˜Ü[ˆÛ\ÜÏHœÛÝ\˜ÙK[˜[YHOÚO‰Ù\ØÊÛÝ\˜ÙU]JÊJ_OÜÜ[Ý‰Ü™]S[JŠ_OÝÝ˜
Kš›Ú[ŠˆŠ_OÝ›ÙOÝX›O]ˆÛ\ÜÏH˜Ú\Y›ÛÝ›ÝH¶-6av)ö,v-8 #6aö)È6av*¶.va6`ˆ6*6aÈ6ava¶*6.x #6aö)öã6av+6,¶)È6aö,ö*¶a¶+È6b6avavªvaˆ6)ö,ö*ˆ6,vªvb6,v+öaö)öã6aöax #6o¶b6-6)öaˆ6+ö)ö-6*¶aÈ6*6)ö-6a¶+ËÙ]˜É
™Ø\\ÝŠKš[›™\’SJ]Y]šÛ›ÝÛ‘Ø\ß×JK›X\
O˜]ˆÛ\ÜÏH™Ø\Z][HO¸¥¬ÏÚOÜ[‰Ù\ØÊ
_OÜÜ[Ù]˜
Kš›Ú[ŠˆŠNÜ™[™\˜\œÊ›[™ÝXYÙPÚ\‹
Ø]›[™ÝXYÙ\ß×JK›X\
O–Þ˜ÛÙK˜ÛÝ[JKš[Û]‹M
NÜ™[™\˜\œÊ™˜[Z[PÚ\‹Øš™XÝ™[šY\ÊØ]œ™XÛÜ™ÐžQ˜[Z[_ßJK›X\

ÚË—JOO–Ù˜[Z[U]JÊK—JKœÛÜ

KŠOO˜–ÌWKXVÌWJK˜›YH‹L
NßB™[˜Ý[Ûˆ™[™\‘]šY[˜ÙJ
^ØÛÛœÝO\Ý]K™]K™]šY[˜ÙNÉ
™]šY[˜ÙRÜ\ÈŠKš[›™\’SVÖÙK˜ÛZ[PØ[™Y]\Ë¶+6ava6aöe6a¶)öav,¶+È6)ö+ö.v)È‹¶)ö,ö*¶+¶,v)ö+6+¶b6+öªv)ö,H6)ö,ˆ6¡¶ªvã6+öaÈ—KÙK™ØÝ[Y[Ë¶,öa¶+È6+ö,H6)ö+6,v)öã6*6,v,v,öã‹¶av+6avb6.vaöe6-v`H6*6,v,v,öã—KÙKœ™]šY]Ô›ÝÜË¶,v+öã6`H6*6,v,v,öã‹¶a¶ã6)ö,¶ava¶+È6*6)ö,¶*6ã6a¶ã6)öa¶,ö)öa¶ã—KÈ¶)öa¶+6)öaH6a¶-6+öaÈ‹¶)ö,v,¶ã6)ö*6ã6ªvã6`vã6*ˆ‹¶,vã6,öªH6,öb6«öã6,vã6av+v)ö,ö*6aÈ6a¶-6+öaÈ—WK›X\
OO˜]ˆÛ\ÜÏHšÜKXØ\™Ü[‰ØVÌW_OÜÜ[Ý›Û™Ï‰Ý\[ÙˆVÌOOOH›[X™\ˆÜ™]S[JVÌJN˜VÌ_OÜÝ›Û™ÏÛX[‰ØVÌ—_OÜÛX[Ù]˜
Kš›Ú[ŠˆŠNÉ
™]šY[˜ÙTÝ]\ÈŠKš[›™\’SX]ˆÛ\ÜÏH™]šY[˜ÙK\Ý]HÝ›Û™Ï‰Ü™]S[JK˜ÛZ[PØ[™Y]\Ê_OÜÝ›Û™ÏÜ[¶+6ava6aöe6)ö,ö*¶+¶,v)ö+8 #6-6+öaöe6a¶ã6)ö,¶ava¶+È6*6,v,v,öã6)öa¶,ö)öa¶ãÜÜ[]ˆÛ\ÜÏH™]šY[˜ÙK[Y]\ˆOÚOÙ]Ù]]ˆÛ\ÜÏHš[œÜXÝÜ‹[›ÝH¶b6-¶.vã6*ˆ6`v.va6ãˆ	Ù\ØÊKœ]X[]P\ÜÙ\ÜÛY[
_H0­È6o¶ã6b6a¶+È6+¶b6+öªv)ö,H6)ö+ö.v)öaö)Îˆ	ÙK˜]]ÛX]YÛZ[S[šÚ[™ÏÈ¶`v.v)öaŽˆ¶.¶ã6,v`v.v)öaŸH0­È6*¶-6+¶ã6-H6+¶b6+öªv)ö,H6`¶-ö*6ã6*ˆ6-6b6)öaö+Îˆ	ÙK˜]]ÛX]Y]šY[˜ÙTÛ\š]OÈ¶`v.v)öaŽˆ¶.¶ã6,v`v.v)öaŸKÙ]˜É
™]šY[˜ÙS[Z]ÈŠKš[›™\’SVÈ¶a¶)öav,¶+È6+6ava6aö#6a6,¶b6av)öbÈ6)ö+ö.v)öã6.va6avã6ªv)öava6ã6)È6av,ö*¶`¶a6a¶ã6,ö*‹ˆ‹¶+vav)öã6*¶#6av+¶)öa6`v*ˆ6ã6)È6+¶a¶*öã8 #6*6b6+öaˆ6-6b6)öaö+È6aöa¶b6,ˆ6*¶.vã6ã6aˆ6a¶-6+öaÈ6)ö,ö*‹ˆ‹¶ªvã6`vã6*ˆ6av-ö)öa6.vaÈ6b6+¶-ö,H6,öb6«öã6,vã6aöa¶b6,ˆ6)ö,v,¶ã6)ö*6ã6a¶-6+öaø #6)öa¶+Ëˆ‹¶av-ö)öa6.v)ö*ˆ6)öb6a6ã6aÈ6b6av,vb6,vaö)È6aöa¶b6,ˆ6*6,v)öã6+6a6b6«öã6,vã6)ö,ˆ6+öb6*6)ö,vaø #6-6av)ö,vã6*6aø #6-vb6,v*ˆ6ªv)öava6o¶ã6b6a¶+È6a¶+¶b6,v+öaø #6)öa¶+Ëˆ—K›X\
O˜]ˆÛ\ÜÏH™]šY[˜ÙK\[H¸¥¬ÏØÜ[‰Ù\ØÊ
_OÜÜ[Ù]˜
Kš›Ú[ŠˆŠNßB™[˜Ý[ÛˆÙ[XÝ›ÙJY
^ÚYŠ\Ý]K››ÙPžRYš\ÊY
J\™]\›ŽÜÝ]KœÙ[XÝYYZYÜ™[™\’[œÜXÝÜŠ
NÙ˜]ÑÜ˜\

NØÛÛœÝ\Ý]K››ÙPžRY™Ù]
Y
NÜÙ]Ý]\Ê6av`vaöb6aH6ava¶*¶+¶*ˆ	Û‹›X™[X
NßB™[˜Ý[ÛˆÜ˜\š[\Š
^ØÛÛœÝOJ	
™Ü˜\ÙX\˜ÚŠK˜[Y_ˆŠKš[J
KÓÝÙ\Ø\ÙJ
K™\ÚÛS[X™\Š	
™YÙU™\ÚÛŠK˜[Y_JKÚÝÒ\ÛÛ]YI
œÚÝÒ\ÛÛ]YŠK˜ÚXÚÙYÛ]X]Ú\Ï\Ý]K››Ù\ÎÚYŠJ[X]Ú\Ï\Ý]K››Ù\Ë™š[\ŠOŠ‹›X™[ˆŠKÓÝÙ\Ø\ÙJ
Kš[˜ÛY\ÊJ_
‹˜ÛÛ˜Ù\ÚÙ^_ˆŠKÓÝÙ\Ø\ÙJ
Kš[˜ÛY\ÊJJNÙ[ÙHYŠ\ÚÝÒ\ÛÛ]Y
[X]Ú\Ï\Ý]K››Ù\Ë™š[\ŠOŠÝ]K™YÜ™YPžRY™Ù]
‹šY
_
OŒ
NØÛÛœÝYÏ[™]ÈÙ]
X]Ú\Ë›X\
O›‹šY
JNÚYŠJ\Ý]K™YÙ\Ë™›Ü‘XXÚ
OOžÚYŠYËš\ÊKœÛÝ\˜ÙJJZYË˜Y
K\™Ù]
NÚYŠYËš\ÊK\™Ù]
JZYË˜Y
KœÛÝ\˜ÙJNßJNØÛÛœÝ›Ù\Ï\Ý]K››Ù\Ë™š[\ŠOšYËš\Ê‹šY
JKYÙ\Ï\Ý]K™YÙ\Ë™š[\ŠOO™K™ØÝ[Y[Ùœ™\]Y[˜ÞO]™\ÚÛ	‰šYËš\ÊKœÛÝ\˜ÙJI‰šYËš\ÊK\™Ù]
JNÜÝ]Kš\ÚX›S›Ù\Ï[›Ù\ÎÜÝ]Kš\ÚX›QYÙ\ÏYYÙ\ÎÚYŠ[›Ù\ËœÛÛYJO›‹šYOO\Ý]KœÙ[XÝYY
I‰››Ù\Ë›[™Ý
^ÜÝ]KœÙ[XÝYY[›Ù\ÖÌKšYÜ™[™\’[œÜXÝÜŠ
NßI
™Ü˜\›ÙPÛÝ[ŠK^ÛÛ[\™]S[J›Ù\Ë›[™Ý
NÉ
™Ü˜\YÙPÛÝ[ŠK^ÛÛ[\™]S[JYÙ\Ë›[™Ý
NÙ˜]ÑÜ˜\

NßB™[˜Ý[ÛˆÙYYY
J^ØÛÛœÝSX]œÚ[ŠJŽLËŒLÊÌÌKÊJÍÍNMLÎÜ™]\›ˆSX]™›ÛÜŠ
NßB™[˜Ý[ÛˆÙ]\Ø[˜\Ê
^ØÛÛœÝØ[˜\ÏI
™Ü˜\Ø[˜\ÈŠKÝYÙOXØ[˜\Ëœ\™[[[Y[™XÝ\ÝYÙK™Ù]›Ý[™[™ÐÛY[™XÝ

KSX]›Z[ŠÚ[™ÝË™]šXÙT^[˜][ßKŠNÚYŠ™XÝÚYL™XÝšZYÚL
\™]\›ŽÜÝ]K˜Ø[˜\ÕÚY\™XÝÚYÜÝ]K˜Ø[˜\ÒZYÚ\™XÝšZYÚØØ[˜\ËÚYSX]œ›Ý[™
™XÝÚY
™ŠNØØ[˜\ËšZYÚSX]œ›Ý[™
™XÝšZYÚ
™ŠNØØ[˜\ËœÝ[KÚY\™XÝÚY
ÈœŽØØ[˜\ËœÝ[KšZYÚ\™XÝšZYÚ
ÈœŽØØ[˜\Ë™Ù]ÛÛ^
Œ™ŠKœÙ]˜[œÙ›Ü›J‹‹
NÚYŠ\Ý]KœÜÚ][ÛœË›[™ÝÝ]KœÜÚ][ÛœË›[™ÝOO\Ý]K››Ù\Ë›[™Ý
XÛÛ\]S^[Ý]

NÙ[ÙHYŠÝ]K›^[Ý]ÈOO\™XÝÚYÝ]K›^[Ý]OO\™XÝšZYÚ
^ØÛÛœÝÞ\™XÝÚYÊÝ]K›^[Ý]ß™XÝÚY
KÞO\™XÝšZYÚÊÝ]K›^[Ý]™XÝšZYÚ
NÜÝ]KœÜÚ][ÛœË™›Ü‘XXÚ
OžÜž
\ÞÜžJ\ÞNßJNÜÝ]K›^[Ý]Ï\™XÝÚYÜÝ]K›^[Ý]\™XÝšZYÚß_B™[˜Ý[ÛˆÛÛ\]S^[Ý]

^ØÛÛœÝÏ\Ý]K˜Ø[˜\ÕÚY\Ý]K˜Ø[˜\ÒZYÚ\Ý]K››Ù\Ë›[™ÝY[™]ÈX\
Ý]K››Ù\Ë›X\

›ÙKJOO–Û›ÙKšYWJJK[šÜÏ\Ý]K™YÙ\Ë›X\
OOŠØNšY™Ù]
KœÛÝ\˜ÙJKŽšY™Ù]
K\™Ù]
KÎ“X]œÜ\
X]›X^
KK™ØÝ[Y[Ùœ™\]Y[˜Þ_JJ_JJK™š[\ŠOO™K˜HOO][™Yš[™Y	‰™K˜ˆOO][™Yš[™Y
KYÜ™YOP\œ˜^JŠK™š[

NÙ›ÜŠÛÛœÝHÙˆ[šÜÊ^ÙYÜ™YVÙK˜WJÊÎÙYÜ™YVÙK˜—JÊÎßXÛÛœÝÛÛ›™XÝYV×NÙ›ÜŠ]OLÚOŽÚJÊÊZYŠYÜ™YVÚWOŒ
XÛÛ›™XÝYœ\Ú
JNØÛÛœÝ\ÛÛ]YV×NÙ›ÜŠ]OLÚOŽÚJÊÊZYŠYÜ™YVÚWOOOL
Z\ÛÛ]Yœ\Ú
JNØÛÛœÝÜÏ\Ý]K››Ù\Ë›X\


OOŠÞŒNŒžŒžNŒJJKZ[‘[OSX]›Z[ŠË
NØÛÛ›™XÝYœÛÜ

KŠOO™YÜ™YVØ—KYYÜ™YVØWJNÙ›ÜŠ]˜[šÏLÜ˜[šÏÛÛ›™XÝY›[™ÝÜ˜[šÊÊÊ^ØÛÛœÝOXÛÛ›™XÝYÜ˜[š×K[™ÛO\˜[šÊŒ‹ŒÎNNMŒËLL
ÓX]œÜ\
˜[šËÓX]›X^
KÛÛ›™XÝY›[™Ý
JJ›Z[‘[J‹ŒÎÜÜÖÚWKžSX]˜ÛÜÊ[™ÛJJœŠÊÙYYY
JKKJJŽÜÜÖÚWKžOSX]œÚ[Š[™ÛJJœŠÊÙYYY
JÎ
KKJJŽßY›ÜŠ]˜[šÏLÜ˜[šÏ\ÛÛ]Y›[™ÝÜ˜[šÊÊÊ^ØÛÛœÝOZ\ÛÛ]YÜ˜[š×K[™ÛO\˜[šÊŒ‹ŒÎNNMŒË[Z[‘[JŠŒÌJËŒMÊ“X]œÜ\

˜[šÊËJKÓX]›X^
K\ÛÛ]Y›[™Ý
JJNÜÜÖÚWKžSX]˜ÛÜÊ[™ÛJJœŽÜÜÖÚWKžOSX]œÚ[Š[™ÛJJœŽßXÛÛœÝ]\˜][ÛœÏXÛÛ›™XÝY›[™ÝLÌÍŽMK™\Ý[Z[‘[J‹ŒMÎÙ›ÜŠ]]\LÚ]\]\˜][ÛœÎÚ]\ŠÊÊ^Ù›ÜŠ]ZOLØZOÛÛ›™XÝY›[™ÝØZJÊÊ^ØÛÛœÝOXÛÛ›™XÝYØZWKO\ÜÖÚWNÛ]žKXKž
‹Œ‹žOKXKžJ‹ŒŽÙ›ÜŠ]šXZJÌNØšÛÛ›™XÝY›[™ÝØšŠÊÊ^ØÛÛœÝXÛÛ›™XÝYØš—K\ÜÖÚ—KXKžX‹žOXKžKX‹žKY
™
ÙJ™JÍLSX]œÜ\
ŠKNKÙŽÙž
ÏYÙ
™ŽÙžJÏYKÙ
™ŽØ‹žOYÙ
™ŽØ‹žKOYKÙ
™ŽßXKžJKž
Ùž
J‹ŽÎØKžOJKžJÙžJJ‹ŽÎßY›ÜŠÛÛœÝHÙˆ[šÜÊ^ØÛÛœÝO\ÜÖÙK˜WK\ÜÖÙK˜—KX‹žXKžOX‹žKXKžKSX]œÜ\

™
ÙJ™JJËŒK\Ú\™Y\™\ÝÊÌŠÓX]›Z[Š‹KËÎ
JKJY\Ú\™Y
J‹ŒÍKžYÙ
™‹žOYKÙ
™ŽØKž
ÏYžØKžJÏYžNØ‹žOYžØ‹žKOYžNßY›ÜŠÛÛœÝHÙˆÛÛ›™XÝY
^ØÛÛœÝ\ÜÖÚWNÜž
ÏXÛ[\
žMKJNÜžJÏXÛ[\
žKMKJNÜžXÛ[\
ž]Ê‹ŒÌKÊ‹ŒÌJNÜžOXÛ[\
žKZ
‹ŒÌK
‹ŒÌJNß_\Ý]KœÜÚ][ÛœÏ\ÜÎÜÝ]K›^[Ý]Ï]ÎÜÝ]K›^[Ý]ZßB™[˜Ý[Ûˆ›ÙT˜Y]\ÊŠ^Ü™]\›ˆ‹Ž
ÓX]›Z[ŠKKX]œÜ\
X]›X^
K‹™ØÝ[Y[Ùœ™\]Y[˜Þ_JJJ‹ŒŒÊNßB™[˜Ý[Ûˆ˜]ÑÜ˜\

^ÚYŠ\Ý]K™]_\Ý]K˜Ø[˜\ÕÚY
\™]\›ŽØÛÛœÝØ[˜\ÏI
™Ü˜\Ø[˜\ÈŠKÝXØ[˜\Ë™Ù]ÛÛ^
Œ™ŠKÏ\Ý]K˜Ø[˜\ÕÚY\Ý]K˜Ø[˜\ÒZYÚSX]›Z[ŠÚ[™ÝË™]šXÙT^[˜][ßKŠNØÝœÙ]˜[œÙ›Ü›J‹‹
NØÝ˜ÛX\”™XÝ
Ë
NØÛÛœÝÜØØ[K_O\Ý]K˜Ø[Y\˜NØÝœØ]™J
NØÝ˜[œÛ]JËÌŠÞÌŠÞJNØÝœØØ[JØØ[KØØ[JNØÛÛœÝš\ÚX›O[™]ÈÙ]
Ý]Kš\ÚX›S›Ù\Ë›X\
O›‹šY
JKÙ[XÝY\Ý]KœÙ[XÝYY™ZYÚ›Ü’YÏ[™]ÈÙ]

NÙ›ÜŠÛÛœÝHÙˆÝ]K™YÙ\ÊZYŠKœÛÝ\˜ÙOOO\Ù[XÝY
[™ZYÚ›Ü’YË˜Y
K\™Ù]
NÙ[ÙHYŠK\™Ù]OO\Ù[XÝY
[™ZYÚ›Ü’YË˜Y
KœÛÝ\˜ÙJNØÛÛœÝ™\ÚÛS[X™\Š	
™YÙU™\ÚÛŠK˜[Y_JKX^ÏSX]›X^
K‹‹œÝ]K™YÙ\Ë›X\
OO™K™ØÝ[Y[Ùœ™\]Y[˜Þ_JJNÙ›ÜŠÛÛœÝHÙˆÝ]K™YÙ\Ê^ÚYŠK™ØÝ[Y[Ùœ™\]Y[˜ÞO™\ÚÛ]š\ÚX›Kš\ÊKœÛÝ\˜ÙJ_]š\ÚX›Kš\ÊK\™Ù]
JXÛÛ[YNØÛÛœÝO\Ý]K››ÙPžRY™Ù]
KœÛÝ\˜ÙJK\Ý]K››ÙPžRY™Ù]
K\™Ù]
NÚYŠX_XŠXÛÛ[YNØÛÛœÝO\Ý]KœÜÚ][ÛœÖØKšYK\Ý]KœÜÚ][ÛœÖØ‹šYNÚYŠ\_\ŠXÛÛ[YNØÛÛœÝ\Ñ›ØÝ\ÏYKœÛÝ\˜ÙOOO\Ù[XÝYK\™Ù]OO\Ù[XÝY[[œÚ]OKŒJÓX]œÜ\

K™ØÝ[Y[Ùœ™\]Y[˜Þ_JKÛX^ÊJ‹ŒÌÎØÝ˜™YÚ[”]

NØÝ›[Ý™UÊKžKžJNØÝ›[™UÊ‹ž‹žJNØÝœÝ›ÚÙTÝ[OZ\Ñ›ØÝ\ÏÈœ™Ø˜JLLKŒÌKKŽŠHŽ˜™Ø˜J‹MÍËŒ	Ú[[œÚ]_JXØÝ›[™UÚYZ\Ñ›ØÝ\ÏÌKŒMN“X]›X^
ŒÍKX]œÜ\

K™ØÝ[Y[Ùœ™\]Y[˜Þ_JKÛX^ÊJŒKŒJNØÝœÝ›ÚÙJ
NßY›ÜŠÛÛœÝˆÙˆÝ]Kš\ÚX›S›Ù\Ê^ØÛÛœÝ\Ý]KœÜÚ][ÛœÖÛ‹šYNÚYŠ\
XÛÛ[YNØÛÛœÝ[›ÙT˜Y]\ÊŠK\ÔÙ[[‹šYOO\Ù[XÝY\ÒÝ™\[‹šYOO\Ý]KšÝ™\™Y\Ó™ZYÚ›Ü[™ZYÚ›Ü’YËš\Ê‹šY
NÚYŠ\ÔÙ[\ÒÝ™\Š^ØÝ˜™YÚ[”]

NØÝ˜\˜ÊžžKŠÎX]”JŒŠNØÝ™š[Ý[OHœ™Ø˜JLŒMËŒÌKŒLŠHŽØÝ™š[

NØÝ˜™YÚ[”]

NØÝ˜\˜ÊžžKŠÍX]”JŒŠNØÝœÝ›ÚÙTÝ[OHœ™Ø˜JLŒMËŒÌKŠHŽØÝ›[™UÚYLNØÝœÝ›ÚÙJ
NßXÝ˜™YÚ[”]

NØÝ˜\˜ÊžžKŠÊ\ÔÙ[ÌNŒ
KX]”JŒŠNØÝ™š[Ý[OZ\ÔÙ[ÈˆÙŒ™™Y™ˆŽš\Ó™ZYÚ›ÜÈˆÎ™ÙMÈŽŠ‹œÛÝ\˜ÙWØÛÝ™\˜YÙWØÛÝ[ŒOÈˆÍY˜ÍÙHŽˆˆÍÎNYLÈŠNØÝœÚYÝÐÛÛÜZ\ÔÙ[ÈˆÍ™MYYˆŽˆœ™Ø˜J‹NM‹ŒMËMJHŽØÝœÚYÝÐ›\Z\ÔÙ[ÌNØÝ™š[

NØÝœÚYÝÐ›\LØÛÛœÝX™[ÓÛI
›X™[ÙÙÛHŠK˜ÚXÚÙYÚYŠX™[ÓÛ‰‰Š\ÔÙ[\ÒÝ™\Ÿ\Ó™ZYÚ›ÜŸ
‹™ØÝ[Y[Ùœ™\]Y[˜ÞOSX]›X^
L‹X^Ê‹ŒLŠI‰œØØ[O‹Ž
JJ^ØÝ™›ÛX	Ú\ÔÙ[ÈŒŽˆˆŸIÓX]›X^
LÓX]œÜ\
X]›X^
ŽKØØ[JJJ_\ZÛXK\šX[ØÝ^[YÛH˜Ù[\ˆŽØÝ^˜\Ù[[™OHÜŽØÝ™š[Ý[OZ\ÔÙ[ÈˆÙN™™ˆŽš\ÒÝ™\ÈˆÙYÙ˜ˆŽˆœ™Ø˜JMÎŒKŒŒÍŠHŽØÝ™š[^

‹›X™[ˆŠKœÛXÙJÍŠKžžJÜŠÍJNß_XÝœ™\ÝÜ™J
NßB™[˜Ý[ÛˆØ[˜\ÐÛÛÜ™Ê]Š^ØÛÛœÝI
™Ü˜\Ø[˜\ÈŠK™Ù]›Ý[™[™ÐÛY[™XÝ

NÜ™]\›žÞ™]‹˜ÛY[\‹›YN™]‹˜ÛY[K\‹ÜNßB™[˜ÝÆ+lµ«n³F–öâæV&W7DæöFR‡‚Ç’—¶6öç7B66ÆS×7FFRæ6ÖW&ç66ÆRÇwƒÒ‡‚×7FFRæ6çf5v–GF‚ó"×7FFRæ6ÖW&ç‚’÷66ÆRÇw“Ò‡’×7FFRæ6çf4†V–v‡Bó"×7FFRæ6ÖW&ç’’÷66ÆS¶ÆWB&W7CÖçVÆÂÆF—7CÔ–æf–æ—G“¶f÷"†6öç7Bâöb7FFRçf—6–&ÆTæöFW2—¶6öç7B×7FFRç÷6—F–öç5¶âæ–G…Ó¶–b‚–6öçF–çVS¶6öç7BCÔÖF‚æ‡—÷B‡ç‚×w‚Çç’×w’“¶–b†CÆF—7BbfCÄÖF‚æÖ‚ƒ2÷66ÆRÆæöFU&F—W2†â’³r’—¶F—7CÖC¶&W7CÖã·××&WGW&â&W7C·Ð¦gVæ7F–öâ&–æD6çf2‚—¶6öç7B6çf3ÒB‚&w&„6çf2"“¶6çf2æFDWfVçDÆ—7FVæW"‚'ö–çFW&F÷vâ"ÆSÓç¶6öç7BÖ6çf46ö÷&G2†R’ÆãÖæV&W7DæöFR‡ç‚Çç’“¶6çf2ç6WEö–çFW$6GW&R†Rçö–çFW$–B“¶–b†â—·7FFRæG&vv–æsÖâæ–Gƒ·6VÆV7DæöFR†âæ–B“·ÖVÇ6R7FFRçææ–æs×G'VS·7FFRçö–çFW#×¶6çf2æ6Æ74Æ—7BæFB‚&G&vv–ær"“·Ò“¶6çf2æFDWfVçDÆ—7FVæW"‚'ö–çFW&Ö÷fR"ÆSÓç¶6öç7BÖ6çf46ö÷&G2†R“¶–b‡7FFRæG&vv–ærÓÖçVÆÂ—¶6öç7B÷3×7FFRç÷6—F–öç5·7FFRæG&vv–æuÒÆGƒÒ‡ç‚×7FFRçö–çFW"ç‚’÷7FFRæ6ÖW&ç66ÆRÆG“Ò‡ç’×7FFRçö–çFW"ç’’÷7FFRæ6ÖW&ç66ÆS·÷2ç‚³ÖGƒ·÷2ç’³ÖG“·÷2çgƒ×÷2çg“Ó·7FFRçö–çFW#×¶G&tw&‚‚“·ÖVÇ6R–b‡7FFRçææ–ær—·7FFRæ6ÖW&ç‚³×ç‚×7FFRçö–çFW"çƒ·7FFRæ6ÖW&ç’³×ç’×7FFRçö–çFW"ç“·7FFRçö–çFW#×¶G&tw&‚‚“·ÖVÇ6W¶6öç7BãÖæV&W7DæöFR‡ç‚Çç’’Æ–CÖãòæ–GÇÆçVÆÃ¶–b†–BÓ×7FFRæ†÷fW&VB—·7FFRæ†÷fW&VCÖ–C¶6çf2ç7G–ÆRæ7W'6÷#Öãò'ö–çFW"#¢&w&"#¶G&tw&‚‚“·××Ò“¶6öç7BVæCÒ‚“Óç·7FFRæG&vv–æsÖçVÆÃ·7FFRçææ–æsÖfÇ6S¶6çf2æ6Æ74Æ—7Bç&VÖ÷fR‚&G&vv–ær"“·Ó¶6çf2æFDWfVçDÆ—7FVæW"‚'ö–çFW'W"ÆVæB“¶6çf2æFDWfVçDÆ—7FVæW"‚'ö–çFW&6æ6VÂ"ÆVæB“¶6çf2æFDWfVçDÆ—7FVæW"‚'ö–çFW&ÆVfR"Â‚“Óç¶–b‚7FFRçææ–ærbb7FFRæG&vv–ær—·7FFRæ†÷fW&VCÖçVÆÃ¶G&tw&‚‚“·×Ò“¶6çf2æFDWfVçDÆ—7FVæW"‚'v†VVÂ"ÆSÓç¶Rç&WfVçDFVfVÇB‚“¶6öç7BÖ6çf46ö÷&G2†R’ÆöÆC×7FFRæ6ÖW&ç66ÆRÆæW‡CÖ6Æ×†öÆB¢†RæFVÇF“Ãóã#¢ãƒ’’ÂãCRÃ2ã"’ÇwƒÒ‡ç‚×7FFRæ6çf5v–GF‚ó"×7FFRæ6ÖW&ç‚’ööÆBÇw“Ò‡ç’×7FFRæ6çf4†V–v‡Bó"×7FFRæ6ÖW&ç’’ööÆC·7FFRæ6ÖW&ç66ÆSÖæW‡C·7FFRæ6ÖW&çƒ×ç‚×7FFRæ6çf5v–GF‚ó"×w‚¦æW‡C·7FFRæ6ÖW&ç“×ç’×7FFRæ6çf4†V–v‡Bó"×w’¦æW‡C¶G&tw&‚‚“·ÒÇ·76—fS¦fÇ6WÒ“·Ð¦gVæ7F–öâfö7W4æöFR†â—¶–b‚â—&WGW&ã·6VÆV7DæöFR†âæ–B“¶6öç7B×7FFRç÷6—F–öç5¶âæ–G…Ó¶–b‚—&WGW&ã·7FFRæ6ÖW&ç66ÆSÔÖF‚æÖ‚‡7FFRæ6ÖW&ç66ÆRÃãR“·7FFRæ6ÖW&çƒÒ×ç‚§7FFRæ6ÖW&ç66ÆS·7FFRæ6ÖW&ç“Ò×ç’§7FFRæ6ÖW&ç66ÆS¶G&tw&‚‚“·Ð¦gVæ7F–öâ7v—F6…f–Wr†æÖR—·7FFRæ7W'&VçEf–WsÖæÖS¶Fö7VÖVçBçVW'•6VÆV7F÷$ÆÂ‚"çf–Wr"’æf÷$V6‚‡cÓçbæ6Æ74Æ—7BçFövvÆR‚&7F—fR"Çbæ–CÓÓÖf–WrÒG¶æÖWÖ’“¶Fö7VÖVçBçVW'•6VÆV7F÷$ÆÂ‚"ææb×F""’æf÷$V6‚†#Óæ"æ6Æ74Æ—7BçFövvÆR‚&7F—fR"Æ"æFF6WBçf–WsÓÓÖæÖR’“¶Fö7VÖVçBçVW'•6VÆV7F÷$ÆÂ‚"çG&VRÖ—FVÕ¶FF×f–WuÒ"’æf÷$V6‚†#Óæ"æ6Æ74Æ—7BçFövvÆR‚'6VÆV7FVB"Æ"æFF6WBçf–WsÓÓÖæÖR’“²B‚&7W'&VçD'&VF7'VÖ""’çFW‡D6öçFVçCÒ‡¶w&ƒ¢-˜m˜-‹M˜}™BŠýŠ}˜m‹BŠÍ˜}Š}˜m¸Â"Æ†—7F÷'“¢-Š}‹}˜M‹2Š­Š}‹¸ÍŠí¸Â"Ç6÷W&6W3¢-›í˜‹M‹B˜]˜mŠ}Š‹’"ÆWf–FVæ6S¢-Š}‹‹-¸ÍŠ}Š¸Â‹M˜Š}˜}Šò"ÆÖöFVÇ3¢-Š}Š­‹]Š}˜B˜]Šý˜N(Í˜}Š}¸Â˜}˜‹B˜]‹]˜m˜‹¸Â'Ò•¶æÖU×ÇÂ-˜‹mŠ}¸Â›í©˜˜}‹B#²B‚'&–v‡D–ç7V7F÷""’ç7G–ÆRæF—7Æ“ÖæÖSÓÓÒ&w&‚#ò&fÆW‚#¢&æöæR#¶Fö7VÖVçBçVW'•6VÆV7F÷"‚"çv÷&·76R"’æ6Æ74Æ—7BçFövvÆR‚&—2×v–FR"ÆæÖRÓÒ&w&‚"“¶–b†æÖSÓÓÒ&w&‚"—&WVW7Dæ–ÖF–öäg&ÖR‚‚“Óç·6WGW6çf2‚“¶G&tw&‚‚“·Ò“¶–b†æÖSÓÓÒ&ÖöFVÇ2"—&VæFW$ÖöFVÇ2‚“·Ð¦gVæ7F–öâ6fTF÷væÆöB†æÖRÆ6öçFVçBÇG—SÒ&Æ–6F–öâö§6öã¶6†'6WC×WFbÓ‚"—¶6öç7B&Æö#ÖæWr&Æö"…¶6öçFVçEÒÇ·G—WÒ’ÇW&ÃÕU$Âæ7&VFTö&¦V7EU$Â†&Æö"’ÆÖFö7VÖVçBæ7&VFTVÆVÖVçB‚&"“¶æ‡&Vc×W&Ã¶æF÷væÆöCÖæÖS¶æ6Æ–6²‚“·6WEF–ÖV÷WB‚‚“ÓåU$Âç&Wfö¶Tö&¦V7EU$Â‡W&Â’Ã#“·Ð¦gVæ7F–öâW‡÷'Dw&‚‚—¶6öç7B–G3ÖæWr6WB‡7FFRçf—6–&ÆTæöFW2æÖ†ãÓæâæ–B’’Æö&£×¶vVæW&FVEöC¦æWrFFR‚’çFô•4õ7G&–ær‚’Ç6÷W&6U÷6æ6†÷C§7FFRæFFææWGv÷&²ævVæW&FVDBÆf–ÇFW'3§·6V&6ƒ¢B‚&w&…6V&6‚"’çfÇVRÆÖ–åöVFvUög&WVVæ7“¤çVÖ&W"‚B‚&VFvUF‡&W6†öÆB"’çfÇVR—ÒÆæöFW3§7FFRçf—6–&ÆTæöFW2ÆVFvW3§7FFRçf—6–&ÆTVFvW2æf–ÇFW"†SÓæ–G2æ†2†Rç6÷W&6R’bf–G2æ†2†RçF&vWB’’Ç6VÖçF–73§7FFRæFFææWGv÷&²æVFvU6VÖçF–77Ó·6fTF÷væÆöB‚$t´RÖ¶æ÷vÆVFvRÖw&‚æ§6öâ"Ä¥4ôâç7G&–æv–g’†ö&¢ÆçVÆÂÃ"’“·Fö7B‚-Ší‹˜ŠÍ¸Â‹MŠª˜rŠ-˜]Š}Šý˜}™BŠýŠ}˜m˜M˜Šò‹MŠòâ"“·Ð§v–æF÷rät´UôU…õ%Eô4åd3ÖgVæ7F–öâ‚—°¢6öç7B–G3ÖæWr6WB‡7FFRçf—6–&ÆTæöFW2æÖ†ãÓæâæ–B’“°¢6öç7BæöFW3×7FFRçf—6–&ÆTæöFW2æÖ†ãÓç¶6öç7B¶–G‚Âââç&V6÷&GÓÖã¶6öç7B×7FFRç÷6—F–öç5¶–G…×ÇÇ·Ó·&WGW&â²ââç&V6÷&BÇ÷6—F–öã§·ƒ¤çVÖ&W"æ—4f–æ—FR‡ç‚“÷çƒ¦çVÆÂÇ“¤çVÖ&W"æ—4f–æ—FR‡ç’“÷ç“¦çVÆÇ×Ó·Ò“°¢6öç7BVFvW3×7FFRçf—6–&ÆTVFvW2æf–ÇFW"†SÓæ–G2æ†2†Rç6÷W&6R’bf–G2æ†2†RçF&vWB’’æÖ†SÓâ‡·6÷W&6S¦Rç6÷W&6RÇF&vWC¦RçF&vWBÆFö7VÖVçEög&WVVæ7“¦RæFö7VÖVçEög&WVVæ7“óöçVÆÇÒ’“°¢6öç7B–ÆöC×·66†VÖ¢&v¶RÖ6çf2"Ç66†VÖ÷fW'6–öã£ÆW‡÷'FVEöC¦æWrFFR‚’çFô•4õ7G&–ær‚’Ç6÷W&6U÷6æ6†÷C§7FFRæFFææWGv÷&²ævVæW&FVDGÇÆçVÆÂÀ¢f–Ww÷'C§·v–GFƒ§7FFRæ6çf5v–GF‚Æ†V–v‡C§7FFRæ6çf4†V–v‡BÆ6ÖW&§²ââç7FFRæ6ÖW&×ÒÀ¢f–ÇFW'3§·6V&6ƒ¢B‚&w&…6V&6‚"’çfÇVRÇF÷ö³¤çVÖ&W"‚B‚&w&…F÷²"’çfÇVR’ÆÖ–åöVFvUög&WVVæ7“¤çVÖ&W"‚B‚&VFvUF‡&W6†öÆB"’çfÇVR’Ç7F'E÷–V#¢B‚&w&…7F'E–V""’çfÇVRÆVæE÷–V#¢B‚&w&„VæE–V""’çfÇVRÇ6†÷uöÆ&VÇ3¢B‚&Æ&VÅFövvÆR"’æ6†V6¶VBÇ6†÷uö—6öÆFVC¢B‚'6†÷t—6öÆFVB"’æ6†V6¶VGÒÀ¢æöFW2ÆVFvW2Ç6VÖçF–73§7FFRæFFææWGv÷&²æVFvU6VÖçF–77ÇÆçVÆÇÓ°¢6fTF÷væÆöB‚$t´RÖ6çf2æ§6öâ"Ä¥4ôâç7G&–æv–g’‡–ÆöBÆçVÆÂÃ"’“°¢Fö7B‚-Ší‹˜ŠÍ¸Â6çf2¥4ôâŠ-˜]Š}Šý˜r‹MŠòâ"“°§Ó°¦gVæ7F–öâW‡÷'D†—7F÷'’‚—¶6öç7B&÷w3Öf–ÇFW&VD†—7F÷'’‚’Æ6öÇ3Õ²&æÖR"Â&6FVv÷'’"Â&g&öÒ"Â'Fò"Â'&Vv–öâ"Â&FFT&6—2"Â&ÖV7W&R%ÒÇ×cÓæ"Gµ7G&–ær‡cóò""’ç&WÆ6R‚ò"örÂr""r—Ò&Æ77cÕ¶6öÇ2æ¦ö–â‚"Â"’Âââç&÷w2æÖ‡#Óæ6öÇ2æÖ†3Óç‡%¶5Ò’’æ¦ö–â‚"Â"’•Òæ¦ö–â‚%Ç%Æâ"“·6fTF÷væÆöB‚$t´RÖ†—7F÷&–6Â×&V6÷&G2æ77b"Â%ÇVfVfb"¶77bÂ'FW‡Bö77c¶6†'6WC×WFbÓ‚"“·Fö7B‚-Ší‹˜ŠÍ¸Â‹ª˜‹Šý˜}Š}¸ÂŠ­Š}‹¸ÍŠí¸ÂŠ-˜]Š}Šý˜r‹MŠòâ"“·Ð¦gVæ7F–öâvÆö&Å6V&6‚‡—¶6öç7B3Ò‡ÇÂ""’çG&–Ò‚’çFôÆ÷vW$66R‚“¶–b‚2—&WGW&ã¶6öç7BæöFS×7FFRææöFW2æf–æB†ãÓâ†âæÆ&VÇÇÂ""’çFôÆ÷vW$66R‚’æ–æ6ÇVFW2‡2’“¶–b†æöFR—·7v—F6…f–Wr‚&w&‚"“²B‚&w&…6V&6‚"’çfÇVS×¶w&„f–ÇFW"‚“¶fö7W4æöFR†æöFR“·&WGW&ã·Ö6öç7B&V3×7FFRæFFæ†—7F÷'’ç&V6÷&G2æf–æB‡#Óâ‡"ææÖWÇÂ""’çFôÆ÷vW$66R‚’æ–æ6ÇVFW2‡2—ÇÅ²âââ‡"çFw7ÇÅµÒ•Òç6öÖR‡CÓçBçFôÆ÷vW$66R‚’æ–æ6ÇVFW2‡2’’“¶–b‡&V2—·7v—F6…f–Wr‚&†—7F÷'’"“²B‚&†—7F÷'”6FVv÷'’"’çfÇVSÒ&ÆÂ#²B‚&†—7F÷'”FWF–Â"’æFF6WBæ7F—fS×&V2æ–C·&VæFW$†—7F÷'”FWF–Â‡&V2“·Fö7B‚-‹ª˜‹ŠòŠ­Š}‹¸ÍŠí¸Â˜]‹}Š}Š˜"ŠÍ‹=Š®(Í˜ŠÍ˜‚›í¸ÍŠýŠr‹MŠòâ"“·&WGW&ã·×Fö7B‚-˜]˜‹Šý¸ÂŠý‹ŠýŠ}Šý˜~(Í˜}Š}¸Â˜‹˜M¸Â›í¸ÍŠýŠr˜m‹MŠý‰²˜]ŠÝŠý˜Šý˜}™BŠÍ‹=Š®(Í˜ŠÍ˜‚Š˜r›í¸Íª‹˜}™B˜Š}‹Šý‹MŠý˜r˜]ŠÝŠý˜ŠòŠ}‹=Š¢â"“·Ð¦7–æ2gVæ7F–öâ6Æ÷VDfWF6‚‡F‚Æ÷F–öç3×·Ò—¶6öç7B&6SÒ‡7FFRæ6Æ÷VBæ&6WÇÂ""’çG&–Ò‚’ç&WÆ6R‚õÂò²BòÂ""“¶–b‚&6Rç7F'G5v—F‚‚&‡GG3¢òò"’—F‡&÷ræWrW'&÷"‚-˜m‹MŠ}˜m¸Â‹=‹˜¸Í‹2ŠŠ}¸ÍŠò…EE2ŠŠ}‹MŠòâ"“¶6öç7B†VFW'3×²âââ†÷F–öç2æ†VFW'7ÇÇ·Ò—Ó¶–b‡7FFRæ6Æ÷VBçFö¶Vâ–†VFW'2äWF†÷&—¦F–öãÒ$&V&W""·7FFRæ6Æ÷VBçFö¶Vã¶6öç7B&W7öç6SÖv—BfWF6‚†&6R·F‚Ç²ââæ÷F–öç2Æ†VFW'7Ò“¶6öç7BFW‡CÖv—B&W7öç6RçFW‡B‚“¶ÆWB–ÆöC·G'—·–ÆöCÔ¥4ôâç'6R‡FW‡B“·Ö6F6‡·–ÆöC×FW‡C·Ö–b‚&W7öç6Ræö²—F‡&÷ræWrW'&÷"†…EEG·&W7öç6Rç7FGW7Ó¢G·G—Vöb–ÆöCÓÓÒ'7G&–ær#÷–ÆöC¤¥4ôâç7G&–æv–g’‡–ÆöB—Ö“·&WGW&â–ÆöC·Ð¦gVæ7F–öâ÷Vä6Æ÷VDÖöFÂ‚—·6WDFVÖôÖöFR†fÇ6R“²B‚&”&6R"’çfÇVS×7FFRæ6Æ÷VBæ&6S²B‚&•Fö¶Vâ"’çfÇVS×7FFRæ6Æ÷VBçFö¶Vã²B‚&6Æ÷VE&W7VÇB"’çFW‡D6öçFVçCÒ-˜‹m‹¸ÍŠ¢Š}Š­‹]Š}˜BŠ‹‹‹=¸Â˜m‹MŠý˜rŠ}‹=Š¢â#²B‚&6Æ÷VDÖöFÂ"’æ†–FFVãÖfÇ6S·Ð¦7–æ2gVæ7F–öâFW7D6Æ÷VB‚—²B‚&6Æ÷VE&W7VÇB"’çFW‡D6öçFVçCÒ-Šý‹ŠÝŠ}˜BŠ-‹-˜]Š}¸Í‹BŠ}‹Š­ŠŠ}‹rŠŠrŠý‹ªýŠ}˜~(
b#·G'—¶6öç7B&6SÒB‚&”&6R"’çfÇVRçG&–Ò‚’ç&WÆ6R‚õÂò²BòÂ""“¶–b‚&6Rç7F'G5v—F‚‚&‡GG3¢òò"’—F‡&÷ræWrW'&÷"‚-˜m‹MŠ}˜m¸Â‹=‹˜¸Í‹2ŠŠ}¸ÍŠò…EE2ŠŠ}‹MŠòâ"“¶6öç7B#Öv—BfWF6‚†&6R²"ö’ö†VÇF‚"Ç¶66†S¢&æò×7F÷&R'Ò’Ç–ÆöCÖv—B"æ§6öâ‚“¶–b‚"æö·ÇÂ–ÆöBæö²—F‡&÷ræWrW'&÷"†…EEG·"ç7FGW7Ö“²B‚&6Æ÷VE&W7VÇB"’çFW‡D6öçFVçCÒ-Š}Š­‹]Š}˜B…EE2Š‹˜-‹Š}‹Š}‹=Š¢â‹=‹˜¸Í‹3¢"²‡–ÆöBç6W'f–6WÇÂ$t´R"“²B‚&6öææV7F–öå7FFR"’æ–ææW$…DÔÃÒ#Æ“ãÂö“âŠý‹ªýŠ}˜rŠý‹Šý‹=Š­‹‹2#·Ö6F6‚†R—²B‚&6Æ÷VE&W7VÇB"’çFW‡D6öçFVçCÒ-Š}Š­‹]Š}˜BŠ‹˜-‹Š}‹˜m‹MŠó¢"¶RæÖW76vS²B‚&6öææV7F–öå7FFR"’æ–ææW$…DÔÃÒ#Æ’7G–ÆSÒv&6¶w&÷VæC¢6S&3VsãÂö“âŠý‹ªýŠ}˜rŠ‹‹‹=¸Î(Í˜m‹MŠý˜r#·×Ð¦gVæ7F–öâ6fT6Æ÷VB‚—·7FFRæ6Æ÷VBæ&6SÒB‚&”&6R"’çfÇVRçG&–Ò‚’ç&WÆ6R‚õÂò²BòÂ""“·7FFRæ6Æ÷VBçFö¶VãÒB‚&•Fö¶Vâ"’çfÇVS¶–b‡v–æF÷rät´UôäD•dRbgG—Vöbv–æF÷rät´UôäD•dRç6fT6Æ÷VD7&VFVçF–Ç3ÓÓÒ&gVæ7F–öâ"—¶6öç7Bö³×v–æF÷rät´UôäD•dRç6fT6Æ÷VD7&VFVçF–Ç2‡7FFRæ6Æ÷VBæ&6RÇ7FFRæ6Æ÷VBçFö¶Vâ“²B‚&6Æ÷VE&W7VÇB"’çFW‡D6öçFVçCÖö³ò-Š­˜m‹¸Í˜]Š}Š¢Š}Š­‹]Š}˜BŠŠrE’ôæG&ö–B¶W—7F÷&R‹Ší¸Í‹˜r‹MŠòâ#¢-Š­˜m‹¸Í˜]Š}Š¢˜˜-‹rŠ­Šr›íŠ}¸ÍŠ}˜b˜m‹M‹=Š¢˜mªý˜}ŠýŠ}‹¸Â˜]¸Î(Í‹M˜˜mŠòâ#·ÖVÇ6W²B‚&6Æ÷VE&W7VÇB"’çFW‡D6öçFVçCÒ-Š­˜m‹¸Í˜]Š}Š¢˜˜-‹rŠý‹ŠÝŠ}˜‹˜}™BŠ}¸Í˜b˜m‹M‹=Š¢˜mªý˜}ŠýŠ}‹¸Â˜]¸Î(Í‹M˜˜mŠòâ#·×FW7D6Æ÷VB‚“·Fö7B‚-Š­˜m‹¸Í˜]Š}Š¢Š}Š­‹]Š}˜BŠ½ŠŠ¢‹MŠòâ"“·Ö7–æ2gVæ7F–öâ&Vv—7FW$v¶T66÷VçB‚—¶6öç7B'WGFöãÒB‚'&Vv—7FW$v¶T66÷VçB"’Æ&6SÒB‚&”&6R"’çfÇVRçG&–Ò‚’ç&WÆ6R‚õÂò²BòÂ""“¶–b‚&6Rç7F'G5v—F‚‚&‡GG3¢òò"’—²B‚&6Æ÷VE&W7VÇB"’çFW‡D6öçFVçCÒ-˜m‹MŠ}˜m¸Â‹=‹˜¸Í‹2ŠŠ}¸ÍŠò…EE2ŠŠ}‹MŠòâ#·&WGW&ã·Ö'WGFöâæF—6&ÆVC×G'VS¶'WGFöâçFW‡D6öçFVçCÒ-Šý‹ŠÝŠ}˜B‹=Š}ŠíŠ¢ŠÝ‹=Š}ŠŽ(
b#·G'—¶6öç7B&W7öç6SÖv—BfWF6‚†&6R²"ö’÷&Vv—7FW""Ç¶ÖWF†öC¢%õ5B"Æ†VFW'3§²$6öçFVçBÕG—R#¢&Æ–6F–öâö§6öâ'ÒÆ&öG“¢'·Ò'Ò“¶6öç7B–ÆöCÖv—B&W7öç6Ræ§6öâ‚“¶–b‚&W7öç6Ræö²—F‡&÷ræWrW'&÷"‡–ÆöBæÖW76vWÇÇ–ÆöBæW'&÷'ÇÂ‚$…EE"·&W7öç6Rç7FGW2’“¶–b‚–ÆöBæ•÷Fö¶Vâ—F‡&÷ræWrW'&÷"‚-ª˜M¸ÍŠòŠ}‹"‹=‹˜¸Í‹2Šý‹¸ÍŠ}˜Š¢˜m‹MŠòâ"“·7FFRæ6Æ÷VBæ&6SÖ&6S·7FFRæ6Æ÷VBçFö¶Vã×–ÆöBæ•÷Fö¶Vã²B‚&•Fö¶Vâ"’çfÇVS×–ÆöBæ•÷Fö¶Vã²B‚&—77VVDv¶UFö¶Vâ"’çfÇVS×–ÆöBæ•÷Fö¶Vã²B‚&—77VVDv¶UFö¶VåæVÂ"’æ†–FFVãÖfÇ6S²B‚&6Æ÷VE&W7VÇB"’çFW‡D6öçFVçCÒ-ŠÝ‹=Š}Š‚‹=Š}ŠíŠ­˜r‹MŠòâ‹=˜}˜]¸Í˜}™B›íŠ}¸Í˜s¢"·&WGG”çVÒ‡–ÆöBæÖöçF†Ç•ö¦ö%öÆ–Ö—B’²"ªŠ}‹Šý‹˜]Š}˜râª˜M¸ÍŠò˜˜-‹r¸Íªž(ÍŠŠ}‹˜m˜]Š}¸Í‹BŠýŠ}Šý˜r˜]¸Î(Í‹M˜Šý‰²Š-˜b‹Šrª›í¸Âª˜m¸ÍŠò˜‚‹=›í‹2*½‹Ší¸Í‹˜}™BŠ}Š­‹]Š}˜L+²‹ŠrŠ‹-˜m¸ÍŠòâ#·Ö6F6‚†R—²B‚&6Æ÷VE&W7VÇB"’çFW‡D6öçFVçCÒ-‹=Š}ŠíŠ¢ŠÝ‹=Š}Š‚˜mŠ}˜]˜˜˜"Š˜Šó¢"¶RæÖW76vS·Öf–æÆÇ—¶'WGFöâæF—6&ÆVCÖfÇ6S¶'WGFöâçFW‡D6öçFVçCÒ-Š}¸ÍŠÍŠ}ŠòŠÝ‹=Š}Š‚˜‚Šý‹¸ÍŠ}˜Š¢ª˜M¸ÍŠò#·×Ð¦7–æ2gVæ7F–öâ6†V6´v¶UV÷F‚—·G'—·7FFRæ6Æ÷VBæ&6SÒB‚&”&6R"’çfÇVRçG&–Ò‚’ç&WÆ6R‚õÂò²BòÂ""“·7FFRæ6Æ÷VBçFö¶VãÒB‚&•Fö¶Vâ"’çfÇVS¶–b‚7FFRæ6Æ÷VBçFö¶Vâ—F‡&÷ræWrW'&÷"‚-Š}ŠŠ­ŠýŠrª˜M¸ÍŠò‹MŠí‹]¸Â‹Šr˜Š}‹Šò¸ÍŠrŠ}¸ÍŠÍŠ}Šòª˜m¸ÍŠòâ"“¶6öç7BÖv—B6Æ÷VDfWF6‚‚"ö’ö66÷VçB"“²B‚&6Æ÷VE&W7VÇB"’çFW‡D6öçFVçCÒ-ŠÝ‹=Š}Šƒ¢"¶æ66÷VçEö–B²"+rŠý˜‹˜s¢"¶çW&–öB²"+r˜]‹]‹˜¢"·&WGG”çVÒ†æ¦ö'5÷W6VB’²"Š}‹""·&WGG”çVÒ†æÖöçF†Ç•ö¦ö%öÆ–Ö—B’²"+rŠŠ}˜-¸Î(Í˜]Š}˜mŠý˜s¢"·&WGG”çVÒ†æ¦ö'5÷&VÖ–æ–ær’²"ªŠ}‹â#·Ö6F6‚†R—²B‚&6Æ÷VE&W7VÇB"’çFW‡D6öçFVçCÒ-Šý‹¸ÍŠ}˜Š¢‹=˜}˜]¸Í˜r˜mŠ}˜]˜˜˜"Š˜Šó¢"¶RæÖW76vS·×Ð¦7–æ2gVæ7F–öâ&÷FFTv¶UFö¶Vâ‚—·G'—·7FFRæ6Æ÷VBæ&6SÒB‚&”&6R"’çfÇVRçG&–Ò‚’ç&WÆ6R‚õÂò²BòÂ""“·7FFRæ6Æ÷VBçFö¶VãÒB‚&•Fö¶Vâ"’çfÇVS¶–b‚7FFRæ6Æ÷VBçFö¶Vâ—F‡&÷ræWrW'&÷"‚-Š‹Š}¸ÂŠ­‹˜¸Í‹bª˜M¸ÍŠýˆÂª˜M¸ÍŠò˜‹˜M¸Â˜MŠ}‹-˜RŠ}‹=Š¢â"“¶–b‚v–æF÷ræ6öæf—&Ò‚-ª˜M¸ÍŠò˜‹˜M¸ÂŠ˜MŠ}˜Š}‹]˜M˜rŠŠ}‹}˜B˜‚ª˜M¸ÍŠòŠ­Š}‹-˜r‹]Š}Šý‹˜]¸Î(Í‹M˜ŠòâŠ}ŠýŠ}˜]˜r˜]¸Î(ÍŠý˜}¸ÍŠý‰ò"’—&WGW&ã¶6öç7B&W7VÇCÖv—B6Æ÷VDfWF6‚‚"ö’ö66÷VçB÷&÷FFR"Ç¶ÖWF†öC¢%õ5B'Ò“·7FFRæ6Æ÷VBçFö¶Vã×&W7VÇBæ•÷Fö¶Vã²B‚&•Fö¶Vâ"’çfÇVS×&W7VÇBæ•÷Fö¶Vã²B‚&—77VVDv¶UFö¶Vâ"’çfÇVS×&W7VÇBæ•÷Fö¶Vã²B‚&—77VVDv¶UFö¶VåæVÂ"’æ†–FFVãÖfÇ6S²B‚&6Æ÷VE&W7VÇB"’çFW‡D6öçFVçCÒ-ª˜M¸ÍŠò˜-Š˜M¸ÂŠŠ}‹}˜B‹MŠòâª˜M¸ÍŠòŠÍŠý¸ÍŠò˜˜-‹r˜}˜]¸Í˜bŠŠ}‹˜m˜]Š}¸Í‹BŠýŠ}Šý˜r˜]¸Î(Í‹M˜Šý‰²Š-˜b‹Šr‹Ší¸Í‹˜rª˜m¸ÍŠòâ#·Ö6F6‚†R—²B‚&6Æ÷VE&W7VÇB"’çFW‡D6öçFVçCÒ-Š­‹˜¸Í‹bª˜M¸ÍŠò˜mŠ}˜]˜˜˜"Š˜Šó¢"¶RæÖW76vS·×Ð¦7–æ2gVæ7F–öâ&Wfö¶Tv¶T66÷VçB‚—·G'—·7FFRæ6Æ÷VBæ&6SÒB‚&”&6R"’çfÇVRçG&–Ò‚’ç&WÆ6R‚õÂò²BòÂ""“·7FFRæ6Æ÷VBçFö¶VãÒB‚&•Fö¶Vâ"’çfÇVS¶–b‚7FFRæ6Æ÷VBçFö¶Vâ—F‡&÷ræWrW'&÷"‚-ª˜M¸ÍŠòŠÝ‹=Š}Š‚˜Š}‹Šò˜m‹MŠý˜rŠ}‹=Š¢â"“¶–b‚v–æF÷ræ6öæf—&Ò‚-Š}¸Í˜bŠÝ‹=Š}Š‚˜‚ª˜M¸ÍŠòŠý‹=Š­‹‹=¸ÂŠ-˜bŠ‹Š}¸Â˜}˜]¸Í‹M˜rŠŠ}‹}˜B˜]¸Î(Í‹M˜ŠòâŠ}¸Í˜bªŠ}‹˜-Š}Š˜BŠŠ}‹-ªý‹MŠ¢˜m¸Í‹=Š¢âŠ}ŠýŠ}˜]˜r˜]¸Î(ÍŠý˜}¸ÍŠý‰ò"’—&WGW&ã¶v—B6Æ÷VDfWF6‚‚"ö’ö66÷VçB÷&Wfö¶R"Ç¶ÖWF†öC¢%õ5B'Ò“·7FFRæ6Æ÷VBçFö¶VãÒ"#²B‚&•Fö¶Vâ"’çfÇVSÒ"#²B‚&—77VVDv¶UFö¶Vâ"’çfÇVSÒ"#²B‚&—77VVDv¶UFö¶VåæVÂ"’æ†–FFVã×G'VS²B‚&6Æ÷VE&W7VÇB"’çFW‡D6öçFVçCÒ-ŠÝ‹=Š}Š‚˜M‹­˜‚‹MŠò˜‚ª˜M¸ÍŠòŠ-˜bŠý¸Íªý‹˜]‹Š­Š‹˜m¸Í‹=Š¢â#·Ö6F6‚†R—²B‚&6Æ÷VE&W7VÇB"’çFW‡D6öçFVçCÒ-˜M‹­˜‚ŠÝ‹=Š}Š‚˜mŠ}˜]˜˜˜"Š˜Šó¢"¶RæÖW76vS·×Ð¦7–æ2gVæ7F–öâ6÷”v¶UFö¶Vâ‚—¶6öç7BFö¶VãÒB‚&—77VVDv¶UFö¶Vâ"’çfÇVS¶–b‚Fö¶Vâ—&WGW&ã·G'—¶v—Bæf–vF÷"æ6Æ—&ö&Bçw&—FUFW‡B‡Fö¶Vâ“²B‚&6Æ÷VE&W7VÇB"’çFW‡D6öçFVçCÒ-ª˜M¸ÍŠòŠý‹ª˜M¸Í›î(ÍŠ˜‹Šòª›í¸Â‹MŠòâ#·Ö6F6‡²B‚&—77VVDv¶UFö¶Vâ"’æfö7W2‚“²B‚&—77VVDv¶UFö¶Vâ"’ç6VÆV7B‚“¶6öç7Bö³ÖFö7VÖVçBæW†V46öÖÖæB‚&6÷’"“²B‚&6Æ÷VE&W7VÇB"’çFW‡D6öçFVçCÖö³ò-ª˜M¸ÍŠòª›í¸Â‹MŠòâ#¢-ª˜M¸ÍŠò‹ŠrŠ}˜mŠ­ŠíŠ}Š‚˜‚Šý‹=Š­¸Âª›í¸Âª˜m¸ÍŠòâ#·×Ð¦7–æ2gVæ7F–öâæÇ—¦T6Æ÷VB‚—¶–b‡7FFRæFVÖôÖöFR—·Fö7B‚$FVÖòÖöFRW6W2Æö6Â6×ÆRFFöæÇ’â6öææV7Bt´RFòVæ&ÆR6Æ÷VB&ö6W76–ærâ"“·&WGW&ã·Ö–b‚7FFRæ6Æ÷VBçFö¶Vâ—¶÷Vä6Æ÷VDÖöFÂ‚“·Fö7B‚-Š}ŠŠ­ŠýŠrª˜M¸ÍŠòŠý‹=Š­‹‹=¸Â‹ŠrŠý‹Š­˜m‹¸Í˜]Š}Š¢Š}Š­‹]Š}˜B˜Š}‹Šòª˜m¸ÍŠòâ"“·&WGW&ã·Ö6öç7B'6U–V#Ö–CÓç¶6öç7BfÇVSÒB†–B’çfÇVRçG&–Ò‚“·&WGW&âfÇVSÓÓÒ"#öçVÆÃ¤çVÖ&W"‡fÇVR“·Ó¶6öç7BF÷³ÔçVÖ&W"‚B‚&w&…F÷²"’çfÇVWÇÃ’Ç7F'C×'6U–V"‚&w&…7F'E–V""’ÆVæC×'6U–V"‚&w&„VæE–V""’ÆÖ–äVFvSÔçVÖ&W"‚B‚&VFvUF‡&W6†öÆB"’çfÇVWÇÃ"“¶–b‚çVÖ&W"æ—4–çFVvW"‡F÷²—ÇÇF÷³ÃÇÇF÷³ãÇÂçVÖ&W"æ—4–çFVvW"†Ö–äVFvR—ÇÆÖ–äVFvSÃÇÂ‡7F'BÓÖçVÆÂbbçVÖ&W"æ—4–çFVvW"‡7F'B’—ÇÂ†VæBÓÖçVÆÂbbçVÖ&W"æ—4–çFVvW"†VæB’—ÇÂ‡7F'BÓÖçVÆÂbfVæBÓÖçVÆÂbg7F'CæVæB’—·Fö7B‚-Š­˜m‹¸Í˜]Š}Š¢ªý‹Š}˜¸ÍŠrŠŠ}‹-˜}™B‹-˜]Š}˜m¸Â˜]‹Š­Š‹˜m¸Í‹=Š¢â"“·&WGW&ã·Ö6öç7B6öæf–s×·F÷ö³§F÷²ÆÖ–åöVFvUög&WVVæ7“¦Ö–äVFvRÆÖ…öVFvW3§F÷³ãÓSóS¤ÖF‚æÖ–âƒ#ÄÖF‚æÖ‚ƒSÇF÷²£3’’Ç7F'E÷–V#§7F'BÆVæE÷–V#¦VæGÓ·G'—·6WE7FGW2‚-Šý‹Ší˜Š}‹=Š¢Š­ŠÝ˜M¸Í˜BŠ}Š‹¸Î(
b"“·Fö7B†Šý‹Ší˜Š}‹=Š¢‹=Š}ŠíŠ¢ªý‹Š}˜G·&WGG”çVÒ‡F÷²—Òªý‹˜~(ÍŠ}¸ÂŠ}‹‹=Š}˜B‹MŠòæ“¶6öç7B¦ö#Öv—B6Æ÷VDfWF6‚‚"ö’öæWGv÷&²"Ç¶ÖWF†öC¢%õ5B"Æ†VFW'3§²$6öçFVçBÕG—R#¢&Æ–6F–öâö§6öâ'ÒÆ&öG“¤¥4ôâç7G&–æv–g’†6öæf–r—Ò“¶–b‚¦ö"æ¦ö%ö–B—F‡&÷ræWrW'&÷"‚-‹M˜mŠ}‹=˜}™BªŠ}‹Š}‹"‹=‹˜¸Í‹2Šý‹¸ÍŠ}˜Š¢˜m‹MŠòâ"“¶f÷"†ÆWB“Ó¶“Ã“¶’²²—¶v—BæWr&öÖ—6R‡#Óç6WEF–ÖV÷WB‡"Ã#’“¶6öç7BÖv—B6Æ÷VDfWF6‚‚"ö’ö¦ö'2ò"¶Væ6öFUU$”6ö×öæVçB†¦ö"æ¦ö%ö–B’“¶–b‡ç7FGW3ÓÓÒ&6ö×ÆWFVB"—·6WE7FGW2‚-Š­ŠÝ˜M¸Í˜BŠ}Š‹¸ÂŠ­ª˜]¸Í˜B‹MŠò"“·Fö7B†Š­ŠÝ˜M¸Í˜BªŠ}˜]˜B‹MŠò+rG·&WGG”çVÒ‡ç&W7VÇE÷7VÖÖ'“òææöFUö6÷VçGÇÇF÷²—Òªý‹˜r+rG·&WGG”çVÒ‡ç&W7VÇE÷7VÖÖ'“òæVFvUö6÷VçGÇÃ—Ò‹Š}Š‹}˜v“¶v—B7–æ46Æ÷VDw&‚‚“·&WGW&ã·Ö–b‡ç7FGW3ÓÓÒ&f–ÆVB"—F‡&÷ræWrW'&÷"‡æW'&÷'ÇÂ-›í‹ŠýŠ}‹-‹B˜mŠ}˜]˜˜˜"Š˜Šòâ"“·6WE7FGW2†›í‹ŠýŠ}‹-‹Bªý‹Š}˜G·&WGG”çVÒ‡F÷²—Òªý‹˜~(ÍŠ}¸Â+rG¶’³Òó““·×Fö7B‚-Šý‹Ší˜Š}‹=Š¢Š½ŠŠ¢‹MŠý˜}ˆÂŠ}˜]Šr›í‹ŠýŠ}‹-‹BŠý‹˜]˜}˜MŠ¢Š}¸Í˜b˜m‹M‹=Š¢ªŠ}˜]˜B˜m‹MŠòâ"“·Ö6F6‚†R—·6WE7FGW2‚-Ší‹}ŠrŠý‹Š­ŠÝ˜M¸Í˜BŠ}Š‹¸Â"“·Fö7B‚-Ší‹}Šs¢"¶RæÖW76vRÃc“·×Ð¦7–æ2gVæ7F–öâ7–æ46Æ÷VDw&‚‚—¶–b‡7FFRæFVÖôÖöFR—·Fö7B‚$6Æ÷VBw&‚7–æ2—2F—6&ÆVB–âF†RÆö6ÂFVÖòâ"“·&WGW&ã·Ö–b‚7FFRæ6Æ÷VBçFö¶Vâ—¶÷Vä6Æ÷VDÖöFÂ‚“·Fö7B‚-Š‹Š}¸ÂŠý‹¸ÍŠ}˜Š¢ªý‹Š}˜Š}Š‹¸ÍˆÂª˜M¸ÍŠòŠý‹=Š­‹‹=¸Â‹Šr˜Š}‹Šòª˜m¸ÍŠòâ"“·&WGW&ã·×G'—·6WE7FGW2‚-Šý‹¸ÍŠ}˜Š¢ªý‹Š}˜Š}Š‹¸Î(
b"“¶6öç7B&VÖ÷FSÖv—B6Æ÷VDfWF6‚‚"ö’öæWGv÷&²öÆFW7B"“¶–b‚&VÖ÷FRææöFW7ÇÂ&VÖ÷FRæVFvW2—F‡&÷ræWrW'&÷"‚-‹=Š}ŠíŠ­Š}‹‹MŠª˜}™BŠ‹ªý‹MŠ­¸Â˜mŠ}˜]‹Š­Š‹Š}‹=Š¢â"“·7FFRæFFææWGv÷&³×²ââç7FFRæFFææWGv÷&²Âââç&VÖ÷FRÆvVæW&FVDC§&VÖ÷FRævVæW&FVEöE÷WF7ÇÆæWrFFR‚’çFô•4õ7G&–ær‚—Ó·7FFRægVÆÄæWGv÷&µ6æ6†÷C×¶æöFW3¥²ââç&VÖ÷FRææöFW5ÒÆVFvW3¥²ââç&VÖ÷FRæVFvW5ÒÇF÷³§&VÖ÷FRçF÷ö·ÇÇ&VÖ÷FRææöFW2æÆVæwF‡Ó¶–b‡&VÖ÷FRçF÷ö²’B‚&w&…F÷²"’çfÇVSÕ7G&–ær‡&VÖ÷FRçF÷ö²“¶–b‡&VÖ÷FRæÖ–åöVFvUög&WVVæ7’bd'&’æg&öÒ‚B‚&VFvUF‡&W6†öÆB"’æ÷F–öç2’ç6öÖR†óÓäçVÖ&W"†òçfÇVR“ÓÓÔçVÖ&W"‡&VÖ÷FRæÖ–åöVFvUög&WVVæ7’’’’B‚&VFvUF‡&W6†öÆB"’çfÇVSÕ7G&–ær‡&VÖ÷FRæÖ–åöVFvUög&WVVæ7’“¶–b‡&VÖ÷FRæFFUöf–ÇFW"—²B‚&w&…7F'E–V""’çfÇVS×&VÖ÷FRæFFUöf–ÇFW"ç7F'E÷–V#óò"#²B‚&w&„VæE–V""’çfÇVS×&VÖ÷FRæFFUöf–ÇFW"æVæE÷–V#óò"#·×7FFRææöFW3×&VÖ÷FRææöFW2æÖ‚†âÆ’“Óâ‡²ââæâÆ–Gƒ¦—Ò’“·7FFRæVFvW3×&VÖ÷FRæVFvW3·7FFRææöFT'”–CÖæWrÖ‡7FFRææöFW2æÖ†ãÓå¶âæ–BÆåÒ’“·7FFRæFVw&VT'”–CÖæWrÖ‡7FFRææöFW2æÖ†ãÓå¶âæ–BÃÒ’“·7FFRæVFvW2æf÷$V6‚†SÓç·7FFRæFVw&VT'”–Bç6WB†Rç6÷W&6RÂ‡7FFRæFVw&VT'”–BævWB†Rç6÷W&6R—ÇÃ’³“·7FFRæFVw&VT'”–Bç6WB†RçF&vWBÂ‡7FFRæFVw&VT'”–BævWB†RçF&vWB—ÇÃ’³“·Ò“·7FFRæ—6öÆFVD6÷VçC×7FFRææöFW2æf–ÇFW"†ãÓâ‡7FFRæFVw&VT'”–BævWB†âæ–B—ÇÃ“ÓÓÓ’æÆVæwFƒ·7FFRææWGv÷&´ÖWG&–73Ö6ö×WFTæWGv÷&´ÖWG&–72‚“²B‚&—6öÆFVD6÷VçB"’çFW‡D6öçFVçC×&WGG”çVÒ‡7FFRæ—6öÆFVD6÷VçB“·7FFRç÷6—F–öç3ÕµÓ·7FFRç6VÆV7FVD–CÖ6†ö÷6T–æ—F–ÄæöFR‚“òæ–GÇÆçVÆÃ·&VæFW$w&„ÖWG&–72‚“·&VæFW$–ç7V7F÷"‚“²B‚&w&…6V&6‚"’çfÇVSÒ"#·6WGW6çf2‚“¶w&„f–ÇFW"‚“·6WE7FGW2‚-ªý‹Š}˜Š}Š‹¸ÂŠÍŠ}¸Íªý‹-¸Í˜b‹MŠò"“·Fö7B‚-ªý‹Š}˜Š-Ší‹¸Í˜bŠ­ŠÝ˜M¸Í˜BŠ}Š‹¸ÂŠŠ}‹ªý‹Š}‹¸Â‹MŠòâ"“·Ö6F6‚†R—·6WE7FGW2‚-Ší‹}ŠrŠý‹˜}˜]ªýŠ}˜^(Í‹=Š}‹-¸Âªý‹Š}˜"“·Fö7B‚-Šý‹¸ÍŠ}˜Š¢ªý‹Š}˜˜mŠ}˜]˜˜˜#¢"¶RæÖW76vRÃc“·×Ð¦gVæ7F–öâ&÷Fö6öÄÆ&VÂ‡&÷Fö6öÂ—·&WGW&â‡¶÷Væ“¢$÷Vä’Ö6ö×F–&ÆR"ÆçF‡&÷–3¢$çF‡&÷–2ÖW76vW2"ÆvVÖ–æ“¢$vöövÆRvVÖ–æ’'Ò•·&÷Fö6öÅ×ÇÇ&÷Fö6öÃ·Ð¦gVæ7F–öâÖöFVÄ–B‚—·&WGW&â&ÒÒ"´FFRææ÷r‚’çFõ7G&–ærƒ3b’²"Ò"´ÖF‚ç&æFöÒ‚’çFõ7G&–ærƒ3b’ç6Æ–6Rƒ"Ãr“·Ð¦gVæ7F–öâ&VæFW$ÖöFVÇ2‚—¶–b‚B‚&ÖöFVÄÆ—7B"’—&WGW&ã¶6öç7BÆ—7CÒB‚&ÖöFVÄÆ—7B"“²B‚&ÖöFVÄ6÷VçB"’çFW‡D6öçFVçC×&WGG”çVÒ‡7FFRæÖöFVÇ2æÆVæwF‚“²B‚'6fVDÖöFVÄ6÷VçB"’çFW‡D6öçFVçC×&WGG”çVÒ‡7FFRæÖöFVÇ2æÆVæwF‚’²"˜]Šý˜B#¶–b‚7FFRæÖöFVÇ2æÆVæwF‚—¶Æ—7Bæ–ææW$…DÔÃÒsÆF—b6Æ73Ò&–ç7V7F÷"Öæ÷FR#í˜}˜m˜‹"˜]Šý˜M¸ÂŠ}‹mŠ}˜˜r˜m‹MŠý˜rŠ}‹=Š¢âŠ}‹"˜‹˜Rª˜mŠ}‹¸ÂŠ}˜˜M¸Í˜bŠ}Š­‹]Š}˜B‹ŠrŠ‹=Š}‹"ãÂöF—câs·ÖVÇ6W¶Æ—7Bæ–ææW$…DÔÃ×7FFRæÖöFVÇ2æÖ†ÓÓæÆF—b6Æ73Ò&ÖöFVÂÖ6&B#ãÆF—b6Æ73Ò&ÖöFVÂÖ6&BÖ†VB#ãÇ7G&öæsâG¶W62†ÒææÖR—ÓÂ÷7G&öæsãÇ7â6Æ73Ò'7FGW2×Fr#âG¶W62‡&÷Fö6öÄÆ&VÂ†Òç&÷Fö6öÂ’—ÓÂ÷7ããÂöF—cãÇ6ÖÆÃâG¶W62†ÒæÖöFVÂ—Ò+rG¶W62†ÒæVæGö–çB—ÓÂ÷6ÖÆÃãÆF—b6Æ73Ò&ÖöFVÂÖ6&BÖ7F–öç2#ãÆ'WGFöâ6Æ73Ò'&–Ö'’"FFÖÖöFVÂ×6VÆV7CÒ"G¶W62†Òæ–B—Ò#íŠ}˜mŠ­ŠíŠ}ŠƒÂö'WGFöããÆ'WGFöâFFÖÖöFVÂÖVF—CÒ"G¶W62†Òæ–B—Ò#í˜¸Í‹Š}¸Í‹CÂö'WGFöããÆ'WGFöâ6Æ73Ò&FævW""FFÖÖöFVÂ×&VÖ÷fSÒ"G¶W62†Òæ–B—Ò#íŠÝ‹˜Âö'WGFöããÂöF—cãÂöF—cæ’æ¦ö–â‚""“·Ö6öç7B6VÆV7CÒB‚&7F—fTÖöFVÂ"“¶–b‡6VÆV7B—¶6öç7BöÆC×7FFRæ7F—fTÖöFVÄ–C·6VÆV7Bæ–ææW$…DÔÃÒsÆ÷F–öâfÇVSÒ"#íŠ}˜mŠ­ŠíŠ}Š‚˜]Šý˜N(
cÂö÷F–öãâr·7FFRæÖöFVÇ2æÖ†ÓÓæÆ÷F–öâfÇVSÒ"G¶W62†Òæ–B—Ò#âG¶W62†ÒææÖR—Ò+rG¶W62†ÒæÖöFVÂ—ÓÂö÷F–öãæ’æ¦ö–â‚""“¶–b‡7FFRæÖöFVÇ2ç6öÖR†ÓÓæÒæ–CÓÓÖöÆB’—6VÆV7BçfÇVSÖöÆC¶VÇ6R–b‡7FFRæÖöFVÇ2æÆVæwF‚—·7FFRæ7F—fTÖöFVÄ–C×7FFRæÖöFVÇ5³Òæ–C·6VÆV7BçfÇVS×7FFRæ7F—fTÖöFVÄ–C·ÖVÇ6W·7FFRæ7F—fTÖöFVÄ–CÒ"#·×ÒB‚&ÖöFVÅ7F÷&vTæ÷FR"’çFW‡D6öçFVçC×v–æF÷rät´UôäD•dRbgG—Vöbv–æF÷rät´UôäD•dRç6fTÖöFVÅ&÷f–FW'3ÓÓÒ&gVæ7F–öâ#ò-‹Ší¸Í‹˜}™BŠ}Š­‹]Š}˜N(Í˜}Šr‹˜¸ÂŠý‹=Š­ªýŠ}˜rŠŠrU2Ó#SbÔt4Ò˜‚æG&ö–B¶W—7F÷&RŠ}˜mŠÍŠ}˜R˜]¸Î(Í‹M˜Šòâ#¢-Šý‹Š}¸Í˜b˜m‹=Ší˜}™BvV"õv–æF÷w=ˆÂŠ}‹}˜MŠ}‹Š}Š¢Š}Š­‹]Š}˜B˜˜-‹rŠý‹ŠÝŠ}˜‹˜}™B˜m‹M‹=Š¢˜]‹˜‹ªý‹ŠŠ}˜-¸Â˜]¸Î(Í˜]Š}˜mŠý‰²ŠŠrŠ‹=Š­˜b‹]˜ŠÝ˜r›íŠ}ª’˜]¸Î(Í‹M˜Šòâ#¶Æ—7BçVW'•6VÆV7F÷$ÆÂ‚%¶FFÖÖöFVÂ×6VÆV7EÒ"’æf÷$V6‚†#Óæ"æFDWfVçDÆ—7FVæW"‚&6Æ–6²"Â‚“Óç·7FFRæ7F—fTÖöFVÄ–CÖ"æFF6WBæÖöFVÅ6VÆV7C²B‚&7F—fTÖöFVÂ"’çfÇVS×7FFRæ7F—fTÖöFVÄ–C·Fö7B‚-˜]Šý˜BŠ‹Š}¸Â˜]ŠÝ¸Í‹rŠ-‹-˜]Š}¸Í‹BŠ}˜mŠ­ŠíŠ}Š‚‹MŠòâ"“·Ò’“¶Æ—7BçVW'•6VÆV7F÷$ÆÂ‚%¶FFÖÖöFVÂÖVF—EÒ"’æf÷$V6‚†#Óæ"æFDWfVçDÆ—7FVæW"‚&6Æ–6²"Â‚“Óç÷VÆFTÖöFVÄf÷&Ò†"æFF6WBæÖöFVÄVF—B’’“¶Æ—7BçVW'•6VÆV7F÷$ÆÂ‚%¶FFÖÖöFVÂ×&VÖ÷fUÒ"’æf÷$V6‚†#Óæ"æFDWfVçDÆ—7FVæW"‚&6Æ–6²"Â‚“Óç&VÖ÷fTÖöFVÂ†"æFF6WBæÖöFVÅ&VÖ÷fR’’“·Ð¦gVæ7F–öâW'6—7DÖöFVÇ2‚—¶–b‡v–æF÷rät´UôäD•dRbgG—Vöbv–æF÷rät´UôäD•dRç6fTÖöFVÅ&÷f–FW'3ÓÓÒ&gVæ7F–öâ"—¶6öç7Bö³×v–æF÷rät´UôäD•dRç6fTÖöFVÅ&÷f–FW'2„¥4ôâç7G&–æv–g’‡7FFRæÖöFVÇ2’“¶–b‚ö²—Fö7B‚-‹Ší¸Í‹˜}™B‹˜]‹-˜mªýŠ}‹¸Î(Í‹MŠý˜}™B˜]Šý˜N(Í˜}Šr˜mŠ}˜]˜˜˜"Š˜Šòâ"ÃS“·ÖVÇ6W·Fö7B‚-˜]Šý˜N(Í˜}ŠrŠ­Šr›íŠ}¸ÍŠ}˜b˜m‹M‹=Š¢˜]‹˜‹ªý‹Šý‹Šý‹=Š­‹‹2Ší˜Š}˜}˜mŠòŠ˜Šòâ"“·×&VæFW$ÖöFVÇ2‚“·Ð¦gVæ7F–öâ7W'&VçDÖöFVÄf÷&Ò‚—·&WGW&â¶–C§7FFRæVF—F–ætÖöFVÄ–GÇÆÖöFVÄ–B‚’ÆæÖS¢B‚&ÖöFVÄÆ&VÂ"’çfÇVRçG&–Ò‚’Ç&÷Fö6öÃ¢B‚&ÖöFVÅ&÷Fö6öÂ"’çfÇVRÆVæGö–çC¢B‚&ÖöFVÄVæGö–çB"’çfÇVRçG&–Ò‚’ÆÖöFVÃ¢B‚&ÖöFVÄ–B"’çfÇVRçG&–Ò‚’Æ”¶W“¢B‚&ÖöFVÄ”¶W’"’çfÇVRçG&–Ò‚—Ó·Ð¦gVæ7F–öâfÆ–FFTÖöFVÂ†Ò—¶6öç7BÆö6ÃÒõæ‡GG¥ÂõÂò†Æö6Æ†÷7GÃ#uÂãÂãÂã’ƒ¥ÆB²“õÂòö’çFW7B†ÒæVæGö–çB“¶–b‚ÒææÖWÇÂÒæVæGö–çGÇÂÒæÖöFVÇÇÂ‚Òæ”¶W’bb†Æö6ÂbfÒç&÷Fö6öÃÓÓÒ&÷Væ’"’’—F‡&÷ræWrW'&÷"‚-˜mŠ}˜RŠ}Š­‹]Š}˜MˆÂVæGö–çMˆÂ‹M˜mŠ}‹=˜}™B˜]Šý˜B˜‚Š‹Š}¸Â‹=‹˜¸Í‹2Š}Š‹¸Âª˜M¸ÍŠò’ŠŠ}¸ÍŠòŠ­ª˜]¸Í˜B‹M˜˜mŠòâ"“¶–b‚†ÒæVæGö–çBç7F'G5v—F‚‚&‡GG3¢òò"—ÇÆÆö6Â’—F‡&÷ræWrW'&÷"‚-˜m‹MŠ}˜m¸Â’ŠŠ}¸ÍŠò…EE2ŠŠ}‹MŠý‰²˜˜-‹rŠ‹Š}¸Â˜]Šý˜B˜]ŠÝ˜M¸ÂÆö6Æ†÷7B˜]ŠÍŠ}‹"Š}‹=Š¢â"“¶–b†ÒæVæGö–çBæ–æ6ÇVFW2‚%Æâ"—ÇÆÒæ”¶W’æ–æ6ÇVFW2‚%Æâ"’—F‡&÷ræWrW'&÷"‚-˜m‹MŠ}˜m¸Â¸ÍŠrª˜M¸ÍŠò˜Š}‹Šý‹MŠý˜r˜]‹Š­Š‹˜m¸Í‹=Š¢â"“·&WGW&âÓ·Ð¦gVæ7F–öâ÷VÆFTÖöFVÄf÷&Ò†–B—¶6öç7BÓ×7FFRæÖöFVÇ2æf–æB‡ƒÓç‚æ–CÓÓÖ–B“¶–b‚Ò—&WGW&ã·7FFRæVF—F–ætÖöFVÄ–CÖÒæ–C²B‚&ÖöFVÄÆ&VÂ"’çfÇVSÖÒææÖS²B‚&ÖöFVÅ&÷Fö6öÂ"’çfÇVSÖÒç&÷Fö6öÃ²B‚&ÖöFVÄVæGö–çB"’çfÇVSÖÒæVæGö–çC²B‚&ÖöFVÄ–B"’çfÇVSÖÒæÖöFVÃ²B‚&ÖöFVÄ”¶W’"’çfÇVSÖÒæ”¶W“²B‚&ÖöFVÅFW7E&W7VÇB"’çFW‡D6öçFVçCÒ-Š}Š­‹]Š}˜BŠ‹Š}¸Â˜¸Í‹Š}¸Í‹BŠŠ}‹ªý‹Š}‹¸Â‹MŠòâª˜M¸ÍŠò˜˜-‹rŠ‹Š}¸Â˜}˜]¸Í˜b˜m‹M‹=Š¢ýŠý‹=Š­ªýŠ}˜r˜-Š}Š˜B˜]‹MŠ}˜}Šý˜rŠ}‹=Š¢â#·7v—F6…f–Wr‚&ÖöFVÇ2"“·Ð¦gVæ7F–öâ6ÆV$ÖöFVÄf÷&Ò‚—·7FFRæVF—F–ætÖöFVÄ–CÖçVÆÃ²B‚&ÖöFVÄÆ&VÂ"’çfÇVSÒ"#²B‚&ÖöFVÅ&÷Fö6öÂ"’çfÇVSÒ&÷Væ’#²B‚&ÖöFVÄVæGö–çB"’çfÇVSÒ&‡GG3¢òö’æ÷Væ’æ6öÒ÷cö6†Bö6ö×ÆWF–öç2#²B‚&ÖöFVÄ–B"’çfÇVSÒ&w±ŠÛ-jÛ¬ÑÐ´Ñ¼µµ¥¹¤ˆì ‰µ½‘•±Á¥-•äˆ¤¹Ù…±Õ”ôˆˆì ‰µ½‘•±Q•ÍÑI•ÍÕ±Ðˆ¤¹Ñ•áÑ½¹Ñ•¹Ðô‹fbÇfƒb£bÇbŸn0ƒbŸb«b×bŸfƒb³b¿n3b¼ƒb‹fbŸb¿fƒbŸbÏb¨¸ˆíô)™Õ¹Ñ¥½¸É•µ½Ù•5½‘•°¡¥¥íÍÑ…Ñ”¹µ½‘•±ÌõÍÑ…Ñ”¹µ½‘•±Ì¹™¥±Ñ•È¡´ôù´¹¥„ôõ¥¤í¥˜¡ÍÑ…Ñ”¹…Ñ¥Ù•5½‘•±%ôôõ¥¥ÍÑ…Ñ”¹…Ñ¥Ù•5½‘•±%ôˆˆí¥˜¡ÍÑ…Ñ”¹•‘¥Ñ¥¹5½‘•±%ôôõ¥¥±•…É5½‘•±½É´ ¤íÁ•ÉÍ¥ÍÑ5½‘•±Ì ¤íÑ½…ÍÐ ‹bŸb«b×bŸfƒfb¿fƒb·bÃfƒbÓb¼¸ˆ¤íô)™Õ¹Ñ¥½¸Í…Ù•5½‘•° ¥íÑÉåí½¹ÍÐ´õÙ…±¥‘…Ñ•5½‘•°¡ÕÉÉ•¹Ñ5½‘•±½É´ ¤¤±¥¹‘•àõÍÑ…Ñ”¹µ½‘•±Ì¹™¥¹‘%¹‘•à¡àôùà¹¥ôôõ´¹¥¤í¥˜¡¥¹‘•àøôÀ¥ÍÑ…Ñ”¹µ½‘•±Ím¥¹‘•átõ´í•±Í”ÍÑ…Ñ”¹µ½‘•±Ì¹ÁÕÍ ¡´¤íÍÑ…Ñ”¹…Ñ¥Ù•5½‘•±%õ´¹¥íÍÑ…Ñ”¹•‘¥Ñ¥¹5½‘•±%õ´¹¥íÁ•ÉÍ¥ÍÑ5½‘•±Ì ¤ì ‰µ½‘•±Q•ÍÑI•ÍÕ±Ðˆ¤¹Ñ•áÑ½¹Ñ•¹Ðô‹bŸb«b×bŸfƒbÃb»n3bÇfƒbÓb¼¸ƒfûn3bÐƒbŸbÈƒbŸbÏb«fbŸb¿ffPƒfûjcf#fbÓn3b0ƒb‹fƒbÇbœƒb£bœƒn3j¤ƒfûbÇbÏbÐƒb‹bËfbŸn3bÓn0ƒb£bÇbÇbÏn0ƒj§f¸ˆíÑ½…ÍÐ ‹bŸb«b×bŸfƒfb¿fƒbÃb»n3bÇfƒbÓb¼¸ˆ¤íõ…Ñ ¡”¥ì ‰µ½‘•±Q•ÍÑI•ÍÕ±Ðˆ¤¹Ñ•áÑ½¹Ñ•¹Ðõ”¹µ•ÍÍ…”ì ‰µ½‘•±Q•ÍÑI•ÍÕ±Ðˆ¤¹±…ÍÍ1¥ÍÐ¹…‘ ‰•ÉÉ½Èˆ¤íõô)™Õ¹Ñ¥½¸Í•Ñ5½‘•±I•ÍÕ±Ð¡µ•ÍÍ…”±­¥¹ôˆˆ¥í½¹ÍÐ•°ô ‰µ½‘•±Q•ÍÑI•ÍÕ±Ðˆ¤í•°¹Ñ•áÑ½¹Ñ•¹Ðõµ•ÍÍ…”í•°¹±…ÍÍ1¥ÍÐ¹Ñ½±” ‰•ÉÉ½Èˆ±­¥¹ôôô‰•ÉÉ½Èˆ¤í•°¹±…ÍÍ1¥ÍÐ¹Ñ½±” ‰ÍÕ•ÍÌˆ±­¥¹ôôô‰ÍÕ•ÍÌˆ¤íô)…Íå¹Œ™Õ¹Ñ¥½¸É•ÅÕ•ÍÑ5½‘•°¡´±ÁÉ½µÁÐ±µ…áQ½­•¹ÌôÄÈÀ¥íÙ…±¥‘…Ñ•5½‘•°¡´¤í¥˜¡Ý¥¹‘½Ü¹-}9Q%Y˜™ÑåÁ•½˜Ý¥¹‘½Ü¹-}9Q%Y¹É•ÅÕ•ÍÑ5½‘•°ôôô‰™Õ¹Ñ¥½¸ˆ¥í½¹ÍÐÉ•ÅÕ•ÍÑ%õµ½‘•±% ¤íÉ•ÑÕÉ¸…Ý…¥Ð¹•ÜAÉ½µ¥Í” ¡É•Í½±Ù”±É•©•Ð¤ôùíÝ¥¹‘½Ü¹}}­•9…Ñ¥Ù•A•¹‘¥¹œõÝ¥¹‘½Ü¹}}­•9…Ñ¥Ù•A•¹‘¥¹ññíôíÝ¥¹‘½Ü¹­•9…Ñ¥Ù•I•Í½±Ù”ô¡¥±É•ÍÁ½¹Í•Q•áÐ¤ôùí½¹ÍÐÁ•¹‘¥¹œõÝ¥¹‘½Ü¹}}­•9…Ñ¥Ù•A•¹‘¥¹œü¹m¥‘tí¥˜ …Á•¹‘¥¹œ¥É•ÑÕÉ¸í±•…ÉQ¥µ•½ÕÐ¡Á•¹‘¥¹œ¹Ñ¥µ•È¤í‘•±•Ñ”Ý¥¹‘½Ü¹}}­•9…Ñ¥Ù•A•¹‘¥¹m¥‘tíÑÉåí½¹ÍÐÉ•ÍÕ±Ðõ)M=8¹Á…ÉÍ”¡É•ÍÁ½¹Í•Q•áÐ¤í¥˜¡É•ÍÕ±Ð¹½¬¥Á•¹‘¥¹œ¹É•Í½±Ù”¡É•ÍÕ±Ð¹Ñ•áÑñðˆˆ¤í•±Í”Á•¹‘¥¹œ¹É•©•Ð¡¹•ÜÉÉ½È¡É•ÍÕ±Ð¹•ÉÉ½Éñð‹b¿bÇb»f#bŸbÏb¨ƒfb¿fƒfbŸff#ffƒb£f#b¼¸ˆ¤¤íõ…Ñ ¡”¥íÁ•¹‘¥¹œ¹É•©•Ð¡”¤íõôí½¹ÍÐÑ¥µ•ÈõÍ•ÑQ¥µ•½ÕÐ  ¤ôùí‘•±•Ñ”Ý¥¹‘½Ü¹}}­•9…Ñ¥Ù•A•¹‘¥¹mÉ•ÅÕ•ÍÑ%‘tíÉ•©•Ð¡¹•ÜÉÉ½È ‹fffb¨ƒfûbŸbÏb¸ƒfb¿fƒb«fbŸfƒbÓb¼¸ˆ¤¤íô°ÜÀÀÀÀ¤íÝ¥¹‘½Ü¹}}­•9…Ñ¥Ù•A•¹‘¥¹mÉ•ÅÕ•ÍÑ%‘tõíÉ•Í½±Ù”±É•©•Ð±Ñ¥µ•ÉôíÑÉåíÝ¥¹‘½Ü¹-}9Q%Y¹É•ÅÕ•ÍÑ5½‘•°¡)M=8¹ÍÑÉ¥¹¥™ä¡íÁÉ½Ñ½½°é´¹ÁÉ½Ñ½½°±•¹‘Á½¥¹Ðé´¹•¹‘Á½¥¹Ð±µ½‘•°é´¹µ½‘•°±…Á¥-•äé´¹…Á¥-•ä±ÁÉ½µÁÐ±µ…áQ½­•¹Íô¤±É•ÅÕ•ÍÑ%¤íõ…Ñ ¡”¥í±•…ÉQ¥µ•½ÕÐ¡Ñ¥µ•È¤í‘•±•Ñ”Ý¥¹‘½Ü¹}}­•9…Ñ¥Ù•A•¹‘¥¹mÉ•ÅÕ•ÍÑ%‘tíÉ•©•Ð¡”¤íõô¤íõ½¹ÍÐ¡•…‘•ÉÌõì‰½¹Ñ•¹ÐµQåÁ”ˆè‰…ÁÁ±¥…Ñ¥½¸½©Í½¸‰ôí±•ÐÕÉ°õ´¹•¹‘Á½¥¹Ð±‰½‘äí¥˜¡´¹ÁÉ½Ñ½½°ôôô‰½Á•¹…¤ˆ¥í¥˜¡´¹…Á¥-•ä¥¡•…‘•ÉÌ¹ÕÑ¡½É¥é…Ñ¥½¸ô‰	•…É•È€ˆ­´¹…Á¥-•äí‰½‘äõíµ½‘•°é´¹µ½‘•°±µ•ÍÍ…•ÌémíÉ½±”è‰ÕÍ•Èˆ±½¹Ñ•¹ÐéÁÉ½µÁÑõt±µ…á}Ñ½­•¹Ìéµ…áQ½­•¹Ì±Ñ•µÁ•É…ÑÕÉ”è¸Éôíõ•±Í”¥˜¡´¹ÁÉ½Ñ½½°ôôô‰…¹Ñ¡É½Á¥Œˆ¥í¡•…‘•ÉÍl‰àµ…Á¤µ­•ä‰tõ´¹…Á¥-•äí¡•…‘•ÉÍl‰…¹Ñ¡É½Á¥ŒµÙ•ÉÍ¥½¸‰tôˆÈÀÈÌ´ÀØ´ÀÄˆí¡•…‘•ÉÍl‰…¹Ñ¡É½Á¥Œµ‘…¹•É½ÕÌµ‘¥É•Ðµ‰É½ÝÍ•Èµ…•ÍÌ‰tô‰ÑÉÕ”ˆí‰½‘äõíµ½‘•°é´¹µ½‘•°±µ…á}Ñ½­•¹Ìéµ…áQ½­•¹Ì±µ•ÍÍ…•ÌémíÉ½±”è‰ÕÍ•Èˆ±½¹Ñ•¹ÐéÁÉ½µÁÑõuôíõ•±Í”¥˜¡´¹ÁÉ½Ñ½½°ôôô‰•µ¥¹¤ˆ¥íÕÉ°õÕÉ°¹É•Á±…” ‰íµ½‘•±ôˆ±•¹½‘•UI%½µÁ½¹•¹Ð¡´¹µ½‘•°¤¤íÕÉ°¬ô¡ÕÉ°¹¥¹±Õ‘•Ì ˆüˆ¤üˆ˜ˆèˆüˆ¤¬‰­•äôˆ­•¹½‘•UI%½µÁ½¹•¹Ð¡´¹…Á¥-•ä¤í‰½‘äõí½¹Ñ•¹ÑÌémíÁ…ÉÑÌémíÑ•áÐéÁÉ½µÁÑõuõt±•¹•É…Ñ¥½¹½¹™¥œéíµ…á=ÕÑÁÕÑQ½­•¹Ìéµ…áQ½­•¹Ì±Ñ•µÁ•É…ÑÕÉ”è¸Éõôíõ•±Í”Ñ¡É½Ü¹•ÜÉÉ½È ‹fûbÇf#b«j§fƒbŸfb«b»bŸb£Š3bÓb¿fƒfûbÓb«n3b£bŸfn0ƒffn3Š3bÓf#b¼¸ˆ¤í½¹ÍÐÉ•ÍÁ½¹Í”õ…Ý…¥Ð™•Ñ ¡ÕÉ°±íµ•Ñ¡½è‰A=MPˆ±¡•…‘•ÉÌ±‰½‘äé)M=8¹ÍÑÉ¥¹¥™ä¡‰½‘ä¥ô¤í½¹ÍÐÉ…Üõ…Ý…¥ÐÉ•ÍÁ½¹Í”¹Ñ•áÐ ¤í±•Ð‘…Ñ„íÑÉåí‘…Ñ„õ)M=8¹Á…ÉÍ”¡É…Ü¤íõ…Ñ¡í‘…Ñ„õíÉ…Ýôíõ¥˜ …É•ÍÁ½¹Í”¹½¬¥í½¹ÍÐÍ…™•5•ÍÍ…”õ‘…Ñ„ü¹•ÉÉ½Èü¹µ•ÍÍ…•ññ‘…Ñ„ü¹µ•ÍÍ…•ñð ‰!QQ@€ˆ­É•ÍÁ½¹Í”¹ÍÑ…ÑÕÌ¤íÑ¡É½Ü¹•ÜÉÉ½È ‹b»bßbŸn0ƒbŸbÇbŸb›fŠ3b¿ffb¿fè€ˆ­MÑÉ¥¹œ¡Í…™•5•ÍÍ…”¤¹Í±¥” À°ÌÔÀ¤¬ˆ¸ƒj§fn3b¼A$ƒffbŸn3bÐƒb¿bŸb¿fƒfbÓb¿fƒbŸbÏb¨¸ˆ¤íõ¥˜¡´¹ÁÉ½Ñ½½°ôôô‰½Á•¹…¤ˆ¥É•ÑÕÉ¸‘…Ñ„ü¹¡½¥•Ìü¹lÁtü¹µ•ÍÍ…”ü¹½¹Ñ•¹Ðüý)M=8¹ÍÑÉ¥¹¥™ä¡‘…Ñ„¤í¥˜¡´¹ÁÉ½Ñ½½°ôôô‰…¹Ñ¡É½Á¥Œˆ¥É•ÑÕÉ¸€¡‘…Ñ„ü¹½¹Ñ•¹Ñññmt¤¹™¥±Ñ•È¡àôùà¹ÑåÁ”ôôô‰Ñ•áÐˆ¤¹µ…À¡àôùà¹Ñ•áÐ¤¹©½¥¸ ‰q¸ˆ¥ññ)M=8¹ÍÑÉ¥¹¥™ä¡‘…Ñ„¤íÉ•ÑÕÉ¸€¡‘…Ñ„ü¹…¹‘¥‘…Ñ•Ìü¹lÁtü¹½¹Ñ•¹Ðü¹Á…ÉÑÍññmt¤¹µ…À¡àôùà¹Ñ•áÑñðˆˆ¤¹©½¥¸ ‰q¸ˆ¥ññ)M=8¹ÍÑÉ¥¹¥™ä¡‘…Ñ„¤íô)…Íå¹Œ™Õ¹Ñ¥½¸Ñ•ÍÑ5½‘•±½¹¹•Ñ¥½¸ ¥í¥˜¡ÍÑ…Ñ”¹‘•µ½5½‘”¥íÍ•Ñ5½‘•±I•ÍÕ±Ð ‰•µ¼µ½‘”¥Ì±½…°µ½¹±ä¸$µ½‘•°É•ÅÕ•ÍÑÌ…É”‘¥Í…‰±•¸ˆ°‰•ÉÉ½Èˆ¤íÉ•ÑÕÉ¸íõÑÉåí½¹ÍÐ´õÙ…±¥‘…Ñ•5½‘•°¡ÕÉÉ•¹Ñ5½‘•±½É´ ¤¤íÍ•Ñ5½‘•±I•ÍÕ±Ð ‹b¿bÄƒb·bŸfƒbŸbÇbÏbŸfƒb¿bÇb»f#bŸbÏb¨ƒb‹bËfbŸn3bÓn3Š˜ˆ¤í½¹ÍÐÑ•áÐõ…Ý…¥ÐÉ•ÅÕ•ÍÑ5½‘•°¡´°‰I•ÑÕÉ¸½¹±äÑ¡”Ý½É=,¸ˆ°ÈÐ¤íÍ•Ñ5½‘•±I•ÍÕ±Ð ‹fûbŸbÏb¸ƒb¿bÇn3bŸfb¨ƒbÓb¼éq¸ˆ­MÑÉ¥¹œ¡Ñ•áÐ¤¹Í±¥” À°àÀÀ¤°‰ÍÕ•ÍÌˆ¤íõ…Ñ ¡”¥íÍ•Ñ5½‘•±I•ÍÕ±Ð ‹b‹bËfbŸn3bÐƒfbŸff#ffƒb£f#b¼è€ˆ­”¹µ•ÍÍ…”¬‰q»b¿bÄƒf#b£b0ƒfûbÓb«n3b£bŸfn0=ILƒbŸbÇbŸb›fŠ3b¿ffb¿fƒf ƒfb³bŸbËb£f#b¿fƒb¿bÇb»f#bŸbÏb¨ƒbŸbÈƒfbÇf#bÇj¿bÄƒbÇbœƒb£bÇbÇbÏn0ƒj§f¸ˆ°‰•ÉÉ½Èˆ¤íõô)…Íå¹Œ™Õ¹Ñ¥½¸Í•¹‘5½‘•±AÉ½µÁÐ ¥í¥˜¡ÍÑ…Ñ”¹‘•µ½5½‘”¥ì ‰µ½‘•±I•ÍÁ½¹Í”ˆ¤¹Ñ•áÑ½¹Ñ•¹Ðô‰•µ¼µ½‘”¥Ì±½…°µ½¹±ä¸$µ½‘•°É•ÅÕ•ÍÑÌ…É”‘¥Í…‰±•¸ˆì ‰µ½‘•±I•ÍÁ½¹Í”ˆ¤¹±…ÍÍ1¥ÍÐ¹…‘ ‰•ÉÉ½Èˆ¤íÉ•ÑÕÉ¸íõ½¹ÍÐ´õÍÑ…Ñ”¹µ½‘•±Ì¹™¥¹¡àôùà¹¥ôôô ‰…Ñ¥Ù•5½‘•°ˆ¤¹Ù…±Õ”¤±ÁÉ½µÁÐô ‰µ½‘•±AÉ½µÁÐˆ¤¹Ù…±Õ”¹ÑÉ¥´ ¤±½ÕÐô ‰µ½‘•±I•ÍÁ½¹Í”ˆ¤í½ÕÐ¹±…ÍÍ1¥ÍÐ¹É•µ½Ù” ‰•ÉÉ½Èˆ°‰ÍÕ•ÍÌˆ¤í¥˜ …´¥í½ÕÐ¹Ñ•áÑ½¹Ñ•¹Ðô‹bŸb£b«b¿bœƒn3j¤ƒfb¿fƒbÇbœƒb¿bÄƒffbÇbÏb¨ƒbŸfb«b»bŸb ƒj§f¸ˆíÉ•ÑÕÉ¸íõ¥˜ …ÁÉ½µÁÐ¥í½ÕÐ¹Ñ•áÑ½¹Ñ•¹Ðô‹bŸb£b«b¿bœƒfûbÇbÏbÐƒn3bœƒb¿bÏb«f#bÄƒfûjcf#fbÓn0ƒbÇbœƒb£ff#n3bÌ¸ˆíÉ•ÑÕÉ¸íõ½ÕÐ¹Ñ•áÑ½¹Ñ•¹Ðô‹b¿bÄƒb·bŸfƒbŸfb«bãbŸbÄƒb£bÇbŸn0ƒfûbŸbÏb¸ƒfb¿fŠ˜ˆíÑÉåí½¹ÍÐ…¹ÍÝ•Èõ…Ý…¥ÐÉ•ÅÕ•ÍÑ5½‘•°¡´±ÁÉ½µÁÐ°ÄÈÀÀ¤í½ÕÐ¹Ñ•áÑ½¹Ñ•¹ÐõMÑÉ¥¹œ¡…¹ÍÝ•È¤í½ÕÐ¹±…ÍÍ1¥ÍÐ¹…‘ ‰ÍÕ•ÍÌˆ¤íõ…Ñ ¡”¥í½ÕÐ¹Ñ•áÑ½¹Ñ•¹Ðô‹b¿bÇb»f#bŸbÏb¨ƒbŸfb³bŸfƒfbÓb¼è€ˆ­”¹µ•ÍÍ…”¬‰q»b¿bÇb»f#bŸbÏb¨ƒbÇbœƒj§f#b«bŸfŠ3b«bÄƒj§fƒn3bœ•¹‘Á½¥¹Ób0ƒbŸbçb«b£bŸbÄƒj§fn3b¼ƒf =ILƒbŸbÇbŸb›fŠ3b¿ffb¿fƒbÇbœƒb£bÇbÇbÏn0ƒj§f¸ˆí½ÕÐ¹±…ÍÍ1¥ÍÐ¹…‘ ‰•ÉÉ½Èˆ¤íõô)™Õ¹Ñ¥½¸ÕÁ‘…Ñ•5½‘•±¹‘Á½¥¹Ð ¥í½¹ÍÐÀô ‰µ½‘•±AÉ½Ñ½½°ˆ¤¹Ù…±Õ”í¥˜¡Àôôô‰½Á•¹…¤ˆ¥ì ‰µ½‘•±¹‘Á½¥¹Ðˆ¤¹Ù…±Õ”ô‰¡ÑÑÁÌè¼½…Á¤¹½Á•¹…¤¹½´½ØÄ½¡…Ð½½µÁ±•Ñ¥½¹Ìˆì ‰µ½‘•±%ˆ¤¹Ù…±Õ”ô‰ÁÐ´Ñ¼µµ¥¹¤ˆíõ•±Í”¥˜¡Àôôô‰…¹Ñ¡É½Á¥Œˆ¥ì€ ‰µ½‘•±¹‘Á½¥¹Ðˆ¤¹Ù…±Õ”ô‰¡ÑÑÁÌè¼½…Á¤¹…¹Ñ¡É½Á¥Œ¹½´½ØÄ½µ•ÍÍ…•Ìˆì ‰µ½‘•±%ˆ¤¹Ù…±Õ”ô‰±…Õ‘”´Ì´Ôµ¡…¥­Ôµ±…Ñ•ÍÐˆíõ•±Í•ì ‰µ½‘•±¹‘Á½¥¹Ðˆ¤¹Ù…±Õ”ô‰¡ÑÑÁÌè¼½•¹•É…Ñ¥Ù•±…¹Õ…”¹½½±•…Á¥Ì¹½´½ØÅ‰•Ñ„½µ½‘•±Ì½íµ½‘•±ôé•¹•É…Ñ•½¹Ñ•¹Ðˆì ‰µ½‘•±%ˆ¤¹Ù…±Õ”ô‰•µ¥¹¤´È¸Àµ™±…Í ˆíõô)™Õ¹Ñ¥½¸‰¥¹‘U$ ¥ì ‰µ½‘•±AÉ½Ñ½½°ˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰¡…¹”ˆ±ÕÁ‘…Ñ•5½‘•±¹‘Á½¥¹Ð¤ì ‰Ñ•ÍÑ5½‘•°ˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ±Ñ•ÍÑ5½‘•±½¹¹•Ñ¥½¸¤ì ‰Í…Ù•5½‘•°ˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ±Í…Ù•5½‘•°¤ì ‰±•…É5½‘•±½É´ˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ±±•…É5½‘•±½É´¤ì ‰…Ñ¥Ù•5½‘•°ˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰¡…¹”ˆ±”ôùíÍÑ…Ñ”¹…Ñ¥Ù•5½‘•±%õ”¹Ñ…É•Ð¹Ù…±Õ”íô¤ì ‰Í•¹‘5½‘•±AÉ½µÁÐˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ±Í•¹‘5½‘•±AÉ½µÁÐ¤í‘½Õµ•¹Ð¹ÅÕ•ÉåM•±•Ñ½É±° ‰m‘…Ñ„µÙ¥•Ýtˆ¤¹™½É… ¡ˆôùˆ¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ° ¤ôùÍÝ¥Ñ¡Y¥•Ü¡ˆ¹‘…Ñ…Í•Ð¹Ù¥•Ü¤¤¤í‘½Õµ•¹Ð¹ÅÕ•ÉåM•±•Ñ½É±° ‰m‘…Ñ„µÑ•Éµtˆ¤¹™½É… ¡ˆôùˆ¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ° ¤ôùí½¹ÍÐ¸õÍÑ…Ñ”¹¹½‘•Ì¹™¥¹¡àôùà¹±…‰•°¹Ñ½1½Ý•É…Í” ¤¹¥¹±Õ‘•Ì¡ˆ¹‘…Ñ…Í•Ð¹Ñ•É´¹Ñ½1½Ý•É…Í” ¤¤¤í¥˜¡¸¥íÍÝ¥Ñ¡Y¥•Ü ‰É…Á ˆ¤ì ‰É…Á¡M•…É ˆ¤¹Ù…±Õ”ôˆˆíÉ…Á¡¥±Ñ•È ¤í™½ÕÍ9½‘”¡¸¤íõ•±Í”Ñ½…ÍÐ ‹bŸn3fƒffff#fƒb¿bÄƒj¿bÇbŸfƒfbçfn0ƒb¯b£b¨ƒfbÓb¿fƒbŸbÏb¨¸ˆ¤íô¤¤í‘½Õµ•¹Ð¹ÅÕ•ÉåM•±•Ñ½É±° ‰m‘…Ñ„µ±…¹tˆ¤¹™½É… ¡ˆôùˆ¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ° ¤ôùíÍÝ¥Ñ¡Y¥•Ü ‰Í½ÕÉ•Ìˆ¤íÑ½…ÍÐ ‹fn3fb«bÄƒbËb£bŸfƒffbŸn3bÓn0ƒbŸbÏb«blƒfn3fb«bÄƒj§bŸffƒbËb£bŸfƒb¿bÄƒfbÏb»ffPƒb£bçb¿n0ƒbŸb«b×bŸfƒb¿bŸb¿fƒfn3Š3bÓf#b¼¸ˆ¤íô¤¤ì ‰É…Á¡M•…É ˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰¥¹ÁÕÐˆ±É…Á¡¥±Ñ•È¤ì ‰•‘•Q¡É•Í¡½±ˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰¡…¹”ˆ±É…Á¡¥±Ñ•È¤ì ‰Í¡½Ý%Í½±…Ñ•ˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰¡…¹”ˆ±É…Á¡¥±Ñ•È¤ì ‰±…‰•±Q½±”ˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰¡…¹”ˆ±‘É…ÝÉ…Á ¤ì ‰™¥ÑÉ…Á ˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ° ¤ôùíÍÑ…Ñ”¹…µ•É„õíÍ…±”èÄ±àèÀ±äèÁôí‘É…ÝÉ…Á  ¤íô¤ì ‰é½½µ%¸ˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ° ¤ôùíÍÑ…Ñ”¹…µ•É„¹Í…±”õ±…µÀ¡ÍÑ…Ñ”¹…µ•É„¹Í…±”¨Ä¸È°¸ÐÔ°Ì¸È¤í‘É…ÝÉ…Á  ¤íô¤ì ‰é½½µ=ÕÐˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ° ¤ôùíÍÑ…Ñ”¹…µ•É„¹Í…±”õ±…µÀ¡ÍÑ…Ñ”¹…µ•É„¹Í…±”¼Ä¸È°¸ÐÔ°Ì¸È¤í‘É…ÝÉ…Á  ¤íô¤ì ‰É•Í•Ñi½½´ˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ° ¤ôùíÍÑ…Ñ”¹…µ•É„õíÍ…±”èÄ±àèÀ±äèÁôí‘É…ÝÉ…Á  ¤íô¤ì ‰•áÁ½ÉÑÉ…Á ˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ±•áÁ½ÉÑÉ…Á ¤ì ‰•áÁ½ÉÑ!¥ÍÑ½Éäˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ±•áÁ½ÉÑ!¥ÍÑ½Éä¤ì ‰•áÁ½ÉÑM½ÕÉ•Ìˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ° ¤ôùÍ…Ù•½Ý¹±½… ‰-µÍ½ÕÉ”µ½Ù•É…”¹©Í½¸ˆ±)M=8¹ÍÑÉ¥¹¥™ä¡í½ÉÁÕÌéÍÑ…Ñ”¹‘…Ñ„¹½ÉÁÕÌ±…Ñ…±½Õ”éÍÑ…Ñ”¹‘…Ñ„¹…Ñ…±½Õ”±Í½ÕÉ•Õ‘¥ÐéÍÑ…Ñ”¹‘…Ñ„¹Í½ÕÉ•Õ‘¥Ñô±¹Õ±°°È¤¤¤ì ‰¡¥ÍÑ½Éå…Ñ•½Éäˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰¡…¹”ˆ±”ôùíÍÑ…Ñ”¹¡¥ÍÑ½Éå…Ñ•½Éäõ”¹Ñ…É•Ð¹Ù…±Õ”íÉ•¹‘•É!¥ÍÑ½Éä ¤íô¤ì ‰±½‰…±M•…É ˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰­•å‘½Ý¸ˆ±”ôùí¥˜¡”¹­•äôôô‰¹Ñ•Èˆ¥í±½‰…±M•…É ¡”¹Ñ…É•Ð¹Ù…±Õ”¤í”¹Ñ…É•Ð¹‰±ÕÈ ¤íõô¤ì ‰Í¥‘•M•…É ˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰¥¹ÁÕÐˆ±”ôùí½¹ÍÐÄõ”¹Ñ…É•Ð¹Ù…±Õ”¹Ñ½1½Ý•É…Í” ¤í‘½Õµ•¹Ð¹ÅÕ•ÉåM•±•Ñ½É±° ˆ¹±•™ÐµÍ¥‘•‰…È€¹ÑÉ•”µ¥Ñ•´ˆ¤¹™½É… ¡ˆôùíˆ¹ÍÑå±”¹‘¥ÍÁ±…äô …Åññˆ¹Ñ•áÑ½¹Ñ•¹Ð¹Ñ½1½Ý•É…Í” ¤¹¥¹±Õ‘•Ì¡Ä¤¤ü‰™±•àˆè‰¹½¹”ˆíô¤íô¤ì ‰±½Õ‘	ÕÑÑ½¸ˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ±½Á•¹±½Õ‘5½‘…°¤ì ‰±½Í•±½Õ‘5½‘…°ˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ° ¤ôø ‰±½Õ‘5½‘…°ˆ¤¹¡¥‘‘•¸õÑÉÕ”¤ì ‰±½Õ‘5½‘…°ˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ±”ôùí¥˜¡”¹Ñ…É•Ðôôô ‰±½Õ‘5½‘…°ˆ¤¤ ‰±½Õ‘5½‘…°ˆ¤¹¡¥‘‘•¸õÑÉÕ”íô¤ì ‰Ñ•ÍÑ±½Õˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ±Ñ•ÍÑ±½Õ¤ì ‰Í…Ù•±½Õˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ±Í…Ù•±½Õ¤ì ‰É•¥ÍÑ•É­•½Õ¹Ðˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ±É•¥ÍÑ•É­•½Õ¹Ð¤ì ‰¡•­­•EÕ½Ñ„ˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ±¡•­­•EÕ½Ñ„¤ì ‰É½Ñ…Ñ•­•Q½­•¸ˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ±É½Ñ…Ñ•­•Q½­•¸¤ì ‰É•Ù½­•­•½Õ¹Ðˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ±É•Ù½­•­•½Õ¹Ð¤ì ‰½Áå­•Q½­•¸ˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ±½Áå­•Q½­•¸¤ì ‰…¹…±åé•±½Õˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ±…¹…±åé•±½Õ¤ì ‰Íå¹±½Õ‘É…Á ˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ±Íå¹±½Õ‘É…Á ¤ì ‰½Á•¹!¥ÍÑ½ÉåY¥•Üˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ° ¤ôùÍÝ¥Ñ¡Y¥•Ü ‰¡¥ÍÑ½Éäˆ¤¤ì ‰±½Í•%¹ÍÁ•Ñ½Èˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ° ¤ôùì ‰É¥¡Ñ%¹ÍÁ•Ñ½Èˆ¤¹ÍÑå±”¹‘¥ÍÁ±…äô‰¹½¹”ˆí‘½Õµ•¹Ð¹ÅÕ•ÉåM•±•Ñ½È ˆ¹Ý½É­ÍÁ…”ˆ¤¹ÍÑå±”¹É¥‘Q•µÁ±…Ñ•½±Õµ¹ÌôˆÈÌáÁàµ¥¹µ…à À°Å™È¤ˆíô¤ì ‰É•™É•Í¡…Ñ„ˆ¤¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ±±½…‘…Ñ„¤í‘½Õµ•¹Ð¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰­•å‘½Ý¸ˆ±”ôùí¥˜ ¡”¹ÑÉ±-•åññ”¹µ•Ñ…-•ä¤˜™”¹­•ä¹Ñ½1½Ý•É…Í” ¤ôôô‰¬ˆ¥í”¹ÁÉ•Ù•¹Ñ•™…Õ±Ð ¤ì ‰±½‰…±M•…É ˆ¤¹™½ÕÌ ¤íõ¥˜¡”¹­•äôôô‰Í…Á”ˆ¥ì ‰±½Õ‘5½‘…°ˆ¤¹¡¥‘‘•¸õÑÉÕ”ì ‰±½‰…±M•…É ˆ¤¹‰±ÕÈ ¤íõô¤íÝ¥¹‘½Ü¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰É•Í¥é”ˆ° ¤ôùí¥˜¡ÍÑ…Ñ”¹ÕÉÉ•¹ÑY¥•Üôôô‰É…Á ˆ¥íÍ•ÑÕÁ…¹Ù…Ì ¤í‘É…ÝÉ…Á  ¤íõô¤í‰¥¹‘…¹Ù…Ì ¤íô( ‰…¹…±åé•±½Õˆ¤¹¥¹Í•ÉÑ‘©…•¹Ñ!Q50 ‰‰•™½É•‰•¥¸ˆ°œñ‰ÕÑÑ½¸±…ÍÌô‰½ÕÑ±¥¹”µ‰ÕÑÑ½¸ˆ¥ô‰Íå¹±½Õ‘É…Á ˆûŠìƒj¿bÇbŸfƒbŸb£bÇn0ð½‰ÕÑÑ½¸øœ¤ì)‰¥¹‘U$ ¤ì)Ý¥¹‘½Ü¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰­”é±…¹Õ…”µ¡…¹•ˆ° ¤ôùí¥˜ …ÍÑ…Ñ”¹‘…Ñ„¥É•ÑÕÉ¸íÉ•¹‘•ÉÉ…Á¡5•ÑÉ¥Ì ¤íÉ•¹‘•É%¹ÍÁ•Ñ½È ¤í¥˜¡ÍÑ…Ñ”¹‘•µ½5½‘”¥Í•Ñ•µ½5½‘”¡ÑÉÕ”±™…±Í”¤í¥˜¡ÍÑ…Ñ”¹ÕÉÉ•¹ÑY¥•Üôôô‰¡¥ÍÑ½Éäˆ¥É•¹‘•É!¥ÍÑ½Éä ¤íô¤ì)±½…‘I•Í•…É¡9½Ñ•‰½½¬ ¤ì)™Õ¹Ñ¥½¸‰¥¹‘I•Í•…É¡U$ ¥ì(€€ ‰É•Í•…É¡	ÕÑÑ½¸ˆ¤ü¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ±½Á•¹I•Í•…É¡•Í¬¤ì(€€ ‰±½Í•I•Í•…É¡5½‘…°ˆ¤ü¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ±±½Í•I•Í•…É¡•Í¬¤ì(€€ ‰É•Í•…É¡5½‘…°ˆ¤ü¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ±•Ù•¹Ðôùí¥˜¡•Ù•¹Ð¹Ñ…É•Ðôôô ‰É•Í•…É¡5½‘…°ˆ¤¥±½Í•I•Í•…É¡•Í¬ ¤íô¤ì(€€ ‰•áÁ½ÉÑI•Í•…É¡9½Ñ•‰½½¬ˆ¤ü¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ±•áÁ½ÉÑI•Í•…É¡9½Ñ•‰½½¬¤ì(€€ ‰¥µÁ½ÉÑI•Í•…É¡9½Ñ•‰½½¬ˆ¤ü¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ° ¤ôø ‰¥µÁ½ÉÑI•Í•…É¡¥±”ˆ¤ü¹±¥¬ ¤¤ì(€€ ‰¥µÁ½ÉÑI•Í•…É¡¥±”ˆ¤ü¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰¡…¹”ˆ±•Ù•¹Ðôù¥µÁ½ÉÑI•Í•…É¡9½Ñ•‰½½¬¡•Ù•¹Ð¹Ñ…É•Ð¹™¥±•Ìü¹lÁt¤¤ì(€€ ‰Í…Ù•M•±•Ñ•‘½¹•ÁÐˆ¤ü¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ° ¤ôùÑ½±•M…Ù•‘½¹•ÁÐ ¤¤ì(€€ ‰½µÁ…É•M•±•Ñ•‘½¹•ÁÐˆ¤ü¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰±¥¬ˆ° ¤ôù…‘‘½¹•ÁÑQ½½µÁ…É¥Í½¸ ¤¤ì(€€ ‰½µÁ…É•½¹•ÁÑˆ¤ü¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰¡…¹”ˆ±É•Í•…É¡½µÁ…É•%‘Ì¤ì(€€ ‰½µÁ…É•½¹•ÁÑˆ¤ü¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰¡…¹”ˆ±É•Í•…É¡½µÁ…É•%‘Ì¤ì)ô)‰¥¹‘I•Í•…É¡U$ ¤ì)±½…‘…Ñ„ ¤ì)ô¤ ¤ì