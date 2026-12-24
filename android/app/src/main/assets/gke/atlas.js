(() => {
"use strict";
const API = "https://api.crossref.org";
const OPENALEX = "https://api.openalex.org";
const $ = id => document.getElementById(id);
const state = { query:"", results:[], work:null, references:[], selected:"root", busy:false, uploadedPdf:null, uploadedName:"" };
let pdfJsPromise = null;
const esc = value => String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
const text = value => Array.isArray(value) ? String(value[0] || "") : String(value || "");
const firstTitle = item => text(item?.display_name) || text(item?.title) || text(item?.["article-title"]) || text(item?.name) || "عنوان در فراداده ثبت نشده است";
const doiFromText = value => {
  const match = String(value || "").match(/10\.\d{4,9}\/[\-._;()/:A-Z0-9]+/i);
  return match ? match[0].replace(/[.,;:]+$/,"") : "";
};
const cleanDoi = value => doiFromText(value) || String(value || "").trim().replace(/^https?:\/\/(dx\.)?doi\.org\//i,"").replace(/^doi:\s*/i,"");
function publicationDate(item) {
  if (item?.publication_date) return String(item.publication_date);
  const parts = item?.issued?.["date-parts"]?.[0] || item?.published?.["date-parts"]?.[0] || item?.["published-print"]?.["date-parts"]?.[0] || [];
  if (parts.length >= 3 && parts[0]) return [parts[0],String(parts[1]).padStart(2,"0"),String(parts[2]).padStart(2,"0")].join("-");
  if (parts.length === 2 && parts[0]) return [parts[0],String(parts[1]).padStart(2,"0")].join("-");
  if (parts.length === 1 && parts[0]) return String(parts[0]);
  return item?.publication_year ? String(item.publication_year) : (item?.year ? String(item.year) : "تاریخ ثبت نشده");
}
function yearOf(item) {
  const date = publicationDate(item);
  return /^\d{4}/.test(date) ? date.slice(0,4) : date;
}
function authorsOf(item) {
  const openAlexAuthors = item?.authorships;
  if (Array.isArray(openAlexAuthors) && openAlexAuthors.length) {
    const names = openAlexAuthors.slice(0,5).map(entry => entry?.author?.display_name || "").filter(Boolean);
    if (names.length) return names.join("، ") + (openAlexAuthors.length > 5 ? " و همکاران" : "");
  }
  const authors = item?.author || item?.authors || [];
  if (typeof authors === "string" && authors.trim()) return authors;
  if (!Array.isArray(authors) || !authors.length) return "نویسنده در فراداده ثبت نشده است";
  const names = authors.slice(0,5).map(a => [a.given,a.family].filter(Boolean).join(" ") || a.name || "").filter(Boolean);
  return names.join("، ") + (authors.length > 5 ? " و همکاران" : "");
}
function abstractOf(item) {
  let raw = String(item?.abstract || "");
  const inverted = item?.abstract_inverted_index;
  if (!raw && inverted && typeof inverted === "object") {
    const ordered = [];
    for (const [word, positions] of Object.entries(inverted)) for (const position of positions || []) ordered[position] = word;
    raw = ordered.filter(Boolean).join(" ");
  }
  raw = raw.replace(/<[^>]*>/g," ").replace(/\s+/g," ").trim();
  return raw.replace(/^Abstract\s*:?\s*/i,"");
}
function subjectsOf(item) {
  if (Array.isArray(item?.subject)) return item.subject.filter(Boolean).slice(0,8);
  const combined = [...(item?.keywords || []).map(value => value?.display_name || value?.keyword || ""), ...(item?.topics || []).slice(0,6).map(value => value?.display_name || "")].filter(Boolean);
  return [...new Set(combined)].slice(0,8);
}
function journalOf(item) {
  return text(item?.["container-title"]) || item?.primary_location?.source?.display_name || text(item?.publisher) || "نشریه در فراداده ثبت نشده است";
}
function doiOf(item) { return cleanDoi(item?.DOI || item?.doi || ""); }
function providerOf(item) { return item?._provider || (item?.id?.startsWith?.("https://openalex.org/") ? "OpenAlex" : "Crossref"); }
function doiUrl(doi) { return doi ? "https://doi.org/" + String(doi).replace(/^https?:\/\/(dx\.)?doi\.org\//i,"") : ""; }
function crossrefSearchUrl(query) { return "https://search.crossref.org/?q=" + encodeURIComponent(query); }
function pdfUrl(item) {
  const links = Array.isArray(item?.link) ? item.link : [];
  const exact = links.find(link => String(link["content-type"] || "").toLowerCase().includes("pdf"));
  const url = exact?.URL || item?.best_oa_location?.pdf_url || item?.primary_location?.pdf_url || (item?.locations || []).find(location => location.pdf_url)?.pdf_url || "";
  return url.replace(/^http:\/\//i, "https://");
}
function publisherUrl(item) {
  const url = text(item?.URL) || item?.primary_location?.landing_page_url || item?.landing_page_url || (doiOf(item) ? doiUrl(doiOf(item)) : "");
  return url.replace(/^http:\/\//i,"https://");
}
async function fetchCrossref(url) {
  const response = await fetch(url, {headers:{"Accept":"application/json"}});
  if (!response.ok) throw new Error("Crossref پاسخ " + response.status + " برگرداند.");
  return response.json();
}
async function getByDoi(doi) {
  const response = await fetchCrossref(API + "/works/" + encodeURIComponent(doi));
  return {...response.message, _provider:"Crossref"};
}
async function getOpenAlexByDoi(doi) {
  const response = await fetch(OPENALEX + "/works/https://doi.org/" + encodeURIComponent(doi));
  if (!response.ok) throw new Error("OpenAlex پاسخ " + response.status + " برگرداند.");
  return {...await response.json(), _provider:"OpenAlex"};
}
async function searchOpenAlex(query) {
  const params = new URLSearchParams({
    search:query, per_page:"10",
    select:"id,doi,display_name,title,publication_date,publication_year,authorships,primary_location,best_oa_location,open_access,referenced_works,keywords,topics,type,abstract_inverted_index,cited_by_count"
  });
  const response = await fetch(OPENALEX + "/works?" + params.toString());
  if (!response.ok) throw new Error("OpenAlex پاسخ " + response.status + " برگرداند.");
  const data = await response.json();
  return (data.results || []).map(item => ({...item,_provider:"OpenAlex"}));
}
async function getOpenAlexReferences(ids) {
  const cleanIds = [...new Set(ids.map(value => String(value).split("/").pop()).filter(value => /^W\d+$/.test(value)))].slice(0,60);
  if (!cleanIds.length) return [];
  const params = new URLSearchParams({
    filter:"openalex:" + cleanIds.join("|"), per_page:String(cleanIds.length),
    select:"id,doi,display_name,title,publication_date,publication_year,authorships,primary_location,best_oa_location,open_access,keywords,topics,type,abstract_inverted_index,cited_by_count"
  });
  const response = await fetch(OPENALEX + "/works?" + params.toString());
  if (!response.ok) throw new Error("دریافت منابع OpenAlex ناموفق بود: " + response.status);
  const data = await response.json();
  return (data.results || []).map(item => ({...item,_provider:"OpenAlex"}));
}
async function loadPdfJs() {
  if (window.pdfjsLib) return window.pdfjsLib;
  if (!pdfJsPromise) {
    pdfJsPromise = (async () => {
      if (typeof DecompressionStream !== "function") throw new Error("مرورگر از بازکردن محلی بستهٔ PDF.js پشتیبانی نمی‌کند؛ مرورگر را به‌روز کنید.");
      const loadGzipParts = async (prefix, count) => {
        const parts = await Promise.all(Array.from({length:count}, async (_,index) => {
          const filename = prefix + "-" + String(index).padStart(2,"0") + ".b64";
          const response = await fetch("./vendor/pdfjs/parts/" + filename, {cache:"force-cache"});
          if (!response.ok) throw new Error("بارگذاری جزء PDF.js ناموفق بود: " + filename);
          return (await response.text()).replace(/\s+/g,"");
        }));
        const binary = atob(parts.join(""));
        const compressed = new Uint8Array(binary.length);
        for (let index=0; index<binary.length; index++) compressed[index] = binary.charCodeAt(index);
        const stream = new Blob([compressed]).stream().pipeThrough(new DecompressionStream("gzip"));
        return new Uint8Array(await new Response(stream).arrayBuffer());
      };
      const [moduleBytes,workerBytes] = await Promise.all([
        loadGzipParts("pdf-mjs",14),
        loadGzipParts("pdf-worker",36)
      ]);
      const moduleUrl = URL.createObjectURL(new Blob([moduleBytes],{type:"text/javascript"}));
      const workerUrl = URL.createObjectURL(new Blob([workerBytes],{type:"text/javascript"}));
      const lib = await import(moduleUrl);
      lib.GlobalWorkerOptions.workerSrc = workerUrl;
      window.__gkePdfJsUrls = [moduleUrl,workerUrl];
      window.pdfjsLib = lib;
      return lib;
    })().catch(error => { pdfJsPromise = null; throw error; });
  }
  return pdfJsPromise;
}
async function extractPdfMetadata(file) {
  if (file.size > 50 * 1024 * 1024) throw new Error("حجم PDF از سقف ۵۰ مگابایت بیشتر است.");
  const pdfjs = await loadPdfJs();
  const bytes = new Uint8Array(await file.arrayBuffer());
  const loadingTask = pdfjs.getDocument({data:bytes, isEvalSupported:false, useSystemFonts:true});
  const pdf = await loadingTask.promise;
  try {
    const metadata = await pdf.getMetadata().catch(() => null);
    const pageTexts = [];
    const titleLines = [];
    const pagesToRead = Math.min(pdf.numPages, 12);
    const plausibleTitle = value => {
      const line = String(value || "").replace(/\s+/g," ").trim();
      return line.length >= 12 && line.length <= 190 && /[A-Za-z\u0600-\u06FF]{2}/.test(line) &&
        !/@|10\.\d{4,9}\//.test(line) &&
        !/provided proper attribution|permission to reproduce|reproduce the tables|tables and figures|journalistic|scholarly works|all rights reserved|copyright|terms and conditions|creative commons|license agreement|received|accepted|published online|arxiv:|^abstract$|^references$/i.test(line) &&
        !/^(?:google brain|google research|university of|department of|school of|institute of|laboratory|corresponding author)/i.test(line);
    };
    for (let pageNumber = 1; pageNumber <= pagesToRead; pageNumber++) {
      const page = await pdf.getPage(pageNumber);
      const content = await page.getTextContent();
      const buckets = [];
      for (const item of content.items) {
        const value = String(item.str || "").trim();
        if (!value) continue;
        const y = Number(item.transform?.[5] || 0);
        let bucket = buckets.find(group => Math.abs(group.y - y) < 2.2);
        if (!bucket) { bucket = {y,items:[]}; buckets.push(bucket); }
        bucket.items.push({x:Number(item.transform?.[4] || 0),value});
      }
      const lines = buckets.sort((a,b)=>b.y-a.y).map(group => group.items.sort((a,b)=>a.x-b.x).map(item=>item.value).join(" ").replace(/\s+/g," ").trim()).filter(Boolean);
      const pageText = lines.join("\n");
      pageTexts.push(pageText);
      if (pageNumber === 1) {
        const beforeAbstract = lines.slice(0, Math.max(1, lines.findIndex(line => /^abstract\b/i.test(line)) < 0 ? lines.length : lines.findIndex(line => /^abstract\b/i.test(line))));
        titleLines.push(...beforeAbstract.filter(plausibleTitle));
      }
      page.cleanup();
      const firstPageDoi = pageNumber === 1 ? doiFromText(pageText) : "";
      if (firstPageDoi || titleLines.length) break;
    }
    const extracted = pageTexts.join("\n");
    const metadataTitle = String(metadata?.info?.Title || "").trim();
    const title = plausibleTitle(metadataTitle) ? metadataTitle : (titleLines[0] || "");
    return {doi:doiFromText(pageTexts[0] || "") || doiFromText(extracted), title, pages:pdf.numPages, pagesRead:pageTexts.length};
  } finally {
    await loadingTask.destroy();
  }
}
function normalizedTitle(item) {
  return firstTitle(item).toLocaleLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^\p{L}\p{N}]+/gu," ").trim();
}
function relevanceScore(item, query) {
  const title = normalizedTitle(item), q = String(query || "").toLocaleLowerCase().normalize("NFKD").replace(/[\u0300-\u036f]/g,"").replace(/[^\p{L}\p{N}]+/gu," ").trim();
  if (!title || !q) return 0;
  if (title === q) return 100;
  if (title.includes(q)) return 90;
  const words = [...new Set(q.split(/\s+/).filter(word => word.length > 2))];
  if (!words.length) return 0;
  const matched = words.filter(word => title.includes(word)).length;
  return Math.round(70 * matched / words.length);
}
function mergeSearchResults(openAlexItems, crossrefItems, query) {
  const combined = [...openAlexItems, ...crossrefItems.map(item => ({...item,_provider:"Crossref"}))];
  const seen = new Set(), unique = [];
  for (const item of combined) {
    const doi = doiOf(item).toLowerCase();
    const key = doi || normalizedTitle(item);
    if (!key || seen.has(key)) continue;
    seen.add(key);
    item._queryScore = relevanceScore(item, query);
    unique.push(item);
  }
  const citations = item => Number(item?.cited_by_count ?? item?.["is-referenced-by-count"] ?? 0);
  return unique.sort((a,b) => b._queryScore-a._queryScore || citations(b)-citations(a) || (a._provider === "OpenAlex" ? -1 : 1)).slice(0,14);
}
async function search(query) {
  query = String(query || "").trim();
  if (!query) { setMessage("برای شروع، عنوان مقاله، نام نویسنده، موضوع یا DOI را وارد کنید."); return; }
  state.query = query; state.busy = true;
  $("atlasQuery").value = query;
  setMessage("در حال جست‌وجو در Crossref و OpenAlex…");
  $("atlasSearchResults").innerHTML = "";
  try {
    const doi = cleanDoi(query);
    let crossrefItems = [], openAlexItems = [];
    if (/^10\.\d{4,9}\//i.test(doi) && !/[\s]/.test(doi)) {
      const [cr,oa] = await Promise.allSettled([getByDoi(doi),getOpenAlexByDoi(doi)]);
      if (cr.status === "fulfilled") crossrefItems = [cr.value];
      if (oa.status === "fulfilled") openAlexItems = [oa.value];
    } else {
      const crossrefRequest = (async()=>{
        const params = new URLSearchParams({"query.bibliographic":query,rows:"10",select:"DOI,title,author,issued,published,publisher,container-title,type,URL,link,reference,subject,abstract,is-referenced-by-count"});
        const data = await fetchCrossref(API + "/works?" + params.toString());
        return data.message?.items || [];
      })();
      const [cr,oa] = await Promise.allSettled([crossrefRequest,searchOpenAlex(query)]);
      if (cr.status === "fulfilled") crossrefItems = cr.value;
      if (oa.status === "fulfilled") openAlexItems = oa.value;
      if (cr.status === "rejected" && oa.status === "rejected") throw new Error("Crossref و OpenAlex در دسترس نبودند.");
    }
    state.results = mergeSearchResults(openAlexItems,crossrefItems,query);
    renderResults();
    const providers = [...new Set(state.results.map(providerOf))].join(" و ");
    setMessage(state.results.length ? pretty(state.results.length) + " نتیجه از " + providers + "؛ عنوان و نویسنده را با مقالهٔ موردنظر تطبیق دهید و سپس نتیجه را انتخاب کنید." : "نتیجه‌ای با این عبارت پیدا نشد. عنوان دقیق‌تر یا DOI را امتحان کنید.");
  } catch (error) {
    setMessage("جست‌وجو ناموفق بود: " + error.message + " اتصال اینترنت و دسترسی مرورگر به APIهای Crossref و OpenAlex را بررسی کنید.", true);
  } finally { state.busy = false; }
}
function pretty(n) {
  return new Intl.NumberFormat(window.GKE_I18N?.getLanguage?.() === "fa" ? "fa-IR" : "en-US").format(n);
}
function setMessage(message, error=false) {
  const node = $("atlasMessage");
  if (node) { node.textContent = message; node.classList.toggle("error", !!error); }
}
function renderResults() {
  const holder = $("atlasSearchResults");
  if (!state.results.length) { holder.innerHTML = ""; return; }
  holder.innerHTML = '<div class="atlas-results-heading">نتایج جست‌وجو <span>' + pretty(state.results.length) + '</span></div>' +
    state.results.map((item,index) => {
      const doi = doiOf(item);
      return '<button type="button" class="atlas-result-card" data-atlas-result="' + index + '">' +
        '<strong>' + esc(firstTitle(item)) + '</strong>' +
        '<span>' + esc(authorsOf(item)) + ' · ' + esc(yearOf(item)) + '</span>' +
        '<small>' + esc(journalOf(item)) + (doi ? ' · DOI: ' + esc(doi) : ' · DOI در فراداده ثبت نشده') + ' · ' + esc(providerOf(item)) + '</small></button>';
    }).join("");
  holder.querySelectorAll("[data-atlas-result]").forEach(button => button.addEventListener("click", () => selectWork(Number(button.dataset.atlasResult))));
}
async function selectWork(index) {
  const work = state.results[index];
  if (!work) return;
  await buildAtlas(work);
}
async function buildAtlas(work) {
  state.work = work;
  state.selected = "root";
  state.references = [];
  $("atlasMap").hidden = false;
  $("atlasDetailPanel").hidden = false;
  $("atlasRootNode").innerHTML = '<small>مقالهٔ مبنا · ' + esc(providerOf(work)) + '</small><strong>' + esc(firstTitle(work)) + '</strong><span>' + esc(authorsOf(work)) + ' · ' + esc(yearOf(work)) + '</span>';
  $("atlasRefs").innerHTML = '<p class="atlas-empty">در حال دریافت فهرست مراجع ثبت‌شده…</p>';
  renderDetail(work, "مقالهٔ مبنا");
  setMessage("فرادادهٔ مقاله دریافت شد؛ در حال ساخت نقشهٔ ارجاعات…");
  let refs = Array.isArray(work.reference) ? work.reference.slice(0,60) : [];
  let referenceCount = Number(work["references-count"] ?? work["reference-count"] ?? refs.length);
  let openAlexWork = work._provider === "OpenAlex" ? work : null;
  if (!openAlexWork) {
    const rootDoi = doiOf(work);
    if (rootDoi) {
      try { openAlexWork = await getOpenAlexByDoi(rootDoi); work._openAlex = openAlexWork; }
      catch {}
    }
  }
  if (work._provider === "OpenAlex" || !refs.length) {
    if (openAlexWork?.referenced_works?.length) {
      const ids = openAlexWork.referenced_works.slice(0,60);
      try {
        const referenced = await getOpenAlexReferences(ids);
        const byId = new Map(referenced.map(item => [item.id,item]));
        state.references = ids.map((id,index) => {
          const resolved = byId.get(id) || null;
          return {index,doi:doiOf(resolved),raw:id,title:"",author:"",year:"",resolved,openAlex:resolved,source:"OpenAlex"};
        });
        referenceCount = openAlexWork.referenced_works.length;
      } catch {
        state.references = ids.map((id,index)=>({index,doi:"",raw:id,title:"",author:"",year:"",resolved:null,source:"OpenAlex"}));
      }
    }
  }
  if (!state.references.length && refs.length) {
    state.references = refs.map((ref,index) => ({
      index, doi:cleanDoi(ref.DOI || ref.doi || ""), raw:ref.unstructured || "",
      title:text(ref["article-title"]) || ref["series-title"] || ref["volume-title"] || "",
      author:ref.author || "", year:ref.year || "", resolved:null, openAlex:null, source:"Crossref"
    }));
  }
  if (state.uploadedPdf && state.uploadedName) work._uploadedPdf = state.uploadedPdf;
  renderAtlas();
  renderDetail(work, "مقالهٔ مبنا");
  const unresolvedCount = state.references.filter(ref => !ref.doi && !ref.resolved).length;
  const visibleCount = state.references.length;
  const limitNote = referenceCount > visibleCount
    ? "؛ " + pretty(referenceCount) + " ارجاع ثبت شده و " + pretty(visibleCount) + " گرهٔ نخست روی نقشه نمایش داده می‌شود."
    : "؛ " + pretty(visibleCount) + " گره روی نقشه نمایش داده می‌شود.";
  const refProvider = state.references[0]?.source || (work._provider === "OpenAlex" ? "OpenAlex" : "Crossref");
  setMessage(visibleCount ? pretty(referenceCount || visibleCount) + " ارجاع در " + refProvider + " گزارش شده" + limitNote + " برای مشاهدهٔ مشخصات، هر گره را انتخاب کنید. " + (unresolvedCount ? pretty(unresolvedCount) + " ارجاع هنوز به رکورد مستقل تطبیق نیافته است." : "") : "برای این رکورد، فهرست مراجع در فرادادهٔ موجود نیست. این به معنی نبود ارجاع در متن مقاله نیست.");
}
function referenceTitle(ref) {
  return firstTitle(ref.resolved) !== "عنوان در فراداده ثبت نشده است" ? firstTitle(ref.resolved) :
    ref.title || (ref.raw ? ref.raw.slice(0,180) : "ارجاع بدون عنوان ساخت‌یافته");
}
function renderAtlas() {
  const work = state.work;
  $("atlasRootNode").innerHTML = '<small>مقالهٔ مبنا · ' + esc(providerOf(work)) + '</small><strong>' + esc(firstTitle(work)) + '</strong><span>' + esc(authorsOf(work)) + ' · ' + esc(yearOf(work)) + '</span>';
  if (!state.references.length) {
    $("atlasRefs").innerHTML = '<p class="atlas-empty">Crossref برای این رکورد، فهرست References ساخت‌یافته‌ای ارائه نکرده است. از لینک DOI یا صفحهٔ ناشر، متن مقاله را بررسی کنید.</p>';
  } else {
    $("atlasRefs").innerHTML = state.references.map(ref => {
      const title = referenceTitle(ref);
      const authors = ref.resolved ? authorsOf(ref.resolved) : (ref.author || "نویسنده در فرادادهٔ ارجاع نیامده");
      const year = ref.resolved ? yearOf(ref.resolved) : (ref.year || "تاریخ نامشخص");
      const hasRecord = !!ref.resolved;
      const status = hasRecord ? ("رکورد مستقل · " + (ref.source || providerOf(ref.resolved))) : (ref.doi ? "دارای DOI · رکورد تکمیلی موجود نیست" : "ارجاع خام / تطبیق‌نیافته");
      return '<button type="button" class="atlas-ref-node ' + (state.selected === "ref-" + ref.index ? "selected" : "") + '" data-atlas-ref="' + ref.index + '">' +
        '<span class="atlas-ref-top"><i></i><small>' + status + '</small></span>' +
        '<strong>' + esc(title) + '</strong><span>' + esc(authors) + ' · ' + esc(year) + '</span>' +
        '<small>' + (ref.doi ? 'DOI: ' + esc(ref.doi) : "DOI در فرادادهٔ ارجاع وجود ندارد") + '</small></button>';
    }).join("");
    $("atlasRefs").querySelectorAll("[data-atlas-ref]").forEach(button => button.addEventListener("click", async () => {
      const index = Number(button.dataset.atlasRef);
      const ref = state.references[index];
      if (!ref) return;
      state.selected = "ref-" + index;
      renderAtlas();
      renderDetail(ref.resolved || ref, ref.resolved ? "مقالهٔ ارجاع‌شده" : "متن ارجاع ثبت‌شده", ref);
      if (ref.doi && !ref.resolved && !ref.loading) {
        ref.loading = true;
        setMessage("در حال دریافت فراداده برای DOI " + ref.doi + "…");
        try {
          const results = await Promise.allSettled([getByDoi(ref.doi),getOpenAlexByDoi(ref.doi)]);
          if (results[0].status === "fulfilled") ref.resolved = results[0].value;
          if (results[1].status === "fulfilled") ref.openAlex = results[1].value;
          if (ref.resolved && ref.openAlex) ref.resolved._openAlex = ref.openAlex;
          if (!ref.resolved && ref.openAlex) ref.resolved = ref.openAlex;
          setMessage(ref.resolved ? "فرادادهٔ مرجع دریافت شد. DOI و مسیر PDF موجود در منابع ثبت‌شده را در جزئیات ببینید." : "رکورد تکمیلی در منابع فراداده پیدا نشد؛ DOI و متن اصلی ارجاع حفظ شده است.", !ref.resolved);
        } catch (error) {
          setMessage("رکورد تکمیلی این DOI در Crossref در دسترس نبود؛ متن اصلی ارجاع و پیوند DOI حفظ شده است.", true);
        } finally { ref.loading = false; }
        if (state.selected === "ref-" + index) renderDetail(ref.resolved || ref, ref.resolved ? "مقالهٔ ارجاع‌شده" : "متن ارجاع ثبت‌شده", ref);
      }
    }));
  }
  $("atlasRootNode").onclick = () => { state.selected = "root"; renderAtlas(); renderDetail(work,"مقالهٔ مبنا"); };
  drawEdges();
}
function drawEdges() {
  const map = $("atlasMap"), svg = $("atlasEdges");
  if (!map || !svg || map.hidden) return;
  const width = map.clientWidth, height = map.scrollHeight;
  svg.setAttribute("viewBox","0 0 " + width + " " + height);
  svg.setAttribute("width",width); svg.setAttribute("height",height);
  const root = $("atlasRootNode").getBoundingClientRect(), mapRect = map.getBoundingClientRect();
  const x1 = root.left - mapRect.left + root.width/2, y1 = root.bottom - mapRect.top;
  const paths = [];
  map.querySelectorAll(".atlas-ref-node").forEach(node => {
    const rect = node.getBoundingClientRect();
    const x2 = rect.left - mapRect.left + rect.width/2, y2 = rect.top - mapRect.top;
    const curve = Math.max(34, (y2-y1)*0.46);
    const refIndex = Number(node.dataset.atlasRef);
    const ref = state.references[refIndex];
    const cls = ref?.doi ? "citation-line-doi" : "citation-line-unmatched";
    paths.push('<path class="' + cls + '" d="M ' + x1 + ' ' + y1 + ' C ' + x1 + ' ' + (y1+curve) + ', ' + x2 + ' ' + (y2-curve) + ', ' + x2 + ' ' + y2 + '"/>');
  });
  svg.innerHTML = paths.join("");
}
function renderDetail(item, kind, ref=null) {
  const doi = doiOf(item) || ref?.doi || "";
  const resolved = !!doi;
  const oa = item?._openAlex || ref?.openAlex || (providerOf(item) === "OpenAlex" ? item : null);
  const pdf = item?._uploadedPdf || pdfUrl(item) || oa?.best_oa_location?.pdf_url || (oa?.locations || []).find(location => location.pdf_url)?.pdf_url || "";
  const publisher = publisherUrl(item);
  const subjects = subjectsOf(item);
  const date = publicationDate(item);
  const abstract = abstractOf(item);
  const rawCandidate = ref?.raw || item?.raw || "";
  const raw = /^https?:\/\/openalex\.org\//i.test(rawCandidate) ? "" : rawCandidate;
  const detailTitle = ref && !doiOf(item) && !item?.display_name ? referenceTitle(ref) : firstTitle(item);
  const links = [];
  if (item?.id?.startsWith?.("https://openalex.org/")) links.push('<a class="atlas-access-link" href="' + esc(item.id) + '" target="_blank" rel="noopener noreferrer">رکورد OpenAlex ↗</a>');
  if (doi) links.push('<a class="atlas-access-link" href="' + esc(doiUrl(doi)) + '" target="_blank" rel="noopener noreferrer">صفحهٔ DOI ↗</a>');
  if (publisher && publisher !== doiUrl(doi)) links.push('<a class="atlas-access-link" href="' + esc(publisher) + '" target="_blank" rel="noopener noreferrer">صفحهٔ ناشر ↗</a>');
  if (pdf) links.push('<a class="atlas-access-link pdf" href="' + esc(pdf) + '" target="_blank" rel="noopener noreferrer">دسترسی به PDF ↗</a>');

  if (!links.length && raw) links.push('<a class="atlas-access-link" href="' + esc(crossrefSearchUrl(raw)) + '" target="_blank" rel="noopener noreferrer">جست‌وجوی این ارجاع در Crossref ↗</a>');
  $("atlasDetailPanel").innerHTML =
    '<div class="atlas-detail-kicker">' + esc(kind) + '</div>' +
    '<h2>' + esc(detailTitle) + '</h2>' +
    '<div class="atlas-detail-meta"><span><small>نویسنده</small><b>' + esc(authorsOf(item)) + '</b></span>' +
    '<span><small>تاریخ انتشار ثبت‌شده</small><b dir="ltr" translate="no">' + esc(date) + '</b></span>' +
    '<span><small>نشریه / ناشر</small><b>' + esc(journalOf(item)) + '</b></span>' +
    '<span><small>نوع اثر</small><b>' + esc(text(item?.type) || "ثبت نشده") + '</b></span></div>' +
    (doi ? '<div class="atlas-doi-row"><small>DOI</small><code dir="ltr">' + esc(doi) + '</code></div>' : '<div class="atlas-unverified">این ارجاع در فرادادهٔ موجود DOI ندارد یا هنوز به رکورد مستقل تطبیق نیافته است.</div>') +
    (subjects.length ? '<div class="atlas-tags"><small>برچسب‌های ثبت‌شده</small><div>' + subjects.map(tag => '<span>' + esc(tag) + '</span>').join("") + '</div></div>' : '') +
    (abstract ? '<div class="atlas-abstract"><h3>چکیدهٔ ثبت‌شده</h3><p>' + esc(abstract.slice(0,1500)) + (abstract.length > 1500 ? "…" : "") + '</p></div>' : (raw ? '<div class="atlas-abstract"><h3>متن ارجاع اصلی</h3><p>' + esc(raw) + '</p></div>' : '<p class="atlas-empty">چکیده در فرادادهٔ این اثر ثبت نشده است.</p>')) +
    '<div class="atlas-access"><h3>مسیرهای دسترسی</h3>' + (links.join("") || '<p class="atlas-empty">پیوند مستقیم در فراداده ثبت نشده؛ DOI یا عنوان را برای دسترسی ناشر بررسی کنید.</p>') + '</div>' +
    '<p class="atlas-provenance">فراداده: ' + esc(providerOf(item)) + (oa && providerOf(item) !== "OpenAlex" ? ' · اطلاعات دسترسی آزاد و مراجع تکمیلی: OpenAlex' : '') + '. اطلاعات نویسنده، تاریخ، برچسب و فهرست ارجاعات تابع کیفیت فرادادهٔ ثبت‌شده هستند.</p>';
}
async function importFile(file) {
  if (!file) return;
  if (state.uploadedPdf) URL.revokeObjectURL(state.uploadedPdf);
  state.uploadedPdf = null; state.uploadedName = "";
  const name = file.name || "مقاله";
  let doi = "", title = "";
  try {
    if (file.type === "application/pdf" || name.toLowerCase().endsWith(".pdf")) {
      setMessage("در حال استخراج عنوان و DOI از PDF در همین مرورگر…");
      const extracted = await extractPdfMetadata(file);
      doi = extracted.doi;
      state.uploadedPdf = URL.createObjectURL(file); state.uploadedName = name;
      title = extracted.title || "";
      $("atlasImportStatus").textContent = "متن " + pretty(extracted.pagesRead) + " صفحه از PDF در مرورگر خوانده شد؛ " + (doi ? "DOI تشخیص داده شد." : (extracted.title ? "عنوان مقاله تشخیص داده شد." : "عنوان قابل‌اعتماد پیدا نشد؛ عنوان مقاله را دستی وارد کنید."));
    } else {
      const raw = await file.text();
      doi = doiFromText(raw);
      const ext = name.split(".").pop().toLowerCase();
      if (ext === "json") {
        const data = JSON.parse(raw);
        const item = Array.isArray(data) ? data[0] : data;
        title = item?.title || item?.name || item?.["article-title"] || "";
        doi = cleanDoi(item?.DOI || item?.doi || doi);
      } else if (ext === "ris" || /^TY\s{2}-/m.test(raw)) {
        title = (raw.match(/^TI\s{2}-\s*(.+)$/m) || raw.match(/^T1\s{2}-\s*(.+)$/m) || [,""])[1];
        doi = cleanDoi((raw.match(/^DO\s{2}-\s*(.+)$/m) || [,""])[1] || doi);
      } else if (ext === "bib" || /@\w+\s*\{/i.test(raw)) {
        title = (raw.match(/title\s*=\s*[{"']([^}"']+)/i) || [,""])[1];
        doi = cleanDoi((raw.match(/doi\s*=\s*[{"']([^}"']+)/i) || [,""])[1] || doi);
      } else {
        const lines = raw.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
        title = lines.find(line=>!/^doi\s*:/i.test(line)) || "";
      }
    }
    const query = doi || title;
    if (!query) {
      $("atlasImportStatus").textContent = "فایل «" + name + "» در همین دستگاه خوانده شد؛ DOI یا عنوان قابل‌اعتماد پیدا نشد. عنوان مقاله یا DOI را در کادر جست‌وجو وارد کنید.";
      setMessage("PDF خوانده شد، اما عنوان/DOI مطمئنی در آن تشخیص داده نشد. برای جلوگیری از نتیجهٔ اشتباه، جست‌وجوی خودکار انجام نشد.", true);
      return;
    }
    $("atlasImportStatus").textContent = "فایل «" + name + "» در همین دستگاه خوانده شد؛ برای تطبیق فراداده جست‌وجو آغاز می‌شود.";
    await search(query);
  } catch (error) {
    $("atlasImportStatus").textContent = "خواندن فایل ناموفق بود: " + error.message;
  }
}
function init() {
  $("atlasSearchButton").addEventListener("click", () => search($("atlasQuery").value));
  $("atlasQuery").addEventListener("keydown", event => { if (event.key === "Enter") search($("atlasQuery").value); });
  $("atlasUpload").addEventListener("change", event => importFile(event.target.files?.[0]));
  $("atlasClearButton").addEventListener("click", () => {
    state.work = null; state.references = []; state.results = []; state.selected = "root";
    if (state.uploadedPdf) URL.revokeObjectURL(state.uploadedPdf); state.uploadedPdf = null; state.uploadedName = "";
    $("atlasQuery").value = ""; $("atlasSearchResults").innerHTML = ""; $("atlasMap").hidden = true; $("atlasDetailPanel").innerHTML = '<p class="atlas-empty">برای دیدن جزئیات، یک مقاله یا ارجاع را انتخاب کنید.</p>';
    $("atlasImportStatus").textContent = ""; setMessage("اطلس پاک شد. عنوان مقاله یا DOI تازه‌ای وارد کنید.");
  });
  window.addEventListener("gke:view-changed", event => { if (event.detail?.view === "atlas" && state.work) requestAnimationFrame(drawEdges); });
  window.addEventListener("resize", () => { if (!$("view-atlas").hidden) drawEdges(); });
}
window.GKE_ATLAS = {search, init, importFile};
init();
})();