"""Configurable concept profile and topology export from the local unified corpus.

Counts are document-level lexical/metadata matches, never proof of a claim.
"""
import csv, json, re
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from gke.discipline_reception import norm

ROOT=Path(__file__).resolve().parents[2]
CORPUS=ROOT/'data/processed/unified_corpus.jsonl'
OUT=ROOT/'data/processed'; REPORTS=ROOT/'reports'
DEFAULT_ALIASES={
 'general relativity':['general relativity','general theory of relativity','einstein field equations','general theory'],
 'نسبیت عام':['نسبیت عام','نظریه نسبیت عام','معادلات میدان اینشتین']
}
STOP=set('the and for with from that this are was were into about between through using based study studies results method methods model models paper research theory theories'.split())
CONCEPT_ANCHORS={'relativity','einstein','gravitation','gravitational','gravity','spacetime','space-time','black hole','tensor','cosmology','geodesic','curvature','riemann','schwarzschild','kerr','pulsar','neutron star','lensing','shapiro','perihelion','frame-dragging','quantum gravity','metric','field equation'}
CUES={
 'support_or_confirmation':[r'confirm(?:s|ed|ation)?',r'support(?:s|ed)?',r'consistent with',r'corroborat(?:e|es|ed)',r'validat(?:e|es|ed)',r'verified'],
 'challenge_or_refutation':[r'contradict(?:s|ed|ion)?',r'refut(?:e|es|ed|ation)',r'challenge(?:s|d)?',r'critic(?:ize|ized|ism)',r'disconfirm(?:s|ed)?',r'fail(?:s|ed)? to support'],
 'application_or_use':[r'application',r'applied to',r'implementation',r'used in',r'practical use',r'clinical use'],
 'public_culture':[r'popular culture',r'public discourse',r'media representation',r'public perception',r'everyday life']}


def _contains(text, aliases):
    t=' '+norm(text)+' '
    return [a for a in aliases if ' '+a+' ' in t]


