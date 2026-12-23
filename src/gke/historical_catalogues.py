"""Resumable historical/book catalogue adapters with explicit date uncertainty.

These connectors collect metadata records, not a complete history of knowledge.
They preserve source-native dates and never equate an edition with an abstract work.
"""
import json, os, re, time, hashlib, urllib.parse, urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
RAW = ROOT / 'data/raw/catalogues'
STATE = ROOT / 'data/state/catalogues'
REPORTS = ROOT / 'reports'
UA = 'GlobalKnowledgeEngine/0.3 (historical catalogue metadata research)'


def parse_historical_date(value):
    """Return signed historical-year bounds; BCE years are negative, with no year 0."""
    raw = ' '.join(str(value or '').strip().split())
    empty = {'date_expression': raw, 'date_start_year': None, 'date_end_year': None, 'date_era': 'unknown', 'date_precision': 'unknown', 'date_approximate': None}
    if not raw: return empty
    s = raw.lower().replace('b.c.e.', 'bce').replace('b.c.', 'bc').replace('c.e.', 'ce').replace('a.d.', 'ad')
    era = 'BCE' if re.search(r'\b(bce|bc)\b', s) else ('CE' if re.search(r'\b(ce|ad)\b', s) else 'unspecified')
    approx = bool(re.search(r'\b(ca\.?|circa|about|approximately|approx\.?|fl\.?|possibly)\b|\?', s))
    century = re.search(r'(\d+)(?:st|nd|rd|th)\s+centur(?:y|ies)', s)
    if century:
        n = int(century.group(1))
        if era == 'BCE': lo, hi = -100*n, -(100*(n-1)+1)
        else: lo, hi = 100*(n-1)+1, 100*n
        return {'date_expression': raw, 'date_start_year': lo, 'date_end_year': hi, 'date_era': era, 'date_precision': 'century', 'date_approximate': approx}
    # MARC 046 may encode BCE years as signed ISO-style values.
    signed_range = re.match(r'^\s*-(\d{1,4})\s*(?:to|/|–|—|-)\s*-(\d{1,4})\s*$', s)
    if signed_range:
        vals = [-int(signed_range.group(1)), -int(signed_range.group(2))]
        return {'date_expression':raw,'date_start_year':min(vals),'date_end_year':max(vals),'date_era':'BCE','date_precision':'range','date_approximate':approx}
    signed = re.match(r'^\s*-(\d{1,4})\s*$', s)
    if signed:
        y = int(signed.group(1))
        return {'date_expression':raw,'date_start_year':-y,'date_end_year':-y,'date_era':'BCE','date_precision':'year','date_approximate':approx}
    # ISO date: extract only the year, never mistake month/day for a date range.
    iso = re.match(r'^\s*(\d{4})-\d{2}-\d{2}(?:[t ].*)?$', s)
    if iso:
        y = int(iso.group(1))
        if y == 0: return {'date_expression':raw,'date_start_year':None,'date_end_year':None,'date_era':'unknown','date_precision':'invalid_or_unknown','date_approximate':approx}
        y = -y if era == 'BCE' else y
        return {'date_expression':raw,'date_start_year':y,'date_end_year':y,'date_era':era,'date_precision':'day','date_approximate':approx}
    # Extract numeric year/range; do not interpret a year-zero placeholder as history.
    cleaned = re.sub(r'\d+(?:st|nd|rd|th)', '', s)
    nums = re.findall(r'(?<!\d)(\d{1,4})(?!\d)', cleaned)
    if not nums:
        return {'date_expression': raw, 'date_start_year': None, 'date_end_year': None, 'date_era': era, 'date_precision': 'unparsed', 'date_approximate': approx}
    range_match = re.search(r'(\d{1,4})\s*(?:(?:bce|bc|ce|ad)\s*)?(?:-|–|—|/|to)\s*(\d{1,4})\s*(?:(?:bce|bc|ce|ad))?', s)
    vals = [int(x) for x in (range_match.groups() if range_match else nums[:1])]
    if any(v == 0 for v in vals):
        return {'date_expression':raw,'date_start_year':None,'date_end_year':None,'date_era':'unknown','date_precision':'invalid_or_unknown','date_approximate':approx}
    sign = -1 if era == 'BCE' else 1
    vals = [sign*x for x in vals]
    if len(vals) >= 2:
        lo, hi = min(vals), max(vals); precision = 'range'
    else:
        lo = hi = vals[0]; precision = 'year'
    return {'date_expression': raw, 'date_start_year': lo, 'date_end_year': hi, 'date_era': era, 'date_precision': precision, 'date_approximate': approx}


def _request_json(url, retries=3, headers=None):
    request_headers = {'User-Agent': UA, 'Accept': 'application/json'}
    request_headers.update(headers or {})
    req = urllib.request.Request(url, headers=request_headers)
    error = None
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(req, timeout=75) as r:
                return json.loads(r.read().decode('utf-8'))
        except Exception as exc:
            error = exc
            if attempt + 1 < retries: time.sleep(2 ** attempt)
    raise error


def _write_partition(source, rows):
    RAW.mkdir(parents=True, exist_ok=True)
    path = RAW / f'{source}_records.jsonl'
    known = set()
    if path.exists():
        with path.open(encoding='utf-8') as f:
            for line in f:
                try: known.add(json.loads(line).get('source_record_id'))
                except Exception: pass
    added = 0
    with path.open('a', encoding='utf-8') as out:
        for row in rows:
            key = row.get('source_record_id')
            if not key or key in known: continue
            out.write(json.dumps(row, ensure_ascii=False) + '\n'); known.add(key); added += 1
    return added, path


def _record(source, rid, title, date_expr, url, kind, **extra):
    date = parse_historical_date(date_expr)
    from gke.date_calendars import enrich_date_metadata
    date = enrich_date_metadata(date, date_expr)
    date['date_basis'] = extra.pop('date_basis', 'source_date_unclassified')
    date['validation_status'] = 'source_metadata_unverified'
    row = {'source': source, 'source_record_id': str(rid), 'record_level': extra.pop('record_level', 'catalogue_record'),
        'title': title or '', 'type': kind or 'book_or_catalogue_item', 'document_family': 'book_or_book_component',
        'languages': extra.pop('languages', []) or [], 'authors': [],
        'publication_year': date['date_start_year'] if date['date_start_year'] is not None and date['date_start_year'] == date['date_end_year'] and date['date_start_year'] > 0 else None,
        'landing_page_url': url or '', 'abstract': '', 'topics': [], 'keywords': [],
        'date_metadata': date, 'source_ids': {source.lower(): str(rid)}, 'catalogue_metadata': extra}
    return row


