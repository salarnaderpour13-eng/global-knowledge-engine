(() => {
"use strict";
const $ = id => document.getElementById(id);
const GKE_BASE = "https://gke-mobile.gke-global-knowledge.workers.dev";
function toastText(message) {
  const region=$("toastRegion"); if(!region)return;
  const item=document.createElement("div");item.className="toast-message";item.textContent=message;region.appendChild(item);
  setTimeout(()=>item.remove(),4200);
}
function currentWorkspace() {
  const active=document.querySelector(".view.active");
  return {schema:"gke-workspace",schema_version:1,app:"Global Knowledge Engine",saved_at:new Date().toISOString(),
    language:window.GKE_I18N?.getLanguage?.()||"en",view:active?.id?.replace(/^view-/,"")||"graph",
    graph:{search:$("graphSearch")?.value||"",top_k:Number($("graphTopK")?.value||1000),min_edge_frequency:Number($("edgeThreshold")?.value||2),
      start_year:$("graphStartYear")?.value||"",end_year:$("graphEndYear")?.value||"",show_labels:!!$("labelToggle")?.checked,show_isolated:!!$("showIsolated")?.checked},
    history:{category:$("historyCategory")?.value||"all"}};
}
function saveWorkspace() {
  try { localStorage.setItem("gke.workspace.latest",JSON.stringify(currentWorkspace()));toastText("Workspace saved on this device.");const status=$("footerState");if(status)status.textContent="Workspace saved"; }
  catch(error) { toastText("Could not save workspace: "+error.message); }
}
function saveWorkspaceAs() {
  const requested=window.prompt("Save workspace as","GKE-workspace");if(requested===null)return;
  const safe=(requested.trim()||"GKE-workspace").replace(/[\\/:*?"<>|]+/g,"-").slice(0,80);
  const blob=new Blob([JSON.stringify(currentWorkspace(),null,2)],{type:"application/json;charset=utf-8"});
  const url=URL.createObjectURL(blob),a=document.createElement("a");a.href=url;a.download=safe+".gkeworkspace.json";a.click();
  setTimeout(()=>URL.revokeObjectURL(url),1500);toastText("Workspace file prepared.");
}
function restoreWorkspace() {
  try {
    const value=localStorage.getItem("gke.workspace.latest");if(!value)return;
    const saved=JSON.parse(value);if(saved.schema!=="gke-workspace"||saved.schema_version!==1)return;
    const graph=saved.graph||{};
    if($("graphSearch"))$("graphSearch").value=graph.search||"";
    for(const [id,key] of [["graphTopK","top_k"],["edgeThreshold","min_edge_frequency"]]) {
      const el=$(id);if(el&&graph[key]!==undefined&&Array.from(el.options).some(o=>Number(o.value)===Number(graph[key])))el.value=String(graph[key]);
    }
    if($("graphStartYear"))$("graphStartYear").value=graph.start_year??"";
    if($("graphEndYear"))$("graphEndYear").value=graph.end_year??"";
    if($("labelToggle"))$("labelToggle").checked=graph.show_labels!==false;
    if($("showIsolated"))$("showIsolated").checked=!!graph.show_isolated;
    if($("historyCategory")&&saved.history?.category)$("historyCategory").value=saved.history.category;
    if(saved.language)window.GKE_I18N?.setLanguage(saved.language);
    const tab=document.querySelector('[data-view="'+saved.view+'"]');if(tab)tab.click();
    $("graphSearch")?.dispatchEvent(new Event("input",{bubbles:true}));
    $("edgeThreshold")?.dispatchEvent(new Event("change",{bubbles:true}));
  } catch(error) { console.warn("Saved workspace could not be restored",error); }
}
function graphCanvasForExport() {
  const source=$("graphCanvas");if(!source||!source.width||!source.height)throw new Error("The graph has not finished rendering yet.");
  const canvas=document.createElement("canvas");canvas.width=source.width;canvas.height=source.height;
  const context=canvas.getContext("2d");context.fillStyle="#080f18";context.fillRect(0,0,canvas.width,canvas.height);context.drawImage(source,0,0);return canvas;
}
function downloadDataUrl(url,filename) { const link=document.createElement("a");link.href=url;link.download=filename;link.click(); }
function exportJpg() {
  try { downloadDataUrl(graphCanvasForExport().toDataURL("image/jpeg",.94),"GKE-knowledge-graph.jpg");toastText("JPG image prepared."); }
  catch(error) { toastText("JPG export failed: "+error.message); }
}
function exportPdf() {
  try {
    const canvas=graphCanvasForExport(),dataUrl=canvas.toDataURL("image/jpeg",.94),binary=atob(dataUrl.split(",")[1]),imageBytes=new Uint8Array(binary.length);
    for(let i=0;i<binary.length;i++)imageBytes[i]=binary.charCodeAt(i);
    const pageWidth=842,pageHeight=Math.max(360,Math.round(pageWidth*canvas.height/canvas.width));
    const ascii=text=>new TextEncoder().encode(text);
    const concat=parts=>{const length=parts.reduce((sum,part)=>sum+part.length,0),result=new Uint8Array(length);let offset=0;for(const part of parts){result.set(part,offset);offset+=part.length;}return result;};
    const content=ascii("q "+pageWidth+" 0 0 "+pageHeight+" 0 0 cm /Im0 Do Q");
    const objects=[null,ascii("<< /Type /Catalog /Pages 2 0 R >>"),ascii("<< /Type /Pages /Kids [3 0 R] /Count 1 >>"),
      ascii("<< /Type /Page /Parent 2 0 R /MediaBox [0 0 "+pageWidth+" "+pageHeight+"] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>"),
      concat([ascii("<< /Type /XObject /Subtype /Image /Width "+canvas.width+" /Height "+canvas.height+" /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length "+imageBytes.length+" >>\nstream\n"),imageBytes,ascii("\nendstream")]),
      concat([ascii("<< /Length "+content.length+" >>\nstream\n"),content,ascii("\nendstream")])];
    const chunks=[ascii("%PDF-1.4\n%GKE\n")],offsets=[0];let offset=chunks[0].length;
    for(let id=1;id<objects.length;id++){offsets[id]=offset;const head=ascii(id+" 0 obj\n"),tail=ascii("\nendobj\n");chunks.push(head,objects[id],tail);offset+=head.length+objects[id].length+tail.length;}
    const xrefOffset=offset;let xref="xref\n0 "+objects.length+"\n0000000000 65535 f \n";
    for(let id=1;id<objects.length;id++)xref+=String(offsets[id]).padStart(10,"0")+" 00000 n \n";
    xref+="trailer\n<< /Size "+objects.length+" /Root 1 0 R >>\nstartxref\n"+xrefOffset+"\n%%EOF";chunks.push(ascii(xref));
    const blob=new Blob([concat(chunks)],{type:"application/pdf"}),url=URL.createObjectURL(blob);
    downloadDataUrl(url,"GKE-knowledge-graph.pdf");setTimeout(()=>URL.revokeObjectURL(url),2000);toastText("PDF document prepared.");
  } catch(error) { toastText("PDF export failed: "+error.message); }
}
function exportCanvasJson() {
  if(typeof window.GKE_EXPORT_CANVAS==="function"){window.GKE_EXPORT_CANVAS();return;}
  try {
    const canvas=graphCanvasForExport(),source=window.GKE_DATA?.network||{};
    const payload={schema:"gke-canvas",schema_version:1,exported_at:new Date().toISOString(),
      source_snapshot:source.generatedAt||source.generated_at_utc||null,
      canvas:{width:canvas.width,height:canvas.height,image_data_url:canvas.toDataURL("image/png")},
      viewport:{device_pixel_ratio:Math.min(window.devicePixelRatio||1,2)},filters:currentWorkspace().graph,
      network:{nodes:source.nodes||[],edges:source.edges||[],edge_semantics:source.edgeSemantics||null}};
    const blob=new Blob([JSON.stringify(payload,null,2)],{type:"application/json;charset=utf-8"}),url=URL.createObjectURL(blob);
    downloadDataUrl(url,"GKE-canvas.json");setTimeout(()=>URL.revokeObjectURL(url),2000);toastText("Canvas JSON prepared.");
  } catch(error) { toastText("Canvas JSON export failed: "+error.message); }
}
function openModal(id){const modal=$(id);if(modal)modal.hidden=false;}
function closeModal(id){const modal=$(id);if(modal)modal.hidden=true;}
function setWelcomeStatus(message){const target=$("welcomeStatus");if(target)target.textContent=message;}
function copyFallback(value,onSuccess){
  const input=document.createElement("textarea");input.value=value;input.style.position="fixed";input.style.opacity="0";document.body.appendChild(input);input.select();
  const ok=document.execCommand("copy");input.remove();if(ok)onSuccess();else setWelcomeStatus("Select and copy the key manually.");
}
function copyText(value,onSuccess) {
  if(!value)return;
  if(navigator.clipboard?.writeText)navigator.clipboard.writeText(value).then(onSuccess).catch(()=>copyFallback(value,onSuccess));
  else copyFallback(value,onSuccess);
}
function continueWithKey(token) {
  if(!token)return;window.GKE_DEMO?.deactivate();$("apiBase").value=GKE_BASE;$("apiToken").value=token;$("saveCloud").click();closeModal("welcomeGate");
}
async function verifyExistingKey(token) {
  if(!token){setWelcomeStatus("Paste your personal GKE key first.");return;}
  setWelcomeStatus("Verifying your GKE key…");
  try {
    const response=await fetch(GKE_BASE+"/api/account",{headers:{Authorization:"Bearer "+token},cache:"no-store"});
    const data=await response.json();if(!response.ok)throw new Error(data.error||("HTTP "+response.status));
    $("apiBase").value=GKE_BASE;$("apiToken").value=token;$("saveCloud").click();
    setWelcomeStatus("Key verified. "+data.jobs_remaining+" monthly cloud jobs remain.");closeModal("welcomeGate");
  } catch(error) { setWelcomeStatus("Key verification failed: "+error.message); }
}
function revealCreatedKey() {
  const key=$("issuedGkeToken")?.value;if(!key)return;
  $("welcomeIssuedToken").value=key;$("welcomeKeyPanel").hidden=false;
  const localButton=$("welcomeDemoMode");if(localButton){localButton.disabled=true;localButton.textContent="Save your new key before continuing";}
  setWelcomeStatus("Account created. Copy your key now; it is shown only once. Your base allowance is 25 cloud jobs per month.");
}
async function verifySavedKey(token) {
  try {
    const response=await fetch(GKE_BASE+"/api/account",{headers:{Authorization:"Bearer "+token},cache:"no-store"});
    const account=await response.json();if(!response.ok)throw new Error(account.error||("HTTP "+response.status));
    $("welcomeSavedPanel").hidden=false;$("welcomeSavedContinue").onclick=()=>continueWithKey(token);
    setWelcomeStatus("Saved GKE account verified. Continue when ready. "+account.jobs_remaining+" monthly jobs remain.");
  } catch(error) { $("welcomeSavedPanel").hidden=true;setWelcomeStatus("The saved key could not be verified. Create a new account or paste a valid key."); }
}
function startupSequence() {
  window.setTimeout(()=>{
    $("splashScreen").hidden=true;$("welcomeGate").hidden=false;
    let stored=$("apiToken")?.value||"";
    if(!stored&&window.GKE_NATIVE&&typeof window.GKE_NATIVE.getApiToken==="function"){
      try{stored=window.GKE_NATIVE.getApiToken()||"";}catch(error){console.warn("Android key store read failed",error);}
    }
    if(stored){$("welcomeSavedPanel").hidden=false;setWelcomeStatus("A key is saved on this device. Verifying…");verifySavedKey(stored);}
  },10000);
}
function bindToolbar() {
  $("saveWorkspace")?.addEventListener("click",saveWorkspace);
  $("saveWorkspaceAs")?.addEventListener("click",saveWorkspaceAs);
  $("helpButton")?.addEventListener("click",()=>openModal("helpModal"));
  $("closeHelpModal")?.addEventListener("click",()=>closeModal("helpModal"));
  $("helpModal")?.addEventListener("click",event=>{if(event.target===$("helpModal"))closeModal("helpModal");});
  $("donateButton")?.addEventListener("click",()=>openModal("donateModal"));
  $("closeDonateModal")?.addEventListener("click",()=>closeModal("donateModal"));
  $("donateModal")?.addEventListener("click",event=>{if(event.target===$("donateModal"))closeModal("donateModal");});
  $("copyDonateAddress")?.addEventListener("click",()=>copyText($("donateAddress").value,()=>$("donateResult").textContent="Address copied. Confirm the network and asset before any transfer."));
  $("exportJpg")?.addEventListener("click",exportJpg);
  $("exportPdf")?.addEventListener("click",exportPdf);
  $("exportCanvasJson")?.addEventListener("click",exportCanvasJson);
  $("welcomeRegisterAccount")?.addEventListener("click",()=>{$("registerGkeAccount")?.click();setWelcomeStatus("Creating your personal GKE account…");});
  $("welcomeDemoMode")?.addEventListener("click",()=>{window.GKE_DEMO?.activate();closeModal("welcomeGate");});
  $("demoConnectButton")?.addEventListener("click",()=>$("cloudButton")?.click());
  $("welcomeCopyToken")?.addEventListener("click",()=>copyText($("welcomeIssuedToken").value,()=>setWelcomeStatus("Key copied. Store it securely before entering.")));
  $("welcomeContinue")?.addEventListener("click",()=>continueWithKey($("welcomeIssuedToken").value));
  $("welcomeUseExisting")?.addEventListener("click",()=>verifyExistingKey($("welcomeExistingToken").value.trim()));
  $("languageSwitcher")?.addEventListener("change",event=>window.GKE_I18N?.setLanguage(event.target.value));
  document.querySelectorAll("[data-lang]").forEach(button=>button.addEventListener("click",event=>{
    const language=button.dataset.lang;
    if(language==="en"||language==="fa"){event.stopImmediatePropagation();window.GKE_I18N?.setLanguage(language);$("languageSwitcher").value=language;}
  },true));
  const cloudResult=$("cloudResult");
  if(cloudResult){const observer=new MutationObserver(()=>revealCreatedKey());observer.observe(cloudResult,{childList:true,characterData:true,subtree:true});}
  document.addEventListener("keydown",event=>{if(event.key==="Escape"){closeModal("helpModal");closeModal("donateModal");const menu=$("graphExportMenu");if(menu)menu.open=false;}});
  window.addEventListener("load",restoreWorkspace,{once:true});
  startupSequence();
}
bindToolbar();
})();