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
function renderGraphMetrics(){const n=state.nodes.length,e=state.edges.length;$("graphNodeCount").textContent=prettyNum(n);$("graphEdgeCount").textContent=prettyNum(e);$("graphDate").textContent=`snapshot ${dateShort(state.data.network.generatedAt)}`;$("graphMethod").textContent=(currentNumberLocale()==="en-US"?"Ranking method: ":"Ø±ÙˆØ´ Ø±ØªØ¨Ù‡â€ŒØ¨Ù†Ø¯ÛŒ: ")+state.data.network.rankingMethod;$("edgeMeaning").textContent=state.data.network.edgeSemantics||"";$("localDataLabel").textContent=currentNumberLocale()==="en-US"?p{­²Ö­ºÍ™]S[JŠJÈˆÛÛ˜Ù\ÈŽœ™]S[JŠJÈˆ6av`vaöb6aHŽØÛÛœÝ™YOYØÝ[Y[œ]Y\žTÙ[XÝÜŠ	Ë™YKZ][VÙ]K]šY]ÏH™Ü˜\—HÛX[	ÊNÚYŠ™YJ]™YK^ÛÛ[\™]S[JŠNÝÚ[™ÝË‘ÒÑWÒLNË˜[œÛ]U™YJØÝ[Y[œ]Y\žTÙ[XÝÜŠ‹›XZ[‹XÛÛ[ŠJNßB™[˜Ý[ÛˆÝ\œ™[Ù[XÝY

^Ü™]\›ˆÝ]K››ÙPžRY™Ù]
Ý]KœÙ[XÝYY
_ÚÛÜÙR[š]X[›ÙJ
NßB™[˜Ý[Ûˆ™[™\’[œÜXÝÜŠ
^ØÛÛœÝ›ÙOXÝ\œ™[Ù[XÝY

NÚYŠ[›ÙJ\™]\›ŽÉ
œÙ[XÝYÛÛ˜Ù\ŠKš[›™\’SX]ˆÛ\ÜÏHœÙ[XÝYZXÛÛˆ¸¥âÙ]]Ü[‰ØÝ\œ™[[X™\“ØØ[J
OOOH™[‹UTÈÈ”Ù[XÝYÛÛ˜Ù\Žˆ¶av`vaöb6aH6ava¶*¶+¶*ŸOÜÜ[Ý›Û™Ï‰Ù\ØÊ›ÙK›X™[
_OÜÝ›Û™ÏÙ]˜É
š[œÜXÝÜ“Y]šXÜÈŠKš[›™\’SX]ˆÛ\ÜÏH›Y]šXËX›ÞÝ›Û™Ï‰Ü™]S[J›ÙK™ØÝ[Y[Ùœ™\]Y[˜ÞJ_OÜÝ›Û™ÏÜ[‰ØÝ\œ™[[X™\“ØØ[J
OOOH™[‹UTÈÈÛË[ØØÝ\œ™[˜ÙH™XÛÜ™ÈŽˆ¶)ö,öa¶)ö+È6aöax #6,v+¶+ö)ö+ÈŸOÜÜ[Ù]]ˆÛ\ÜÏH›Y]šXËX›ÞÝ›Û™Ï‰Ü™]S[J›ÙKœÛÝ\˜ÙWØÛÝ™\˜YÙWØÛÝ[
_OÜÝ›Û™ÏÜ[‰ØÝ\œ™[[X™\“ØØ[J
OOOH™[‹UTÈÈÛÝ™\š[™ÈÛÝ\˜Ù\ÈŽˆ¶ava¶*6.H6o¶b6-6-8 #6+öaöa¶+öaÈŸOÜÜ[Ù]]ˆÛ\ÜÏH›Y]šXËX›ÞÝ›Û™Ï‰Ó[X™\Š›ÙK˜ÛÜœ\×Ü™]˜[[˜ÙWÜÝ
KÓØØ[TÝš[™ÊÝ\œ™[[X™\“ØØ[J
KÛX^[][Qœ˜XÝ[Û‘YÚ]ÎŒßJ_IOÜÝ›Û™ÏÜ[‰ØÝ\œ™[[X™\“ØØ[J
OOOH™[‹UTÈÈÛÜœ\Èœ™\]Y[˜ÞHŽˆ¶`v,v)öb6)öa¶ã6+ö,H6o¶ã6ªv,vaÈŸOÜÜ[Ù]]ˆÛ\ÜÏH›Y]šXËX›ÞÝ›Û™Ï‰Ó[X™\Š›ÙKœÛÝ\˜ÙWØ˜[[˜ÙYÜØÛÜ™_
KÓØØ[TÝš[™ÊÝ\œ™[[X™\“ØØ[J
KÛX^[][Qœ˜XÝ[Û‘YÚ]ÎŒŸJ_OÜÝ›Û™ÏÜ[‰ØÝ\œ™[[X™\“ØØ[J
OOOH™[‹UTÈÈ”ÛÝ\˜ÙKX˜[[˜ÙYØÛÜ™HŽˆ¶)öav*¶ã6)ö,ˆ6av*¶b6)ö,¶aˆ6ava¶*6.HŸOÜÜ[Ù]˜ØÛÛœÝÜ˜\Y]šXÏ\Ý]K›™]ÛÜšÓY]šXÜË™Ù]
›ÙKšY
_ÙYÜ™YNŒÙZYÚYYÜ™YNŒYÙT˜[šÎŒÛ\Ý\š[™ÎŒNÉ
›™]ÛÜšÓY]šXÜÈŠKš[›™\’SX]ˆÛ\ÜÏH›™]ÛÜšË[Y]šXÈ‰Ü™]S[JÜ˜\Y]šXË™YÜ™YJ_OØÜ[‘YÜ™YOÜÜ[Ù]]ˆÛ\ÜÏH›™]ÛÜšË[Y]šXÈ‰Ó[X™\ŠÜ˜\Y]šXËœYÙT˜[šÊŒL
KÑš^Y
Ê_OØÜ[”YÙT˜[šÈ0åÈKÜÜ[Ù]]ˆÛ\ÜÏH›™]ÛÜšË[Y]šXÈ‰Ó[X™\ŠÜ˜\Y]šXË˜Û\Ý\š[™ÊKÑš^Y
Š_OØÜ[Û\Ý\š[™ÏÜÜ[Ù]˜Ü™[™\”™\ÙX\˜ÚXÝ[ÛœÊ
NØÛÛœÝ™[\Ý]K™YÙ\Ë™š[\ŠOO™KœÛÝ\˜ÙOOO[›ÙKšYK\™Ù]OO[›ÙKšY
KœÛÜ

KŠOOŠ‹™ØÝ[Y[Ùœ™\]Y[˜Þ_
KJK™ØÝ[Y[Ùœ™\]Y[˜Þ_
JNÉ
›™ZYÚ›ÜÛÝ[ŠK^ÛÛ[\™]S[J™[›[™Ý
JÈˆŠÊÝ\œ™[[X™\“ØØ[J
OOOH™[‹UTÈÈ›[šÜÈŽˆ¶,v)ö*6-öaÈŠNÉ
›™ZYÚ›ÜœÈŠKš[›™\’S\™[œÛXÙJL
K›X\
OOžØÛÛœÝYYKœÛÝ\˜ÙOOO[›ÙKšYÙK\™Ù]™KœÛÝ\˜ÙK\Ý]K››ÙPžRY™Ù]
Y
NÜ™]\›ˆØ]ÛˆÛ\ÜÏH›™ZYÚ›Ü‹Z][Hˆ]K[›ÙOH‰Ù\ØÊY
_HHÛ\ÜÏH›‹YÝÚOÜ[ˆÛ\ÜÏH›‹[˜[YH‰Ù\ØÊ‹›X™[
_OÜÜ[ˆÛ\ÜÏH›‹]˜[YH‰Ü™]S[JK™ØÝ[Y[Ùœ™\]Y[˜ÞJ_OØØ]Û˜ˆˆŽßJKš›Ú[ŠˆŠ_]ˆÛ\ÜÏHš[œÜXÝÜ‹[›ÝH¶*6,v)öã6)öã6aˆ6av`vaöb6aH6,v)ö*6-öaø #6)öã6+ö,H6-6*6ªvaöe6`v.va6ã6*ö*6*ˆ6a¶-6+öaÈ6)ö,ö*‹Ù]˜ØÛÛœÝÛÝ™\˜YÙOSØš™XÝ™[šY\ÊÝ]K™]K›™]ÛÜšËœÛÝ\˜ÙQØÝ[Y[Ý[ßßJKœÛÜ

KŠOO˜–ÌWKXVÌWJKœÛXÙJ
NØÛÛœÝX^XÛÝ™\˜YÙVÌOË–ÌW_NÉ
œÛÝ\˜ÙPÛÝ™\˜YÙHŠKš[›™\’SXÛÝ™\˜YÙK›X\

Û˜[YKÛÝ[JOO˜]ˆÛ\ÜÏH˜ÛÝ™\˜YÙK[[™HÜ[‰Ù\ØÊÛÝ\˜ÙU]J˜[YJJ_OÜÜ[‰Ü™]S[JÛÝ[
_OØÙ]]ˆÛ\ÜÏH˜˜\‹]˜XÚÈHÛ\ÜÏH˜˜\‹Yš[ˆÝ[OH™\Ü^N˜›ØÚÎÝÚY‰ØÛÝ[ÛX^
ŒLIHÚOÙ]˜
Kš›Ú[ŠˆŠNÉ
š[œÜXÝÜ“›ÝHŠK^ÛÛ[XÝ\œ™[[X™\“ØØ[J
OOOH™[‹UTÈÂˆ•\È›ÙH\ÈHˆŠÊ›ÙKšÚ[™˜ÛÛ˜Ù\ŠJÈ—‹ˆÛÝ\˜ÙKX˜[[˜ÙY[™˜]ËYœ™\]Y[˜ÞHØÛÜ™\È\™H\ØÜš\]™H[™XØ]ÜœÎÈ™Z]\ˆYX\Ý\™\ÈØÚY[YšXÈ˜[Y]HÜˆ\ÝÜšXØ[[™›Y[˜ÙKˆŽ‚ˆ¶)öã6aˆ6«ö,vaÈ6)ö,ˆ6a¶b6.H0ªÈŠÊ›ÙKšÚ[™¶av`vaöb6aHŠJÈ°®È6)ö,ö*‹ˆ6)öav*¶ã6)ö,ˆ6av*¶b6)ö,¶aˆ6ava¶*6.H6b6`v,v)öb6)öa¶ã6+¶)öaH6+öb6-6)ö+¶-H6*¶b6-vã6`vã6aö,ö*¶a¶+ö&È6aöã6¡¸ #6ªv+ö)öaH6*6aø #6*¶a¶aö)öã6ã6)ö.v*¶*6)ö,H6.va6avã6ã6)È6*¶(ö*öã6,H6*¶)ö,vã6+¶ã6,v)È6)öa¶+ö)ö,¶aÈ6a¶avã8 #6«öã6,va¶+ËˆŽÝÚ[™ÝË‘ÒÑWÒLNË˜[œÛ]U™YJ	
œšYÚ[œÜXÝÜˆŠJNÉ
›™ZYÚ›ÜœÈŠKœ]Y\žTÙ[XÝÜ[
–Ù]K[›ÙWHŠK™›Ü‘XXÚ
O˜‹˜Y]™[\Ý[™\Š˜ÛXÚÈ‹

OOœÙ[XÝ›ÙJ‹™]\Ù]››ÙJJJNßB˜ÛÛœÝ‘TÑPTÒÓ“ÕP“ÓÒ×ÒÑVOH™ÚÙKœ™\ÙX\˜Ú[›ÝX›ÛÚËŒHŽÂ™[˜Ý[ÛˆØY™\ÙX\˜Ú›ÝX›ÛÚÊ
^Ýž^ØÛÛœÝØ]™YR”ÓÓ‹œ\œÙJØØ[ÝÜ˜YÙK™Ù]][J‘TÑPTÒÓ“ÕP“ÓÒ×ÒÑVJ_žßHŠNÚYŠØ]™YœØÚ[XOOOH™ÚÙK\™\ÙX\˜Ú[›ÝX›ÛÚÈ‰‰œØ]™Y™\œÚ[ÛOOLJ^ÜÝ]Kœ™\ÙX\˜Ú›ÝX›ÛÚÏSØš™XÝ™œ›ÛQ[šY\Ê
Ø]™Yš][\ß×JK™š[\ŠOž	‰\[ÙˆšYOOHœÝš[™ÈŠKœÛXÙJL
K›X\
O–ÞšYÚYžšYX™[”Ýš[™Ê›X™[šY
KœÛXÙJN
K›ÝN”Ýš[™Ê››Ý_ˆŠKœÛXÙJŒ
KØ]™Y]žœØ]™Y][WJJNÜÝ]K˜ÛÛ\\™RYÏP\œ˜^Kš\Ð\œ˜^JØ]™Y˜ÛÛ\\™RYÊOÜØ]™Y˜ÛÛ\\™RYË™š[\ŠYO\[ÙˆYOOHœÝš[™ÈŠKœÛXÙJŠN–×Nß_XØ]Ú
\œ›ÜŠ^ØÛÛœÛÛKØ\›Š”™\ÙX\˜Ú›ÝX›ÛÚÈÛÝ[›Ý™HØYY‹\œ›ÜŠNß_B™[˜Ý[Ûˆ\œÚ\Ý™\ÙX\˜Ú›ÝX›ÛÚÊ
^Ýž^ÛØØ[ÝÜ˜YÙKœÙ]][J‘TÑPTÒÓ“ÕP“ÓÒ×ÒÑVK”ÓÓ‹œÝš[™ÚYžJÜØÚ[XNˆ™ÚÙK\™\ÙX\˜Ú[›ÝX›ÛÚÈ‹™\œÚ[ÛŽŒK][\Î“Øš™XÝ˜[Y\ÊÝ]Kœ™\ÙX\˜Ú›ÝX›ÛÚÊKÛÛ\\™RYÎœÝ]K˜ÛÛ\\™RYË\]Y]›™]È]J
KÒTÓÔÝš[™Ê
_JJNÜ™]\›ˆYNßXØ]Ú
\œ›ÜŠ^ÝØ\Ý
“›ÝX›ÛÚÈØ]™H˜Z[YˆŠÙ\œ›Ü‹›Y\ÜØYÙJNÜ™]\›ˆ˜[ÙNß_B™[˜Ý[Ûˆ™[™\”™\ÙX\˜ÚXÝ[ÛœÊ
^ØÛÛœÝ›ÙOXÝ\œ™[Ù[XÝY

NÚYŠ[›ÙJ\™]\›ŽØÛÛœÝØ]™YHH\Ý]Kœ™\ÙX\˜Ú›ÝX›ÛÚÖÛ›ÙKšYKÛÛ\\™Y\Ý]K˜ÛÛ\\™RYËš[˜ÛY\Ê›ÙKšY
NØÛÛœÝØ]™OI
œØ]™TÙ[XÝYÛÛ˜Ù\ŠKÛÛ\\™OI
˜ÛÛ\\™TÙ[XÝYÛÛ˜Ù\ŠNÚYŠØ]™J^ÜØ]™K^ÛÛ[\Ø]™YÈ¸¦!HØ]™YŽˆ¸¦!ˆØ]™HÛÛ˜Ù\ŽÜØ]™KœÙ]]šX]J˜\šXK\™\ÜÙY‹Ýš[™ÊØ]™Y
JNÜØ]™K]O\Ø]™YÈ”™[[Ý™Hœ›ÛH™\ÙX\˜Ú›ÝX›ÛÚÈŽˆ”Ø]™HÛÛ˜Ù\È™\ÙX\˜Ú›ÝX›ÛÚÈŽßZYŠÛÛ\\™J^ØÛÛ\\™K^ÛÛ[XÛÛ\\™YÈ¸§$È[ˆÛÛ\\š\ÛÛˆŽˆ¸¡áÛÛ\\™HŽØÛÛ\\™KœÙ]]šX]J˜\šXK\™\ÜÙY‹Ýš[™ÊÛÛ\\™Y
JNß_B™[˜Ý[ÛˆÙÙÛTØ]™YÛÛ˜Ù\
Y\Ý]KœÙ[XÝYY
^ØÛÛœÝ›ÙO\Ý]K››ÙPžRY™Ù]
Y
NÚYŠ[›ÙJ\™]\›ŽÚYŠÝ]Kœ™\ÙX\˜Ú›ÝX›ÛÚÖÚYJ^Ù[]HÝ]Kœ™\ÙX\˜Ú›ÝX›ÛÚÖÚYNÜÝ]K˜ÛÛ\\™RYÏ\Ý]K˜ÛÛ\\™RYË™š[\ŠOžOOZY
NÝØ\Ý
ÛÛ˜Ù\™[[Ý™Yœ›ÛH›ÝX›ÛÚËˆŠNßY[Ù^ÜÝ]Kœ™\ÙX\˜Ú›ÝX›ÛÚÖÚYO^ÚYX™[››ÙK›X™[›ÝNˆˆ‹Ø]™Y]›™]È]J
KÒTÓÔÝš[™Ê
_NÝØ\Ý
ÛÛ˜Ù\Ø]™YÈ[Ý\ˆ›ÝX›ÛÚËˆŠNß\\œÚ\Ý™\ÙX\˜Ú›ÝX›ÛÚÊ
NÜ™[™\”™\ÙX\˜ÚXÝ[ÛœÊ
NÚYŠI
	Ü™\ÙX\˜Ú[Ù[	ÊKšY[Š\™[™\”™\ÙX\˜Ú\ÚÊ
NßB™[˜Ý[ÛˆYÛÛ˜Ù\ÐÛÛ\\š\ÛÛŠY\Ý]KœÙ[XÝYY
^ØÛÛœÝ›ÙO\Ý]K››ÙPžRY™Ù]
Y
NÚYŠ[›ÙJ\™]\›ŽÚYŠÝ]K˜ÛÛ\\™RYËš[˜ÛY\ÊY
J\Ý]K˜ÛÛ\\™RYÏ\Ý]K˜ÛÛ\\™RYË™š[\ŠOžOOZY
NÙ[Ù^ÚYŠÝ]K˜ÛÛ\\™RYË›[™ÝOOLŠ\Ý]K˜ÛÛ\\™RYËœÚY

NÜÝ]K˜ÛÛ\\™RYËœ\Ú
Y
Nß\\œÚ\Ý™\ÙX\˜Ú›ÝX›ÛÚÊ
NÜ™[™\”™\ÙX\˜ÚXÝ[ÛœÊ
NÚYŠI
	Ü™\ÙX\˜Ú[Ù[	ÊKšY[Š\™[™\”™\ÙX\˜Ú\ÚÊ
NÝØ\Ý
Ý]K˜ÛÛ\\™RYËš[˜ÛY\ÊY
OÈÛÛ˜Ù\YYÈÛÛ\\š\ÛÛ‹ˆŽˆÛÛ˜Ù\™[[Ý™Yœ›ÛHÛÛ\\š\ÛÛ‹ˆŠNßB™[˜Ý[ÛˆÜ[”™\ÙX\˜Ú\ÚÊ
^Ü™[™\”™\ÙX\˜Ú\ÚÊ
NÉ
œ™\ÙX\˜Ú[Ù[ŠKšY[Y˜[ÙNßB™[˜Ý[ÛˆÛÜÙT™\ÙX\˜Ú\ÚÊ
^É
œ™\ÙX\˜Ú[Ù[ŠKšY[]YNßB™[˜Ý[Ûˆ™\ÙX\˜ÚÛÛ\\™RYÊ
^ØÛÛœÝOI
˜ÛÛ\\™PÛÛ˜Ù\HŠK˜[YKI
˜ÛÛ\\™PÛÛ˜Ù\ˆŠK˜[YNÜÝ]K˜ÛÛ\\™RYÏVØK—K™š[\Š
YK\œŠOOšY	‰˜\œ‹š[™^ÙŠY
OOOZJKœÛXÙJŠNÜ\œÚ\Ý™\ÙX\˜Ú›ÝX›ÛÚÊ
NÜ™[™\”™\ÙX\˜ÚXÝ[ÛœÊ
NÜ™[™\ÛÛ\\™T™\Ý[Ê
NßB™[˜Ý[Ûˆ™[™\ÛÛ\\™TÙ[XÝÜœÊ
^ØÛÛœÝXZÙOJÙ[XÝYXÙZÛ\ŠOO‰ÏÜ[Ûˆ˜[YOHˆ‰ÊÜXÙZÛ\ŠÉÏÛÜ[Û‰ÊÜÝ]K››Ù\Ë›X\
O˜Ü[Ûˆ˜[YOH‰Ù\ØÊ‹šY
_H‰Ù\ØÊ‹›X™[
_OÛÜ[Û˜
Kš›Ú[ŠˆŠNØÛÛœÝOI
˜ÛÛ\\™PÛÛ˜Ù\HŠKI
˜ÛÛ\\™PÛÛ˜Ù\ˆŠNÚYŠX_XŠ\™]\›ŽØÛÛœÝš\œÝ\Ý]K˜ÛÛ\\™RYÖÌ_Ý]KœÙ[XÝYYˆ‹ÙXÛÛ™\Ý]K˜ÛÛ\\™RYÖÌW_Ý]K››Ù\Ë™š[™
O›‹šYOOYš\œÝ
OËšYˆŽÚYŠ\Ý]K˜ÛÛ\\™RYË›[™Ý	‰™š\œÝ	‰œÙXÛÛ™
\Ý]K˜ÛÛ\\™RYÏVÙš\œÝÙXÛÛ™NÙ[ÙHYŠÝ]K˜ÛÛ\\™RYË›[™ÝOOLI‰œÙXÛÛ™
\Ý]K˜ÛÛ\\™RYÏVÙš\œÝÙXÛÛ™NØKš[›™\’S[XZÙJš\œÝÚÛÜÙHHÛÛ˜Ù\ŠNØ‹š[›™\’S[XZÙJÙXÛÛ™ÚÛÜÙHHÙXÛÛ™ÛÛ˜Ù\ŠNØK˜[YOYš\œÝØ‹˜[YO\ÙXÛÛ™ßB™[˜Ý[Ûˆ™[™\ÛÛ\\™T™\Ý[Ê
^ØÛÛœÝÝ]I
œ™\ÙX\˜ÚÛÛ\\™T™\Ý[ŠNÚYŠ[Ý]
\™]\›ŽØÛÛœÝØRY’YO\Ý]K˜ÛÛ\\™RYÎÚYŠXRYX’Y
^ÛÝ]š[›™\’SIÏÛ\ÜÏHœ™\ÙX\˜ÚY[\HÚÛÜÙHÛÈY™™\™[ÛÛ˜Ù\ÈÈÙYHZ\ˆÛÛ\\š\ÛÛ‹Ü‰ÎÜ™]\›ŽßZYŠRYOOX’Y
^ÛÝ]š[›™\’SIÏÛ\ÜÏHœ™\ÙX\˜ÚY[\HÚÛÜÙHÛÈY™™\™[ÛÛ˜Ù\ËÜ‰ÎÜ™]\›ŽßXÛÛœÝO\Ý]K››ÙPžRY™Ù]
RY
K\Ý]K››ÙPžRY™Ù]
’Y
NÚYŠX_XŠ^ÛÝ]š[›™\’SIÏÛ\ÜÏHœ™\ÙX\˜ÚY[\H“Û™HÛÛ˜Ù\\ÈÝ]ÚYHHÝ\œ™[HØYYÜ˜\ˆØYH™[]˜[Ü˜\ÜˆÚÛÜÙH[›Ý\ˆÛÛ˜Ù\Ü‰ÎÜ™]\›ŽßBˆÛÛœÝ™ZYÚ›ÜœÏZYO›™]ÈÙ]
Ý]K™YÙ\Ë™š[\ŠOO™KœÛÝ\˜ÙOOOZYK\™Ù]OOZY
K›X\
OO™KœÛÝ\˜ÙOOOZYÙK\™Ù]™KœÛÝ\˜ÙJJNØÛÛœÝ˜O[™ZYÚ›ÜœÊRY
K˜[™ZYÚ›ÜœÊ’Y
KÚ\™YVË‹‹›˜WK™š[\ŠYO›˜‹š\ÊY
JK›X\
YOœÝ]K››ÙPžRY™Ù]
Y
JK™š[\Š›ÛÛX[ŠKœÛÜ

JOOŠÝ]K™YÜ™YPžRY™Ù]
KšY
_
KJÝ]K™YÜ™YPžRY™Ù]
šY
_
JNÂˆÛÛœÝXO\Ý]K›™]ÛÜšÓY]šXÜË™Ù]
RY
_ßKX\Ý]K›™]ÛÜšÓY]šXÜË™Ù]
’Y
_ßNÂˆÛÛœÝ›ÝÜÏVÖÈÛË[ØØÝ\œ™[˜ÙH™XÛÜ™È‹™]S[JK™ØÝ[Y[Ùœ™\]Y[˜ÞJK™]S[J‹™ØÝ[Y[Ùœ™\]Y[˜ÞJWKÈ”ÛÝ\˜ÙHÛÝ™\˜YÙH‹™]S[JKœÛÝ\˜ÙWØÛÝ™\˜YÙWØÛÝ[
K™]S[J‹œÛÝ\˜ÙWØÛÝ™\˜YÙWØÛÝ[
WKÈÛÜœ\Èœ™\]Y[˜ÞH‹[X™\ŠK˜ÛÜœ\×Ü™]˜[[˜ÙWÜÝ
KÑš^Y
ÊJÈ‰H‹[X™\Š‹˜ÛÜœ\×Ü™]˜[[˜ÙWÜÝ
KÑš^Y
ÊJÈ‰H—KÈ”ÛÝ\˜ÙKX˜[[˜ÙYØÛÜ™H‹[X™\ŠKœÛÝ\˜ÙWØ˜[[˜ÙYÜØÛÜ™_
KÑš^Y
ÊK[X™\Š‹œÛÝ\˜ÙWØ˜[[˜ÙYÜØÛÜ™_
KÑš^Y
ÊWKÈ‘Ü˜\YÜ™YH‹™]S[JXK™YÜ™Y_
K™]S[JX‹™YÜ™Y_
WKÈ”YÙT˜[šÈ0åÈK‹[X™\Š
XKœYÙT˜[šß
JŒL
KÑš^Y
ÊK[X™\Š
X‹œYÙT˜[šß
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
–Ù]K[Ü[žÆ+lµ«n³BÖ6öæ6WEÒ"’æf÷$V6‚†'WGFöãÓæ'WGFöâæFDWfVçDÆ—7FVæW"‚&6Æ–6²"Â‚“Óæ÷Väæ÷FV&öö´6öæ6WB†'WGFöâæFF6WBæ÷Vä6öæ6WB’’“°¢Æ—7BçVW'•6VÆV7F÷$ÆÂ‚%¶FFÖæ÷FRÖVF—F÷%Ò"’æf÷$V6‚†VF—F÷#Óç¶–b‡7FFRç&W6V&6„æ÷FV&ööµ¶VF—F÷"æFF6WBææ÷FTVF—F÷%Óòææ÷FR–VF—F÷"æ6Æ74Æ—7BæFB‚&—2Ö÷Vâ"“¶VF—F÷"æFDWfVçDÆ—7FVæW"‚&–çWB"Â‚“Óç¶6öç7B—FVÓ×7FFRç&W6V&6„æ÷FV&ööµ¶VF—F÷"æFF6WBææ÷FTVF—F÷%Ó¶–b†—FVÒ—¶—FVÒææ÷FSÖVF—F÷"çfÇVRç6Æ–6RƒÃc“·W'6—7E&W6V&6„æ÷FV&öö²‚“·×Ò“·Ò“°¢&VæFW$6ö×&U6VÆV7F÷'2‚“·&VæFW$6ö×&U&W7VÇG2‚“°§Ð¦gVæ7F–öâ÷Väæ÷FV&öö´6öæ6WB†–B—¶–b‚7FFRææöFT'”–Bæ†2†–B’—·Fö7B‚%F†—26öæ6WB—2æ÷B&W6VçB–âF†R7W'&VçBw&‚â"“·&WGW&ã·Ö6Æ÷6U&W6V&6„FW6²‚“·7v—F6…f–Wr‚&w&‚"“²B‚&w&…6V&6‚"’çfÇVSÒ"#²B‚'6†÷t—6öÆFVB"’æ6†V6¶VC×G'VS¶w&„f–ÇFW"‚“¶6öç7BæöFS×7FFRææöFT'”–BævWB†–B“¶fö7W4æöFR†æöFR“·Ð¦gVæ7F–öâW‡÷'E&W6V&6„æ÷FV&öö²‚—¶6öç7B–ÆöC×·66†VÖ¢&v¶R×&W6V&6‚Öæ÷FV&öö²"ÇfW'6–öã£ÆW‡÷'FVDC¦æWrFFR‚’çFô•4õ7G&–ær‚’Æ—FV×3¤ö&¦V7BçfÇVW2‡7FFRç&W6V&6„æ÷FV&öö²’Æ6ö×&T–G3§7FFRæ6ö×&T–G7Ó·6fTF÷væÆöB‚$t´R×&W6V&6‚Öæ÷FV&öö²æ§6öâ"Ä¥4ôâç7G&–æv–g’‡–ÆöBÆçVÆÂÃ"’“·Fö7B‚%&W6V&6‚æ÷FV&öö²W‡÷'FVBâ"“·Ð¦7–æ2gVæ7F–öâ–×÷'E&W6V&6„æ÷FV&öö²†f–ÆR—¶–b‚f–ÆR—&WGW&ã·G'—¶–b†f–ÆRç6—¦Sã%óó—F‡&÷ræWrW'&÷"‚$æ÷FV&öö²f–ÆRW†6VVG2F†R"Ô"Æ–Ö—Bâ"“¶6öç7B–ÆöCÔ¥4ôâç'6R†v—Bf–ÆRçFW‡B‚’“¶–b‡–ÆöBç66†VÖÓÒ&v¶R×&W6V&6‚Öæ÷FV&öö²'ÇÇ–ÆöBçfW'6–öâÓÓÇÂ'&’æ—4'&’‡–ÆöBæ—FV×2’—F‡&÷ræWrW'&÷"‚%Vç7W÷'FVBæ÷FV&öö²f÷&ÖBâ"“¶ÆWB–×÷'FVCÓ¶f÷"†6öç7B—FVÒöb–ÆöBæ—FV×2ç6Æ–6RƒÃ’—¶–b‚—FV×ÇÇG—Vöb—FVÒæ–BÓÒ'7G&–ær'ÇÂ—FVÒæ–GÇÆ—FVÒæ–BæÆVæwFƒã#–6öçF–çVS¶6öç7BöÆC×7FFRç&W6V&6„æ÷FV&ööµ¶—FVÒæ–EÓ·7FFRç&W6V&6„æ÷FV&ööµ¶—FVÒæ–EÓ×¶–C¦—FVÒæ–BÆÆ&VÃ¥7G&–ær†—FVÒæÆ&VÇÇÆöÆCòæÆ&VÇÇÆ—FVÒæ–B’ç6Æ–6RƒÃƒ’Ææ÷FS¥7G&–ær†—FVÒææ÷FWÇÆöÆCòææ÷FWÇÂ""’ç6Æ–6RƒÃc’Ç6fVDC¦—FVÒç6fVDGÇÆöÆCòç6fVDGÇÆæWrFFR‚’çFô•4õ7G&–ær‚—Ó¶–×÷'FVB²³·Ö–b„'&’æ—4'&’‡–ÆöBæ6ö×&T–G2’—·7FFRæ6ö×&T–G3×–ÆöBæ6ö×&T–G2æf–ÇFW"†–CÓçG—Vöb–CÓÓÒ'7G&–ær"bf–BæÆVæwFƒÃÓ#’ç6Æ–6RƒÃ"“·×W'6—7E&W6V&6„æ÷FV&öö²‚“·&VæFW%&W6V&6„FW6²‚“·&VæFW%&W6V&6„7F–öç2‚“·Fö7B†G·&WGG”çVÒ†–×÷'FVB—Òæ÷FV&öö²—FV×2–×÷'FVBæBÖW&vVBæ“·Ö6F6‚†W'&÷"—·Fö7B‚$æ÷FV&öö²–×÷'Bf–ÆVC¢"¶W'&÷"æÖW76vRÃc“·Öf–æÆÇ—²B‚&–×÷'E&W6V&6„f–ÆR"’çfÇVSÒ"#·×Ð ¦gVæ7F–öâ&VæFW$†—7F÷'’‚—¶6öç7Bƒ×7FFRæFFæ†—7F÷'“²B‚&†—7F÷'”·—2"’æ–ææW$…DÔÃÕµ¶‚ç&V6÷&D6÷VçBÂ-‹ª˜‹ŠòŠ­Š}‹¸ÍŠí¸Â"Â$E$‚ò4455"²TäU44ò%ÒÅ¶‚æFFVD–çFW'fÇ2Â-ŠŠ}‹-˜}™B‹-˜]Š}˜m¸Â"Â-Š½ŠŠ®(Í‹MŠý˜rŠý‹ŠýŠ}Šý˜}™B˜]˜mŠ‹’%ÒÅ¶‚æFFVDWfVçG2Â-‹˜¸ÍŠýŠ}ŠòŠ½ŠŠ¢"Â-‹˜¸ÍŠýŠ}Šý˜}Š}¸Â‹‹=˜]¸ÂªŠ­¸ÍŠ˜~(ÍŠ}¸Â%ÒÅ¶‚çVæFFVD÷%'F–ÂÂ-˜mŠ}˜]‹¸Í˜bò˜mŠ}˜-‹R"Â-˜m¸ÍŠ}‹-˜]˜mŠòŠ­ª˜]¸Í˜B˜‹Š}ŠýŠ}Šý˜r%ÕÒæÖ†ÓæÆF—b6Æ73Ò&·’Ö6&B#ãÇ7ãâG¶³×ÓÂ÷7ããÇ7G&öæsâG·&WGG”çVÒ†³Ò—ÓÂ÷7G&öæsãÇ6ÖÆÃâG¶³%×ÓÂ÷6ÖÆÃãÂöF—cæ’æ¦ö–â‚""“¶6öç7Bf–ÇFW&VCÖf–ÇFW&VD†—7F÷'’‚“¶6öç7B6VÆV7FVCÖf–ÇFW&VE³×ÇÆ‚ç&V6÷&G5³Ó¶–b‡6VÆV7FVB—&VæFW$†—7F÷'”FWF–Â‡6VÆV7FVB“·&VæFW%&F–Â†‚æ6FVv÷'”6÷VçG7ÇÇ·Ò“·&VæFW$&'2‚&Fö7VÖVçD6†'B"Äö&¦V7BæVçG&–W2‡7FFRæFFæ6÷'W2æFö7VÖVçDfÖ–Æ–W7ÇÇ·Ò’æÖ‚…¶²ÇeÒ“Óå¶fÖ–Ç•F—FÆR†²’ÇeÒ’Â&&ÇVR"Ãr“¶6öç7BFw3ÖæWrÖ‚“¶f–ÇFW&VBæf÷$V6‚‡#Óâ‡"çFw7ÇÅµÒ’æf÷$V6‚‡CÓçFw2ç6WB‡BÂ‡Fw2ævWB‡B—ÇÃ’³’’“·&VæFW$&'2‚'Ft6†'B"Å²ââçFw2æVçG&–W2‚•Òç6÷'B‚†Æ"“Óæ%³ÒÖ³Ò’ç6Æ–6RƒÃ’Â""Ã“¶6öç7B&Vv–öç3ÖæWrÖ‚“¶f–ÇFW&VBæf÷$V6‚‡#Óç¶6öç7B³×"ç&Vv–öçÇÂ-˜mŠ}˜]‹MŠí‹R#·&Vv–öç2ç6WB†²Â‡&Vv–öç2ævWB†²—ÇÃ’³“·Ò“·&VæFW$&'2‚&vVô6†'B"Å²ââç&Vv–öç2æVçG&–W2‚•Òç6÷'B‚†Æ"“Óæ%³ÒÖ³Ò’ç6Æ–6RƒÃ’Â&Ö&W""Ã“·&VæFW%F–ÖR†‚æFVç6—G—ÇÅµÒ“·Ð¦gVæ7F–öâf–ÇFW&VD†—7F÷'’‚—¶6öç7Bƒ×7FFRæFFæ†—7F÷'’ç&V6÷&G7ÇÅµÓ·&WGW&â7FFRæ†—7F÷'”6FVv÷'“ÓÓÒ&ÆÂ#öƒ¦‚æf–ÇFW"‡#Óç"æ6FVv÷'“ÓÓ×7FFRæ†—7F÷'”6FVv÷'—ÇÂ‡"æ6FVv÷&–W7ÇÅµÒ’æ–æ6ÇVFW2‡7FFRæ†—7F÷'”6FVv÷'’’“·Ð¦gVæ7F–öâ&VæFW$†—7F÷'”FWF–Â‡"—²B‚&†—7F÷'”FWF–Â"’æ–ææW$…DÔÃÖÆF—b6Æ73Ò'&V6÷&BÖæÖR#âG¶W62‡"ææÖR—ÓÂöF—cãÇ7â6Æ73Ò'&V6÷&BÖ6FVv÷'’#âG¶W62†6FVv÷'•F—FÆR‡"æ6FVv÷'—ÇÂ""’—ÓÂ÷7ããÆF—b6Æ73Ò'&V6÷&BÖÖWF#ãÆF—cãÇ7ãí‹M‹˜‹’ŠŠ}‹-˜sÂ÷7ããÆ#âG¶W62‡"æg&öÔÆ&VÇÇÇ–V%FW‡B‡"æg&öÒ’—ÓÂö#ãÂöF—cãÆF—cãÇ7ãí›íŠ}¸ÍŠ}˜bŠŠ}‹-˜sÂ÷7ããÆ#âG¶W62‡"çFôÆ&VÇÇÇ–V%FW‡B‡"çFò’—ÓÂö#ãÂöF—cãÆF—cãÇ7ãí˜]˜m‹}˜-˜}™B˜]˜mŠ‹“Â÷7ããÆ#âG¶W62‡"ç&Vv–öçÇÂ-˜mŠ}˜]‹MŠí‹R"—ÓÂö#ãÂöF—cãÆF—cãÇ7ãí˜m˜‹’‹ª˜‹ŠóÂ÷7ããÆ#âG¶W62‡"çG—WÇÂ-˜mŠ}˜]‹MŠí‹R"—ÓÂö#ãÂöF—cãÂöF—cãÆF—b6Æ73Ò'&V6÷&BÖW‡Æ–â#âG¶W62‡"æ–çFW'&WFF–öçÇÇ"æFFT&6—7ÇÂ-Š­˜‹=¸Í‹Š­Š}‹¸ÍŠí¸ÂŠý‹‹ª˜‹Šò˜]˜ŠÍ˜Šò˜m¸Í‹=Š¢â"—ÓÂöF—cãÆF—b6Æ73Ò'&V6÷&BÖÖWF#ãÆF—cãÇ7ãí˜]Š˜mŠ}¸ÂŠ­Š}‹¸ÍŠãÂ÷7ããÆ#âG¶W62‡"æFFT&6—7ÇÂ-˜mŠ}˜]‹MŠí‹R"—ÓÂö#ãÂöF—cãÆF—cãÇ7ãí‹M˜mŠ}‹=˜}™B˜]˜mŠ‹“Â÷7ããÆ#âG¶W62‡"ç6÷W&6UöÆÇÇÂ$E$‚òTäU44ò"—ÓÂö#ãÂöF—cãÂöF—cæ·Ð¦gVæ7F–öâ&VæFW%&F–Â†6÷VçG2—¶6öç7BVçG&–W3Ôö&¦V7BæVçG&–W2†6÷VçG2’æf–ÇFW"‡ƒÓäçVÖ&W"‡…³Ò“ã’Ç7VÓÖVçG&–W2ç&VGV6R‚†Ç‚“Óæ´çVÖ&W"‡…³Ò’Ã—ÇÃÆ6öÆ÷'3Õ²"3c–CVS"Â"6S†&3V2"Â"6s“FVb"Â"3fV&V2%Ó¶ÆWBöfg6WCÓ¶6öç7B&–æw3ÖVçG&–W2æÖ‚…¶²ÇeÒÆ’“Óç¶6öç7B7CÔçVÖ&W"‡b’÷7VÒ£Ç7G&ö¶S×7Bó£#Sã"Æ÷WCÖÆ6—&6ÆR7ƒÒ#"7“Ò#ƒ‚"#Ò#C"f–ÆÃÒ&æöæR"7G&ö¶SÒ"G¶6öÆ÷'5¶’V6öÆ÷'2æÆVæwF…×Ò"7G&ö¶R×v–GFƒÒ#R"7G&ö¶RÖF6†'&“Ò"G·7G&ö¶WÒ#Sã""7G&ö¶RÖF6†öfg6WCÒ"G²Ööfg6WGÒ"G&ç6f÷&ÓÒ'&÷FFR‚Ó“ƒ‚’"÷6—G“Ò"ã“""óæ¶öfg6WB³×7G&ö¶S·&WGW&â÷WC·Ò’æ¦ö–â‚""“¶6öç7BÆVvVæG3ÖVçG&–W2æÖ‚…¶²ÇeÒÆ’“ÓæÇ7â7G–ÆSÒ&F—7Æ“¦–æÆ–æRÖfÆWƒ¶Æ–vâÖ—FV×3¦6VçFW#¶v£Wƒ¶Ö&v–ã£7‚wƒ¶föçB×6—¦S£‡ƒ¶6öÆ÷#¢3–V#632#ãÆ’7G–ÆSÒ'v–GFƒ£wƒ¶†V–v‡C£wƒ¶&÷&FW"×&F—W3£'ƒ¶&6¶w&÷VæC¢G¶6öÆ÷'5¶’V6öÆ÷'2æÆVæwF…×Ò#ãÂö“âG¶W62†6FVv÷'•F—FÆR†²’—ÒG·&WGG”çVÒ‡b—ÓÂ÷7ãæ’æ¦ö–â‚""“²B‚'&F–Ä6†'B"’æ–ææW$…DÔÃÖÇ7frf–Wt&÷ƒÒ###s"&öÆSÒ&–Ör"&–ÖÆ&VÃÒ-Š­‹ª¸ÍŠ‚Šý‹=Š­˜~(Í˜}Šr#ãÆ6—&6ÆR7ƒÒ#"7“Ò#ƒ‚"#Ò#C"7G&ö¶SÒ"3#S3sCr"7G&ö¶R×v–GFƒÒ#R"f–ÆÃÒ&æöæR"óâG·&–æw7ÓÇFW‡BƒÒ#"“Ò#ƒB"FW‡BÖæ6†÷#Ò&Ö–FFÆR"f–ÆÃÒ"6Vcvfb"föçB×6—¦SÒ#r"föçB×vV–v‡CÒ#s#âG·&WGG”çVÒ‡7VÒ—ÓÂ÷FW‡CãÇFW‡BƒÒ#"“Ò#"FW‡BÖæ6†÷#Ò&Ö–FFÆR"f–ÆÃÒ"3ƒ“–B"föçB×6—¦SÒ#‚#íŠ‹¨m‹=Š‚Šý‹=Š­˜sÂ÷FW‡CãÂ÷7fsãÆF—b7G–ÆSÒ'FW‡BÖÆ–vã¦6VçFW#¶Æ–æRÖ†V–v‡C£ãb#âG¶ÆVvVæG7ÓÂöF—cæ·Ð¦gVæ7F–öâ&VæFW$&'2†–BÆ—FV×2Æ6öÆ÷#Ò""ÆÆ–Ö—CÓ—¶6öç7BÆ—7CÖ—FV×2æf–ÇFW"‡ƒÓäçVÖ&W"‡…³Ò“ã’ç6Æ–6RƒÆÆ–Ö—B’ÆÖƒÔÖF‚æÖ‚ƒÂââæÆ—7BæÖ‡ƒÓäçVÖ&W"‡…³Ò’’“²B†–B’æ–ææW$…DÔÃÖÆ—7BæÆVæwFƒöÆ—7BæÖ‚…¶æÖRÇfÇVUÒ“ÓæÆF—b6Æ73Ò&&"×&÷r"F—FÆSÒ"G¶W62†æÖR—Ó¢G·&WGG”çVÒ‡fÇVR—Ò#ãÇ7â6Æ73Ò&&"ÖÆ&VÂ#âG¶W62†æÖR—ÓÂ÷7ããÇ7â6Æ73Ò&&"×G&6²#ãÆ’6Æ73Ò&&"Öf–ÆÂG¶6öÆ÷'Ò"7G–ÆSÒ&F—7Æ“¦&Æö6³·v–GFƒ¢G´çVÖ&W"‡fÇVR’öÖ‚£ÒR#ãÂö“ãÂ÷7ããÆ"6Æ73Ò&&"×fÇVR#âG·&WGG”çVÒ‡fÇVR—ÓÂö#ãÂöF—cæ’æ¦ö–â‚""“¦ÆF—b6Æ73Ò&–ç7V7F÷"Öæ÷FR#íŠýŠ}Šý˜~(ÍŠ}¸ÂŠ‹Š}¸Â˜¸Í˜MŠ­‹Š}˜mŠ­ŠíŠ}ŠŽ(Í‹MŠý˜r˜ŠÍ˜Šò˜mŠýŠ}‹ŠòãÂöF—cæ·Ð¦gVæ7F–öâ&VæFW%F–ÖR†&–ç2—¶6öç7BsÓccÆƒÓc‚ÆÆVgCÓRÇ&–v‡CÓ’ÇF÷ÓÆ&÷GFöÓÓ#’ÇW6&ÆS×rÖÆVgB×&–v‡BÆ&6SÖ‚Ö&÷GFöÒÆÖ„“ÔÖF‚æÖ‚ƒÂââæ&–ç2æÖ†#Óæ"æ–çFW'fÅöVçG'•ö6÷VçGÇÃ’’ÆÖ„SÔÖF‚æÖ‚ƒÂââæ&–ç2æÖ†#Óæ"æÖöFW&åö–ç67&—F–öåöWfVçEö6÷VçGÇÃ’’Æ's×W6&ÆRôÖF‚æÖ‚ƒÆ&–ç2æÆVæwF‚“¶6öç7B&'3Ö&–ç2æÖ‚†"Æ’“Óç¶6öç7BƒÖÆVgB¶’¦'r³Æ–ƒÒ†"æ–çFW'fÅöVçG'•ö6÷VçGÇÃ’öÖ„’£"ÆVƒÒ†"æÖöFW&åö–ç67&—F–öåöWfVçEö6÷VçGÇÃ’öÖ„R£"ÇF—FÆSÖG·–V%FW‡B†"æg&öÕ÷–V%÷6–væVB—ÒŠ­ŠrG·–V%FW‡B†"çFõ÷–V%÷6–væVB—Ò+rG·&WGG”çVÒ†"æ–çFW'fÅöVçG'•ö6÷VçB—ÒŠŠ}‹-˜r+rG·&WGG”çVÒ†"æÖöFW&åö–ç67&—F–öåöWfVçEö6÷VçB—Ò‹˜¸ÍŠýŠ}Šö·&WGW&âÆsãÇF—FÆSâG¶W62‡F—FÆR—ÓÂ÷F—FÆSãÇ&V7BƒÒ"G·‡Ò"“Ò"G¶&6RÖ–‡Ò"v–GFƒÒ"G´ÖF‚æÖ‚ƒÆ'rÓ"—Ò"†V–v‡CÒ"G¶–‡Ò"'ƒÒ#"f–ÆÃÒ"3C#“v#"÷6—G“Ò"ã‚"óãÇ&V7BƒÒ"G·‡Ò"“Ò"G¶&6RÖV‡Ò"v–GFƒÒ"G´ÖF‚æÖ‚ƒÆ'rÓ"—Ò"†V–v‡CÒ"G¶V‡Ò"'ƒÒ#"f–ÆÃÒ"6S–&CV2"÷6—G“Ò"G¶Vƒãòã“S£Ò"óãÂösæ·Ò’æ¦ö–â‚""“¶6öç7BÖ–ãÖ&–ç5³Óòæg&öÕ÷–V%÷6–væVCóòÓcÆÖƒÖ&–ç5¶&–ç2æÆVæwF‚ÓÓòçFõ÷–V%÷6–væVCóó##bÇF–6·3Õ²ÓcÃÃSÃÃSÃ#Òæf–ÇFW"‡“Óç“ãÖÖ–âbg“ÃÖÖ‚“¶6öç7BF–6´Ö&·W×F–6·2æÖ‡“Óç¶6öç7BƒÖÆVgB²‚‡’ÖÖ–â’ò†Ö‚ÖÖ–çÇÃ’’§W6&ÆS·&WGW&âÆsãÆÆ–æRƒÒ"G·‡Ò"“Ò"G·F÷Ò"ƒ#Ò"G·‡Ò"“#Ò"G¶&6WÒ"7G&ö¶SÒ"3#“CS""7G&ö¶RÖF6†'&“Ò#"B"óãÇFW‡BƒÒ"G·‡Ò"“Ò"G¶‚ÓwÒ"f–ÆÃÒ"3sƒ“R"föçB×6—¦SÒ#’"FW‡BÖæ6†÷#Ò&Ö–FFÆR#âG·“ÃôÖF‚æ'2‡’’²"˜"í˜Râ#§“ÓÓÓò-»˜Râ#§—ÓÂ÷FW‡CãÂösæ·Ò’æ¦ö–â‚""“²B‚'F–ÖT6†'B"’æ–ææW$…DÔÃÖÇ7frf–Wt&÷ƒÒ#G·wÒG¶‡Ò"&W6W'fT7V7E&F–óÒ&æöæR#âG·F–6´Ö&·WÓÆÆ–æRƒÒ"G¶ÆVgGÒ"“Ò"G¶&6WÒ"ƒ#Ò"G·r×&–v‡GÒ"“#Ò"G¶&6WÒ"7G&ö¶SÒ"3C3VfR"óâG¶&'7ÓÂ÷7fsæ·Ð¦gVæ7F–öâ&VæFW%6÷W&6W2‚—¶6öç7B3×7FFRæFFæ6÷'W2Æ6C×7FFRæFFæ6FÆöwVRÆVF—C×7FFRæFFç6÷W&6TVF—C²B‚'6÷W&6T·—2"’æ–ææW$…DÔÃÕµ¶2æ6æöæ–6Åv÷&·2Â-Š}Š½‹¸ÍªŠ­ŠrŠý‹›í¸Íª‹˜r"Â-›í‹2Š}‹"˜-˜Š}‹ŠòŠ}Šý‹­Š}˜R˜‹˜M¸Â%ÒÅ´ö&¦V7Bæ¶W—2†6Bç&V6÷&G4'•6÷W&6WÇÇ·Ò’æÆVæwF‚Â-˜]˜mŠ‹’ŠýŠ}Šý˜r"Â-ŠýŠ}‹Š}¸Â‹ª˜‹ŠòŠý‹ªý‹-Š}‹‹B›í˜‹M‹B%ÒÅ¶6Bç&V6÷&G5v—F„FFTÖWFFFÂ-ŠýŠ}‹Š}¸Â˜‹Š}ŠýŠ}Šý˜}™BŠ­Š}‹¸ÍŠâ"Â-Š­Š}‹¸ÍŠî(Í˜}Šr˜M‹-˜˜]Š}˜²Š­Š}‹¸ÍŠâŠ­Š=˜M¸Í˜˜m¸Í‹=Š­˜mŠò%ÒÅ¶6BæÆæwVvW2æÆVæwF‚Â-ªŠò‹-ŠŠ}˜b›í‹Š­ª‹Š}‹"Â-»=»ªŠò˜mŠí‹=Š¢Šý‹ªý‹-Š}‹‹B%ÕÒæÖ†ÓæÆF—b6Æ73Ò&·’Ö6&B#ãÇ7ãâG¶³×ÓÂ÷7ããÇ7G&öæsâG·&WGG”çVÒ†³Ò—ÓÂ÷7G&öæsãÇ6ÖÆÃâG¶³%×ÓÂ÷6ÖÆÃãÂöF—cæ’æ¦ö–â‚""“¶6öç7B6÷W&6W3Ôö&¦V7BæVçG&–W2†6Bç&V6÷&G4'•6÷W&6WÇÇ·Ò’ç6÷'B‚†Æ"“Óæ%³ÒÖ³Ò“²B‚'6÷W&6UF&ÆR"’æ–ææW$…DÔÃÖÇF&ÆR6Æ73Ò'6÷W&6R×F&ÆR#ãÇF†VCãÇG#ãÇFƒí˜]˜mŠ‹“Â÷FƒãÇFƒíŠ­‹ŠýŠ}Šò‹ª˜‹ŠóÂ÷FƒãÂ÷G#ãÂ÷F†VCãÇF&öG“âG·6÷W&6W2æÖ‚…¶²ÇeÒ“ÓæÇG#ãÇFCãÇ7â6Æ73Ò'6÷W&6RÖæÖR#ãÆ“ãÂö“âG¶W62‡6÷W&6UF—FÆR†²’—ÓÂ÷7ããÂ÷FCãÇFCâG·&WGG”çVÒ‡b—ÓÂ÷FCãÂ÷G#æ’æ¦ö–â‚""—ÓÂ÷F&öG“ãÂ÷F&ÆSãÆF—b6Æ73Ò&6†'BÖfö÷Fæ÷FR#í‹M˜]Š}‹‹N(Í˜}Šr˜]Š­‹˜M˜"Š˜r˜]˜mŠ‹ž(Í˜}Š}¸Â˜]ŠÍ‹-Šr˜}‹=Š­˜mŠò˜‚˜]˜]ª˜bŠ}‹=Š¢‹ª˜‹Šý˜}Š}¸Â˜}˜^(Í›í˜‹MŠ}˜bŠýŠ}‹MŠ­˜rŠŠ}‹M˜mŠòãÂöF—cæ²B‚&vÆ—7B"’æ–ææW$…DÔÃÒ†VF—Bæ¶æ÷väv7ÇÅµÒ’æÖ‡ƒÓæÆF—b6Æ73Ò&vÖ—FVÒ#ãÆ“î)k3Âö“ãÇ7ãâG¶W62‡‚—ÓÂ÷7ããÂöF—cæ’æ¦ö–â‚""“·&VæFW$&'2‚&ÆæwVvT6†'B"Â†6BæÆæwVvW7ÇÅµÒ’æÖ‡ƒÓå·‚æ6öFRÇ‚æ6÷VçEÒ’Â'f–öÆWB"ÃB“·&VæFW$&'2‚&fÖ–Ç”6†'B"Äö&¦V7BæVçG&–W2†6Bç&V6÷&G4'”fÖ–Ç—ÇÇ·Ò’æÖ‚…¶²ÇeÒ“Óå¶fÖ–Ç•F—FÆR†²’ÇeÒ’ç6÷'B‚†Æ"“Óæ%³ÒÖ³Ò’Â&&ÇVR"Ã“·Ð¦gVæ7F–öâ&VæFW$Wf–FVæ6R‚—¶6öç7BS×7FFRæFFæWf–FVæ6S²B‚&Wf–FVæ6T·—2"’æ–ææW$…DÔÃÕµ¶Ræ6Æ–Ô6æF–FFW2Â-ŠÍ˜]˜M˜}™B˜mŠ}˜]‹-ŠòŠ}Šý‹Šr"Â-Š}‹=Š­Ší‹Š}ŠÂŠí˜ŠýªŠ}‹Š}‹"¨mª¸ÍŠý˜r%ÒÅ¶RæFö7VÖVçG2Â-‹=˜mŠòŠý‹Š}ŠÍ‹Š}¸ÂŠ‹‹‹=¸Â"Â-˜]ŠÍ˜]˜‹˜}™B‹]˜Š‹‹‹=¸Â%ÒÅ¶Rç&Wf–Wu&÷w2Â-‹Šý¸Í˜Š‹‹‹=¸Â"Â-˜m¸ÍŠ}‹-˜]˜mŠòŠŠ}‹-Š¸Í˜m¸ÂŠ}˜m‹=Š}˜m¸Â%ÒÅ²-Š}˜mŠÍŠ}˜R˜m‹MŠý˜r"Â-Š}‹‹-¸ÍŠ}Š¸Âª¸Í˜¸ÍŠ¢"Â-‹¸Í‹=ª’‹=˜ªý¸Í‹¸Â˜]ŠÝŠ}‹=Š˜r˜m‹MŠý˜r%ÕÒæÖ†ÓæÆF—b6Æ73Ò&·’Ö6&B#ãÇ7ãâG¶³×ÓÂ÷7ããÇ7G&öæsâG·G—Vöb³ÓÓÓÒ&çVÖ&W"#÷&WGG”çVÒ†³Ò“¦³×ÓÂ÷7G&öæsãÇ6ÖÆÃâG¶³%×ÓÂ÷6ÖÆÃãÂöF—cæ’æ¦ö–â‚""“²B‚&Wf–FVæ6U7FGW2"’æ–ææW$…DÔÃÖÆF—b6Æ73Ò&Wf–FVæ6R×7FFR#ãÇ7G&öæsâG·&WGG”çVÒ†Ræ6Æ–Ô6æF–FFW2—ÓÂ÷7G&öæsãÇ7ãíŠÍ˜]˜M˜}™BŠ}‹=Š­Ší‹Š}ŠÎ(Í‹MŠý˜}™B˜m¸ÍŠ}‹-˜]˜mŠòŠ‹‹‹=¸ÂŠ}˜m‹=Š}˜m¸ÃÂ÷7ããÆF—b6Æ73Ò&Wf–FVæ6RÖÖWFW"#ãÆ“ãÂö“ãÂöF—cãÂöF—cãÆF—b6Æ73Ò&–ç7V7F÷"Öæ÷FR#í˜‹m‹¸ÍŠ¢˜‹˜M¸Ã¢G¶W62†RçVÆ—G”76W76ÖVçB—Ò+r›í¸Í˜˜mŠòŠí˜ŠýªŠ}‹Š}Šý‹Š}˜}Šs¢G¶RæWFöÖFVD6Æ–ÔÆ–æ¶–æsò-˜‹Š}˜B#¢-‹­¸Í‹˜‹Š}˜B'Ò+rŠ­‹MŠí¸Í‹RŠí˜ŠýªŠ}‹˜-‹}Š¸ÍŠ¢‹M˜Š}˜}Šó¢G¶RæWFöÖFVDWf–FVæ6UöÆ&—G“ò-˜‹Š}˜B#¢-‹­¸Í‹˜‹Š}˜B'ÒãÂöF—cæ²B‚&Wf–FVæ6TÆ–Ö—G2"’æ–ææW$…DÔÃÕ²-˜mŠ}˜]‹-ŠòŠÍ˜]˜M˜}ˆÂ˜M‹-˜˜]Š}˜²Š}Šý‹Š}¸Â‹˜M˜]¸ÂªŠ}˜]˜B¸ÍŠr˜]‹=Š­˜-˜B˜m¸Í‹=Š¢â"Â-ŠÝ˜]Š}¸ÍŠ­ˆÂ˜]ŠíŠ}˜M˜Š¢¸ÍŠrŠí˜mŠ½¸Î(ÍŠ˜Šý˜b‹M˜Š}˜}Šò˜}˜m˜‹"Š­‹¸Í¸Í˜b˜m‹MŠý˜rŠ}‹=Š¢â"Â-ª¸Í˜¸ÍŠ¢˜]‹}Š}˜M‹˜r˜‚Ší‹}‹‹=˜ªý¸Í‹¸Â˜}˜m˜‹"Š}‹‹-¸ÍŠ}Š¸Â˜m‹MŠý˜~(ÍŠ}˜mŠòâ"Â-˜]‹}Š}˜M‹Š}Š¢Š}˜˜M¸Í˜r˜‚˜]‹˜‹˜}Šr˜}˜m˜‹"Š‹Š}¸ÂŠÍ˜M˜ªý¸Í‹¸ÂŠ}‹"Šý˜ŠŠ}‹˜~(Í‹M˜]Š}‹¸ÂŠ˜~(Í‹]˜‹Š¢ªŠ}˜]˜B›í¸Í˜˜mŠò˜mŠí˜‹Šý˜~(ÍŠ}˜mŠòâ%ÒæÖ‡ƒÓæÆF—b6Æ73Ò&Wf–FVæ6R×'VÆR#ãÆ#î)k3Âö#ãÇ7ãâG¶W62‡‚—ÓÂ÷7ããÂöF—cæ’æ¦ö–â‚""“·Ð¦gVæ7F–öâ6VÆV7DæöFR†–B—¶–b‚7FFRææöFT'”–Bæ†2†–B’—&WGW&ã·7FFRç6VÆV7FVD–CÖ–C·&VæFW$–ç7V7F÷"‚“¶G&tw&‚‚“¶6öç7Bã×7FFRææöFT'”–BævWB†–B“·6WE7FGW2†˜]˜˜}˜˜R˜]˜mŠ­ŠíŠƒ¢G¶âæÆ&VÇÖ“·Ð¦gVæ7F–öâw&„f–ÇFW"‚—¶6öç7BÒ‚B‚&w&…6V&6‚"’çfÇVWÇÂ""’çG&–Ò‚’çFôÆ÷vW$66R‚’ÇF‡&W6†öÆCÔçVÖ&W"‚B‚&VFvUF‡&W6†öÆB"’çfÇVWÇÃ’Ç6†÷t—6öÆFVCÒB‚'6†÷t—6öÆFVB"’æ6†V6¶VC¶ÆWBÖF6†W3×7FFRææöFW3¶–b‡–ÖF6†W3×7FFRææöFW2æf–ÇFW"†ãÓâ†âæÆ&VÇÇÂ""’çFôÆ÷vW$66R‚’æ–æ6ÇVFW2‡—ÇÂ†âæ6öæ6WEö¶W—ÇÂ""’çFôÆ÷vW$66R‚’æ–æ6ÇVFW2‡’“¶VÇ6R–b‚6†÷t—6öÆFVB–ÖF6†W3×7FFRææöFW2æf–ÇFW"†ãÓâ‡7FFRæFVw&VT'”–BævWB†âæ–B—ÇÃ“ã“¶6öç7B–G3ÖæWr6WB†ÖF6†W2æÖ†ãÓæâæ–B’“¶–b‡—7FFRæVFvW2æf÷$V6‚†SÓç¶–b†–G2æ†2†Rç6÷W&6R’––G2æ±ŠÛ-jÛ¬Ñ‘¡”¹Ñ…É•Ð¤í¥˜¡¥‘Ì¹¡…Ì¡”¹Ñ…É•Ð¤¥¥‘Ì¹…‘¡”¹Í½ÕÉ”¤íô¤í½¹ÍÐ¹½‘•ÌõÍÑ…Ñ”¹¹½‘•Ì¹™¥±Ñ•È¡¸ôù¥‘Ì¹¡…Ì¡¸¹¥¤¤±•‘•ÌõÍÑ…Ñ”¹•‘•Ì¹™¥±Ñ•È¡”ôù”¹‘½Õµ•¹Ñ}™É•ÅÕ•¹äøõÑ¡É•Í¡½±˜™¥‘Ì¹¡…Ì¡”¹Í½ÕÉ”¤˜™¥‘Ì¹¡…Ì¡”¹Ñ…É•Ð¤¤íÍÑ…Ñ”¹Ù¥Í¥‰±•9½‘•Ìõ¹½‘•ÌíÍÑ…Ñ”¹Ù¥Í¥‰±•‘•Ìõ•‘•Ìí¥˜ …¹½‘•Ì¹Í½µ”¡¸ôù¸¹¥ôôõÍÑ…Ñ”¹Í•±•Ñ•‘%¤˜™¹½‘•Ì¹±•¹Ñ ¥íÍÑ…Ñ”¹Í•±•Ñ•‘%õ¹½‘•ÍlÁt¹¥íÉ•¹‘•É%¹ÍÁ•Ñ½È ¤íô ‰É…Á¡9½‘•½Õ¹Ðˆ¤¹Ñ•áÑ½¹Ñ•¹ÐõÁÉ•ÑÑå9Õ´¡¹½‘•Ì¹±•¹Ñ ¤ì ‰É…Á¡‘•½Õ¹Ðˆ¤¹Ñ•áÑ½¹Ñ•¹ÐõÁÉ•ÑÑå9Õ´¡•‘•Ì¹±•¹Ñ ¤í‘É…ÝÉ…Á  ¤íô)™Õ¹Ñ¥½¸Í••‘•¡¤¥í½¹ÍÐàõ5…Ñ ¹Í¥¸¡¤¨äÈÜ¸ÄÌ¬ÌÄ¸Ü¤¨ÐÌÜÔà¸ÔÐÔÌíÉ•ÑÕÉ¸àµ5…Ñ ¹™±½½È¡à¤íô)™Õ¹Ñ¥½¸Í•ÑÕÁ…¹Ù…Ì ¥í½¹ÍÐ…¹Ù…Ìô ‰É…Á¡…¹Ù…Ìˆ¤±ÍÑ…”õ…¹Ù…Ì¹Á…É•¹Ñ±•µ•¹Ð±É•ÐõÍÑ…”¹•Ñ	½Õ¹‘¥¹±¥•¹ÑI•Ð ¤±‘ÁÈõ5…Ñ ¹µ¥¸¡Ý¥¹‘½Ü¹‘•Ù¥•A¥á•±I…Ñ¥½ñðÄ°È¤í¥˜¡É•Ð¹Ý¥‘Ñ ðÄÁññÉ•Ð¹¡•¥¡ÐðÄÀ¥É•ÑÕÉ¸íÍÑ…Ñ”¹…¹Ù…Í]¥‘Ñ õÉ•Ð¹Ý¥‘Ñ íÍÑ…Ñ”¹…¹Ù…Í!•¥¡ÐõÉ•Ð¹¡•¥¡Ðí…¹Ù…Ì¹Ý¥‘Ñ õ5…Ñ ¹É½Õ¹¡É•Ð¹Ý¥‘Ñ ©‘ÁÈ¤í…¹Ù…Ì¹¡•¥¡Ðõ5…Ñ ¹É½Õ¹¡É•Ð¹¡•¥¡Ð©‘ÁÈ¤í…¹Ù…Ì¹ÍÑå±”¹Ý¥‘Ñ õÉ•Ð¹Ý¥‘Ñ ¬‰Áàˆí…¹Ù…Ì¹ÍÑå±”¹¡•¥¡ÐõÉ•Ð¹¡•¥¡Ð¬‰Áàˆí…¹Ù…Ì¹•Ñ½¹Ñ•áÐ ˆÉˆ¤¹Í•ÑQÉ…¹Í™½É´¡‘ÁÈ°À°À±‘ÁÈ°À°À¤í¥˜ …ÍÑ…Ñ”¹Á½Í¥Ñ¥½¹Ì¹±•¹Ñ¡ññÍÑ…Ñ”¹Á½Í¥Ñ¥½¹Ì¹±•¹Ñ „ôõÍÑ…Ñ”¹¹½‘•Ì¹±•¹Ñ ¥½µÁÕÑ•1…å½ÕÐ ¤í•±Í”¥˜¡ÍÑ…Ñ”¹±…å½ÕÑ\„ôõÉ•Ð¹Ý¥‘Ñ¡ññÍÑ…Ñ”¹±…å½ÕÑ „ôõÉ•Ð¹¡•¥¡Ð¥í½¹ÍÐÍàõÉ•Ð¹Ý¥‘Ñ ¼¡ÍÑ…Ñ”¹±…å½ÕÑ]ññÉ•Ð¹Ý¥‘Ñ ¤±ÍäõÉ•Ð¹¡•¥¡Ð¼¡ÍÑ…Ñ”¹±…å½ÕÑ!ññÉ•Ð¹¡•¥¡Ð¤íÍÑ…Ñ”¹Á½Í¥Ñ¥½¹Ì¹™½É… ¡ÀôùíÀ¹à¨õÍàíÀ¹ä¨õÍäíô¤íÍÑ…Ñ”¹±…å½ÕÑ\õÉ•Ð¹Ý¥‘Ñ íÍÑ…Ñ”¹±…å½ÕÑ õÉ•Ð¹¡•¥¡Ðíõô)™Õ¹Ñ¥½¸½µÁÕÑ•1…å½ÕÐ ¥í½¹ÍÐÜõÍÑ…Ñ”¹…¹Ù…Í]¥‘Ñ ± õÍÑ…Ñ”¹…¹Ù…Í!•¥¡Ð±¸õÍÑ…Ñ”¹¹½‘•Ì¹±•¹Ñ ±¥‘àõ¹•Ü5…À¡ÍÑ…Ñ”¹¹½‘•Ì¹µ…À ¡¹½‘”±¤¤ôùm¹½‘”¹¥±¥t¤¤±±¥¹­ÌõÍÑ…Ñ”¹•‘•Ì¹µ…À¡”ôø¡í„é¥‘à¹•Ð¡”¹Í½ÕÉ”¤±ˆé¥‘à¹•Ð¡”¹Ñ…É•Ð¤±Üé5…Ñ ¹ÍÅÉÐ¡5…Ñ ¹µ…à Ä±”¹‘½Õµ•¹Ñ}™É•ÅÕ•¹åñðÄ¤¥ô¤¤¹™¥±Ñ•È¡”ôù”¹„„ôõÕ¹‘•™¥¹•˜™”¹ˆ„ôõÕ¹‘•™¥¹•¤±‘•É•”õÉÉ…ä¡¸¤¹™¥±° À¤í™½È¡½¹ÍÐ”½˜±¥¹­Ì¥í‘•É••m”¹…t¬¬í‘•É••m”¹‰t¬¬íõ½¹ÍÐ½¹¹•Ñ•õmtí™½È¡±•Ð¤ôÀí¤ñ¸í¤¬¬¥¥˜¡‘•É••m¥tøÀ¥½¹¹•Ñ•¹ÁÕÍ ¡¤¤í½¹ÍÐ¥Í½±…Ñ•õmtí™½È¡±•Ð¤ôÀí¤ñ¸í¤¬¬¥¥˜¡‘•É••m¥tôôôÀ¥¥Í½±…Ñ•¹ÁÕÍ ¡¤¤í½¹ÍÐÁ½ÌõÍÑ…Ñ”¹¹½‘•Ì¹µ…À  ¤ôø¡íàèÀ±äèÀ±ÙàèÀ±ÙäèÁô¤¤±µ¥¹¥´õ5…Ñ ¹µ¥¸¡Ü± ¤í½¹¹•Ñ•¹Í½ÉÐ ¡„±ˆ¤ôù‘•É••m‰tµ‘•É••m…t¤í™½È¡±•ÐÉ…¹¬ôÀíÉ…¹¬ñ½¹¹•Ñ•¹±•¹Ñ íÉ…¹¬¬¬¥í½¹ÍÐ¤õ½¹¹•Ñ•‘mÉ…¹­t±…¹±”õÉ…¹¬¨È¸ÌäääØÌ±ÈôÄÀ­5…Ñ ¹ÍÅÉÐ¡É…¹¬½5…Ñ ¹µ…à Ä±½¹¹•Ñ•¹±•¹Ñ ¤¤©µ¥¹¥´¨¸ÈÜíÁ½Ím¥t¹àõ5…Ñ ¹½Ì¡…¹±”¤©È¬¡Í••‘•¡¤¤´¸Ô¤¨àíÁ½Ím¥t¹äõ5…Ñ ¹Í¥¸¡…¹±”¤©È¬¡Í••‘•¡¤¬à¤´¸Ô¤¨àíõ™½È¡±•ÐÉ…¹¬ôÀíÉ…¹¬ñ¥Í½±…Ñ•¹±•¹Ñ íÉ…¹¬¬¬¥í½¹ÍÐ¤õ¥Í½±…Ñ•‘mÉ…¹­t±…¹±”õÉ…¹¬¨È¸ÌäääØÌ±Èõµ¥¹¥´¨ ¸ÌÄ¬¸ÄÜ©5…Ñ ¹ÍÅÉÐ ¡É…¹¬¬¸Ô¤½5…Ñ ¹µ…à Ä±¥Í½±…Ñ•¹±•¹Ñ ¤¤¤íÁ½Ím¥t¹àõ5…Ñ ¹½Ì¡…¹±”¤©ÈíÁ½Ím¥t¹äõ5…Ñ ¹Í¥¸¡…¹±”¤©Èíõ½¹ÍÐ¥Ñ•É…Ñ¥½¹Ìõ½¹¹•Ñ•¹±•¹Ñ øÐÔÀüÌØèÔÔ±É•ÍÐõµ¥¹¥´¨¸ÄÜí™½È¡±•Ð¥Ñ•ÈôÀí¥Ñ•Èñ¥Ñ•É…Ñ¥½¹Ìí¥Ñ•È¬¬¥í™½È¡±•Ð…¤ôÀí…¤ñ½¹¹•Ñ•¹±•¹Ñ í…¤¬¬¥í½¹ÍÐ¤õ½¹¹•Ñ•‘m…¥t±„õÁ½Ím¥tí±•Ð™àôµ„¹à¨¸ÀÀÈ±™äôµ„¹ä¨¸ÀÀÈí™½È¡±•Ð‰¨õ…¤¬Äí‰¨ñ½¹¹•Ñ•¹±•¹Ñ í‰¨¬¬¥í½¹ÍÐ¨õ½¹¹•Ñ•‘m‰©t±ˆõÁ½Ím©t±‘àõ„¹àµˆ¹à±‘äõ„¹äµˆ¹ä±Èõ‘à©‘à­‘ä©‘ä¬ÔÀ±õ5…Ñ ¹ÍÅÉÐ¡È¤±˜ôàÔ½Èí™à¬õ‘à½©˜í™ä¬õ‘ä½©˜íˆ¹Ùà´õ‘à½©˜íˆ¹Ùä´õ‘ä½©˜íõ„¹Ùàô¡„¹Ùà­™à¤¨¸àÌí„¹Ùäô¡„¹Ùä­™ä¤¨¸àÌíõ™½È¡½¹ÍÐ”½˜±¥¹­Ì¥í½¹ÍÐ„õÁ½Ím”¹…t±ˆõÁ½Ím”¹‰t±‘àõˆ¹àµ„¹à±‘äõˆ¹äµ„¹ä±õ5…Ñ ¹ÍÅÉÐ¡‘à©‘à­‘ä©‘ä¤¬¸ÀÄ±‘•Í¥É•õÉ•ÍÐ¼ ¸ÜÈ­5…Ñ ¹µ¥¸ È±”¹Ü¼à¤¤±˜ô¡µ‘•Í¥É•¤¨¸ÀÀÀÜÔ±™àõ‘à½©˜±™äõ‘ä½©˜í„¹Ùà¬õ™àí„¹Ùä¬õ™äíˆ¹Ùà´õ™àíˆ¹Ùä´õ™äíõ™½È¡½¹ÍÐ¤½˜½¹¹•Ñ•¥í½¹ÍÐÀõÁ½Ím¥tíÀ¹à¬õ±…µÀ¡À¹Ùà°´Ô°Ô¤íÀ¹ä¬õ±…µÀ¡À¹Ùä°´Ô°Ô¤íÀ¹àõ±…µÀ¡À¹à°µÜ¨¸ÌÄ±Ü¨¸ÌÄ¤íÀ¹äõ±…µÀ¡À¹ä°µ ¨¸ÌÄ± ¨¸ÌÄ¤íõõÍÑ…Ñ”¹Á½Í¥Ñ¥½¹ÌõÁ½ÌíÍÑ…Ñ”¹±…å½ÕÑ\õÜíÍÑ…Ñ”¹±…å½ÕÑ õ íô)™Õ¹Ñ¥½¸¹½‘•I…‘¥ÕÌ¡¸¥íÉ•ÑÕÉ¸€È¸à­5…Ñ ¹µ¥¸ Ô¸Ô±5…Ñ ¹ÍÅÉÐ¡5…Ñ ¹µ…à Ä±¸¹‘½Õµ•¹Ñ}™É•ÅÕ•¹åñðÄ¤¤¨¸ÈÌ¤íô)™Õ¹Ñ¥½¸‘É…ÝÉ…Á  ¥í¥˜ …ÍÑ…Ñ”¹‘…Ñ…ñð…ÍÑ…Ñ”¹…¹Ù…Í]¥‘Ñ ¥É•ÑÕÉ¸í½¹ÍÐ…¹Ù…Ìô ‰É…Á¡…¹Ù…Ìˆ¤±Ñàõ…¹Ù…Ì¹•Ñ½¹Ñ•áÐ ˆÉˆ¤±ÜõÍÑ…Ñ”¹…¹Ù…Í]¥‘Ñ ± õÍÑ…Ñ”¹…¹Ù…Í!•¥¡Ð±‘ÁÈõ5…Ñ ¹µ¥¸¡Ý¥¹‘½Ü¹‘•Ù¥•A¥á•±I…Ñ¥½ñðÄ°È¤íÑà¹Í•ÑQÉ…¹Í™½É´¡‘ÁÈ°À°À±‘ÁÈ°À°À¤íÑà¹±•…ÉI•Ð À°À±Ü± ¤í½¹ÍÐíÍ…±”±à±åôõÍÑ…Ñ”¹…µ•É„íÑà¹Í…Ù” ¤íÑà¹ÑÉ…¹Í±…Ñ”¡Ü¼È­à± ¼È­ä¤íÑà¹Í…±”¡Í…±”±Í…±”¤í½¹ÍÐÙ¥Í¥‰±”õ¹•ÜM•Ð¡ÍÑ…Ñ”¹Ù¥Í¥‰±•9½‘•Ì¹µ…À¡¸ôù¸¹¥¤¤±Í•±•Ñ•õÍÑ…Ñ”¹Í•±•Ñ•‘%±¹•¥¡‰½É%‘Ìõ¹•ÜM•Ð ¤í™½È¡½¹ÍÐ”½˜ÍÑ…Ñ”¹•‘•Ì¥¥˜¡”¹Í½ÕÉ”ôôõÍ•±•Ñ•¥¹•¥¡‰½É%‘Ì¹…‘¡”¹Ñ…É•Ð¤í•±Í”¥˜¡”¹Ñ…É•ÐôôõÍ•±•Ñ•¥¹•¥¡‰½É%‘Ì¹…‘¡”¹Í½ÕÉ”¤í½¹ÍÐÑ¡É•Í¡½±õ9Õµ‰•È  ‰•‘•Q¡É•Í¡½±ˆ¤¹Ù…±Õ•ñðÄ¤±µ…á\õ5…Ñ ¹µ…à Ä°¸¸¹ÍÑ…Ñ”¹•‘•Ì¹µ…À¡”ôù”¹‘½Õµ•¹Ñ}™É•ÅÕ•¹åñðÄ¤¤í™½È¡½¹ÍÐ”½˜ÍÑ…Ñ”¹•‘•Ì¥í¥˜¡”¹‘½Õµ•¹Ñ}™É•ÅÕ•¹äñÑ¡É•Í¡½±‘ñð…Ù¥Í¥‰±”¹¡…Ì¡”¹Í½ÕÉ”¥ñð…Ù¥Í¥‰±”¹¡…Ì¡”¹Ñ…É•Ð¤¥½¹Ñ¥¹Õ”í½¹ÍÐ„õÍÑ…Ñ”¹¹½‘•	å%¹•Ð¡”¹Í½ÕÉ”¤±ˆõÍÑ…Ñ”¹¹½‘•	å%¹•Ð¡”¹Ñ…É•Ð¤í¥˜ ……ñð…ˆ¥½¹Ñ¥¹Õ”í½¹ÍÐÁ„õÍÑ…Ñ”¹Á½Í¥Ñ¥½¹Ím„¹¥‘át±ÁˆõÍÑ…Ñ”¹Á½Í¥Ñ¥½¹Ímˆ¹¥‘átí¥˜ …Á…ñð…Áˆ¥½¹Ñ¥¹Õ”í½¹ÍÐ¥Í½ÕÌõ”¹Í½ÕÉ”ôôõÍ•±•Ñ•‘ññ”¹Ñ…É•ÐôôõÍ•±•Ñ•±¥¹Ñ•¹Í¥Ñäô¸Àä­5…Ñ ¹ÍÅÉÐ ¡”¹‘½Õµ•¹Ñ}™É•ÅÕ•¹åñðÄ¤½µ…á\¤¨¸ÌÌíÑà¹‰•¥¹A…Ñ  ¤íÑà¹µ½Ù•Q¼¡Á„¹à±Á„¹ä¤íÑà¹±¥¹•Q¼¡Áˆ¹à±Áˆ¹ä¤íÑà¹ÍÑÉ½­•MÑå±”õ¥Í½ÕÌü‰É‰„ ÄÄÄ°ÈÌÄ°ÈÐÄ°¸àØ¤ˆéÉ‰„ àØ°ÄÜÜ°ÈÀÀ°‘í¥¹Ñ•¹Í¥Ñåô¥€íÑà¹±¥¹•]¥‘Ñ õ¥Í½ÕÌüÄ¸ÄÔé5…Ñ ¹µ…à ¸ÌÔ±5…Ñ ¹ÍÅÉÐ ¡”¹‘½Õµ•¹Ñ}™É•ÅÕ•¹åñðÄ¤½µ…á\¤¨Ä¸Ä¤íÑà¹ÍÑÉ½­” ¤íõ™½È¡½¹ÍÐ¸½˜ÍÑ…Ñ”¹Ù¥Í¥‰±•9½‘•Ì¥í½¹ÍÐÀõÍÑ…Ñ”¹Á½Í¥Ñ¥½¹Ím¸¹¥‘átí¥˜ …À¥½¹Ñ¥¹Õ”í½¹ÍÐÈõ¹½‘•I…‘¥ÕÌ¡¸¤±¥ÍM•°õ¸¹¥ôôõÍ•±•Ñ•±¥Í!½Ù•Èõ¸¹¥ôôõÍÑ…Ñ”¹¡½Ù•É•±¥Í9•¥¡‰½Èõ¹•¥¡‰½É%‘Ì¹¡…Ì¡¸¹¥¤í¥˜¡¥ÍM•±ññ¥Í!½Ù•È¥íÑà¹‰•¥¹A…Ñ  ¤íÑà¹…ÉŒ¡À¹à±À¹ä±È¬à°À±5…Ñ ¹A$¨È¤íÑà¹™¥±±MÑå±”ô‰É‰„ ÄÀÐ°ÈÄÜ°ÈÌÄ°¸ÄÈ¤ˆíÑà¹™¥±° ¤íÑà¹‰•¥¹A…Ñ  ¤íÑà¹…ÉŒ¡À¹à±À¹ä±È¬Ð°À±5…Ñ ¹A$¨È¤íÑà¹ÍÑÉ½­•MÑå±”ô‰É‰„ ÄÀÐ°ÈÄÜ°ÈÌÄ°¸ÐÈ¤ˆíÑà¹±¥¹•]¥‘Ñ ôÄíÑà¹ÍÑÉ½­” ¤íõÑà¹‰•¥¹A…Ñ  ¤íÑà¹…ÉŒ¡À¹à±À¹ä±È¬¡¥ÍM•°üÄèÀ¤°À±5…Ñ ¹A$¨È¤íÑà¹™¥±±MÑå±”õ¥ÍM•°üˆ˜É™•™˜ˆé¥Í9•¥¡‰½ÈüˆŒàÉ‘”Üˆè¡¸¹Í½ÕÉ•}½Ù•É…•}½Õ¹ÐøÄüˆŒÕ™ŒÝÔˆèˆŒÜá„å”Ìˆ¤íÑà¹Í¡…‘½Ý½±½Èõ¥ÍM•°üˆŒÙ‘”Õ•˜ˆè‰É‰„ àÈ°ÄäØ°ÈÄÜ°¸ÔÔ¤ˆíÑà¹Í¡…‘½Ý	±ÕÈõ¥ÍM•°üÄàèÐíÑà¹™¥±° ¤íÑà¹Í¡…‘½Ý	±ÕÈôÀí½¹ÍÐ±…‰•±Í=¸ô ‰±…‰•±Q½±”ˆ¤¹¡•­•í¥˜¡±…‰•±Í=¸˜˜¡¥ÍM•±ññ¥Í!½Ù•Éññ¥Í9•¥¡‰½Éñð¡¸¹‘½Õµ•¹Ñ}™É•ÅÕ•¹äøõ5…Ñ ¹µ…à ÄÈ±µ…á\¨¸ÄÈ¤˜™Í…±”ø¸à¤¤¥íÑà¹™½¹Ðõ€‘í¥ÍM•°üˆØÀÀ€ˆèˆ‰ô‘í5…Ñ ¹µ…à à°ÄÀ½5…Ñ ¹ÍÅÉÐ¡5…Ñ ¹µ…à ¸ä±Í…±”¤¤¥õÁàQ…¡½µ„±É¥…±€íÑà¹Ñ•áÑ±¥¸ô‰•¹Ñ•ÈˆíÑà¹Ñ•áÑ	…Í•±¥¹”ô‰Ñ½ÀˆíÑà¹™¥±±MÑå±”õ¥ÍM•°üˆ”á™‘™˜ˆé¥Í!½Ù•ÈüˆÕ˜Ý™ˆˆè‰É‰„ ÄÜà°ÈÀÔ°ÈÈÀ°¸ÜØ¤ˆíÑà¹™¥±±Q•áÐ ¡¸¹±…‰•±ñðˆˆ¤¹Í±¥” À°ÌØ¤±À¹à±À¹ä­È¬Ô¤íõõÑà¹É•ÍÑ½É” ¤íô)™Õ¹Ñ¥½¸…¹Ù…Í½½É‘Ì¡•Ø¥í½¹ÍÐÈô ‰É…Á¡…¹Ù…Ìˆ¤¹•Ñ	½Õ¹‘¥¹±¥•¹ÑI•Ð ¤íÉ•ÑÕÉ¹íàé•Ø¹±¥•¹Ñ`µÈ¹±•™Ð±äé•Ø¹±¥•¹ÑdµÈ¹Ñ½Áôíô)™Õ¹Ñ¥½¸¹•…É•ÍÑ9½‘”¡à±ä¥í½¹ÍÐÍ…±”õÍÑ…Ñ”¹…µ•É„¹Í…±”±Ýàô¡àµÍÑ…Ñ”¹…¹Ù…Í]¥‘Ñ ¼ÈµÍÑ…Ñ”¹…µ•É„¹à¤½Í…±”±Ýäô¡äµÍÑ…Ñ”¹…¹Ù…Í!•¥¡Ð¼ÈµÍÑ…Ñ”¹…µ•É„¹ä¤½Í…±”í±•Ð‰•ÍÐõ¹Õ±°±‘¥ÍÐõ%¹™¥¹¥Ñäí™½È¡½¹ÍÐ¸½˜ÍÑ…Ñ”¹Ù¥Í¥‰±•9½‘•Ì¥í½¹ÍÐÀõÍÑ…Ñ”¹Á½Í¥Ñ¥½¹Ím¸¹¥‘átí¥˜ …À¥½¹Ñ¥¹Õ”í½¹ÍÐõ5…Ñ ¹¡åÁ½Ð¡À¹àµÝà±À¹äµÝä¤í¥˜¡ñ‘¥ÍÐ˜™ñ5…Ñ ¹µ…à ÄÌ½Í…±”±¹½‘•I…‘¥ÕÌ¡¸¤¬Ü¤¥í‘¥ÍÐõí‰•ÍÐõ¸íõõÉ•ÑÕÉ¸‰•ÍÐíô)™Õ¹Ñ¥½¸‰¥¹‘…¹Ù…Ì ¥í½¹ÍÐ…¹Ù…Ìô ‰É…Á¡…¹Ù…Ìˆ¤í…¹Ù…Ì¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰Á½¥¹Ñ•É‘½Ý¸ˆ±”ôùí½¹ÍÐÀõ…¹Ù…Í½½É‘Ì¡”¤±¸õ¹•…É•ÍÑ9½‘”¡À¹à±À¹ä¤í…¹Ù…Ì¹Í•ÑA½¥¹Ñ•É…ÁÑÕÉ”¡”¹Á½¥¹Ñ•É%¤í¥˜¡¸¥íÍÑ…Ñ”¹‘É…¥¹œõ¸¹¥‘àíÍ•±•Ñ9½‘”¡¸¹¥¤íõ•±Í”ÍÑ…Ñ”¹Á…¹¹¥¹œõÑÉÕ”íÍÑ…Ñ”¹Á½¥¹Ñ•ÈõÀí…¹Ù…Ì¹±…ÍÍ1¥ÍÐ¹…‘ ‰‘É…¥¹œˆ¤íô¤í…¹Ù…Ì¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰Á½¥¹Ñ•Éµ½Ù”ˆ±”ôùí½¹ÍÐÀõ…¹Ù…Í½½É‘Ì¡”¤í¥˜¡ÍÑ…Ñ”¹‘É…¥¹œ„ôõ¹Õ±°¥í½¹ÍÐÁ½ÌõÍÑ…Ñ”¹Á½Í¥Ñ¥½¹ÍmÍÑ…Ñ”¹‘É…¥¹t±‘àô¡À¹àµÍÑ…Ñ”¹Á½¥¹Ñ•È¹à¤½ÍÑ…Ñ”¹…µ•É„¹Í…±”±‘äô¡À¹äµÍÑ…Ñ”¹Á½¥¹Ñ•È¹ä¤½ÍÑ…Ñ”¹…µ•É„¹Í…±”íÁ½Ì¹à¬õ‘àíÁ½Ì¹ä¬õ‘äíÁ½Ì¹ÙàõÁ½Ì¹ÙäôÀíÍÑ…Ñ”¹Á½¥¹Ñ•ÈõÀí‘É…ÝÉ…Á  ¤íõ•±Í”¥˜¡ÍÑ…Ñ”¹Á…¹¹¥¹œ¥íÍÑ…Ñ”¹…µ•É„¹à¬õÀ¹àµÍÑ…Ñ”¹Á½¥¹Ñ•È¹àíÍÑ…Ñ”¹…µ•É„¹ä¬õÀ¹äµÍÑ…Ñ”¹Á½¥¹Ñ•È¹äíÍÑ…Ñ”¹Á½¥¹Ñ•ÈõÀí‘É…ÝÉ…Á  ¤íõ•±Í•í½¹ÍÐ¸õ¹•…É•ÍÑ9½‘”¡À¹à±À¹ä¤±¥õ¸ü¹¥‘ññ¹Õ±°í¥˜¡¥„ôõÍÑ…Ñ”¹¡½Ù•É•¥íÍÑ…Ñ”¹¡½Ù•É•õ¥í…¹Ù…Ì¹ÍÑå±”¹ÕÉÍ½Èõ¸ü‰Á½¥¹Ñ•Èˆè‰É…ˆˆí‘É…ÝÉ…Á  ¤íõõô¤í½¹ÍÐ•¹ô ¤ôùíÍÑ…Ñ”¹‘É…¥¹œõ¹Õ±°íÍÑ…Ñ”¹Á…¹¹¥¹œõ™…±Í”í…¹Ù…Ì¹±…ÍÍ1¥ÍÐ¹É•µ½Ù” ‰‘É…¥¹œˆ¤íôí…¹Ù…Ì¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰Á½¥¹Ñ•ÉÕÀˆ±•¹¤í…¹Ù…Ì¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰Á½¥¹Ñ•É…¹•°ˆ±•¹¤í…¹Ù…Ì¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰Á½¥¹Ñ•É±•…Ù”ˆ° ¤ôùí¥˜ …ÍÑ…Ñ”¹Á…¹¹¥¹œ˜˜…ÍÑ…Ñ”¹‘É…¥¹œ¥íÍÑ…Ñ”¹¡½Ù•É•õ¹Õ±°í‘É…ÝÉ…Á  ¤íõô¤í…¹Ù…Ì¹…‘‘Ù•¹Ñ1¥ÍÑ•¹•È ‰Ý¡••°ˆ±”ôùí”¹ÁÉ•Ù•¹Ñ•™…Õ±Ð ¤í½¹ÍÐÀõ…¹Ù…Í½½É‘Ì¡”¤±½±õÍÑ…Ñ”¹…µ•É„¹Í…±”±¹•áÐõ±…µÀ¡½±¨¡”¹‘•±Ñ…dðÀüÄ¸ÄÈè¸àä¤°¸ÐÔ°Ì¸È¤±Ýàô¡À¹àµÍÑ…Ñ”¹…¹Ù…Í]¥‘Ñ ¼ÈµÍÑ…Ñ”¹…µ•É„¹à¤½½±±Ýäô¡À¹äµÍÑ…Ñ”¹…¹Ù…Í!•¥¡Ð¼ÈµÍÑ…Ñ”¹…µ•É„¹ä¤½½±íÍÑ…Ñ”¹…µ•É„¹Í…±”õ¹•áÐíÍÑ…Ñ”¹…µ•É„¹àõÀ¹àµÍÑ…Ñ”¹…¹Ù…Í]¥‘Ñ ¼ÈµÝà©¹•áÐíÍÑ…Ñ”¹…µ•É„¹äõÀ¹äµÍÑ…Ñ”¹…¹Ù…Í!•¥¡Ð¼ÈµÝä©¹•áÐí‘É…ÝÉ…Á  ¤íô±íÁ…ÍÍ¥Ù”é™…±Í•ô¤íô)™Õ¹Ñ¥½¸™½ÕÍ9½‘”¡¸¥í¥˜ …¸¥É•ÑÕÉ¸íÍ•±•Ñ9½‘”¡¸¹¥¤í½¹ÍÐÀõÍÑ…Ñ”¹Á½Í¥Ñ¥½¹Ím¸¹¥‘átí¥˜ …À¥É•ÑÕÉ¸íÍÑ…Ñ”¹…µ•É„¹Í…±”õ5…Ñ ¹µ…à¡ÍÑ…Ñ”¹…µ•É„¹Í…±”°Ä¸ÄÔ¤íÍÑ…Ñ”¹…µ•É„¹àôµÀ¹à©ÍÑ…Ñ”¹…µ•É„¹Í…±”íÍÑ…Ñ”¹…µ•É„¹äôµÀ¹ä©ÍÑ…Ñ”¹…µ•É„¹Í…±”í‘É…ÝÉ…Á  ¤íô)™Õ¹Ñ¥½¸ÍÝ¥Ñ¡Y¥•Ü¡¹…µ”¥íÍÑ…Ñ”¹ÕÉÉ•¹ÑY¥•Üõ¹…µ”í‘½Õµ•¹Ð¹ÅÕ•ÉåM•±•Ñ½É±° ˆ¹Ù¥•Üˆ¤¹™½É… ¡ØôùØ¹±…ÍÍ1¥ÍÐ¹Ñ½±” ‰…Ñ¥Ù”ˆ±Ø¹¥ôôõÙ¥•Ü´‘í¹…µ•õ€¤¤í‘½Õµ•¹Ð¹ÅÕ•ÉåM•±•Ñ½É±° ˆ¹¹…ØµÑ…ˆˆ¤¹™½É… ¡ˆôùˆ¹±…ÍÍ1¥ÍÐ¹Ñ½±” ‰…Ñ¥Ù”ˆ±ˆ¹‘…Ñ…Í•Ð¹Ù¥•Üôôõ¹…µ”¤¤í‘½Õµ•¹Ð¹ÅÕ•ÉåM•±•Ñ½É±° ˆ¹ÑÉ•”µ¥Ñ•µm‘…Ñ„µÙ¥•Ýtˆ¤¹™½É… ¡ˆôùˆ¹±…ÍÍ1¥ÍÐ¹Ñ½±” ‰Í•±•Ñ•ˆ±ˆ¹‘…Ñ…Í•Ð¹Ù¥•Üôôõ¹…µ”¤¤ì ‰ÕÉÉ•¹Ñ	É•…‘ÉÕµˆˆ¤¹Ñ•áÑ½¹Ñ•¹Ðô¡íÉ…Á è‹ffbÓffPƒb¿bŸfbÐƒb³fbŸfn0ˆ±¡¥ÍÑ½Éäè‹bŸbßfbÌƒb«bŸbÇn3b»n0ˆ±Í½ÕÉ•Ìè‹fûf#bÓbÐƒffbŸb£bäˆ±•Ù¥‘•¹”è‹bŸbÇbËn3bŸb£n0ƒbÓf#bŸfb¼ˆ±µ½‘•±Ìè‹bŸb«b×bŸfƒfb¿fŠ3fbŸn0ƒff#bÐƒfb×ff#bçn0‰ô¥m¹…µ•uñð‹fbÛbŸn0ƒfûjcf#fbÐˆì ‰É¥¡Ñ%¹ÍÁ•Ñ½Èˆ¤¹ÍÑå±”¹‘¥ÍÁ±…äõ¹…µ”ôôô‰É…Á ˆü‰™±•àˆè‰¹½¹”ˆí‘½Õµ•¹Ð¹ÅÕ•ÉåM•±•Ñ½È ˆ¹Ý½É­ÍÁ…”ˆ¤¹±…ÍÍ1¥ÍÐ¹Ñ½±” ‰¥ÌµÝ¥‘”ˆ±¹…µ”„ôô‰É…Á ˆ¤í¥˜¡¹…µ”ôôô‰É…Á ˆ¥É•ÅÕ•ÍÑ¹¥µ…Ñ¥½¹É…µ”  ¤ôùíÍ•ÑÕÁ…¹Ù…Ì ¤í‘É…ÝÉ…Á  ¤íô¤í¥˜¡¹…µ”ôôô‰µ½‘•±Ìˆ¥É•¹‘•É5½‘•±Ì ¤íô)™Õ¹Ñ¥½¸Í…Ù•½Ý¹±½…¡¹…µ”±½¹Ñ•¹Ð±ÑåÁ”ô‰…ÁÁ±¥…Ñ¥½¸½©Í½¸í¡…ÉÍ•ÐõÕÑ˜´àˆ¥í½¹ÍÐ‰±½ˆõ¹•Ü	±½ˆ¡m½¹Ñ•¹Ñt±íÑåÁ•ô¤±ÕÉ°õUI0¹É•…Ñ•=‰©•ÑUI0¡‰±½ˆ¤±„õ‘½Õµ•¹Ð¹É•…Ñ•±•µ•¹Ð ‰„ˆ¤í„¹¡É•˜õÕÉ°í„¹‘½Ý¹±½…õ¹…µ”í„¹±¥¬ ¤íÍ•ÑQ¥µ•½ÕÐ  ¤ôùUI0¹É•Ù½­•=‰©•ÑUI0¡ÕÉ°¤°ÄÈÀÀ¤íô)™Õ¹Ñ¥½¸•áÁ½ÉÑÉ…Á  ¥í½¹ÍÐ¥‘Ìõ¹•ÜM•Ð¡ÍÑ…Ñ”¹Ù¥Í¥‰±•9½‘•Ì¹µ…À¡¸ôù¸¹¥¤¤±½‰¨õí•¹•É…Ñ•‘}…Ðé¹•Ü…Ñ” ¤¹Ñ½%M=MÑÉ¥¹œ ¤±Í½ÕÉ•}Í¹…ÁÍ¡½ÐéÍÑ…Ñ”¹‘…Ñ„¹¹•ÑÝ½É¬¹•¹•É…Ñ•‘Ð±™¥±Ñ•ÉÌéíÍ•…É è ‰É…Á¡M•…É ˆ¤¹Ù…±Õ”±µ¥¹}•‘•}™É•ÅÕ•¹äé9Õµ‰•È  ‰•‘•Q¡É•Í¡½±ˆ¤¹Ù…±Õ”¥ô±¹½‘•ÌéÍÑ…Ñ”¹Ù¥Í¥‰±•9½‘•Ì±•‘•ÌéÍÑ…Ñ”¹Ù¥Í¥‰±•‘•Ì¹™¥±Ñ•È¡”ôù¥‘Ì¹¡…Ì¡”¹Í½ÕÉ”¤˜™¥‘Ì¹¡…Ì¡”¹Ñ…É•Ð¤¤±Í•µ…¹Ñ¥ÌéÍÑ…Ñ”¹‘…Ñ„¹¹•ÑÝ½É¬¹•‘•M•µ…¹Ñ¥ÍôíÍ…Ù•½Ý¹±½… ‰-µ­¹½Ý±•‘”µÉ…Á ¹©Í½¸ˆ±)M=8¹ÍÑÉ¥¹¥™ä¡½‰¨±¹Õ±°°È¤¤íÑ½…ÍÐ ‹b»bÇf#b³n0ƒbÓb£j§fƒb‹fbŸb¿ffPƒb¿bŸfff#b¼ƒbÓb¼¸ˆ¤íô)Ý¥¹‘½Ü¹-}aA=IQ}9YLõ™Õ¹Ñ¥½¸ ¥ì(½¹ÍÐ¥‘Ìõ¹•ÜM•Ð¡ÍÑ…Ñ”¹Ù¥Í¥‰±•9½‘•Ì¹µ…À¡¸ôù¸¹¥¤¤ì(½¹ÍÐ¹½‘•ÌõÍÑ…Ñ”¹Ù¥Í¥‰±•9½‘•Ì¹µ…À¡¸ôùí½¹ÍÐí¥‘à°¸¸¹É•½É‘ôõ¸í½¹ÍÐÀõÍÑ…Ñ”¹Á½Í¥Ñ¥½¹Ím¥‘áuññíôíÉ•ÑÕÉ¸ì¸¸¹É•½É±Á½Í¥Ñ¥½¸éíàé9Õµ‰•È¹¥Í¥¹¥Ñ”¡À¹à¤ýÀ¹àé¹Õ±°±äé9Õµ‰•È¹¥Í¥¹¥Ñ”¡À¹ä¤ýÀ¹äé¹Õ±±õôíô¤ì(½¹ÍÐ•‘•ÌõÍÑ…Ñ”¹Ù¥Í¥‰±•‘•Ì¹™¥±Ñ•È¡”ôù¥‘Ì¹¡…Ì¡”¹Í½ÕÉ”¤˜™¥‘Ì¹¡…Ì¡”¹Ñ…É•Ð¤¤¹µ…À¡”ôø¡íÍ½ÕÉ”é”¹Í½ÕÉ”±Ñ…É•Ðé”¹Ñ…É•Ð±‘½Õµ•¹Ñ}™É•ÅÕ•¹äé”¹‘½Õµ•¹Ñ}™É•ÅÕ•¹äüý¹Õ±±ô¤¤ì(½¹ÍÐÁ…å±½…õíÍ¡•µ„è‰­”µ…¹Ù…Ìˆ±Í¡•µ…}Ù•ÉÍ¥½¸èÄ±•áÁ½ÉÑ•‘}…Ðé¹•Ü…Ñ” ¤¹Ñ½%M=MÑÉ¥¹œ ¤±Í½ÕÉ•}Í¹…ÁÍ¡½ÐéÍÑ…Ñ”¹‘…Ñ„¹¹•ÑÝ½É¬¹•¹•É…Ñ•‘Ñññ¹Õ±°°(€Ù¥•ÝÁ½ÉÐéíÝ¥‘Ñ éÍÑ…Ñ”¹…¹Ù…Í]¥‘Ñ ±¡•¥¡ÐéÍÑ…Ñ”¹…¹Ù…Í!•¥¡Ð±…µ•É„éì¸¸¹ÍÑ…Ñ”¹…µ•É…õô°(€™¥±Ñ•ÉÌéíÍ•…É è ‰É…Á¡M•…É ˆ¤¹Ù…±Õ”±Ñ½Á}¬é9Õµ‰•È  ‰É…Á¡Q½Á,ˆ¤¹Ù…±Õ”¤±µ¥¹}•‘•}™É•ÅÕ•¹äé9Õµ‰•È  ‰•‘•Q¡É•Í¡½±ˆ¤¹Ù…±Õ”¤±ÍÑ…ÉÑ}å•…Èè ‰É…Á¡MÑ…ÉÑe•…Èˆ¤¹Ù…±Õ”±•¹‘}å•…Èè ‰É…Á¡¹‘e•…Èˆ¤¹Ù…±Õ”±Í¡½Ý}±…‰•±Ìè ‰±…‰•±Q½±”ˆ¤¹¡•­•±Í¡½Ý}¥Í½±…Ñ•è ‰Í¡½Ý%Í½±…Ñ•ˆ¤¹¡•­•‘ô°(€¹½‘•Ì±•‘•Ì±Í•µ…¹Ñ¥ÌéÍÑ…Ñ”¹‘…Ñ„¹¹•ÑÝ½É¬¹•‘•M•µ…¹Ñ¥Íññ¹Õ±±ôì(Í…Ù•½Ý¹±½… ‰-µ…¹Ù…Ì¹©Í½¸ˆ±)M=8¹ÍÑÉ¥¹¥™ä¡Á…å±½…±¹Õ±°°È¤¤ì(Ñ½…ÍÐ ‹b»bÇf#b³n0…¹Ù…Ì)M=8ƒb‹fbŸb¿fƒbÓb¼¸ˆ¤ì)ôì)™Õ¹Ñ¥½¸•áÁ½ÉÑ!¥ÍÑ½Éä ¥í½¹ÍÐÉ½ÝÌõ™¥±Ñ•É•‘!¥ÍÑ½Éä ¤±½±Ìõl‰¹…µ”ˆ°‰…Ñ•½Éäˆ°‰™É½´ˆ°‰Ñ¼ˆ°‰É•¥½¸ˆ°‰‘…Ñ•	…Í¥Ìˆ°‰µ•…ÍÕÉ”‰t±ÄõØôù€ˆ‘íMÑÉ¥¹œ¡Øüüˆˆ¤¹É•Á±…” ¼ˆ½œ°œˆˆœ¥ô‰€±ÍØõm½±Ì¹©½¥¸ ˆ°ˆ¤°¸¸¹É½ÝÌ¹µ…À¡Èôù½±Ì¹µ…À¡ŒôùÄ¡Émt¤¤¹©½¥¸ ˆ°ˆ¤¥t¹©½¥¸ ‰qÉq¸ˆ¤íÍ…Ù•½Ý¹±½… ‰-µ¡¥ÍÑ½É¥…°µÉ•½É‘Ì¹ÍØˆ°‰qÕ™•™˜ˆ­ÍØ°‰Ñ•áÐ½ÍØí¡…ÉÍ•ÐõÕÑ˜´àˆ¤íÑ½…ÍÐ ‹b»bÇf#b³n0ƒbÇj§f#bÇb¿fbŸn0ƒb«bŸbÇn3b»n0ƒb‹fbŸb¿fƒbÓb¼¸ˆ¤íô)™Õ¹Ñ¥½¸±½‰…±M•…É ¡Ä¥í½¹ÍÐÌô¡Åñðˆˆ¤¹ÑÉ¥´ ¤¹Ñ½1½Ý•É…Í” ¤í¥˜ …Ì¥É•ÑÕÉ¸í½¹ÍÐ¹½‘”õÍÑ…Ñ”¹¹½‘•Ì¹™¥¹¡¸ôø¡¸¹±…‰•±ñðˆˆ¤¹Ñ½1½Ý•É…Í” ¤¹¥¹±Õ‘•Ì¡Ì¤¤í¥˜¡¹½‘”¥íÍÝ¥Ñ¡Y¥•Ü ‰É…Á ˆ¤ì ‰É…Á¡M•…É ˆ¤¹Ù…±Õ”õÄíÉ…Á¡¥±Ñ•È ¤í™½ÕÍ9½‘”¡¹½‘”¤íÉ•ÑÕÉ¸íõ½¹ÍÐÉ•ŒõÍÑ…Ñ”¹‘…Ñ„¹¡¥ÍÑ½Éä¹É•½É‘Ì¹™¥¹¡Èôø¡È¹¹…µ•ñðˆˆ¤¹Ñ½1½Ý•É…Í” ¤¹¥¹±Õ‘•Ì¡Ì¥ññl¸¸¸¡È¹Ñ…Íññmt¥t¹Í½µ”¡ÐôùÐ¹Ñ½1½Ý•É…Í” ¤¹¥¹±Õ‘•Ì¡Ì¤¤¤í¥˜¡É•Œ¥íÍÝ¥Ñ¡Y¥•Ü ‰¡¥ÍÑ½Éäˆ¤ì ‰¡¥ÍÑ½Éå…Ñ•½Éäˆ¤¹Ù…±Õ”ô‰…±°ˆì ‰¡¥ÍÑ½Éå•Ñ…¥°ˆ¤¹‘…Ñ…Í•Ð¹…Ñ¥Ù”õÉ•Œ¹¥íÉ•¹‘•É!¥ÍÑ½Éå•Ñ…¥°¡É•Œ¤íÑ½…ÍÐ ‹bÇj§f#bÇb¼ƒb«bŸbÇn3b»n0ƒfbßbŸb£fƒb³bÏb«Š3f#b³f ƒfûn3b¿bœƒbÓb¼¸ˆ¤íÉ•ÑÕÉ¸íõÑ½…ÍÐ ‹ff#bÇb¿n0ƒb¿bÄƒb¿bŸb¿fŠ3fìb¶ËZ¶ë4Ø§ÛŒ ÙØ¹Ù„ÛŒ Ù¾ÛŒØ¯Ø§ Ù†Ø´Ø¯Ø› Ù…Ø­Ø¯ÙˆØ¯Ù‡Ù” Ø¬Ø³Øªâ€ŒÙˆØ¬Ùˆ Ø¨Ù‡ Ù¾ÛŒÚ©Ø±Ù‡Ù” ÙˆØ§Ø±Ø¯Ø´Ø¯Ù‡ Ù…Ø­Ø¯ÙˆØ¯ Ø§Ø³Øª.");}
async function cloudFetch(path,options={}){const base=(state.cloud.base||"").trim().replace(/\/+$/,"");if(!base.startsWith("https://"))throw new Error("Ù†Ø´Ø§Ù†ÛŒ Ø³Ø±ÙˆÛŒØ³ Ø¨Ø§ÛŒØ¯ HTTPS Ø¨Ø§Ø´Ø¯.");const headers={...(options.headers||{})};if(state.cloud.token)headers.Authorization="Bearer "+state.cloud.token;const response=await fetch(base+path,{...options,headers});const text=await response.text();let payload;try{payload=JSON.parse(text);}catch{payload=text;}if(!response.ok)throw new Error(`HTTP ${response.status}: ${typeof payload==="string"?payload:JSON.stringify(payload)}`);return payload;}
function openCloudModal(){setDemoMode(false);$("apiBase").value=state.cloud.base;$("apiToken").value=state.cloud.token;$("cloudResult").textContent="ÙˆØ¶Ø¹ÛŒØª Ø§ØªØµØ§Ù„ Ø¨Ø±Ø±Ø³ÛŒ Ù†Ø´Ø¯Ù‡ Ø§Ø³Øª.";$("cloudModal").hidden=false;}
async function testCloud(){$("cloudResult").textContent="Ø¯Ø± Ø­Ø§Ù„ Ø¢Ø²Ù…Ø§ÛŒØ´ Ø§Ø±ØªØ¨Ø§Ø· Ø¨Ø§ Ø¯Ø±Ú¯Ø§Ù‡â€¦";try{const base=$("apiBase").value.trim().replace(/\/+$/,"");if(!base.startsWith("https://"))throw new Error("Ù†Ø´Ø§Ù†ÛŒ Ø³Ø±ÙˆÛŒØ³ Ø¨Ø§ÛŒØ¯ HTTPS Ø¨Ø§Ø´Ø¯.");const r=await fetch(base+"/api/health",{cache:"no-store"}),payload=await r.json();if(!r.ok||!payload.ok)throw new Error(`HTTP ${r.status}`);$("cloudResult").textContent="Ø§ØªØµØ§Ù„ HTTPS Ø¨Ø±Ù‚Ø±Ø§Ø± Ø§Ø³Øª. Ø³Ø±ÙˆÛŒØ³: "+(payload.service||"GKE");$("connectionState").innerHTML="<i></i> Ø¯Ø±Ú¯Ø§Ù‡ Ø¯Ø± Ø¯Ø³ØªØ±Ø³";}catch(e){$("cloudResult").textContent="Ø§ØªØµØ§Ù„ Ø¨Ø±Ù‚Ø±Ø§Ø± Ù†Ø´Ø¯: "+e.message;$("connectionState").innerHTML="<i style='background:#e2a35a'></i> Ø¯Ø±Ú¯Ø§Ù‡ Ø¨Ø±Ø±Ø³ÛŒâ€ŒÙ†Ø´Ø¯Ù‡";}}
function saveCloud(){state.cloud.base=$("apiBase").value.trim().replace(/\/+$/,"");state.cloud.token=$("apiToken").value;if(window.GKE_NATIVE&&typeof window.GKE_NATIVE.saveCloudCredentials==="function"){const ok=window.GKE_NATIVE.saveCloudCredentials(state.cloud.base,state.cloud.token);$("cloudResult").textContent=ok?"ØªÙ†Ø¸ÛŒÙ…Ø§Øª Ø§ØªØµØ§Ù„ Ø¨Ø§ DPAPI/Android Keystore Ø°Ø®ÛŒØ±Ù‡ Ø´Ø¯.":"ØªÙ†Ø¸ÛŒÙ…Ø§Øª ÙÙ‚Ø· ØªØ§ Ù¾Ø§ÛŒØ§Ù† Ù†Ø´Ø³Øª Ù†Ú¯Ù‡Ø¯Ø§Ø±ÛŒ Ù…ÛŒâ€ŒØ´ÙˆÙ†Ø¯.";}else{$("cloudResult").textContent="ØªÙ†Ø¸ÛŒÙ…Ø§Øª ÙÙ‚Ø· Ø¯Ø± Ø­Ø§ÙØ¸Ù‡Ù” Ø§ÛŒÙ† Ù†Ø´Ø³Øª Ù†Ú¯Ù‡Ø¯Ø§Ø±ÛŒ Ù…ÛŒâ€ŒØ´ÙˆÙ†Ø¯.";}testCloud();toast("ØªÙ†Ø¸ÛŒÙ…Ø§Øª Ø§ØªØµØ§Ù„ Ø«Ø¨Øª Ø´Ø¯.");}async function registerGkeAccount(){const button=$("registerGkeAccount"),base=$("apiBase").value.trim().replace(/\/+$/,"");if(!base.startsWith("https://")){$("cloudResult").textContent="Ù†Ø´Ø§Ù†ÛŒ Ø³Ø±ÙˆÛŒØ³ Ø¨Ø§ÛŒØ¯ HTTPS Ø¨Ø§Ø´Ø¯.";return;}button.disabled=true;button.textContent="Ø¯Ø± Ø­Ø§Ù„ Ø³Ø§Ø®Øª Ø­Ø³Ø§Ø¨â€¦";try{const response=await fetch(base+"/api/register",{method:"POST",headers:{"Content-Type":"application/json"},body:"{}"});const payload=await response.json();if(!response.ok)throw new Error(payload.message||payload.error||("HTTP "+response.status));if(!payload.api_token)throw new Error("Ú©Ù„ÛŒØ¯ Ø§Ø² Ø³Ø±ÙˆÛŒØ³ Ø¯Ø±ÛŒØ§ÙØª Ù†Ø´Ø¯.");state.cloud.base=base;state.cloud.token=payload.api_token;$("apiToken").value=payload.api_token;$("issuedGkeToken").value=payload.api_token;$("issuedGkeTokenPanel").hidden=false;$("cloudResult").textContent="Ø­Ø³Ø§Ø¨ Ø³Ø§Ø®ØªÙ‡ Ø´Ø¯. Ø³Ù‡Ù…ÛŒÙ‡Ù” Ù¾Ø§ÛŒÙ‡: "+prettyNum(payload.monthly_job_limit)+" Ú©Ø§Ø± Ø¯Ø± Ù…Ø§Ù‡. Ú©Ù„ÛŒØ¯ ÙÙ‚Ø· ÛŒÚ©â€ŒØ¨Ø§Ø± Ù†Ù…Ø§ÛŒØ´ Ø¯Ø§Ø¯Ù‡ Ù…ÛŒâ€ŒØ´ÙˆØ¯Ø› Ø¢Ù† Ø±Ø§ Ú©Ù¾ÛŒ Ú©Ù†ÛŒØ¯ Ùˆ Ø³Ù¾Ø³ Â«Ø°Ø®ÛŒØ±Ù‡Ù” Ø§ØªØµØ§Ù„Â» Ø±Ø§ Ø¨Ø²Ù†ÛŒØ¯.";}catch(e){$("cloudResult").textContent="Ø³Ø§Ø®Øª Ø­Ø³Ø§Ø¨ Ù†Ø§Ù…ÙˆÙÙ‚ Ø¨ÙˆØ¯: "+e.message;}finally{button.disabled=false;button.textContent="Ø§ÛŒØ¬Ø§Ø¯ Ø­Ø³Ø§Ø¨ Ùˆ Ø¯Ø±ÛŒØ§ÙØª Ú©Ù„ÛŒØ¯";}}
async function checkGkeQuota(){try{state.cloud.base=$("apiBase").value.trim().replace(/\/+$/,"");state.cloud.token=$("apiToken").value;if(!state.cloud.token)throw new Error("Ø§Ø¨ØªØ¯Ø§ Ú©Ù„ÛŒØ¯ Ø´Ø®ØµÛŒ Ø±Ø§ ÙˆØ§Ø±Ø¯ ÛŒØ§ Ø§ÛŒØ¬Ø§Ø¯ Ú©Ù†ÛŒØ¯.");const a=await cloudFetch("/api/account");$("cloudResult").textContent="Ø­Ø³Ø§Ø¨: "+a.account_id+" Â· Ø¯ÙˆØ±Ù‡: "+a.period+" Â· Ù…ØµØ±Ù: "+prettyNum(a.jobs_used)+" Ø§Ø² "+prettyNum(a.monthly_job_limit)+" Â· Ø¨Ø§Ù‚ÛŒâ€ŒÙ…Ø§Ù†Ø¯Ù‡: "+prettyNum(a.jobs_remaining)+" Ú©Ø§Ø±.";}catch(e){$("cloudResult").textContent="Ø¯Ø±ÛŒØ§ÙØª Ø³Ù‡Ù…ÛŒÙ‡ Ù†Ø§Ù…ÙˆÙÙ‚ Ø¨ÙˆØ¯: "+e.message;}}
async function rotateGkeToken(){try{state.cloud.base=$("apiBase").value.trim().replace(/\/+$/,"");state.cloud.token=$("apiToken").value;if(!state.cloud.token)throw new Error("Ø¨Ø±Ø§ÛŒ ØªØ¹ÙˆÛŒØ¶ Ú©Ù„ÛŒØ¯ØŒ Ú©Ù„ÛŒØ¯ ÙØ¹Ù„ÛŒ Ù„Ø§Ø²Ù… Ø§Ø³Øª.");if(!window.confirm("Ú©Ù„ÛŒØ¯ ÙØ¹Ù„ÛŒ Ø¨Ù„Ø§ÙØ§ØµÙ„Ù‡ Ø¨Ø§Ø·Ù„ Ùˆ Ú©Ù„ÛŒØ¯ ØªØ§Ø²Ù‡ ØµØ§Ø¯Ø± Ù…ÛŒâ€ŒØ´ÙˆØ¯. Ø§Ø¯Ø§Ù…Ù‡ Ù…ÛŒâ€ŒØ¯Ù‡ÛŒØ¯ØŸ"))return;const result=await cloudFetch("/api/account/rotate",{method:"POST"});state.cloud.token=result.api_token;$("apiToken").value=result.api_token;$("issuedGkeToken").value=result.api_token;$("issuedGkeTokenPanel").hidden=false;$("cloudResult").textContent="Ú©Ù„ÛŒØ¯ Ù‚Ø¨Ù„ÛŒ Ø¨Ø§Ø·Ù„ Ø´Ø¯. Ú©Ù„ÛŒØ¯ Ø¬Ø¯ÛŒØ¯ ÙÙ‚Ø· Ù‡Ù…ÛŒÙ† Ø¨Ø§Ø± Ù†Ù…Ø§ÛŒØ´ Ø¯Ø§Ø¯Ù‡ Ù…ÛŒâ€ŒØ´ÙˆØ¯Ø› Ø¢Ù† Ø±Ø§ Ø°Ø®ÛŒØ±Ù‡ Ú©Ù†ÛŒØ¯.";}catch(e){$("cloudResult").textContent="ØªØ¹ÙˆÛŒØ¶ Ú©Ù„ÛŒØ¯ Ù†Ø§Ù…ÙˆÙÙ‚ Ø¨ÙˆØ¯: "+e.message;}}
async function revokeGkeAccount(){try{state.cloud.base=$("apiBase").value.trim().replace(/\/+$/,"");state.cloud.token=$("apiToken").value;if(!state.cloud.token)throw new Error("Ú©Ù„ÛŒØ¯ Ø­Ø³Ø§Ø¨ ÙˆØ§Ø±Ø¯ Ù†Ø´Ø¯Ù‡ Ø§Ø³Øª.");if(!window.confirm("Ø§ÛŒÙ† Ø­Ø³Ø§Ø¨ Ùˆ Ú©Ù„ÛŒØ¯ Ø¯Ø³ØªØ±Ø³ÛŒ Ø¢Ù† Ø¨Ø±Ø§ÛŒ Ù‡Ù…ÛŒØ´Ù‡ Ø¨Ø§Ø·Ù„ Ù…ÛŒâ€ŒØ´ÙˆØ¯. Ø§ÛŒÙ† Ú©Ø§Ø± Ù‚Ø§Ø¨Ù„ Ø¨Ø§Ø²Ú¯Ø´Øª Ù†ÛŒØ³Øª. Ø§Ø¯Ø§Ù…Ù‡ Ù…ÛŒâ€ŒØ¯Ù‡ÛŒØ¯ØŸ"))return;await cloudFetch("/api/account/revoke",{method:"POST"});state.cloud.token="";$("apiToken").value="";$("issuedGkeToken").value="";$("issuedGkeTokenPanel").hidden=true;$("cloudResult").textContent="Ø­Ø³Ø§Ø¨ Ù„ØºÙˆ Ø´Ø¯ Ùˆ Ú©Ù„ÛŒØ¯ Ø¢Ù† Ø¯ÛŒÚ¯Ø± Ù…Ø¹ØªØ¨Ø± Ù†ÛŒØ³Øª.";}catch(e){$("cloudResult").textContent="Ù„ØºÙˆ Ø­Ø³Ø§Ø¨ Ù†Ø§Ù…ÙˆÙÙ‚ Ø¨ÙˆØ¯: "+e.message;}}
async function copyGkeToken(){const token=$("issuedGkeToken").value;if(!token)return;try{await navigator.clipboard.writeText(token);$("cloudResult").textContent="Ú©Ù„ÛŒØ¯ Ø¯Ø± Ú©Ù„ÛŒÙ¾â€ŒØ¨ÙˆØ±Ø¯ Ú©Ù¾ÛŒ Ø´Ø¯.";}catch{$("issuedGkeToken").focus();$("issuedGkeToken").select();const ok=document.execCommand("copy");$("cloudResult").textContent=ok?"Ú©Ù„ÛŒØ¯ Ú©Ù¾ÛŒ Ø´Ø¯.":"Ú©Ù„ÛŒØ¯ Ø±Ø§ Ø§Ù†ØªØ®Ø§Ø¨ Ùˆ Ø¯Ø³ØªÛŒ Ú©Ù¾ÛŒ Ú©Ù†ÛŒØ¯.";}}
async function analyzeCloud(){if(state.demoMode){toast("Demo mode uses local sample data only. Connect GKE to enable cloud processing.");return;}if(!state.cloud.token){openCloudModal();toast("Ø§Ø¨ØªØ¯Ø§ Ú©Ù„ÛŒØ¯ Ø¯Ø³ØªØ±Ø³ÛŒ Ø±Ø§ Ø¯Ø± ØªÙ†Ø¸ÛŒÙ…Ø§Øª Ø§ØªØµØ§Ù„ ÙˆØ§Ø±Ø¯ Ú©Ù†ÛŒØ¯.");return;}const parseYear=id=>{const value=$(id).value.trim();return value===""?null:Number(value);};const topK=Number($("graphTopK").value||100),start=parseYear("graphStartYear"),end=parseYear("graphEndYear"),minEdge=Number($("edgeThreshold").value||2);if(!Number.isInteger(topK)||topK<1||topK>1000||!Number.isInteger(minEdge)||minEdge<1||(start!==null&&!Number.isInteger(start))||(end!==null&&!Number.isInteger(end))||(start!==null&&end!==null&&start>end)){toast("ØªÙ†Ø¸ÛŒÙ…Ø§Øª Ú¯Ø±Ø§Ù ÛŒØ§ Ø¨Ø§Ø²Ù‡Ù” Ø²Ù…Ø§Ù†ÛŒ Ù…Ø¹ØªØ¨Ø± Ù†ÛŒØ³Øª.");return;}const config={top_k:topK,min_edge_frequency:minEdge,max_edges:topK>=500?50000:Math.min(20000,Math.max(5000,topK*30)),start_year:start,end_year:end};try{setStatus("Ø¯Ø±Ø®ÙˆØ§Ø³Øª ØªØ­Ù„ÛŒÙ„ Ø§Ø¨Ø±ÛŒâ€¦");toast(`Ø¯Ø±Ø®ÙˆØ§Ø³Øª Ø³Ø§Ø®Øª Ú¯Ø±Ø§Ù ${prettyNum(topK)} Ú¯Ø±Ù‡â€ŒØ§ÛŒ Ø§Ø±Ø³Ø§Ù„ Ø´Ø¯.`);const job=await cloudFetch("/api/network",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(config)});if(!job.job_id)throw new Error("Ø´Ù†Ø§Ø³Ù‡Ù” Ú©Ø§Ø± Ø§Ø² Ø³Ø±ÙˆÛŒØ³ Ø¯Ø±ÛŒØ§ÙØª Ù†Ø´Ø¯.");for(let i=0;i<90;i++){await new Promise(r=>setTimeout(r,2000));const p=await cloudFetch("/api/jobs/"+encodeURIComponent(job.job_id));if(p.status==="completed"){setStatus("ØªØ­Ù„ÛŒÙ„ Ø§Ø¨Ø±ÛŒ ØªÚ©Ù…ÛŒÙ„ Ø´Ø¯");toast(`ØªØ­Ù„ÛŒÙ„ Ú©Ø§Ù…Ù„ Ø´Ø¯ Â· ${prettyNum(p.result_summary?.node_count||topK)} Ú¯Ø±Ù‡ Â· ${prettyNum(p.result_summary?.edge_count||0)} Ø±Ø§Ø¨Ø·Ù‡`);await syncCloudGraph();return;}if(p.status==="failed")throw new Error(p.error||"Ù¾Ø±Ø¯Ø§Ø²Ø´ Ù†Ø§Ù…ÙˆÙÙ‚ Ø¨ÙˆØ¯.");setStatus(`Ù¾Ø±Ø¯Ø§Ø²Ø´ Ú¯Ø±Ø§Ù ${prettyNum(topK)} Ú¯Ø±Ù‡â€ŒØ§ÛŒ Â· ${i+1}/90`);}toast("Ø¯Ø±Ø®ÙˆØ§Ø³Øª Ø«Ø¨Øª Ø´Ø¯Ù‡ØŒ Ø§Ù…Ø§ Ù¾Ø±Ø¯Ø§Ø²Ø´ Ø¯Ø± Ù…Ù‡Ù„Øª Ø§ÛŒÙ† Ù†Ø´Ø³Øª Ú©Ø§Ù…Ù„ Ù†Ø´Ø¯.");}catch(e){setStatus("Ø®Ø·Ø§ Ø¯Ø± ØªØ­Ù„ÛŒÙ„ Ø§Ø¨Ø±ÛŒ");toast("Ø®Ø·Ø§: "+e.message,6000);}}
async function syncCloudGraph(){if(state.demoMode){toast("Cloud graph sync is disabled in the local demo.");return;}if(!state.cloud.token){openCloudModal();toast("Ø¨Ø±Ø§ÛŒ Ø¯Ø±ÛŒØ§ÙØª Ú¯Ø±Ø§Ù Ø§Ø¨Ø±ÛŒØŒ Ú©Ù„ÛŒØ¯ Ø¯Ø³ØªØ±Ø³ÛŒ Ø±Ø§ ÙˆØ§Ø±Ø¯ Ú©Ù†ÛŒØ¯.");return;}try{setStatus("Ø¯Ø±ÛŒØ§ÙØª Ú¯Ø±Ø§Ù Ø§Ø¨Ø±ÛŒâ€¦");const remote=await cloudFetch("/api/network/latest");if(!remote.nodes||!remote.edges)throw new Error("Ø³Ø§Ø®ØªØ§Ø± Ø´Ø¨Ú©Ù‡Ù” Ø¨Ø±Ú¯Ø´ØªÛŒ Ù†Ø§Ù…Ø¹ØªØ¨Ø± Ø§Ø³Øª.");state.data.network={...state.data.network,...remote,generatedAt:remote.generated_at_utc||new Date().toISOString()};state.fullNetworkSnapshot={nodes:[...remote.nodes],edges:[...remote.edges],topK:remote.top_k||remote.nodes.length};if(remote.top_k)$("graphTopK").value=String(remote.top_k);if(remote.min_edge_frequency&&Array.from($("edgeThreshold").options).some(o=>Number(o.value)===Number(remote.min_edge_frequency)))$("edgeThreshold").value=String(remote.min_edge_frequency);if(remote.date_filter){$("graphStartYear").value=remote.date_filter.start_year??"";$("graphEndYear").value=remote.date_filter.end_year??"";}state.nodes=remote.nodes.map((n,i)=>({...n,idx:i}));state.edges=remote.edges;state.nodeById=new Map(state.nodes.map(n=>[n.id,n]));state.degreeById=new Map(state.nodes.map(n=>[n.id,0]));state.edges.forEach(e=>{state.degreeById.set(e.source,(state.degreeById.get(e.source)||0)+1);state.degreeById.set(e.target,(state.degreeById.get(e.target)||0)+1);});state.isolatedCount=state.nodes.filter(n=>(state.degreeById.get(n.id)||0)===0).length;state.networkMetrics=computeNetworkMetrics();$("isolatedCount").textContent=prettyNum(state.isolatedCount);state.positions=[];state.selectedId=chooseInitialNode()?.id||null;renderGraphMetrics();renderInspector();$("graphSearch").value="";setupCanvas();graphFilter();setStatus("Ú¯Ø±Ø§Ù Ø§Ø¨Ø±ÛŒ Ø¬Ø§ÛŒÚ¯Ø²ÛŒÙ† Ø´Ø¯");toast("Ú¯Ø±Ø§Ù Ø¢Ø®Ø±ÛŒÙ† ØªØ­Ù„ÛŒÙ„ Ø§Ø¨Ø±ÛŒ Ø¨Ø§Ø±Ú¯Ø°Ø§Ø±ÛŒ Ø´Ø¯.");}catch(e){setStatus("Ø®Ø·Ø§ Ø¯Ø± Ù‡Ù…Ú¯Ø§Ù…â€ŒØ³Ø§Ø²ÛŒ Ú¯Ø±Ø§Ù");toast("Ø¯Ø±ÛŒØ§ÙØª Ú¯Ø±Ø§Ù Ù†Ø§Ù…ÙˆÙÙ‚: "+e.message,6000);}}
function protocolLabel(protocol){return ({openai:"OpenAI-compatible",anthropic:"Anthropic Messages",gemini:"Google Gemini"})[protocol]||protocol;}
function modelId(){return "m-"+Date.now().toString(36)+"-"+Math.random().toString(36).slice(2,7);}
function renderModels(){if(!$("modelList"))return;const list=$("modelList");$("modelCount").textContent=prettyNum(state.models.length);$("savedModelCount").textContent=prettyNum(state.models.length)+" Ù…Ø¯Ù„";if(!state.models.length){list.innerHTML='<div class="inspector-note">Ù‡Ù†ÙˆØ² Ù…Ø¯Ù„ÛŒ Ø§Ø¶Ø§ÙÙ‡ Ù†Ø´Ø¯Ù‡ Ø§Ø³Øª. Ø§Ø² ÙØ±Ù… Ú©Ù†Ø§Ø±ÛŒ Ø§ÙˆÙ„ÛŒÙ† Ø§ØªØµØ§Ù„ Ø±Ø§ Ø¨Ø³Ø§Ø².</div>';}else{list.innerHTML=state.models.map(m=>`<div class="model-card"><div class="model-card-head"><strong>${esc(m.name)}</strong><span class="status-tag">${esc(protocolLabel(m.protocol))}</span></div><small>${esc(m.model)} Â· ${esc(m.endpoint)}</small><div class="model-card-actions"><button class="primary" data-model-select="${esc(m.id)}">Ø§Ù†ØªØ®Ø§Ø¨</button><button data-model-edit="${esc(m.id)}">ÙˆÛŒØ±Ø§ÛŒØ´</button><button class="danger" data-model-remove="${esc(m.id)}">Ø­Ø°Ù</button></div></div>`).join("");}const select=$("activeModel");if(select){const old=state.activeModelId;select.innerHTML='<option value="">Ø§Ù†ØªØ®Ø§Ø¨ Ù…Ø¯Ù„â€¦</option>'+state.models.map(m=>`<option value="${esc(m.id)}">${esc(m.name)} Â· ${esc(m.model)}</option>`).join("");if(state.models.some(m=>m.id===old))select.value=old;{­²Ö­ºÍ[ÙHYŠÝ]K›[Ù[Ë›[™Ý
^ÜÝ]K˜XÝ]™S[Ù[Y\Ý]K›[Ù[ÖÌKšYÜÙ[XÝ˜[YO\Ý]K˜XÝ]™S[Ù[YßY[Ù^ÜÝ]K˜XÝ]™S[Ù[YHˆŽß_I
›[Ù[ÝÜ˜YÙS›ÝHŠK^ÛÛ[]Ú[™ÝË‘ÒÑWÓUU‘I‰\[ÙˆÚ[™ÝË‘ÒÑWÓUU‘KœØ]™S[Ù[›ÝšY\œÏOOH™[˜Ý[ÛˆÈ¶,6+¶ã6,vaöe6)ö*¶-v)öa8 #6aö)È6,vb6ã6+ö,ö*¶«ö)öaÈ6*6)ÈQTËLM‹QÐÓH6b[™›ÚYÙ^\ÝÜ™H6)öa¶+6)öaH6avã8 #6-6b6+ËˆŽˆ¶+ö,H6)öã6aˆ6a¶,ö+¶aöeÙX‹ÕÚ[™ÝÜö#6)ö-öa6)ö.v)ö*ˆ6)ö*¶-v)öa6`v`¶-È6+ö,H6+v)ö`v.6aöe6a¶-6,ö*ˆ6av,vb6,v«ö,H6*6)ö`¶ã6avã8 #6av)öa¶+ö&È6*6)È6*6,ö*¶aˆ6-v`v+vaÈ6o¶)öªH6avã8 #6-6b6+ËˆŽÛ\Ýœ]Y\žTÙ[XÝÜ[
–Ù]K[[Ù[\Ù[XÝHŠK™›Ü‘XXÚ
O˜‹˜Y]™[\Ý[™\Š˜ÛXÚÈ‹

OOžÜÝ]K˜XÝ]™S[Ù[YX‹™]\Ù]›[Ù[Ù[XÝÉ
˜XÝ]™S[Ù[ŠK˜[YO\Ý]K˜XÝ]™S[Ù[YÝØ\Ý
¶av+öa6*6,v)öã6av+vã6-È6(¶,¶av)öã6-6)öa¶*¶+¶)ö*6-6+ËˆŠNßJJNÛ\Ýœ]Y\žTÙ[XÝÜ[
–Ù]K[[Ù[YY]HŠK™›Ü‘XXÚ
O˜‹˜Y]™[\Ý[™\Š˜ÛXÚÈ‹

OOœÜ[]S[Ù[›Ü›J‹™]\Ù]›[Ù[Y]
JJNÛ\Ýœ]Y\žTÙ[XÝÜ[
–Ù]K[[Ù[\™[[Ý™WHŠK™›Ü‘XXÚ
O˜‹˜Y]™[\Ý[™\Š˜ÛXÚÈ‹

OOœ™[[Ý™S[Ù[
‹™]\Ù]›[Ù[™[[Ý™JJJNßB™[˜Ý[Ûˆ\œÚ\Ý[Ù[Ê
^ÚYŠÚ[™ÝË‘ÒÑWÓUU‘I‰\[ÙˆÚ[™ÝË‘ÒÑWÓUU‘KœØ]™S[Ù[›ÝšY\œÏOOH™[˜Ý[ÛˆŠ^ØÛÛœÝÚÏ]Ú[™ÝË‘ÒÑWÓUU‘KœØ]™S[Ù[›ÝšY\œÊ”ÓÓ‹œÝš[™ÚYžJÝ]K›[Ù[ÊJNÚYŠ[ÚÊ]Ø\Ý
¶,6+¶ã6,vaöe6,vav,¶a¶«ö)ö,vã8 #6-6+öaöe6av+öa8 #6aö)È6a¶)öavb6`v`ˆ6*6b6+Ëˆ‹L
NßY[Ù^ÝØ\Ý
¶av+öa8 #6aö)È6*¶)È6o¶)öã6)öaˆ6a¶-6,ö*ˆ6av,vb6,v«ö,H6+ö,H6+ö,ö*¶,v,È6+¶b6)öaöa¶+È6*6b6+ËˆŠNß\™[™\“[Ù[Ê
NßB™[˜Ý[ÛˆÝ\œ™[[Ù[›Ü›J
^Ü™]\›ˆÚYœÝ]K™Y][™Ó[Ù[Y[Ù[Y

K˜[YN‰
›[Ù[X™[ŠK˜[YKš[J
K›ÝØÛÛ‰
›[Ù[›ÝØÛÛŠK˜[YK[™Ú[‰
›[Ù[[™Ú[ŠK˜[YKš[J
K[Ù[‰
›[Ù[YŠK˜[YKš[J
K\RÙ^N‰
›[Ù[\RÙ^HŠK˜[YKš[J
_NßB™[˜Ý[Ûˆ˜[Y]S[Ù[
J^ØÛÛœÝØØ[K×š—×ÊØØ[ÜÝL×ŒŒŒJJ—
ÊO×ËÚK\Ý
K™[™Ú[
NÚYŠ[K›˜[Y_[K™[™Ú[[K›[Ù[
[K˜\RÙ^I‰ˆJØØ[	‰›Kœ›ÝØÛÛOOH›Ü[˜ZHŠJJ]›ÝÈ™]È\œ›ÜŠ¶a¶)öaH6)ö*¶-v)öa6#[™Ú[6#6-6a¶)ö,öaöe6av+öa6b6*6,v)öã6,ö,vb6ã6,È6)ö*6,vã6ªva6ã6+ÈTH6*6)öã6+È6*¶ªvavã6a6-6b6a¶+ËˆŠNÚYŠJK™[™Ú[œÝ\ÕÚ]
šÎ‹ËÈŠ_ØØ[
J]›ÝÈ™]È\œ›ÜŠ¶a¶-6)öa¶ãTH6*6)öã6+ÈÈ6*6)ö-6+ö&È6`v`¶-È6*6,v)öã6av+öa6av+va6ãØØ[ÜÝ6av+6)ö,ˆ6)ö,ö*‹ˆŠNÚYŠK™[™Ú[š[˜ÛY\Ê—ˆŠ_K˜\RÙ^Kš[˜ÛY\Ê—ˆŠJ]›ÝÈ™]È\œ›ÜŠ¶a¶-6)öa¶ã6ã6)È6ªva6ã6+È6b6)ö,v+ö-6+öaÈ6av.v*¶*6,H6a¶ã6,ö*‹ˆŠNÜ™]\›ˆNßB™[˜Ý[ÛˆÜ[]S[Ù[›Ü›JY
^ØÛÛœÝO\Ý]K›[Ù[Ë™š[™
OžšYOOZY
NÚYŠ[J\™]\›ŽÜÝ]K™Y][™Ó[Ù[Y[KšYÉ
›[Ù[X™[ŠK˜[YO[K›˜[YNÉ
›[Ù[›ÝØÛÛŠK˜[YO[Kœ›ÝØÛÛÉ
›[Ù[[™Ú[ŠK˜[YO[K™[™Ú[É
›[Ù[YŠK˜[YO[K›[Ù[É
›[Ù[\RÙ^HŠK˜[YO[K˜\RÙ^NÉ
›[Ù[\Ý™\Ý[ŠK^ÛÛ[H¶)ö*¶-v)öa6*6,v)öã6b6ã6,v)öã6-6*6)ö,v«ö,6)ö,vã6-6+Ëˆ6ªva6ã6+È6`v`¶-È6*6,v)öã6aöavã6aˆ6a¶-6,ö*‹ö+ö,ö*¶«ö)öaÈ6`¶)ö*6a6av-6)öaö+öaÈ6)ö,ö*‹ˆŽÜÝÚ]ÚšY]Ê›[Ù[ÈŠNßB™[˜Ý[ÛˆÛX\“[Ù[›Ü›J
^ÜÝ]K™Y][™Ó[Ù[Y[[É
›[Ù[X™[ŠK˜[YOHˆŽÉ
›[Ù[›ÝØÛÛŠK˜[YOH›Ü[˜ZHŽÉ
›[Ù[[™Ú[ŠK˜[YOHšÎ‹ËØ\K›Ü[˜ZK˜ÛÛKÝŒKØÚ]ØÛÛ\][ÛœÈŽÉ
›[Ù[YŠK˜[YOH™ÜMË[Z[šHŽÉ
›[Ù[\RÙ^HŠK˜[YOHˆŽÉ
›[Ù[\Ý™\Ý[ŠK^ÛÛ[H¶`v,vaH6*6,v)öã6)ö*¶-v)öa6+6+öã6+È6(¶av)ö+öaÈ6)ö,ö*‹ˆŽßB™[˜Ý[Ûˆ™[[Ý™S[Ù[
Y
^ÜÝ]K›[Ù[Ï\Ý]K›[Ù[Ë™š[\ŠOO›KšYOOZY
NÚYŠÝ]K˜XÝ]™S[Ù[YOOZY
\Ý]K˜XÝ]™S[Ù[YHˆŽÚYŠÝ]K™Y][™Ó[Ù[YOOZY
XÛX\“[Ù[›Ü›J
NÜ\œÚ\Ý[Ù[Ê
NÝØ\Ý
¶)ö*¶-v)öa6av+öa6+v,6`H6-6+ËˆŠNßB™[˜Ý[ÛˆØ]™S[Ù[

^Ýž^ØÛÛœÝO]˜[Y]S[Ù[
Ý\œ™[[Ù[›Ü›J
JK[™^\Ý]K›[Ù[Ë™š[™[™^
OžšYOO[KšY
NÚYŠ[™^L
\Ý]K›[Ù[ÖÚ[™^O[NÙ[ÙHÝ]K›[Ù[Ëœ\Ú
JNÜÝ]K˜XÝ]™S[Ù[Y[KšYÜÝ]K™Y][™Ó[Ù[Y[KšYÜ\œÚ\Ý[Ù[Ê
NÉ
›[Ù[\Ý™\Ý[ŠK^ÛÛ[H¶)ö*¶-v)öa6,6+¶ã6,vaÈ6-6+Ëˆ6o¶ã6-6)ö,ˆ6)ö,ö*¶`v)ö+öaöe6o¶¦6b6aö-6ã6#6(¶aˆ6,v)È6*6)È6ã6ªH6o¶,v,ö-6(¶,¶av)öã6-6ã6*6,v,v,öã6ªva‹ˆŽÝØ\Ý
¶)ö*¶-v)öa6av+öa6,6+¶ã6,vaÈ6-6+ËˆŠNßXØ]Ú
J^É
›[Ù[\Ý™\Ý[ŠK^ÛÛ[YK›Y\ÜØYÙNÉ
›[Ù[\Ý™\Ý[ŠK˜Û\ÜÓ\Ý˜Y
™\œ›ÜˆŠNß_B™[˜Ý[ÛˆÙ][Ù[™\Ý[
Y\ÜØYÙKÚ[™HˆŠ^ØÛÛœÝ[I
›[Ù[\Ý™\Ý[ŠNÙ[^ÛÛ[[Y\ÜØYÙNÙ[˜Û\ÜÓ\ÝÙÙÛJ™\œ›Üˆ‹Ú[™OOH™\œ›ÜˆŠNÙ[˜Û\ÜÓ\ÝÙÙÛJœÝXØÙ\ÜÈ‹Ú[™OOHœÝXØÙ\ÜÈŠNßB˜\Þ[˜È[˜Ý[Ûˆ™\]Y\Ý[Ù[
K›Û\X^ÚÙ[œÏLLŒ
^Ý˜[Y]S[Ù[
JNÚYŠÚ[™ÝË‘ÒÑWÓUU‘I‰\[ÙˆÚ[™ÝË‘ÒÑWÓUU‘Kœ™\]Y\Ý[Ù[OOH™[˜Ý[ÛˆŠ^ØÛÛœÝ™\]Y\ÝY[[Ù[Y

NÜ™]\›ˆ]ØZ]™]È›ÛZ\ÙJ
™\ÛÛ™K™Z™XÝ
OOžÝÚ[™ÝË—×ÙÚÙS˜]]™T[™[™Ï]Ú[™ÝË—×ÙÚÙS˜]]™T[™[™ßßNÝÚ[™ÝË™ÚÙS˜]]™T™\ÛÛ™OJY™\ÜÛœÙU^
OOžØÛÛœÝ[™[™Ï]Ú[™ÝË—×ÙÚÙS˜]]™T[™[™ÏË–ÚYNÚYŠ\[™[™Ê\™]\›ŽØÛX\•[Y[Ý]
[™[™Ë[Y\ŠNÙ[]HÚ[™ÝË—×ÙÚÙS˜]]™T[™[™ÖÚYNÝž^ØÛÛœÝ™\Ý[R”ÓÓ‹œ\œÙJ™\ÜÛœÙU^
NÚYŠ™\Ý[›ÚÊ\[™[™Ëœ™\ÛÛ™J™\Ý[^ˆŠNÙ[ÙH[™[™Ëœ™Z™XÝ
™]È\œ›ÜŠ™\Ý[™\œ›ÜŸ¶+ö,v+¶b6)ö,ö*ˆ6av+öa6a¶)öavb6`v`ˆ6*6b6+ËˆŠJNßXØ]Ú
J^Ü[™[™Ëœ™Z™XÝ
JNß_NØÛÛœÝ[Y\\Ù][Y[Ý]


OOžÙ[]HÚ[™ÝË—×ÙÚÙS˜]]™T[™[™ÖÜ™\]Y\ÝYNÜ™Z™XÝ
™]È\œ›ÜŠ¶avaöa6*ˆ6o¶)ö,ö+ˆ6av+öa6*¶av)öaH6-6+ËˆŠJNßKÌ
NÝÚ[™ÝË—×ÙÚÙS˜]]™T[™[™ÖÜ™\]Y\ÝYO^Ü™\ÛÛ™K™Z™XÝ[Y\ŸNÝž^ÝÚ[™ÝË‘ÒÑWÓUU‘Kœ™\]Y\Ý[Ù[
”ÓÓ‹œÝš[™ÚYžJÜ›ÝØÛÛ›Kœ›ÝØÛÛ[™Ú[›K™[™Ú[[Ù[›K›[Ù[\RÙ^N›K˜\RÙ^K›Û\X^ÚÙ[œßJK™\]Y\ÝY
NßXØ]Ú
J^ØÛX\•[Y[Ý]
[Y\ŠNÙ[]HÚ[™ÝË—×ÙÚÙS˜]]™T[™[™ÖÜ™\]Y\ÝYNÜ™Z™XÝ
JNß_JNßXÛÛœÝXY\œÏ^ÈÛÛ[U\HŽˆ˜\XØ][Û‹ÚœÛÛˆŸNÛ]\›[K™[™Ú[›ÙNÚYŠKœ›ÝØÛÛOOH›Ü[˜ZHŠ^ÚYŠK˜\RÙ^JZXY\œË]]Üš^˜][ÛH™X\™\ˆŠÛK˜\RÙ^NØ›ÙO^Û[Ù[›K›[Ù[Y\ÜØYÙ\Î–ÞÜ›ÛNˆ\Ù\ˆ‹ÛÛ[œ›Û\WKX^ÝÚÙ[œÎ›X^ÚÙ[œË[\\˜]\™N‹ŒŸNßY[ÙHYŠKœ›ÝØÛÛOOH˜[›ÜXÈŠ^ÚXY\œÖÈžX\KZÙ^H—O[K˜\RÙ^NÚXY\œÖÈ˜[›ÜXË]™\œÚ[Ûˆ—OHŒŒŒËL‹LHŽÚXY\œÖÈ˜[›ÜXËY[™Ù\›Ý\ËY\™XÝXœ›ÝÜÙ\‹XXØÙ\ÜÈ—OHYHŽØ›ÙO^Û[Ù[›K›[Ù[X^ÝÚÙ[œÎ›X^ÚÙ[œËY\ÜØYÙ\Î–ÞÜ›ÛNˆ\Ù\ˆ‹ÛÛ[œ›Û\W_NßY[ÙHYŠKœ›ÝØÛÛOOH™Ù[Z[šHŠ^Ý\›]\›œ™\XÙJžÛ[Ù[H‹[˜ÛÙUT’PÛÛ\Û™[
K›[Ù[
JNÝ\›
ÏJ\›š[˜ÛY\ÊÈŠOÈ‰ˆŽˆÈŠJÈšÙ^OHŠÙ[˜ÛÙUT’PÛÛ\Û™[
K˜\RÙ^JNØ›ÙO^ØÛÛ[Î–ÞÜ\Î–ÞÝ^œ›Û\W_WKÙ[™\˜][ÛÛÛ™šYÎžÛX^Ý]]ÚÙ[œÎ›X^ÚÙ[œË[\\˜]\™N‹ŒŸ_NßY[ÙH›ÝÈ™]È\œ›ÜŠ¶o¶,vb6*¶ªva6)öa¶*¶+¶)ö*8 #6-6+öaÈ6o¶-6*¶ã6*6)öa¶ã6a¶avã8 #6-6b6+ËˆŠNØÛÛœÝ™\ÜÛœÙOX]ØZ]™]Ú
\›ÛY]Ùˆ”ÔÕ‹XY\œË›ÙN’”ÓÓ‹œÝš[™ÚYžJ›ÙJ_JNØÛÛœÝ˜]ÏX]ØZ]™\ÜÛœÙK^

NÛ]]NÝž^Ù]OR”ÓÓ‹œ\œÙJ˜]ÊNßXØ]ÚÙ]O^Ü˜]ßNßZYŠ\™\ÜÛœÙK›ÚÊ^ØÛÛœÝØY™SY\ÜØYÙOY]OË™\œ›ÜË›Y\ÜØYÙ_]OË›Y\ÜØYÙ_
’ŠÜ™\ÜÛœÙKœÝ]\ÊNÝ›ÝÈ™]È\œ›ÜŠ¶+¶-ö)öã6)ö,v)ö)¶aø #6+öaöa¶+öaÎˆŠÔÝš[™ÊØY™SY\ÜØYÙJKœÛXÙJÍL
JÈ‹ˆ6ªva6ã6+ÈTH6a¶av)öã6-6+ö)ö+öaÈ6a¶-6+öaÈ6)ö,ö*‹ˆŠNßZYŠKœ›ÝØÛÛOOH›Ü[˜ZHŠ\™]\›ˆ]OË˜ÚÚXÙ\ÏË–ÌOË›Y\ÜØYÙOË˜ÛÛ[ÏÒ”ÓÓ‹œÝš[™ÚYžJ]JNÚYŠKœ›ÝØÛÛOOH˜[›ÜXÈŠ\™]\›ˆ
]OË˜ÛÛ[×JK™š[\ŠOž\OOOH^ŠK›X\
Ož^
Kš›Ú[Š—ˆŠ_”ÓÓ‹œÝš[™ÚYžJ]JNÜ™]\›ˆ
]OË˜Ø[™Y]\ÏË–ÌOË˜ÛÛ[Ëœ\ß×JK›X\
Ož^ˆŠKš›Ú[Š—ˆŠ_”ÓÓ‹œÝš[™ÚYžJ]JNßB˜\Þ[˜È[˜Ý[Ûˆ\Ý[Ù[ÛÛ›™XÝ[ÛŠ
^ÚYŠÝ]K™[[Ó[ÙJ^ÜÙ][Ù[™\Ý[
‘[[È[ÙH\ÈØØ[[Û›KˆRH[Ù[™\]Y\ÝÈ\™H\ØX›Yˆ‹™\œ›ÜˆŠNÜ™]\›Žß]ž^ØÛÛœÝO]˜[Y]S[Ù[
Ý\œ™[[Ù[›Ü›J
JNÜÙ][Ù[™\Ý[
¶+ö,H6+v)öa6)ö,v,ö)öa6+ö,v+¶b6)ö,ö*ˆ6(¶,¶av)öã6-6ã8 )ˆŠNØÛÛœÝ^X]ØZ]™\]Y\Ý[Ù[
K”™]\›ˆÛ›HHÛÜ™ÒËˆ‹
NÜÙ][Ù[™\Ý[
¶o¶)ö,ö+ˆ6+ö,vã6)ö`v*ˆ6-6+Î—ˆŠÔÝš[™Ê^
KœÛXÙJ
KœÝXØÙ\ÜÈŠNßXØ]Ú
J^ÜÙ][Ù[™\Ý[
¶(¶,¶av)öã6-6a¶)öavb6`v`ˆ6*6b6+ÎˆŠÙK›Y\ÜØYÙJÈ—¶+ö,H6b6*6#6o¶-6*¶ã6*6)öa¶ãÓÔ”È6)ö,v)ö)¶aø #6+öaöa¶+öaÈ6b6av+6)ö,¶*6b6+öaˆ6+ö,v+¶b6)ö,ö*ˆ6)ö,ˆ6av,vb6,v«ö,H6,v)È6*6,v,v,öã6ªva‹ˆ‹™\œ›ÜˆŠNß_B˜\Þ[˜È[˜Ý[ÛˆÙ[™[Ù[›Û\

^ÚYŠÝ]K™[[Ó[ÙJ^É
›[Ù[™\ÜÛœÙHŠK^ÛÛ[H‘[[È[ÙH\ÈØØ[[Û›KˆRH[Ù[™\]Y\ÝÈ\™H\ØX›YˆŽÉ
›[Ù[™\ÜÛœÙHŠK˜Û\ÜÓ\Ý˜Y
™\œ›ÜˆŠNÜ™]\›ŽßXÛÛœÝO\Ý]K›[Ù[Ë™š[™
OžšYOOI
˜XÝ]™S[Ù[ŠK˜[YJK›Û\I
›[Ù[›Û\ŠK˜[YKš[J
KÝ]I
›[Ù[™\ÜÛœÙHŠNÛÝ]˜Û\ÜÓ\Ýœ™[[Ý™J™\œ›Üˆ‹œÝXØÙ\ÜÈŠNÚYŠ[J^ÛÝ]^ÛÛ[H¶)ö*6*¶+ö)È6ã6ªH6av+öa6,v)È6+ö,H6`vaö,v,ö*ˆ6)öa¶*¶+¶)ö*6ªva‹ˆŽÜ™]\›ŽßZYŠ\›Û\
^ÛÝ]^ÛÛ[H¶)ö*6*¶+ö)È6o¶,v,ö-6ã6)È6+ö,ö*¶b6,H6o¶¦6b6aö-6ã6,v)È6*6a¶b6ã6,ËˆŽÜ™]\›Žß[Ý]^ÛÛ[H¶+ö,H6+v)öa6)öa¶*¶.6)ö,H6*6,v)öã6o¶)ö,ö+ˆ6av+öa8 )ˆŽÝž^ØÛÛœÝ[œÝÙ\X]ØZ]™\]Y\Ý[Ù[
K›Û\LŒ
NÛÝ]^ÛÛ[TÝš[™Ê[œÝÙ\ŠNÛÝ]˜Û\ÜÓ\Ý˜Y
œÝXØÙ\ÜÈŠNßXØ]Ú
J^ÛÝ]^ÛÛ[H¶+ö,v+¶b6)ö,ö*ˆ6)öa¶+6)öaH6a¶-6+ÎˆŠÙK›Y\ÜØYÙJÈ—¶+ö,v+¶b6)ö,ö*ˆ6,v)È6ªvb6*¶)öaø #6*¶,H6ªvaˆ6ã6)È[™Ú[6#6)ö.v*¶*6)ö,H6ªva6ã6+È6bÓÔ”È6)ö,v)ö)¶aø #6+öaöa¶+öaÈ6,v)È6*6,v,v,öã6ªva‹ˆŽÛÝ]˜Û\ÜÓ\Ý˜Y
™\œ›ÜˆŠNß_B™[˜Ý[Ûˆ\]S[Ù[[™Ú[

^ØÛÛœÝI
›[Ù[›ÝØÛÛŠK˜[YNÚYŠOOH›Ü[˜ZHŠ^É
›[Ù[[™Ú[ŠK˜[YOHšÎ‹ËØ\K›Ü[˜ZK˜ÛÛKÝŒKØÚ]ØÛÛ\][ÛœÈŽÉ
›[Ù[YŠK˜[YOH™ÜMË[Z[šHŽßY[ÙHYŠOOH˜[›ÜXÈŠ^È	
›[Ù[[™Ú[ŠK˜[YOHšÎ‹ËØ\K˜[›ÜXË˜ÛÛKÝŒKÛY\ÜØYÙ\ÈŽÉ
›[Ù[YŠK˜[YOH˜Û]YKLËMKZZZÝK[]\ÝŽßY[Ù^É
›[Ù[[™Ú[ŠK˜[YOHšÎ‹ËÙÙ[™\˜]]™[[™ÝXYÙK™ÛÛÙÛX\\Ë˜ÛÛKÝŒX™]KÛ[Ù[ËÞÛ[Ù[N™Ù[™\˜]PÛÛ[ŽÉ
›[Ù[YŠK˜[YOH™Ù[Z[šKL‹ŒY›\ÚŽß_B™[˜Ý[Ûˆš[™RJ
^É
›[Ù[›ÝØÛÛŠK˜Y]™[\Ý[™\Š˜Ú[™ÙH‹\]S[Ù[[™Ú[
NÉ
\Ý[Ù[ŠK˜Y]™[\Ý[™\Š˜ÛXÚÈ‹\Ý[Ù[ÛÛ›™XÝ[ÛŠNÉ
œØ]™S[Ù[ŠK˜Y]™[\Ý[™\Š˜ÛXÚÈ‹Ø]™S[Ù[
NÉ
˜ÛX\“[Ù[›Ü›HŠK˜Y]™[\Ý[™\Š˜ÛXÚÈ‹ÛX\“[Ù[›Ü›JNÉ
˜XÝ]™S[Ù[ŠK˜Y]™[\Ý[™\Š˜Ú[™ÙH‹OOžÜÝ]K˜XÝ]™S[Ù[YYK\™Ù]˜[YNßJNÉ
œÙ[™[Ù[›Û\ŠK˜Y]™[\Ý[™\Š˜ÛXÚÈ‹Ù[™[Ù[›Û\
NÙØÝ[Y[œ]Y\žTÙ[XÝÜ[
–Ù]K]šY]×HŠK™›Ü‘XXÚ
O˜‹˜Y]™[\Ý[™\Š˜ÛXÚÈ‹

OOœÝÚ]ÚšY]Ê‹™]\Ù]šY]ÊJJNÙØÝ[Y[œ]Y\žTÙ[XÝÜ[
–Ù]K]\›WHŠK™›Ü‘XXÚ
O˜‹˜Y]™[\Ý[™\Š˜ÛXÚÈ‹

OOžØÛÛœÝ\Ý]K››Ù\Ë™š[™
Ož›X™[ÓÝÙ\Ø\ÙJ
Kš[˜ÛY\Ê‹™]\Ù]\›KÓÝÙ\Ø\ÙJ
JJNÚYŠŠ^ÜÝÚ]ÚšY]Ê™Ü˜\ŠNÉ
™Ü˜\ÙX\˜ÚŠK˜[YOHˆŽÙÜ˜\š[\Š
NÙ›ØÝ\Ó›ÙJŠNßY[ÙHØ\Ý
¶)öã6aˆ6av`vaöb6aH6+ö,H6«ö,v)ö`H6`v.va6ã6*ö*6*ˆ6a¶-6+öaÈ6)ö,ö*‹ˆŠNßJJNÙØÝ[Y[œ]Y\žTÙ[XÝÜ[
–Ù]K[[™×HŠK™›Ü‘XXÚ
O˜‹˜Y]™[\Ý[™\Š˜ÛXÚÈ‹

OOžÜÝÚ]ÚšY]ÊœÛÝ\˜Ù\ÈŠNÝØ\Ý
¶`vã6a6*¶,H6,¶*6)öaˆ6a¶av)öã6-6ã6)ö,ö*¶&È6`vã6a6*¶,H6ªv)öava6,¶*6)öaˆ6+ö,H6a¶,ö+¶aöe6*6.v+öã6)ö*¶-v)öa6+ö)ö+öaÈ6avã8 #6-6b6+ËˆŠNßJJNÉ
™Ü˜\ÙX\˜ÚŠK˜Y]™[\Ý[™\Šš[œ]‹Ü˜\š[\ŠNÉ
™YÙU™\ÚÛŠK˜Y]™[\Ý[™\Š˜Ú[™ÙH‹Ü˜\š[\ŠNÉ
œÚÝÒ\ÛÛ]YŠK˜Y]™[\Ý[™\Š˜Ú[™ÙH‹Ü˜\š[\ŠNÉ
›X™[ÙÙÛHŠK˜Y]™[\Ý[™\Š˜Ú[™ÙH‹˜]ÑÜ˜\
NÉ
™š]Ü˜\ŠK˜Y]™[\Ý[™\Š˜ÛXÚÈ‹

OOžÜÝ]K˜Ø[Y\˜O^ÜØØ[NŒKŒNŒNÙ˜]ÑÜ˜\

NßJNÉ
ž›ÛÛR[ˆŠK˜Y]™[\Ý[™\Š˜ÛXÚÈ‹

OOžÜÝ]K˜Ø[Y\˜KœØØ[OXÛ[\
Ý]K˜Ø[Y\˜KœØØ[JŒKŒ‹KËŒŠNÙ˜]ÑÜ˜\

NßJNÉ
ž›ÛÛSÝ]ŠK˜Y]™[\Ý[™\Š˜ÛXÚÈ‹

OOžÜÝ]K˜Ø[Y\˜KœØØ[OXÛ[\
Ý]K˜Ø[Y\˜KœØØ[KÌKŒ‹KËŒŠNÙ˜]ÑÜ˜\

NßJNÉ
œ™\Ù]›ÛÛHŠK˜Y]™[\Ý[™\Š˜ÛXÚÈ‹

OOžÜÝ]K˜Ø[Y\˜O^ÜØØ[NŒKŒNŒNÙ˜]ÑÜ˜\

NßJNÉ
™^ÜÜ˜\ŠK˜Y]™[\Ý[™\Š˜ÛXÚÈ‹^ÜÜ˜\
NÉ
™^Ü\ÝÜžHŠK˜Y]™[\Ý[™\Š˜ÛXÚÈ‹^Ü\ÝÜžJNÉ
™^ÜÛÝ\˜Ù\ÈŠK˜Y]™[\Ý[™\Š˜ÛXÚÈ‹

OOœØ]™QÝÛ›ØY
‘ÒÑK\ÛÝ\˜ÙKXÛÝ™\˜YÙKšœÛÛˆ‹”ÓÓ‹œÝš[™ÚYžJØÛÜœ\ÎœÝ]K™]K˜ÛÜœ\ËØ][ÙÝYNœÝ]K™]K˜Ø][ÙÝYKÛÝ\˜ÙP]Y]œÝ]K™]KœÛÝ\˜ÙP]Y]K[ŠJJNÉ
š\ÝÜžPØ]YÛÜžHŠK˜Y]™[\Ý[™\Š˜Ú[™ÙH‹OOžÜÝ]Kš\ÝÜžPØ]YÛÜžOYK\™Ù]˜[YNÜ™[™\’\ÝÜžJ
NßJNÉ
™ÛØ˜[ÙX\˜ÚŠK˜Y]™[\Ý[™\ŠšÙ^YÝÛˆ‹OOžÚYŠKšÙ^OOOH‘[\ˆŠ^ÙÛØ˜[ÙX\˜Ú
K\™Ù]˜[YJNÙK\™Ù]˜›\Š
Nß_JNÉ
œÚYTÙX\˜ÚŠK˜Y]™[\Ý[™\Šš[œ]‹OOžØÛÛœÝOYK\™Ù]˜[YKÓÝÙ\Ø\ÙJ
NÙØÝ[Y[œ]Y\žTÙ[XÝÜ[
‹›Y\ÚYX˜\ˆ™YKZ][HŠK™›Ü‘XXÚ
OžØ‹œÝ[K™\Ü^OJ\_‹^ÛÛ[ÓÝÙ\Ø\ÙJ
Kš[˜ÛY\ÊJJOÈ™›^Žˆ››Û™HŽßJNßJNÉ
˜ÛÝY]ÛˆŠK˜Y]™[\Ý[™\Š˜ÛXÚÈ‹Ü[ÛÝY[Ù[
NÉ
˜ÛÜÙPÛÝY[Ù[ŠK˜Y]™[\Ý[™\Š˜ÛXÚÈ‹

OO‰
˜ÛÝY[Ù[ŠKšY[]YJNÉ
˜ÛÝY[Ù[ŠK˜Y]™[\Ý[™\Š˜ÛXÚÈ‹OOžÚYŠK\™Ù]OOI
˜ÛÝY[Ù[ŠJI
˜ÛÝY[Ù[ŠKšY[]YNßJNÉ
\ÝÛÝYŠK˜Y]™[\Ý[™\Š˜ÛXÚÈ‹\ÝÛÝY
NÉ
œØ]™PÛÝYŠK˜Y]™[\Ý[™\Š˜ÛXÚÈ‹Ø]™PÛÝY
NÉ
œ™YÚ\Ý\‘ÚÙPXØÛÝ[ŠK˜Y]™[\Ý[™\Š˜ÛXÚÈ‹™YÚ\Ý\‘ÚÙPXØÛÝ[
NÉ
˜ÚXÚÑÚÙT][ÝHŠK˜Y]™[\Ý[™\Š˜ÛXÚÈ‹ÚXÚÑÚÙT][ÝJNÉ
œ›Ý]QÚÙUÚÙ[ˆŠK˜Y]™[\Ý[™\Š˜ÛXÚÈ‹›Ý]QÚÙUÚÙ[ŠNÉ
œ™]›ÚÙQÚÙPXØÛÝ[ŠK˜Y]™[\Ý[™\Š˜ÛXÚÈ‹™]›ÚÙQÚÙPXØÛÝ[
NÉ
˜ÛÜQÚÙUÚÙ[ˆŠK˜Y]™[^Æ+lµ«n³G7FVæW"‚&6Æ–6²"Æ6÷”v¶UFö¶Vâ“²B‚&æÇ—¦T6Æ÷VB"’æFDWfVçDÆ—7FVæW"‚&6Æ–6²"ÆæÇ—¦T6Æ÷VB“²B‚'7–æ46Æ÷VDw&‚"’æFDWfVçDÆ—7FVæW"‚&6Æ–6²"Ç7–æ46Æ÷VDw&‚“²B‚&÷Vä†—7F÷'•f–Wr"’æFDWfVçDÆ—7FVæW"‚&6Æ–6²"Â‚“Óç7v—F6…f–Wr‚&†—7F÷'’"’“²B‚&6Æ÷6T–ç7V7F÷""’æFDWfVçDÆ—7FVæW"‚&6Æ–6²"Â‚“Óç²B‚'&–v‡D–ç7V7F÷""’ç7G–ÆRæF—7Æ“Ò&æöæR#¶Fö7VÖVçBçVW'•6VÆV7F÷"‚"çv÷&·76R"’ç7G–ÆRæw&–EFV×ÆFT6öÇVÖç3Ò##3‡‚Ö–æÖ‚ƒÃg"’#·Ò“²B‚'&Vg&W6„FF"’æFDWfVçDÆ—7FVæW"‚&6Æ–6²"ÆÆöDFF“¶Fö7VÖVçBæFDWfVçDÆ—7FVæW"‚&¶W–F÷vâ"ÆSÓç¶–b‚†Ræ7G&Ä¶W—ÇÆRæÖWF¶W’’bfRæ¶W’çFôÆ÷vW$66R‚“ÓÓÒ&²"—¶Rç&WfVçDFVfVÇB‚“²B‚&vÆö&Å6V&6‚"’æfö7W2‚“·Ö–b†Ræ¶W“ÓÓÒ$W66R"—²B‚&6Æ÷VDÖöFÂ"’æ†–FFVã×G'VS²B‚&vÆö&Å6V&6‚"’æ&ÇW"‚“·×Ò“·v–æF÷ræFDWfVçDÆ—7FVæW"‚'&W6—¦R"Â‚“Óç¶–b‡7FFRæ7W'&VçEf–WsÓÓÒ&w&‚"—·6WGW6çf2‚“¶G&tw&‚‚“·×Ò“¶&–æD6çf2‚“·Ð¢B‚&æÇ—¦T6Æ÷VB"’æ–ç6W'DF¦6VçD…DÔÂ‚&&Vf÷&V&Vv–â"ÂsÆ'WGFöâ6Æ73Ò&÷WFÆ–æRÖ'WGFöâ"–CÒ'7–æ46Æ÷VDw&‚#î(k²ªý‹Š}˜Š}Š‹¸ÃÂö'WGFöãâr“°¦&–æET’‚“°§v–æF÷ræFDWfVçDÆ—7FVæW"‚&v¶S¦ÆæwVvRÖ6†ævVB"Â‚“Óç¶–b‚7FFRæFF—&WGW&ã·&VæFW$w&„ÖWG&–72‚“·&VæFW$–ç7V7F÷"‚“¶–b‡7FFRæFVÖôÖöFR—6WDFVÖôÖöFR‡G'VRÆfÇ6R“¶–b‡7FFRæ7W'&VçEf–WsÓÓÒ&†—7F÷'’"—&VæFW$†—7F÷'’‚“·Ò“°¦ÆöE&W6V&6„æ÷FV&öö²‚“°¦gVæ7F–öâ&–æE&W6V&6…T’‚—°¢B‚'&W6V&6„'WGFöâ"“òæFDWfVçDÆ—7FVæW"‚&6Æ–6²"Æ÷Vå&W6V&6„FW6²“°¢B‚&6Æ÷6U&W6V&6„ÖöFÂ"“òæFDWfVçDÆ—7FVæW"‚&6Æ–6²"Æ6Æ÷6U&W6V&6„FW6²“°¢B‚'&W6V&6„ÖöFÂ"“òæFDWfVçDÆ—7FVæW"‚&6Æ–6²"ÆWfVçCÓç¶–b†WfVçBçF&vWCÓÓÒB‚'&W6V&6„ÖöFÂ"’–6Æ÷6U&W6V&6„FW6²‚“·Ò“°¢B‚&W‡÷'E&W6V&6„æ÷FV&öö²"“òæFDWfVçDÆ—7FVæW"‚&6Æ–6²"ÆW‡÷'E&W6V&6„æ÷FV&öö²“°¢B‚&–×÷'E&W6V&6„æ÷FV&öö²"“òæFDWfVçDÆ—7FVæW"‚&6Æ–6²"Â‚“ÓâB‚&–×÷'E&W6V&6„f–ÆR"“òæ6Æ–6²‚’“°¢B‚&–×÷'E&W6V&6„f–ÆR"“òæFDWfVçDÆ—7FVæW"‚&6†ævR"ÆWfVçCÓæ–×÷'E&W6V&6„æ÷FV&öö²†WfVçBçF&vWBæf–ÆW3òå³Ò’“°¢B‚'6fU6VÆV7FVD6öæ6WB"“òæFDWfVçDÆ—7FVæW"‚&6Æ–6²"Â‚“ÓçFövvÆU6fVD6öæ6WB‚’“°¢B‚&6ö×&U6VÆV7FVD6öæ6WB"“òæFDWfVçDÆ—7FVæW"‚&6Æ–6²"Â‚“ÓæFD6öæ6WEFô6ö×&—6öâ‚’“°¢B‚&6ö×&T6öæ6WD"“òæFDWfVçDÆ—7FVæW"‚&6†ævR"Ç&W6V&6„6ö×&T–G2“°¢B‚&6ö×&T6öæ6WD""“òæFDWfVçDÆ—7FVæW"‚&6†ævR"Ç&W6V&6„6ö×&T–G2“°§Ð¦&–æE&W6V&6…T’‚“°¦ÆöDFF‚“°§Ò’‚“°{­²Ö­ºÍ