def build_concept_profile(term, aliases=None, top_k=100, max_expansion_rounds=4, min_candidate_frequency=2):
    if not isinstance(top_k,int) or not 1<=top_k<=1000: raise ValueError('top_k must be between 1 and 1000')
    if not isinstance(max_expansion_rounds,int) or not 0<=max_expansion_rounds<=12: raise ValueError('max_expansion_rounds must be between 0 and 12')
    if not isinstance(min_candidate_frequency,int) or min_candidate_frequency<2: raise ValueError('min_candidate_frequency must be at least 2')
    if not CORPUS.exists(): raise SystemExit('Unified corpus not found; build corpus first.')
    alias_values=aliases or DEFAULT_ALIASES.get(term,[])
    alias_values=list(dict.fromkeys([norm(term)]+[norm(x) for x in alias_values if norm(x)]))
    if not alias_values: raise ValueError('At least one search term is required')
    # Read once, then expand through repeatedly co-occurring source keywords/topics.
    docs=[]
    with CORPUS.open(encoding='utf-8') as stream:
        for line in stream:
            if line.strip(): docs.append(json.loads(line))
    def searchable(d):
        return ' '.join([str(d.get('title') or ''),str(d.get('abstract') or ''),' '.join(map(str,d.get('topics') or [])),' '.join(map(str,d.get('keywords') or []))])
    seed_hits={i for i,d in enumerate(docs) if _contains(searchable(d),alias_values)}
    selected=set(seed_hits); expanded_terms=[]; expansion_log=[]
    for round_no in range(1,max_expansion_rounds+1):
        candidate_freq=Counter()
        for i in selected:
            d=docs[i]
            for value in (d.get('topics') or [])+(d.get('keywords') or []):
                phrase=norm(str(value))
                if len(phrase)>=4 and phrase not in alias_values and phrase not in STOP and any(anchor in phrase for anchor in CONCEPT_ANCHORS):
                    candidate_freq[phrase]+=1
        candidates=[x for x,n in candidate_freq.most_common(top_k*3) if n>=min_candidate_frequency and x not in expanded_terms]
        if not candidates:
            expansion_log.append({'round':round_no,'new_records':0,'new_terms':0,'stop':'no_candidate_terms_met_frequency_threshold'})
            break
        new_ids=set()
        for i,d in enumerate(docs):
            if i in selected: continue
            text_norm=' '+norm(searchable(d))+' '
            if any(' '+candidate+' ' in text_norm for candidate in candidates): new_ids.add(i)
        expansion_log.append({'round':round_no,'candidate_terms_considered':len(candidates),'new_records':len(new_ids),'new_terms':min(len(candidates),top_k*3)})
        expanded_terms.extend(candidates)
        if not new_ids:
            expansion_log[-1]['stop']='no_new_records_retrieved'
            break
        selected.update(new_ids)
    matched=[]; keyword_freq=Counter(); discipline_freq=Counter(); year_freq=Counter(); source_freq=Counter(); type_freq=Counter(); cue_counts=Counter(); samples=[]
    for i in sorted(selected):
        d=docs[i]
        hits=_contains(searchable(d),alias_values)
        if not hits: hits=[x for x in expanded_terms if ' '+x+' ' in ' '+norm(searchable(d))+' '][:10]
        matched.append(d.get('canonical_id'))
        for k in set(map(str,(d.get('topics') or [])+(d.get('keywords') or []))): keyword_freq[k]+=1
        for k in (d.get('topics') or []): discipline_freq[str(k)]+=1
        if d.get('publication_year') is not None: year_freq[str(d['publication_year'])]+=1
        source_values=d.get('sources') or ([d.get('source')] if d.get('source') else ['unspecified'])
        for source_value in source_values: source_freq[str(source_value)]+=1
        type_freq[str(d.get('type') or 'unknown')]+=1
        abstract=str(d.get('abstract') or '')
        for category,patterns in CUES.items():
            if any(re.search(p,abstract,re.I) for p in patterns): cue_counts[category]+=1
        if len(samples)<30: samples.append({'canonical_id':d.get('canonical_id'),'title':d.get('title'),'year':d.get('publication_year'),'type':d.get('type'),'source':d.get('source') or d.get('sources') or ['unspecified'],'matched_aliases':hits,'cited_by_count':d.get('cited_by_count',0),'landing_page_url':d.get('landing_page_url')})
    count=len(matched); top=[{'keyword':k,'document_frequency':v,'corpus_share_pct':round(100*v/max(count,1),2)} for k,v in keyword_freq.most_common(top_k)]
    # Impact percentages are computed only from explicit, sourced observations in the adoption register.
    impact_path=OUT/'impact_evidence_candidates.jsonl'; impact_rows=[]
    if not impact_path.exists(): impact_path=OUT/'acceptance_use_evidence.jsonl'
    if impact_path.exists():
        with impact_path.open(encoding='utf-8') as stream:
            for line in stream:
                if not line.strip(): continue
                row=json.loads(line); subject=norm(str(row.get('subject_id') or row.get('concept_name') or ''))
                if subject and any(a in subject or subject in a for a in alias_values): impact_rows.append(row)
    def mean_percent(key):
        vals=[r[key] for r in impact_rows if isinstance(r.get(key),int) and not isinstance(r.get(key),bool) and 0<r[key]<=5]
        return round(20*sum(vals)/len(vals),1) if vals else None
    impact_percent={'disciplinary_impact_pct':mean_percent('disciplinary_impact'),'popular_culture_impact_pct':mean_percent('popular_culture_impact'),'evidence_observation_count':len(impact_rows),'scoring_rule':'Average only positive documented dimension ratings; zero in another dimension means no impact claim was made in that observation, not a measured zero.','review_statuses':dict(Counter(r.get('review_status','unspecified') for r in impact_rows)),'status':'provisional_candidate_estimate' if impact_rows and any(r.get('review_status')=='model_reviewed_provisional' for r in impact_rows) else ('evidence_based_estimate' if impact_rows else 'unknown_not_assessed'),'scale':'0-5 ordinal anchors linearly rescaled to 0-100; hypothetical comparison index, not a physical unit or truth score','directions':dict(Counter(r.get('impact_direction','unknown') for r in impact_rows))}
    # Build a concept-centered star topology. Edges are explicitly labelled as corpus co-occurrence.
    nodes=[{'id':'concept:query','label':term,'kind':'query_concept','document_frequency':count}]
    edges=[]
    for i,item in enumerate(top):
        nid=f'keyword:{i}'
        nodes.append({'id':nid,'label':item['keyword'],'kind':'cooccurring_keyword','document_frequency':item['document_frequency']})
        edges.append({'source':'concept:query','target':nid,'relation':'co_occurs_in_matched_documents','weight':item['document_frequency']})
    graph={'directed':False,'layout_hint':'force_directed','nodes':nodes,'edges':edges,'warning':'Edges represent keyword co-occurrence in matched corpus records, not causation, logical entailment, or proof.'}
    report={'term':term,'aliases':alias_values,'generated_at_utc':datetime.now(timezone.utc).isoformat(),'seed_records_matching':len(seed_hits),'expanded_records_added':count-len(seed_hits),'corpus_records_matching':count,'adaptive_expansion':{'enabled':max_expansion_rounds>0,'max_rounds':max_expansion_rounds,'minimum_candidate_document_frequency':min_candidate_frequency,'expanded_terms':expanded_terms[:top_k],'round_log':expansion_log,'stop_reason':expansion_log[-1].get('stop','maximum_rounds_reached') if expansion_log else 'expansion_disabled'},'impact_comparison_percent':impact_percent,'unique_matching_ids':len(set(x for x in matched if x)),'top_k':top_k,'top_keywords':top,'discipline_or_topic_distribution':[{'topic':k,'document_frequency':v} for k,v in discipline_freq.most_common(30)],'year_distribution':[{'year':k,'document_frequency':v} for k,v in sorted(year_freq.items(),key=lambda x:int(x[0]))],'source_distribution':source_freq.most_common(),'document_type_distribution':type_freq.most_common(),'abstract_cue_document_counts':dict(cue_counts),'evidence_interpretation':{'support_or_confirmation':'lexical cue only; not independently verified evidence','challenge_or_refutation':'lexical cue only; not independently verified refutation','application_or_use':'lexical cue only; not proof of adoption','public_culture':'lexical cue only; not proof of cultural reach'},'sample_records':samples,'sample_records_note':'Samples may include records discovered through expansion; matched_aliases contains the exact query or expansion phrase used for that record.','limitations':['Search is lexical over available title, abstract, topic and keyword metadata; missing full text causes undercount.','Document frequency counts corpus records, not unique historical mentions in all human texts.','Cue counts are heuristic and do not establish proof, refutation, causality, or acceptance.','Topic co-occurrence is not a causal or logical relation.','Citation totals are not used as proof or acceptance scores.']}
    OUT.mkdir(exist_ok=True); REPORTS.mkdir(exist_ok=True)
    slug=(re.sub(r'[^a-z0-9]+','_',norm(term)).strip('_')[:32] or 'concept')+'_'+__import__('hashlib').sha1(norm(term).encode('utf-8')).hexdigest()[:8]
    (REPORTS/f'concept_profile_{slug}.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    (REPORTS/f'concept_topology_{slug}.json').write_text(json.dumps(graph,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    with (OUT/f'concept_top_keywords_{slug}.csv').open('w',encoding='utf-8',newline='') as f:
        w=csv.DictWriter(f,fieldnames=['rank','keyword','document_frequency','corpus_share_pct']);w.writeheader();w.writerows({'rank':i+1,**x} for i,x in enumerate(top))
    return {'report':f'reports/concept_profile_{slug}.json','topology':f'reports/concept_topology_{slug}.json','keyword_csv':f'data/processed/concept_top_keywords_{slug}.csv','profile':report,'graph':graph}