def ingest_openlibrary(max_pages=2, limit=100, query='*:*'):
    source='openlibrary'; STATE.mkdir(parents=True,exist_ok=True)
    sp=STATE/('openlibrary_'+hashlib.sha256(query.encode()).hexdigest()[:10]+'.json'); state=json.loads(sp.read_text()) if sp.exists() else {'page':1,'done':False,'pages':0,'records':0}
    pages=0; added_total=0; error=''
    fields='key,title,author_name,author_key,first_publish_year,edition_count,language,subject,isbn,publish_date'
    while pages < max_pages and not state['done']:
        params={'q':query,'fields':fields,'limit':min(100,limit),'page':state['page']}
        try: data=_request_json('https://openlibrary.org/search.json?'+urllib.parse.urlencode(params))
        except Exception as e: error=type(e).__name__+': '+str(e)[:240]; break
        docs=data.get('docs',[]); rows=[]
        for d in docs:
            key=d.get('key')
            if not key: continue
            year=d.get('first_publish_year')
            row=_record('OpenLibrary',key,d.get('title'),str(year) if year is not None else '', 'https://openlibrary.org'+key,'book',record_level='work_record',
                authors=d.get('author_name',[]),author_ids=d.get('author_key',[]),first_publish_year=year,edition_count=d.get('edition_count'),
                languages=d.get('language',[]),subjects=d.get('subject',[]),isbn=d.get('isbn',[]),publish_date_samples=d.get('publish_date',[])[:10],date_basis='first_publication_date')
            row['authors']=d.get('author_name',[]) or []; row['keywords']=d.get('subject',[]) or []
            rows.append(row)
        added,_=_write_partition(source,rows); added_total+=added; pages+=1
        state.update({'page':state['page']+1,'pages':state['pages']+1,'records':state['records']+len(rows),'done':not docs or state['records']+len(rows)>=int(data.get('num_found',0)),'last_num_found':data.get('num_found')})
        STATE.joinpath('openlibrary.json').write_text(json.dumps(state,indent=2))
        time.sleep(1.0)
    return {'source':'OpenLibrary','pages_this_run':pages,'new_records':added_total,'state':state,'error':error,'note':'Open Library APIs are intended for moderate request rates; use monthly data dumps for bulk-scale acquisition.'}


def ingest_internet_archive(max_pages=2, rows_per_page=100, query='mediatype:texts'):
    source='internet_archive'; STATE.mkdir(parents=True,exist_ok=True)
    sp=STATE/('internet_archive_'+hashlib.sha256(query.encode()).hexdigest()[:10]+'.json'); state=json.loads(sp.read_text()) if sp.exists() else {'page':1,'done':False,'pages':0,'records':0}
    fields=['identifier','title','creator','date','year','language','subject','description','mediatype','collection','licenseurl']
    pages=0; added_total=0; error=''
    while pages<max_pages and not state['done']:
        pairs=[('q',query)]+[('fl[]',x) for x in fields]+[('rows',str(min(500,rows_per_page))),('page',str(state['page'])),('output','json')]
        try: data=_request_json('https://archive.org/advancedsearch.php?'+urllib.parse.urlencode(pairs))
        except Exception as e: error=type(e).__name__+': '+str(e)[:240]; break
        resp=data.get('response',{}); docs=resp.get('docs',[]); out=[]
        for d in docs:
            rid=d.get('identifier')
            if not rid: continue
            date_expr=d.get('date') or d.get('year') or ''
            row=_record('InternetArchive',rid,d.get('title'),date_expr,'https://archive.org/details/'+rid,'archival_digital_item',
                record_level='digital_item_record',creator=d.get('creator'),year_field=d.get('year'),languages=d.get('language'),
                subjects=d.get('subject'),description=d.get('description'),mediatype=d.get('mediatype'),collections=d.get('collection'),license_url=d.get('licenseurl'),date_basis='archive_item_date')
            row['authors']=d.get('creator',[]) if isinstance(d.get('creator'),list) else ([d['creator']] if d.get('creator') else [])
            row['keywords']=d.get('subject',[]) if isinstance(d.get('subject'),list) else ([d['subject']] if d.get('subject') else [])
            row['abstract']=d.get('description','') if isinstance(d.get('description'),str) else ''
            out.append(row)
        added,_=_write_partition(source,out); added_total+=added; pages+=1
        total=int(resp.get('numFound',0)); state.update({'page':state['page']+1,'pages':state['pages']+1,'records':state['records']+len(out),'done':not docs or (state['page']-1)*min(500,rows_per_page)>=total,'total_hits':total})
        sp.write_text(json.dumps(state,indent=2)); time.sleep(0.5)
    return {'source':'InternetArchive','pages_this_run':pages,'new_records':added_total,'state':state,'error':error,'note':'Archive item records may be scans, editions, serials, or user-contributed metadata; they are not automatically canonical works.'}


def ingest_loc(max_pages=2, page_size=50, query='ancient manuscripts'):
    source='loc'; STATE.mkdir(parents=True,exist_ok=True)
    sp=STATE/('loc_'+hashlib.sha256(query.encode()).hexdigest()[:10]+'.json'); state=json.loads(sp.read_text()) if sp.exists() else {'page':1,'done':False,'pages':0,'records':0}
    pages=0; added_total=0; error=''
    while pages<max_pages and not state['done']:
        params={'q':query,'fo':'json','c':min(100,page_size),'sp':state['page']}
        try: data=_request_json('https://www.loc.gov/search/?'+urllib.parse.urlencode(params))
        except Exception as e: error=type(e).__name__+': '+str(e)[:240]; break
        results=data.get('results',[]); out=[]
        for d in results:
            rid=d.get('id') or d.get('url')
            if not rid: continue
            result_types=d.get('type') or []
            if isinstance(result_types,str): result_types=[result_types]
            if result_types and not any(str(t).lower() in ('item','text','manuscript') for t in result_types): continue
            date_values=d.get('dates') or []
            if isinstance(date_values,str): date_values=[date_values]
            preferred=[x for x in date_values if re.search(r'\b(?:bce|bc|ce|ad)\b|\[.*\bto\b.*\]',str(x),re.I)]
            date_expr=(preferred[0] if preferred else (d.get('date') or (date_values[0] if date_values else '')))
            if isinstance(date_expr,list): date_expr='; '.join(str(x) for x in date_expr)
            desc=d.get('description') or []
            if isinstance(desc,list): desc=' '.join(str(x) for x in desc)
            contributors=d.get('contributor') or []
            row=_record('LibraryOfCongress',rid,d.get('title'),date_expr,d.get('url') or d.get('id'),'library_catalogue_item',
                record_level='digitized_collection_record',contributors=contributors,result_types=result_types,language=d.get('language'),subjects=d.get('subject'),
                dates=d.get('dates'),original_format=d.get('original_format'),partof=d.get('partof'),description=desc,date_basis='catalogue_item_date')
            row['authors']=contributors if isinstance(contributors,list) else [str(contributors)]
            row['keywords']=d.get('subject',[]) if isinstance(d.get('subject'),list) else []
            row['abstract']=desc if isinstance(desc,str) else ''
            out.append(row)
        added,_=_write_partition(source,out); added_total+=added; pages+=1
        pg=data.get('pagination',{}); next_page=pg.get('next')
        state.update({'page':state['page']+1,'pages':state['pages']+1,'records':state['records']+len(out),'done':not results or not next_page,'total_hits':pg.get('total')})
        sp.write_text(json.dumps(state,indent=2)); time.sleep(0.8)
    return {'source':'LibraryOfCongress','query':query,'pages_this_run':pages,'new_records':added_total,'state':state,'error':error,
        'note':'LOC JSON API covers digitized loc.gov collection items; it does not include the full Library of Congress catalogue. Use the MARC Open Access dataset for broader catalogue records.'}


