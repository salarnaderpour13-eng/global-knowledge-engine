"""Local, no-key multi-model analysis. Outputs hypotheses, never verified historical facts."""
from pathlib import Path
from datetime import datetime, timezone
from collections import Counter
import json, os, re, urllib.request, urllib.error

ROOT=Path(__file__).resolve().parents[2]
PROCESSED=ROOT/'data/processed'; REPORTS=ROOT/'reports'
OLLAMA_URL=os.environ.get('GKE_OLLAMA_URL','http://127.0.0.1:11434')
MODELS=[
 {"id":"qwen3:0.6b","family":"Qwen3","role":"multilingual extraction / chronology cues"},
 {"id":"gemma3:1b","family":"Gemma 3","role":"independent historical-context reading"},
 {"id":"llama3.2:1b","family":"Llama 3.2","role":"entity and relation extraction"},
 {"id":"smollm2:1.7b","family":"SmolLM2","role":"conservative evidence audit"},
]

PROMPT='''You are assisting a historical-religion research database. Extract ONLY facts explicitly stated in the supplied source record. Do not use outside knowledge. Do not infer a religion origin date from an entry interval. The expert answers are survey attributes, NOT historical events. Never convert Yes/No answers into events or relations. Only list events explicitly narrated in the description, and only if the description itself contains the date and action. Only list relations if the description explicitly names both entities and states the relationship. If evidence is absent, return null or an empty list. Output valid JSON only with keys: entity_name, source_temporal_scope, explicit_historical_events (array of {event_type,label,date_expression,exact_support}), explicit_relations (array of {relation_type,target_name,exact_support}), named_sources (array), uncertainties (array), unsupported_inferences_rejected (array). Every event/relation must include a verbatim short supporting phrase from the supplied source; otherwise omit it. Distinguish database description from evidence about historical reality.'''


def _post(model,prompt,timeout=240):
    payload={"model":model,"messages":[{"role":"system","content":PROMPT},{"role":"user","content":prompt}],"stream":False,"format":"json","options":{"temperature":0,"num_ctx":2048,"num_predict":900},"keep_alive":0}
    req=urllib.request.Request(OLLAMA_URL+'/api/chat',data=json.dumps(payload).encode(),headers={'Content-Type':'application/json'})
    with urllib.request.urlopen(req,timeout=timeout) as r: data=json.load(r)
    content=data.get('message',{}).get('content','') or data.get('message',{}).get('thinking','')
    try: parsed=json.loads(content)
    except Exception: parsed={"raw_unparsed":content,"parse_error":True}
    return {"model":model,"response":parsed,"timing_ns":data.get('total_duration'),"prompt_tokens":data.get('prompt_eval_count'),"output_tokens":data.get('eval_count')}


def _sample_record(entity_id=None):
    ep=PROCESSED/'religious_entities.jsonl'; chosen=None
    with ep.open(encoding='utf-8') as f:
        for line in f:
            e=json.loads(line)
            if entity_id and e.get('entity_id')==entity_id: chosen=e; break
            if not entity_id and e.get('entity_type')=='tradition' and e.get('description') and len(e.get('description'))>100:
                chosen=e; break
    if not chosen: raise ValueError('No suitable DRH entity record found')
    answers=[]; path=PROCESSED/'religious_evidence.jsonl'
    with path.open(encoding='utf-8') as f:
        for line in f:
            a=json.loads(line)
            if a.get('target_entity_or_event_id')==chosen['entity_id']:
                answers.append({k:a.get(k) for k in ('exact_reference','supports_which_description','answer','notes','year_from','year_to','region_id','limitations')})
                if len(answers)>=8: break
    record={"entity_id":chosen['entity_id'],"name":chosen.get('preferred_name'),"description":chosen.get('description'),"region":chosen.get('region'),"entry_interval_start":chosen.get('start_date_expression'),"entry_interval_end":chosen.get('end_date_expression'),"date_basis":chosen.get('date_basis'),"tags":chosen.get('drh_tags'),"source_id":(chosen.get('source_ids') or [None])[0],"sample_expert_answers":answers}
    return record


