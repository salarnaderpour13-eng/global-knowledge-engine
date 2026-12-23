"""Corpus-wide concept co-occurrence network with transparent, typed edges."""
import csv, json, re, hashlib
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from gke.discipline_reception import norm

ROOT=Path(__file__).resolve().parents[2]
CORPUS=ROOT/'data/processed/unified_corpus.jsonl'
REPORTS=ROOT/'reports'; PROCESSED=ROOT/'data/processed'
STOP={'the','and','for','with','from','that','this','are','was','were','into','about','between','through','using','based','study','studies','results','method','methods','model','models','paper','research'}

def _xml(value):
    return str(value).replace('&','&amp;').replace('<','&lt;').replace('>','&gt;').replace('\"','&quot;').replace("'",'&apos;')

def build_concept_network(top_k=100, min_edge_frequency=2, max_edges=5000, start_year=None, end_year=None):
    if not 1 <= top_k <= 1000: raise ValueError('top_k must be 1..1000')
    if min_edge_frequency < 1 or max_edges < 1: raise ValueError('edge thresholds must be positive')
    if start_year is not None and end_year is not None and start_year > end_year: raise ValueError('start_year must be <= end_year')
    if not CORPUS.exists(): raise SystemExit('Unified corpus not found; build corpus first.')
    docs=[]; freq=Counter(); source_doc_totals=Counter(); source_concept_freq=Counter(); pair_freq=Counter(); concept_meta={}
    with CORPUS.open(encoding='utf-8') as f:
        for line in f:
            if not line.strip(): continue
            d=json.loads(line)
            year=d.get('publication_year')
            # Date filtering uses explicit bibliographic publication_year only; undated
            # and differently-basis dates are excluded rather than guessed.
            if start_year is not None or end_year is not None:
                if not isinstance(year, int): continue
                if start_year is not None and year < start_year: continue
                if end_year is not None and year > end_year: continue
            docs.append(d)
            sources=d.get('sources') or ([d.get('source')] if d.get('source') else ['unspecified'])
            sources=sorted(set(map(str,sources))) or ['unspecified']
            for source in sources: source_doc_totals[source]+=1
            vals=[]
            for raw in (d.get('topics') or [])+(d.get('keywords') or []):
                label=str(raw).strip(); key=norm(label)
                if len(key)<3 or key in STOP: continue
                if key not in concept_meta: concept_meta[key]=label
                vals.append(key)
            concepts=sorted(set(vals))
            freq.update(concepts)
            for source in sources:
                for concept in concepts: source_concept_freq[(source,concept)]+=1
    balanced_score={k:sum(source_concept_freq[(src,k)]/max(total,1) for src,total in source_doc_totals.items()) for k in freq}
    ranked_concepts=sorted(freq,key=lambda k:(-balanced_score[k],-freq[k],k))
    chosen=set(ranked_concepts[:top_k])
    for d in docs:
        vals=set()
        for raw in (d.get('topics') or [])+(d.get('keywords') or []):
            key=norm(str(raw))
            if key in chosen: vals.add(key)
        vals=sorted(vals)
        for i,a in enumerate(vals):
            for b in vals[i+1:]: pair_freq[(a,b)]+=1
    nodes=[]
    for key in ranked_concepts[:top_k]:
        n=freq[key]
        nodes.append({'id':'c_'+hashlib.sha1(key.encode('utf-8')).hexdigest()[:12], 'concept_key':key,'label':concept_meta[key], 'kind':'corpus_concept','document_frequency':n,'corpus_prevalence_pct':round(100*n/max(len(docs),1),4),'source_balanced_score':round(balanced_score[key],8),'source_coverage_count':sum(1 for src in source_doc_totals if source_concept_freq[(src,key)]>0)})
    id_by_key={x['concept_key']:x['id'] for x in nodes}
    ranked=[(a,b,n) for (a,b),n in pair_freq.items() if n>=min_edge_frequency]
    ranked.sort(key=lambda x:(-x[2],x[0],x[1])); ranked=ranked[:max_edges]
    edges=[{'id':f'e{i+1}','source':id_by_key[a],'target':id_by_key[b],'relation':'co_occurs_in_same_corpus_record','document_frequency':n,'weight':n,'normalized_jaccard':round(n/(freq[a]+freq[b]-n),6)} for i,(a,b,n) in enumerate(ranked)]
    # Mermaid export is intentionally capped for legibility.
    mermaid=['graph TD']
    for node in nodes: mermaid.append(f"  {node['id']}[{node['label'].replace('[','(').replace(']',')')[:90]}]")
    for e in edges[:250]: mermaid.append(f"  {e['source']} ---|{e['document_frequency']} records| {e['target']}")
    graph={'schema_version':'1.0','generated_at_utc':datetime.now(timezone.utc).isoformat(),'corpus_documents':len(docs),'top_k':top_k,'date_filter':{'start_year':start_year,'end_year':end_year,'field':'publication_year','undated_policy':'excluded when a date filter is active'},'ranking_method':'source-balanced prevalence: sum of each source-specific concept prevalence; raw document frequency retained separately','source_document_totals':dict(source_doc_totals),'min_edge_frequency':min_edge_frequency,'nodes':nodes,'edges':edges,'edge_semantics':'Metadata concepts co-occur in the same corpus record. This does not mean that one concept proves, causes, entails, or historically influences another.','limitations':['Coverage is limited to the current unified corpus and its available topic/keyword metadata.','Concept labels are source-provided and are not yet reconciled to a multilingual canonical ontology.','Edges count records, not full-text mentions or causal relations.','No citation, proof, acceptance, or refutation edge is inferred from co-occurrence.']}
    REPORTS.mkdir(exist_ok=True); PROCESSED.mkdir(exist_ok=True)
    (REPORTS/'global_concept_network.json').write_text(json.dumps(graph,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    (REPORTS/'global_concept_network.mmd').write_text('\n'.join(mermaid)+'\n',encoding='utf-8')
    graphml=['<?xml version=\"1.0\" encoding=\"UTF-8\"?>','<graphml xmlns=\"http://graphml.graphdrawing.org/xmlns\"><key id=\"label\" for=\"node\" attr.name=\"label\" attr.type=\"string\"/><key id=\"frequency\" for=\"node\" attr.name=\"document_frequency\" attr.type=\"int\"/><key id=\"weight\" for=\"edge\" attr.name=\"document_frequency\" attr.type=\"int\"/><graph id=\"GKE\" edgedefault=\"undirected\">']
    for n in nodes: graphml.append('<node id=\"{}\"><data key=\"label\">{}</data><data key=\"frequency\">{}</data></node>'.format(n['id'],_xml(n['label']),n['document_frequency']))
    for e in edges: graphml.append('<edge id=\"{}\" source=\"{}\" target=\"{}\"><data key=\"weight\">{}</data></edge>'.format(e['id'],e['source'],e['target'],e['document_frequency']))
    graphml.append('</graph></graphml>'); (REPORTS/'global_concept_network.graphml').write_text('\n'.join(graphml)+'\n',encoding='utf-8')
    with (PROCESSED/'global_concept_edges.csv').open('w',encoding='utf-8',newline='') as f:
        w=csv.DictWriter(f,fieldnames=['source','target','relation','document_frequency','normalized_jaccard']); w.writeheader()
        for e in edges: w.writerow({k:e[k] for k in w.fieldnames})
    return {'report':'reports/global_concept_network.json','diagram':'reports/global_concept_network.mmd','graphml':'reports/global_concept_network.graphml','edges_csv':'data/processed/global_concept_edges.csv','corpus_documents':len(docs),'date_filter':{'start_year':start_year,'end_year':end_year},'node_count':len(nodes),'edge_count':len(edges),'nodes':nodes[:15],'top_edges':edges[:20]}