def ingest_historical_catalogues(max_pages=2, page_size=50, loc_query='ancient manuscripts', openlibrary_query='*:*', archive_query='mediatype:texts'):
    REPORTS.mkdir(parents=True,exist_ok=True)
    results=[ingest_openlibrary(max_pages,page_size,openlibrary_query),
             ingest_internet_archive(max_pages,page_size,archive_query),
             ingest_loc(max_pages,page_size,loc_query)]
    summary={'run_at_utc':datetime.now(timezone.utc).isoformat(),'connectors':results,
      'sources_attempted':['OpenLibrary','InternetArchive','LibraryOfCongress'],
      'historical_scope_target':'pre-Common Era to present; actual coverage varies by source and query',
      'date_convention':'BCE years are negative; CE years positive; no year zero; source date expression retained; approximate/range/century precision preserved where parseable',
      'warning':'This is a metadata discovery pilot, not complete coverage of historical books, manuscripts, oral knowledge, or scholarly traditions.'}
    (REPORTS/'historical_catalogue_ingest_summary.json').write_text(json.dumps(summary,indent=2),encoding='utf-8')
    print(json.dumps(summary,indent=2)); return summary


def _local(tag):
    return tag.rsplit('}', 1)[-1]


def _subfields(field, code):
    return [x.text or '' for x in field if _local(x.tag) == 'subfield' and x.attrib.get('code') == code]


def _marc_record_to_row(rec, input_path, record_no):
    import xml.etree.ElementTree as ET
    fields = [x for x in rec if _local(x.tag) == 'datafield']
    controls = {x.attrib.get('tag'): (x.text or '').strip() for x in rec if _local(x.tag) == 'controlfield'}
    leader = next(((x.text or '') for x in rec if _local(x.tag) == 'leader'), '')
    rid = controls.get('001') or controls.get('003') or f'{Path(input_path).name}:{record_no}'
    title = []
    authors, subjects, isbns, dois, date_values, creation_dates, publication_dates, related = [], [], [], [], [], [], [], []
    languages = []
    for f in fields:
        tag = f.attrib.get('tag', '')
        if tag == '245': title = _subfields(f, 'a') + _subfields(f, 'b')
        elif tag in ('100','110','111','700','710','711'):
            authors.extend(_subfields(f,'a') + _subfields(f,'b') + _subfields(f,'c') + _subfields(f,'d'))
        elif tag in ('650','651','653','690'):
            subjects.extend(_subfields(f,'a') + _subfields(f,'x') + _subfields(f,'y') + _subfields(f,'z'))
        elif tag == '020': isbns.extend(_subfields(f,'a'))
        elif tag == '024':
            if any(x.lower() == 'doi' for x in _subfields(f,'2')): dois.extend(_subfields(f,'a'))
        elif tag in ('260','264'): publication_dates.extend(_subfields(f,'c'))
        elif tag == '046': creation_dates.extend(_subfields(f,'k') + _subfields(f,'l') + _subfields(f,'j'))
        elif tag == '041': languages.extend(_subfields(f,'a'))
        elif tag in ('765','767','775','776','780','785','787'):
            related.append({'tag':tag,'control_numbers':_subfields(f,'w'),'titles':_subfields(f,'t'),'notes':_subfields(f,'i')})
    field008 = controls.get('008','')
    if len(field008) >= 38:
        date1, date2, lang = field008[7:11], field008[11:15], field008[35:38]
        if date1.strip() and date1 not in ('||||','####','uuuu','9999'): date_values.append(date1)
        if date2.strip() and date2 not in ('||||','####','uuuu','9999','    ') and date2 != date1: date_values.append(date2)
        if lang.strip() and lang != '|||': languages.append(lang)
    # Prefer explicit MARC 046 dates and human-readable publication statements.
    date_pool = creation_dates or publication_dates or date_values
    date_expr = next((x for x in date_pool if re.search(r'(?i)\b(?:bce|bc|ce|ad)\b|\bca\.?\b|\bcirca\b|[?]',x) or str(x).strip().startswith('-')), '')
    if not date_expr and date_pool: date_expr = date_pool[0]
    date_basis = 'work_creation_date_marc046' if creation_dates else ('publication_statement_marc260_264' if publication_dates else 'fixed_field_008')
    date_meta = parse_historical_date(date_expr)
    # MARC 046 $k/$l can express a creation-date interval (including BCE dates).
    interval_values = creation_dates[:2] if len(creation_dates) >= 2 else (date_values[:2] if not creation_dates and not publication_dates and len(date_values) >= 2 else [])
    if len(interval_values) >= 2:
        first, last = parse_historical_date(interval_values[0]), parse_historical_date(interval_values[1])
        if first.get('date_start_year') is not None and last.get('date_start_year') is not None:
            lo, hi = sorted((first['date_start_year'], last['date_start_year']))
            era = 'BCE' if hi < 0 else ('CE' if lo > 0 else 'mixed_or_unspecified')
            date_meta = {'date_expression': f'{interval_values[0]} to {interval_values[1]}', 'date_start_year':lo,
                'date_end_year':hi, 'date_era':era, 'date_precision':'range', 'date_approximate':False}
    date_meta['date_basis'] = date_basis
    date_meta['source_date_values'] = date_values + creation_dates + publication_dates
    date_meta['validation_status'] = 'source_metadata_unverified'
    lccn = controls.get('010','')
    lccn_url = 'https://lccn.loc.gov/' + lccn if lccn else ''
    bib_level = leader[7:8] if len(leader) > 7 else ''
    if bib_level in ('m','a'): kind = 'book_or_book_component'
    elif bib_level in ('s','b'): kind = 'serial_or_serial_component'
    else: kind = 'other_marc_bibliographic_record'
    doi = next((x.strip() for x in dois if x.strip()), '')
    row = _record('LibraryOfCongressMARC', rid, ' '.join(x.strip() for x in title if x.strip()), date_expr,
        lccn_url or 'https://catalog.loc.gov/', kind, record_level='marc_bibliographic_record',
        marc_leader=leader, marc_bibliographic_level=bib_level, lccn=lccn, isbn=isbns, doi_candidates=dois,date_basis=date_basis,
        languages=sorted(set(languages)), related_records=related, source_file=str(input_path), source_record_number=record_no)
    row['doi'] = doi
    row['authors'] = sorted(set(x.strip() for x in authors if x.strip()))
    row['keywords'] = sorted(set(x.strip() for x in subjects if x.strip()))
    row['date_metadata'] = date_meta
    row['publication_year'] = date_meta['date_start_year'] if date_meta['date_start_year'] is not None and date_meta['date_start_year'] == date_meta['date_end_year'] and date_meta['date_start_year'] > 0 else None
    row['catalogue_metadata']['isbn'] = isbns
    return row