def run_pilot(entity_id=None, models=None):
    record=_sample_record(entity_id)
    prompt='Source record (JSON):\n'+json.dumps(record,ensure_ascii=False)+'\nRemember: only explicit facts; source interval is not an origin date.'
    results=[]; errors=[]
    for model in (models or MODELS):
        try: results.append(_post(model['id'],prompt))
        except Exception as exc: errors.append({"model":model['id'],"error":type(exc).__name__+': '+str(exc)[:300]})
    # Conservative source-grounding gate: models cannot turn survey attributes into events.
    description=(record.get("description") or "").casefold()
    allowed_events={"emergence","first_attestation","reform","schism","migration","conversion","institutionalization","patronage","persecution","suppression","revival","syncretism","translation","canonization","ritual_change","other"}
    allowed_relations={"branch_of","emerged_from","influenced_by","influenced","syncretized_with","opposed","reformed","split_from","merged_into","practiced_in","migrated_to","institutionalized_by","suppressed_by","revived_as","attested_in","text_used_by","ritual_associated_with","related_to"}
    event_votes=Counter(); relation_votes=Counter(); audit={}
    for result in results:
        data=result['response']; model=result['model']; rejected=[]; accepted_events=[]; accepted_relations=[]
        if not isinstance(data,dict) or data.get('parse_error'):
            rejected.append('invalid_json_or_parse_error')
        else:
            for ev in data.get('explicit_historical_events',[]) if isinstance(data.get('explicit_historical_events',[]),list) else []:
                if not isinstance(ev,dict): rejected.append('event_not_object'); continue
                kind=(ev.get('event_type') or '').casefold(); quote=(ev.get('exact_support') or '').casefold(); date=(ev.get('date_expression') or '').strip()
                # An event must be narrated in the description; a survey answer is never an event.
                if kind not in allowed_events: rejected.append('event_type_not_historical_event')
                elif not quote or len(quote)<12 or quote not in description: rejected.append('event_quote_not_grounded_in_description')
                elif date and date.casefold() in {'yes','no','unknown','null'}: rejected.append('non_date_used_as_event_date')
                else:
                    key=(kind,ev.get('label'),date); event_votes[key]+=1; accepted_events.append(ev)
            for rel in data.get('explicit_relations',[]) if isinstance(data.get('explicit_relations',[]),list) else []:
                if not isinstance(rel,dict): rejected.append('relation_not_object'); continue
                kind=(rel.get('relation_type') or '').casefold(); quote=(rel.get('exact_support') or '').casefold()
                if kind not in allowed_relations: rejected.append('relation_type_not_allowed')
                elif not quote or len(quote)<12 or quote not in description: rejected.append('relation_quote_not_grounded_in_description')
                else:
                    key=(kind,rel.get('target_name')); relation_votes[key]+=1; accepted_relations.append(rel)
        audit[model]={"json_valid":not bool(data.get('parse_error')) if isinstance(data,dict) else False,"accepted_event_candidates":len(accepted_events),"accepted_relation_candidates":len(accepted_relations),"rejected_output_reasons":dict(Counter(rejected))}
    report={"created_at_utc":datetime.now(timezone.utc).isoformat(),"mode":"local_only_no_api_key","ollama_endpoint":OLLAMA_URL,"models_requested":[m['id'] for m in (models or MODELS)],"models_succeeded":[x['model'] for x in results],"models_failed":errors,"source_record":record,"model_outputs":results,"model_audit":audit,"candidate_consensus":{"events":[{"event_type":k[0],"label":k[1],"date_expression":k[2],"model_votes":v,"status":"unverified_candidate_requires_human_source_review"} for k,v in event_votes.items()],"relations":[{"relation_type":k[0],"target_name":k[1],"model_votes":v,"status":"unverified_candidate_requires_human_source_review"} for k,v in relation_votes.items()]},"limitations":["Small models may omit details or hallucinate; model agreement is not independent historical evidence.","The input is one database entry and a limited sample of expert answers, not the underlying primary sources.","Survey answers (Yes/No) are not historical events; only description-grounded narrated events can pass the filter.","No model-generated event or relation is inserted into verified religious_events or religious_relations tables.","Models run sequentially on CPU to fit the available memory."]}
    REPORTS.mkdir(parents=True,exist_ok=True)
    out=REPORTS/'local_model_ensemble_pilot.json'
    out.write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    return report


