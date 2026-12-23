#!/usr/bin/env python3
"""Generate UTF-8 C++ data tables for the native Windows client."""
import json
from pathlib import Path
from collections import Counter

ROOT=Path(__file__).resolve().parents[1]
DATA=json.loads((ROOT/"web/data/gke-dashboard.json").read_text(encoding="utf-8"))
N=DATA["network"]
H=DATA["history"]
C=DATA["catalogue"]
COR=DATA["corpus"]
EV=DATA["evidence"]

def cpp(s):
    s=str(s if s is not None else "")
    return '"'+s.replace('\\','\\\\').replace('"','\\"').replace('\n','\\n').replace('\r','\\r').replace('\t','\\t')+'"'

nodes=N["nodes"]
idx={n["id"]:i for i,n in enumerate(nodes)}
edges=[(idx[e["source"]],idx[e["target"]],int(e.get("document_frequency",0)),float(e.get("normalized_jaccard",0))) for e in N["edges"] if e["source"] in idx and e["target"] in idx]
history=H["records"]
regions=Counter((r.get("region") or "نامشخص") for r in history)
tags=Counter(t for r in history for t in (r.get("taxonomy_tags") or []))
sources=sorted(C["recordsBySource"].items(),key=lambda x:-x[1])
families=sorted(C["recordsByFamily"].items(),key=lambda x:-x[1])
languages=sorted(C["languages"],key=lambda x:-x["count"])[:24]
density=H["density"]
history_categories=Counter(r.get("category", "unknown") for r in history)

out=[]
out += [
'#pragma once',
'// Generated from the current GKE report bundle. Do not edit by hand.',
'struct GKENodeData { const char* id; const char* label; int documents; double prevalence; double score; int sourceCount; };',
'struct GKEEdgeData { int a; int b; int documents; double jaccard; };',
'struct GKEHistoryData { const char* name; const char* category; int startYear; int endYear; const char* region; const char* dateBasis; };',
'struct GKECountData { const char* label; long long count; };',
'struct GKEDensityData { int fromYear; int toYear; int intervals; int events; };',
]
out.append(f'static const int GKE_NODE_COUNT = {len(nodes)};')
out.append('static const GKENodeData GKE_NODES[] = {')
for n in nodes:
    out.append('  {%s,%s,%d,%.8f,%.8f,%d},'%(cpp(n["id"]),cpp(n["label"]),int(n["document_frequency"]),float(n["corpus_prevalence_pct"]),float(n["source_balanced_score"]),int(n["source_coverage_count"])))
out.append('};')
out.append(f'static const int GKE_EDGE_COUNT = {len(edges)};')
out.append('static const GKEEdgeData GKE_EDGES[] = {')
for a,b,d,j in edges: out.append(f'  {{{a},{b},{d},{j:.8f}}},')
out.append('};')
out.append(f'static const int GKE_HISTORY_COUNT = {len(history)};')
out.append('static const GKEHistoryData GKE_HISTORY[] = {')
for r in history:
    out.append('  {%s,%s,%d,%d,%s,%s},'%(cpp(r.get("name","")),cpp(r.get("category","")),int(r.get("start_year_signed") or 0),int(r.get("end_year_signed") or 0),cpp(r.get("region") or "نامشخص"),cpp(r.get("date_basis") or "")))
out.append('};')
for name,items in [('GKE_SOURCES',sources),('GKE_FAMILIES',families),('GKE_LANGUAGES',[(x["code"],x["count"]) for x in languages]),('GKE_REGIONS',regions.most_common(16)),('GKE_TAGS',tags.most_common(16))]:
    out.append(f'static const int {name}_COUNT = {len(items)};')
    out.append(f'static const GKECountData {name}[] = {{')
    for k,v in items: out.append(f'  {{{cpp(k)},{int(v)}}},')
    out.append('};')
out.append(f'static const int GKE_DENSITY_COUNT = {len(density)};')
out.append('static const GKEDensityData GKE_DENSITY[] = {')
for d in density: out.append(f'  {{{int(d["from_year_signed"])},{int(d["to_year_signed"])},{int(d["interval_entry_count"])},{int(d["modern_inscription_event_count"])}}},')
out.append('};')
out.append(f'static const long long GKE_CANONICAL_WORKS = {int(COR["canonicalWorks"])}LL;')
out.append(f'static const long long GKE_HISTORY_RECORDS = {int(H["recordCount"])}LL;')
out.append(f'static const long long GKE_DATED_INTERVALS = {int(H["datedIntervals"])}LL;')
out.append(f'static const long long GKE_DATED_EVENTS = {int(H["datedEvents"])}LL;')
out.append(f'static const long long GKE_UNDATED_PARTIAL = {int(H["undatedOrPartial"])}LL;')
out.append(f'static const long long GKE_RELIGION_RECORDS = {int(history_categories.get("religion_or_religious_movement", 0))}LL;')
out.append(f'static const long long GKE_CULTURE_RECORDS = {int(history_categories.get("culture", 0))}LL;')
out.append(f'static const long long GKE_PHILOSOPHY_RECORDS = {int(history_categories.get("philosophy", 0))}LL;')
out.append(f'static const long long GKE_DATED_METADATA_RECORDS = {int(C["recordsWithDateMetadata"])}LL;')
out.append(f'static const long long GKE_EVIDENCE_DOCUMENTS = {int(EV["documents"])}LL;')
out.append(f'static const long long GKE_CLAIM_CANDIDATES = {int(EV["claimCandidates"])}LL;')
out.append(f'static const long long GKE_CORPUS_DOCUMENTS = {int(N["corpusDocuments"])}LL;')
out.append(f'static const int GKE_GRAPH_TOP_K = {int(N["topK"])};')
out.append(f'static const int GKE_MIN_EDGE_FREQUENCY = {int(N["minimumEdgeFrequency"])};')
out.append(f'static const char* GKE_NETWORK_GENERATED = {cpp(N.get("generatedAt",""))};')
out.append(f'static const char* GKE_HISTORY_GENERATED = {cpp(H.get("generatedAt",""))};')
out.append(f'static const char* GKE_NETWORK_METHOD = {cpp(N.get("rankingMethod",""))};')
out.append(f'static const char* GKE_EDGE_SEMANTICS = {cpp(N.get("edgeSemantics",""))};')
path=ROOT/"windows/gke_native_data.h"
path.write_text("\n".join(out)+"\n",encoding="utf-8")
print(f"Generated {path.relative_to(ROOT)}: {len(nodes)} nodes, {len(edges)} edges, {len(history)} historical records, {path.stat().st_size:,} bytes")