def ingest_loc_marcxml(input_path, max_records=None):
    """Stream a user-provided LOC MDSConnect MARCXML gzip/XML file."""
    import gzip
    import sqlite3
    import xml.etree.ElementTree as ET
    path = Path(input_path).expanduser()
    if not path.exists(): raise SystemExit(f'MARCXML input file not found: {path}')
    source='loc_marc'; out_dir=RAW; out_dir.mkdir(parents=True,exist_ok=True); REPORTS.mkdir(parents=True,exist_ok=True)
    out_path=out_dir/'loc_marc_records.jsonl'
    db_path=STATE/'loc_marc_seen.sqlite3'; STATE.mkdir(parents=True,exist_ok=True)
    db=sqlite3.connect(db_path); db.execute('CREATE TABLE IF NOT EXISTS seen (source_record_id TEXT PRIMARY KEY)')
    opener=gzip.open if path.suffix.lower()=='.gz' else open
    scanned=added=0
    with opener(path,'rb') as stream, out_path.open('a',encoding='utf-8') as out:
        stack=[]
        for event, elem in ET.iterparse(stream, events=('start','end')):
            if event == 'start':
                stack.append(elem)
                continue
            if _local(elem.tag) == 'record':
                scanned += 1
                row=_marc_record_to_row(elem,path,scanned)
                rid=row['source_record_id']
                cur=db.execute('INSERT OR IGNORE INTO seen(source_record_id) VALUES (?)',(rid,))
                if cur.rowcount:
                    out.write(json.dumps(row,ensure_ascii=False)+'\n'); added += 1
                if len(stack) > 1:
                    stack[-2].remove(elem)
                elem.clear()
                if scanned % 1000 == 0: db.commit(); out.flush()
                if max_records and scanned >= max_records: break
            stack.pop()
    db.commit(); db.close()
    summary={'source':'LibraryOfCongressMARC','input_file':str(path),'records_scanned_this_run':scanned,'new_records_written':added,
        'max_records':max_records,'output':str(out_path.relative_to(ROOT)) if out_path.is_relative_to(ROOT) else str(out_path),
        'deduplication':'SQLite source-record-ID index; safe to rerun without appending duplicate 001 identifiers',
        'date_handling':'MARC date strings retained; BCE signed years where explicitly encoded; no year zero; dates remain unverified source metadata',
        'note':'MDSConnect is a retrospective open-access dataset, not the current complete LOC catalogue.'}
    (REPORTS/'loc_marc_ingest_summary.json').write_text(json.dumps(summary,indent=2),encoding='utf-8')
    print(json.dumps(summary,indent=2)); return summary


def ingest_openlibrary_dump(input_path, max_records=None):
    """Stream an Open Library tab-separated JSON dump (.txt.gz) for works/editions."""
    import gzip
    import sqlite3
    path=Path(input_path).expanduser()
    if not path.exists(): raise SystemExit(f'Open Library dump not found: {path}')
    RAW.mkdir(parents=True,exist_ok=True); STATE.mkdir(parents=True,exist_ok=True); REPORTS.mkdir(parents=True,exist_ok=True)
    out_path=RAW/'openlibrary_dump_records.jsonl'
    db=sqlite3.connect(STATE/'openlibrary_dump_seen.sqlite3')
    db.execute('CREATE TABLE IF NOT EXISTS seen (source_record_id TEXT PRIMARY KEY)')
    opener=gzip.open if path.suffix.lower()=='.gz' else open
    scanned=added=0
    with opener(path,'rt',encoding='utf-8',errors='replace') as stream, out_path.open('a',encoding='utf-8') as out:
        for line in stream:
            scanned += 1
            parts=line.rstrip('\n').split('\t',4)
            if len(parts) != 5:
                if max_records and scanned >= max_records: break
                continue
            type_path,key,revision,last_modified,payload=parts
            kind=type_path.rsplit('/',1)[-1].lower()
            if kind not in ('work','edition'):
                if max_records and scanned >= max_records: break
                continue
            try: obj=json.loads(payload)
            except json.JSONDecodeError:
                if max_records and scanned >= max_records: break
                continue
            rid=f'{kind}:{key}'
            cur=db.execute('INSERT OR IGNORE INTO seen(source_record_id) VALUES (?)',(rid,))
            if cur.rowcount:
                date_expr=obj.get('first_publish_date') if kind=='work' else obj.get('publish_date')
                if isinstance(date_expr,list): date_expr='; '.join(str(x) for x in date_expr)
                authors=[]
                for author in obj.get('authors',[]) or []:
                    if isinstance(author,dict):
                        ref=author.get('author') or {}
                        if isinstance(ref,dict) and ref.get('key'): authors.append(ref['key'])
                work_links=[]
                for work in obj.get('works',[]) or []:
                    if isinstance(work,dict) and work.get('key'): work_links.append(work['key'])
                desc=obj.get('description','')
                if isinstance(desc,dict): desc=desc.get('value','')
                identifiers=obj.get('identifiers') or {}
                doi_values=identifiers.get('doi',[]) if isinstance(identifiers,dict) else []
                doi=doi_values[0] if isinstance(doi_values,list) and doi_values else (doi_values if isinstance(doi_values,str) else '')
                languages=[]
                for lang in obj.get('languages',[]) or []:
                    if isinstance(lang,dict) and lang.get('key'): languages.append(lang['key'].rsplit('/',1)[-1])
                row=_record('OpenLibraryDump',rid,obj.get('title'),date_expr,'https://openlibrary.org'+key,
                    'book_work' if kind=='work' else 'book_edition',record_level='work_record' if kind=='work' else 'edition_record',date_basis='work_first_publication_date' if kind=='work' else 'edition_publication_date',
                    revision=revision,last_modified=last_modified,author_keys=authors,edition_of=work_links,
                    subjects=obj.get('subjects',[]) or [],publishers=obj.get('publishers',[]) or [],
                    isbn_10=obj.get('isbn_10',[]) or [],isbn_13=obj.get('isbn_13',[]) or [],
                    identifiers=identifiers,description=desc,source_dump_file=str(path))
                row['authors']=authors; row['languages']=languages; row['keywords']=obj.get('subjects',[]) or []
                row['abstract']=desc if isinstance(desc,str) else ''; row['doi']=doi
                row['source_ids']={'openlibrarydump':rid}
                out.write(json.dumps(row,ensure_ascii=False)+'\n'); added += 1
            if scanned % 5000 == 0: db.commit(); out.flush()
            if max_records and scanned >= max_records: break
    db.commit(); db.close()
    summary={'source':'OpenLibraryDump','input_file':str(path),'lines_scanned_this_run':scanned,'new_records_written':added,
        'max_records':max_records,'output':str(out_path.relative_to(ROOT)) if out_path.is_relative_to(ROOT) else str(out_path),
        'record_types':'work and edition; authors/other record types skipped','deduplication':'SQLite source-record-ID index; safe to rerun without duplicate type/key records',
        'note':'Open Library monthly dumps are large; this importer streams line by line and does not download the dump automatically.'}
    (REPORTS/'openlibrary_dump_ingest_summary.json').write_text(json.dumps(summary,indent=2),encoding='utf-8')
    print(json.dumps(summary,indent=2)); return summary