def run_batch(limit=6, models=None):
    """Run a bounded stratified DRH sample; this is not a gold-label accuracy test."""
    if limit < 1 or limit > 50:
        raise ValueError('limit must be between 1 and 50')
    entities=[]
    with (PROCESSED/'religious_entities.jsonl').open(encoding='utf-8') as f:
        for line in f:
            if line.strip():
                e=json.loads(line)
                if e.get('description') and len(e.get('description','')) >= 35:
                    entities.append(e)
    buckets={}
    for e in entities:
        region=(e.get('drh_region_metadata') or {}).get('world_region') or e.get('region') or 'unknown'
        buckets.setdefault((e.get('entity_type') or 'unknown',region),[]).append(e)
    for values in buckets.values(): values.sort(key=lambda x:x.get('entity_id',''))
    selected=[]
    while len(selected)<limit and any(buckets.values()):
        for key in sorted(buckets):
            if buckets[key] and len(selected)<limit: selected.append(buckets[key].pop(0))
    runs=[]; errors=[]
    for e in selected:
        try:
            p=run_pilot(e['entity_id'],models=models)
            runs.append({"entity_id":e['entity_id'],"entity_type":e.get('entity_type'),"name":e.get('preferred_name'),"region":e.get('region'),"model_audit":p['model_audit'],"candidate_consensus":p['candidate_consensus'],"models_succeeded":p['models_succeeded'],"models_failed":p['models_failed']})
        except Exception as exc:
            errors.append({"entity_id":e.get('entity_id'),"error":type(exc).__name__+': '+str(exc)[:300]})
    model_ids=[m['id'] for m in (models or MODELS)]
    per_model={}
    for mid in model_ids:
        audits=[r['model_audit'].get(mid,{}) for r in runs]
        reasons=Counter()
        for a in audits: reasons.update(a.get('rejected_output_reasons',{}))
        valid=sum(bool(a.get('json_valid')) for a in audits)
        per_model[mid]={"runs":len(audits),"json_valid_count":valid,"json_valid_rate":round(valid/max(len(audits),1),4),"accepted_event_candidates":sum(a.get('accepted_event_candidates',0) for a in audits),"accepted_relation_candidates":sum(a.get('accepted_relation_candidates',0) for a in audits),"rejection_reasons":dict(reasons)}
    event_keys=Counter(); relation_keys=Counter()
    for r in runs:
        for x in r['candidate_consensus']['events']:
            event_keys[(x.get('event_type'),x.get('label'),x.get('date_expression'))]+=x.get('model_votes',0)
        for x in r['candidate_consensus']['relations']:
            relation_keys[(x.get('relation_type'),x.get('target_name'))]+=x.get('model_votes',0)
    report={"created_at_utc":datetime.now(timezone.utc).isoformat(),"mode":"local_only_no_api_key","sample_strategy":"deterministic round-robin across entity_type and region buckets","requested_limit":limit,"records_completed":len(runs),"record_errors":errors,"models":model_ids,"per_model_diagnostics":per_model,"sample_records":runs,"aggregate_candidates":{"event_candidate_keys":len(event_keys),"relation_candidate_keys":len(relation_keys),"events":[{"event_type":k[0],"label":k[1],"date_expression":k[2],"votes":v} for k,v in event_keys.items()],"relations":[{"relation_type":k[0],"target_name":k[1],"votes":v} for k,v in relation_keys.items()]},"evaluation_limits":["No gold-standard human annotations are available; precision, recall, F1, and factual accuracy are not calculated.","Inter-model agreement is not independent evidence and does not establish historical truth.","Inputs are DRH database entries and limited expert-answer samples, not primary-source corpora.","Only description-grounded candidates pass the conservative filter; no candidates are promoted to verified event/relation tables.","The sample is bounded and deterministic, not a representative census of religions or world regions."]}
    REPORTS.mkdir(parents=True,exist_ok=True)
    (REPORTS/'local_model_ensemble_batch.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n',encoding='utf-8')
    return report