def ingest_project_gutenberg_catalog(max_records=None):
    """Import Project Gutenberg's official weekly CSV metadata catalogue.

    The `Issued` field is the Gutenberg digital-release date, not the original
    composition or print-publication date. This connector imports metadata only.
    """
    import csv
    import io
    url = 'https://www.gutenberg.org/cache/epub/feeds/pg_catalog.csv'
    request = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': 'text/csv'})
    with urllib.request.urlopen(request, timeout=120) as response:
        payload = response.read()
    reader = csv.DictReader(io.StringIO(payload.decode('utf-8-sig', errors='replace')))
    rows = []
    scanned = 0
    for item in reader:
        if max_records is not None and scanned >= max_records:
            break
        scanned += 1
        if (item.get('Type') or '').strip().lower() != 'text':
            continue
        book_id = (item.get('Text#') or '').strip()
        if not book_id.isdigit():
            continue
        title = (item.get('Title') or '').strip()
        issued = (item.get('Issued') or '').strip()
        authors = [x.strip() for x in (item.get('Authors') or '').split(';') if x.strip()]
        subjects = [x.strip() for x in (item.get('Subjects') or '').split(';') if x.strip()]
        languages = [x.strip() for x in (item.get('Language') or '').split(';') if x.strip()]
        ebook_url = f'https://www.gutenberg.org/ebooks/{book_id}'
        row = _record('ProjectGutenberg', book_id, title, issued, ebook_url, 'digital_book_edition',
            record_level='digital_edition_record', authors=authors, subjects=subjects,
            languages=languages, issued=issued, LoCC=(item.get('LoCC') or ''),
            bookshelves=(item.get('Bookshelves') or ''),
            date_basis='project_gutenberg_digital_release_date')
        row['authors'] = authors
        row['languages'] = languages
        row['keywords'] = subjects
        row['document_family'] = 'book_or_book_component'
        row['source_native_document_type'] = 'Project Gutenberg digital ebook'
        row['license_metadata'] = [{'source': 'Project Gutenberg',
            'rights_statement': 'Project Gutenberg terms and jurisdictional restrictions must be checked per item; digital release does not establish public-domain status in every jurisdiction.'}]
        row['catalogue_metadata']['original_print_publication_date'] = None
        row['catalogue_metadata']['catalogue_note'] = 'Issued is the Project Gutenberg digital release date, not the original work composition or print date.'
        rows.append(row)
    added, path = _write_partition('project_gutenberg', rows)
    summary = {'source': 'ProjectGutenberg', 'catalogue_url': url,
        'records_scanned': scanned, 'text_records_in_batch': len(rows), 'new_records': added,
        'max_records': max_records, 'metadata_only': True,
        'date_semantics': 'Issued = Project Gutenberg digital release date; original composition and print dates are not supplied by this catalogue.',
        'rights_policy': 'No blanket public-domain assumption; verify item terms and jurisdiction before full-text reuse.',
        'output': str(path.relative_to(ROOT)), 'retrieved_at_utc': datetime.now(timezone.utc).isoformat()}
    REPORTS.mkdir(parents=True, exist_ok=True)
    (REPORTS / 'project_gutenberg_ingest_summary.json').write_text(json.dumps(summary, ensure_ascii=False, indent=2), encoding='utf-8')
    return summary


def _fetch_text(url, timeout=60, retries=3):
    req = urllib.request.Request(url, headers={'User-Agent': UA, 'Accept': 'text/html,application/xml,text/plain,*/*'})
    error = None
    for attempt in range(retries):
        try:
            with urllib.request.urlopen(req, timeout=timeout) as r:
                return r.read().decode('utf-8', 'replace')
        except Exception as exc:
            error = exc
            if attempt + 1 < retries: time.sleep(2 ** attempt)
    raise error


class _AtlasHTMLParser:
    """Small stdlib HTML extractor: headings and links, no JS/browser dependency."""
    def __init__(self, html):
        from html.parser import HTMLParser
        class P(HTMLParser):
            def __init__(self):
                super().__init__(); self.links=[]; self.heading=''; self.in_h1=False; self.in_h2=False; self.h2=''
            def handle_starttag(self, tag, attrs):
                a=dict(attrs)
                if tag == 'a' and a.get('href'): self.links.append([a['href'], ''])
                if tag == 'h1': self.in_h1=True
                if tag == 'h2': self.in_h2=True; self.h2=''
            def handle_endtag(self, tag):
                if tag == 'h1': self.in_h1=False
                if tag == 'h2': self.in_h2=False
            def handle_data(self, data):
                s=' '.join(data.split())
                if not s: return
                if self.in_h1: self.heading += (' ' if self.heading else '') + s
                if self.in_h2: self.h2 += (' ' if self.h2 else '') + s
                if self.links and not self.links[-1][1]: self.links[-1][1]=s
        self.parser=P(); self.parser.feed(html)
        self.heading=self.parser.heading.strip(); self.links=self.parser.links


def _atlas_urn_from_page(html, href):
    match=re.search(r'<tt>\s*(urn:cts:[^<\s]+)\s*</tt>',html,re.I)
    if match: return match.group(1).strip()
    tail=href.split('/urn:cts:',1)[-1].strip('/')
    return 'urn:cts:'+tail


def ingest_scaife_atlas(max_groups=30, max_works=250):
    """Harvest public CTS library hierarchy metadata; do not assume text copyright status."""
    source='ScaifeATLAS'; base='https://atlas.perseus.tufts.edu'
    STATE.mkdir(parents=True,exist_ok=True)
    sp=STATE/'scaife_atlas.json'
    state=json.loads(sp.read_text()) if sp.exists() else {'groups_seen':[],'works_seen':[],'editions_seen':[]}
    out=[]; errors=[]; groups_this_run=0; works_this_run=0; new_records_total=0
    try:
        root=_AtlasHTMLParser(_fetch_text(base+'/library/'))
        group_links=[]
        for href,label in root.links:
            if href.startswith('/library/urn:cts:') and href.rstrip('/').count('.')==0:
                group_links.append((href,label))
        group_links=list(dict.fromkeys(group_links))
        # Prioritize ancient Greek and Latin corpora before later/other-language collections.
        group_links.sort(key=lambda x: (0 if ':greekLit:' in x[0] else (1 if ':latinLit:' in x[0] else 2), x[0]))
        for href,label in group_links:
            if href in state['groups_seen'] or groups_this_run >= max_groups: continue
            try:
                group_html=_fetch_text(base+href)
                page=_AtlasHTMLParser(group_html)
                urn=_atlas_urn_from_page(group_html,href)
                row=_record(source,'group:'+urn,page.heading or label,'',base+href,'text_group',record_level='text_group_record',
                    languages=['grc'] if ':greekLit:' in urn else (['la'] if ':latinLit:' in urn else []),
                    cts_urn=urn,source_license='not_independently_verified',date_basis='not_applicable_to_group')
                row['document_family']='textual_corpus_group'; out.append(row); state['groups_seen'].append(href); groups_this_run += 1
                for whref,wlabel in page.links:
                    if whref.startswith('/library/urn:cts:') and whref.rstrip('/').count('.')==1:
                        if whref not in state['works_seen'] and works_this_run < max_works:
                            try:
                                work_html=_fetch_text(base+whref)
                                wp=_AtlasHTMLParser(work_html)
                                wurn=_atlas_urn_from_page(work_html,whref)
                                wr=_record(source,'work:'+wurn,wp.heading or wlabel,'',base+whref,'classical_text_work',record_level='work_record',
                                    languages=['grc'] if ':greekLit:' in wurn else (['la'] if ':latinLit:' in wurn else []),
                                    cts_urn=wurn,parent_cts_urn=urn,source_license='not_independently_verified',date_basis='composition_date_not_supplied_by_catalogue')
                                wr['document_family']='book_or_book_component'; out.append(wr); state['works_seen'].append(whref); works_this_run += 1
                                for ehref,elabel in wp.links:
                                    if ehref.startswith('/library/urn:cts:') and ehref.rstrip('/').count('.')>=2 and ehref not in state['editions_seen']:
                                        eurn='urn:cts:'+ehref.split('/urn:cts:',1)[-1].strip('/')
                                        er=_record(source,'edition:'+eurn,elabel or eurn,'',base+ehref,'text_edition',record_level='edition_record',
                                            languages=['grc'] if ':greekLit:' in eurn else (['la'] if ':latinLit:' in eurn else []),
                                            cts_urn=eurn,parent_cts_urn=wurn,text_endpoint=base+ehref+'text/',xml_endpoint=base+ehref+'xml/',
                                            source_license='not_independently_verified',date_basis='edition_date_not_supplied_by_catalogue')
                                        er['document_family']='text_edition'; out.append(er); state['editions_seen'].append(ehref)
                            except Exception as exc: errors.append({'url':whref,'error':str(exc)[:180]})
                # Persist each completed group so a long run can resume after a timeout.
                group_added,_=_write_partition('scaife_atlas', out)
                new_records_total += group_added
                out=[]
                sp.write_text(json.dumps(state,indent=2),encoding='utf-8')
                time.sleep(0.15)
            except Exception as exc: errors.append({'url':href,'error':str(exc)[:180]})
    except Exception as exc: errors.append({'url':base+'/library/','error':str(exc)[:240]})
    added,path=_write_partition('scaife_atlas',out)
    new_records_total += added
    sp.write_text(json.dumps(state,indent=2),encoding='utf-8')
    result={'source':source,'new_records':new_records_total,'rows_parsed':new_records_total,'groups_processed_this_run':groups_this_run,'works_processed_this_run':works_this_run,'groups_seen_total':len(state['groups_seen']),'works_seen_total':len(state['works_seen']),'editions_seen_total':len(state['editions_seen']),'errors':errors[:30],
      'partition':str(path.relative_to(ROOT)),'note':'Hierarchy metadata only. CTS text endpoints are recorded as references, not downloaded. Dates are intentionally blank unless a source supplies them; text reuse rights require edition-level review.'}
    (REPORTS/'scaife_atlas_ingest.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
    return result


def _xml_local(tag): return tag.rsplit('}',1)[-1].lower()


def _parse_dclp_xml(xml_text, relpath):
    import xml.etree.ElementTree as ET
    root=ET.fromstring(xml_text)
    vals={}
    for el in root.iter():
        name=_xml_local(el.tag)
        if name in ('title','origdate','date','author','language','idno','publicationstmt','availability','licence','license'):
            txt=' '.join(' '.join(el.itertext()).split())
            if txt and name not in vals: vals[name]=txt[:2000]
    title=vals.get('title','')
    if not title:
        for el in root.iter():
            if _xml_local(el.tag)=='title' and ''.join(el.itertext()).strip(): title=' '.join(''.join(el.itertext()).split()); break
    date_expr=vals.get('origdate') or vals.get('date') or ''
    language=[]
    for el in root.iter():
        if _xml_local(el.tag) in ('textlang','language'):
            code=el.attrib.get('mainLang') or el.attrib.get('ident') or el.attrib.get('xml:lang')
            if code: language.append(code)
    text_nodes=[el for el in root.iter() if _xml_local(el.tag) in ('ab','p','l','seg') and ''.join(el.itertext()).strip()]
    text_available=bool(text_nodes)
    return title,date_expr,sorted(set(language)),text_available,vals


def ingest_papyri_dclp(max_metadata_records=500, max_xml_downloads=300):
    """Index all DCLP paths from its public Git tree; inspect a bounded XML sample."""
    source='PapyriInfoDCLP'; repo='https://api.github.com/repos/papyri/idp.data'
    STATE.mkdir(parents=True,exist_ok=True)
    sp=STATE/'papyri_dclp.json'
    state=json.loads(sp.read_text()) if sp.exists() else {'tree_sha':'','paths_indexed':False,'xml_inspected':[]}
    headers={'User-Agent':UA,'Accept':'application/vnd.github+json'}
    try:
        root=_request_json(repo+'/git/trees/master',headers=headers)
        dclp=next((x for x in root.get('tree',[]) if x.get('path')=='DCLP' and x.get('type')=='tree'),None)
        if not dclp: raise RuntimeError('DCLP directory not present in repository root tree')
        tree=_request_json(repo+'/git/trees/'+dclp['sha']+'?recursive=1',headers=headers)
        paths=[x['path'] for x in tree.get('tree',[]) if x.get('type')=='blob' and x['path'].lower().endswith('.xml')]
        state['tree_sha']=dclp['sha']; state['paths_indexed']=True; state['tree_truncated']=tree.get('truncated',False)
        rows=[]
        # A path is a stable manuscript/catalogue identifier, not an inferred work date.
        for rel in paths:
            rid='DCLP:'+rel[:-4]
            row=_record(source,rid,'','',f'https://github.com/papyri/idp.data/blob/master/DCLP/{rel}','literary_papyrus_record',
                record_level='artefact_or_text_witness_record',repository_path=rel,xml_raw_url=f'https://raw.githubusercontent.com/papyri/idp.data/master/DCLP/{urllib.parse.quote(rel)}',
                source_license='CC BY 3.0 per repository documentation; retain attribution',license_url='https://creativecommons.org/licenses/by/3.0/',
                date_basis='object_or_composition_date_not_yet_extracted')
            row['document_family']='manuscript_or_inscription'; row['languages']=[]
            rows.append(row)
        # Inspect a bounded, resumable sample for title, original date, language and transcription availability.
        inspected=set(state.get('xml_inspected',[])); inspected_now=0
        for rel in paths:
            if rel in inspected or inspected_now>=max_xml_downloads: continue
            try:
                raw=_fetch_text('https://raw.githubusercontent.com/papyri/idp.data/master/DCLP/'+urllib.parse.quote(rel),timeout=45)
                title,date_expr,langs,has_text,meta=_parse_dclp_xml(raw,rel)
                rid='DCLP:'+rel[:-4]
                for row in rows:
                    if row['source_record_id']==rid:
                        row['title']=title; row['languages']=langs; row['date_metadata']=parse_historical_date(date_expr)
                        row['date_metadata']['date_basis']='DCLP_EpiDoc_origDate_or_date' if date_expr else 'not_supplied_in_sampled_XML'
                        row['catalogue_metadata'].update({'xml_inspected':True,'transcription_elements_present':has_text,'xml_metadata':meta})
                        row['full_text_status']='transcription_elements_present' if has_text else 'metadata_or_fragment_description_only'
                        break
                inspected.add(rel); inspected_now+=1; time.sleep(0.08)
            except Exception as exc:
                state.setdefault('xml_errors',[]).append({'path':rel,'error':str(exc)[:160]})
                if len(state['xml_errors'])>100: state['xml_errors']=state['xml_errors'][-100:]
        state['xml_inspected']=sorted(inspected)
        added,path=_write_partition('papyri_dclp',rows)
        sp.write_text(json.dumps(state,indent=2),encoding='utf-8')
        result={'source':source,'tree_files':len(paths),'metadata_rows_parsed':len(rows),'new_records':added,'xml_inspected_this_run':inspected_now,'xml_inspected_total':len(inspected),'tree_truncated':tree.get('truncated',False),'xml_errors':len(state.get('xml_errors',[])),
          'partition':str(path.relative_to(ROOT)),'license':'CC BY 3.0 stated by repository; attribution retained','note':'Repository paths establish corpus item identities. Only the sampled XML records have extracted title/date/transcription indicators; missing dates remain unknown. Object dating is not automatically composition dating.'}
        (REPORTS/'papyri_dclp_ingest.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
        return result
    except Exception as exc:
        return {'source':source,'error':type(exc).__name__+': '+str(exc)[:400]}


def ingest_perseus_canonical(max_header_fetches=400):
    """Index official Perseus Greek/Latin CTS repositories; bounded header extraction only."""
    import xml.etree.ElementTree as ET
    repos=[('PerseusDL/canonical-greekLit','grc'),('PerseusDL/canonical-latinLit','la')]
    rows=[]; summaries=[]
    state_path=STATE/'perseus_canonical.json'
    state=json.loads(state_path.read_text()) if state_path.exists() else {'headers_inspected':[],'repo_trees':{}}
    inspected=set(state.get('headers_inspected',[])); fetched=0
    for repo,lang in repos:
        api='https://api.github.com/repos/'+repo
        headers={'User-Agent':UA,'Accept':'application/vnd.github+json'}
        try:
            info=_request_json(api,headers=headers); branch=info.get('default_branch','master')
            tree=_request_json(api+'/git/trees/'+branch+'?recursive=1',headers=headers)
            files=[x['path'] for x in tree.get('tree',[]) if x.get('type')=='blob' and x['path'].startswith('data/') and x['path'].lower().endswith('.xml')]
            license_id=(info.get('license') or {}).get('spdx_id') or 'unknown'
            # Index all CTS XML paths in the complete repository tree; inspect a bounded set of headers.
            for rel in files:
                if rel.endswith('/__cts__.xml'):
                    kind='cts_container_metadata'
                else:
                    kind='text_edition_xml'
                urn_match=re.search(r'((?:tlg|phi|stoa|ogl|ggm)[0-9a-zA-Z]+(?:\.[0-9a-zA-Z]+){0,2})',rel)
                native=urn_match.group(1) if urn_match else rel
                rid=f'{repo}:{rel}'
                rows.append(_record('PerseusCanonical',rid,rel.rsplit('/',1)[-1],'',f'https://github.com/{repo}/blob/{branch}/{rel}',kind,
                    record_level='edition_record' if kind=='text_edition_xml' else 'work_record',languages=[lang],repository=repo,repository_path=rel,
                    cts_path_identifier=native,source_license=license_id,license_url='https://creativecommons.org/licenses/by-sa/4.0/',
                    date_basis='composition_or_edition_date_not_inferred_from_path'))
            # Fetch a bounded set of CTS container headers for human-readable titles and structured refs.
            containers=[p for p in files if p.endswith('/__cts__.xml')]
            for rel in containers:
                key=repo+':'+rel
                if key in inspected or fetched>=max_header_fetches: continue
                try:
                    raw=_fetch_text(f'https://raw.githubusercontent.com/{repo}/{branch}/{urllib.parse.quote(rel)}',timeout=45)
                    root=ET.fromstring(raw)
                    title=''
                    for el in root.iter():
                        if _xml_local(el.tag) in ('ti','title') and ''.join(el.itertext()).strip():
                            title=' '.join(''.join(el.itertext()).split()); break
                    refs=[]
                    for el in root.iter():
                        if _xml_local(el.tag) in ('work','edition'):
                            refs.append({k:v for k,v in el.attrib.items() if k in ('urn','projid','xml:lang','groupname')})
                    for row in rows:
                        if row['source_record_id']==key:
                            row['title']=title or rel.split('/')[-2]
                            row['catalogue_metadata']={'header_inspected':True,'cts_refs':refs[:100]}
                            break
                    inspected.add(key); fetched+=1; time.sleep(0.05)
                except Exception as exc:
                    state.setdefault('header_errors',[]).append({'path':key,'error':str(exc)[:150]})
            summaries.append({'repository':repo,'language':lang,'xml_paths':len(files),'container_headers':len(containers),'tree_truncated':tree.get('truncated',False),'license':license_id})
        except Exception as exc:
            summaries.append({'repository':repo,'error':type(exc).__name__+': '+str(exc)[:250]})
    added,path=_write_partition('perseus_canonical',rows)
    state['headers_inspected']=sorted(inspected); state_path.write_text(json.dumps(state,indent=2),encoding='utf-8')
    result={'source':'PerseusCanonical','new_records':added,'rows_parsed':len(rows),'header_fetches_this_run':fetched,'headers_inspected_total':len(inspected),'repositories':summaries,
      'partition':str(path.relative_to(ROOT)),'note':'Repository XML paths are indexed as edition/container records. Only bounded CTS header metadata is fetched; no full-text body is ingested. Repository default license is CC BY-SA 4.0, but the project warns that component-level rights may vary; preserve attribution and inspect specific objects.'}
    (REPORTS/'perseus_canonical_ingest.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
    return result


def ingest_openiti_metadata(max_yaml_fetches=300):
    """Index OpenITI repository metadata paths and sample YAML sidecars, never text bodies."""
    repo='OpenITI/RELEASE'; api='https://api.github.com/repos/'+repo
    state_path=STATE/'openiti_metadata.json'
    state=json.loads(state_path.read_text()) if state_path.exists() else {'yaml_inspected':[]}
    inspected=set(state.get('yaml_inspected',[])); rows=[]; errors=[]; fetched=0
    headers={'User-Agent':UA,'Accept':'application/vnd.github+json'}
    try:
        info=_request_json(api,headers=headers); branch=info.get('default_branch','master')
        tree=_request_json(api+'/git/trees/'+branch+'?recursive=1',headers=headers)
        paths=[x['path'] for x in tree.get('tree',[]) if x.get('type')=='blob' and x['path'].startswith('data/') and x['path'].lower().endswith('.yml')]
        # Repository tree can be truncated; preserve that fact in every run report.
        for rel in paths:
            name=rel.rsplit('/',1)[-1]
            if name.endswith('.yml') and '.Book' in name: level='book_metadata'
            elif len(rel.split('/'))==3 and name.endswith('.yml'): level='author_metadata'
            else: level='text_version_metadata'
            rid=repo+':'+rel
            row=_record('OpenITI',rid,name[:-4],'',f'https://github.com/{repo}/blob/{branch}/{rel}',level,
                record_level=level,repository=repo,repository_path=rel,source_license='not_independently_verified',
                date_basis='Hijri_author_or_version_dates_require_field_level_interpretation')
            row['document_family']='book_or_book_component' if level!='author_metadata' else 'other_scholarly_or_catalogued_work'
            row['languages']=[]
            rows.append(row)
        # Sample sidecars; do not interpret template placeholders as actual values.
        for row in rows:
            if fetched>=max_yaml_fetches: break
            key=row['source_record_id']
            if key in inspected: continue
            rel=row['catalogue_metadata']['repository_path']
            try:
                raw=_fetch_text(f'https://raw.githubusercontent.com/{repo}/{branch}/{urllib.parse.quote(rel)}',timeout=45)
                fields={}
                for line in raw.splitlines():
                    if ':' not in line or line.lstrip().startswith('#'): continue
                    k,v=line.split(':',1); k=k.strip(); v=v.strip()
                    if v and not any(x in v for x in ('permalink','YEAR-MON-DA','URIs from','src@keyword','src@id','viaf@id')):
                        fields[k]=v[:1000]
                title=fields.get('10#BOOK#TITLEA#AR') or fields.get('10#BOOK#TITLEB#AR') or fields.get('10#AUTH#SHUHRA#AR') or fields.get('10#AUTH#ISM####AR')
                if title: row['title']=title
                row['catalogue_metadata']['sampled_yaml_fields']=fields
                row['catalogue_metadata']['yaml_inspected']=True
                row['catalogue_metadata']['release_tree_truncated']=tree.get('truncated',False)
                inspected.add(key); fetched+=1; time.sleep(0.05)
            except Exception as exc: errors.append({'path':rel,'error':str(exc)[:150]})
        added,path=_write_partition('openiti_metadata',rows)
        state['yaml_inspected']=sorted(inspected); state_path.write_text(json.dumps(state,indent=2),encoding='utf-8')
        result={'source':'OpenITI','new_records':added,'metadata_paths_indexed':len(rows),'yaml_inspected_this_run':fetched,'yaml_inspected_total':len(inspected),
            'tree_truncated':tree.get('truncated',False),'errors':errors[:30],'partition':str(path.relative_to(ROOT)),
            'note':'Metadata sidecars only. The GitHub tree is truncated, so this is a partial index. The repository README describes the corpus and release process but does not establish one blanket license for every text; rights remain unverified and no full text was downloaded.'}
        (REPORTS/'openiti_metadata_ingest.json').write_text(json.dumps(result,indent=2),encoding='utf-8')
        return result
    except Exception as exc: return {'source':'OpenITI','error':type(exc).__name__+': '+str(exc)[:300]}
