"""Evidence-aware historical presence timeline for religions, cultures and philosophies.

DRH entry intervals are displayed as source-reported temporal scopes, never as
verified origin dates. Culture/philosophy rows are included only when explicitly
classified in a source-backed entity record; missing coverage stays visible.
"""
from collections import Counter
from datetime import datetime, timezone
from html import escape
from pathlib import Path
import csv, json

ROOT = Path(__file__).resolve().parents[2]
PROCESSED = ROOT / 'data' / 'processed'
REPORTS = ROOT / 'reports'
INPUT = PROCESSED / 'religious_entities.jsonl'
CULTURE_INPUT = PROCESSED / 'cultural_heritage_records.jsonl'


def _year(value):
    try:
        if value is None or str(value).strip() == '': return None
        n = int(str(value).strip())
        return n if n != 0 else None
    except (TypeError, ValueError):
        return None


def _categories(entity):
    tags = [str(t.get('entrytag_name') or '').strip() for t in entity.get('drh_tags', [])]
    joined = ' | '.join(tags).casefold()
    categories = []
    if entity.get('entity_type') == 'tradition':
        categories.append('religion_or_religious_movement')
    if any(k in joined for k in ('philosoph', 'school of thought', 'philosophical')):
        categories.append('philosophy')
    if any(k in joined for k in ('culture', 'cultural tradition', 'ethnolinguistic')):
        categories.append('culture')
    return categories


def _period_label(year):
    if year is None: return 'نامشخص'
    return f'{abs(year)} پیش از میلاد' if year < 0 else f'{year} میلادی'


def build_historical_presence():
    if not INPUT.exists():
        raise FileNotFoundError(f'Missing source-backed entity file: {INPUT}')
    entities = [json.loads(line) for line in INPUT.read_text(encoding='utf-8').splitlines() if line.strip()]
    rows = []
    for e in entities:
        categories = _categories(e)
        if not categories: continue
        category = 'religion_or_religious_movement' if 'religion_or_religious_movement' in categories else categories[0]
        start = _year(e.get('start_date_expression'))
        end = _year(e.get('end_date_expression'))
        if start is not None and end is not None and start > end:
            start, end = end, start
        tags = [str(t.get('entrytag_name') or '').strip() for t in e.get('drh_tags', []) if t.get('entrytag_name')]
        rows.append({
            'entity_id': e.get('entity_id'), 'name': e.get('preferred_name') or 'نام ثبت‌نشده',
            'category': category, 'categories': categories, 'source_entity_type': e.get('entity_type'), 'start_year_signed': start, 'end_year_signed': end,
            'start_label': _period_label(start), 'end_label': _period_label(end),
            'region': e.get('region'), 'taxonomy_tags': tags,
            'date_basis': e.get('date_basis') or 'source-reported temporal scope',
            'source_ids': e.get('source_ids', []), 'source_record_id': e.get('drh_entry_id'),
            'source_poll': e.get('drh_poll_name'),
            'timeline_measure': 'source_reported_temporal_scope',
            'interpretation': 'بازهٔ زمانی ثبت‌شده در پایگاه منبع؛ نه لزوماً تاریخ پیدایش، نخستین گواه یا تداوم بی‌وقفه.'
        })
    culture_event_count = 0
    if CULTURE_INPUT.exists():
        for line in CULTURE_INPUT.read_text(encoding='utf-8').splitlines():
            if not line.strip(): continue
            c = json.loads(line)
            year = _year(c.get('event_year'))
            rows.append({
                'entity_id': c.get('entity_id'), 'name': c.get('name') or 'نام ثبت‌نشده',
                'category': 'culture', 'categories': ['culture'], 'source_entity_type': 'intangible_heritage_element',
                'start_year_signed': year, 'end_year_signed': year,
                'start_label': _period_label(year), 'end_label': _period_label(year),
                'region': ', '.join(c.get('countries') or []) or None,
                'taxonomy_tags': [x.get('name_en','') for x in c.get('concepts_primary',[]) if isinstance(x,dict) and x.get('name_en')],
                'date_basis': c.get('date_basis'), 'source_ids': [c.get('source_id')],
                'source_record_id': c.get('source_native_id'), 'source_poll': None,
                'timeline_measure': 'modern_inscription_event',
                'source_url': c.get('source_url'),
                'interpretation': c.get('interpretation')
            })
            culture_event_count += 1
    rows.sort(key=lambda r: (r['start_year_signed'] is None, r['start_year_signed'] or 0, r['name'].casefold()))
    counts = Counter(c for r in rows for c in r['categories'])
    dated = [r for r in rows if r['start_year_signed'] is not None and r['end_year_signed'] is not None]
    interval_records = [r for r in dated if r.get('timeline_measure') != 'modern_inscription_event']
    event_records = [r for r in dated if r.get('timeline_measure') == 'modern_inscription_event']
    starts = [r['start_year_signed'] for r in dated]
    ends = [r['end_year_signed'] for r in dated]
    lo = min(starts, default=-1500); hi = max(ends, default=2025)
    if hi <= lo: hi = lo + 1

    # Aggregate temporal density in 250-year bins. Counts are database entries, not prevalence.
    bins = []
    bstart = (lo // 250) * 250
    while bstart <= hi:
        bend = bstart + 249
        active = sum(1 for r in interval_records if r['start_year_signed'] <= bend and r['end_year_signed'] >= bstart)
        event_count = sum(1 for r in event_records if bstart <= r['start_year_signed'] <= bend)
        bins.append({'from_year_signed': bstart, 'to_year_signed': bend, 'interval_entry_count': active, 'modern_inscription_event_count': event_count})
        bstart += 250

    REPORTS.mkdir(parents=True, exist_ok=True)
    json_path = REPORTS / 'historical_presence_timeline.json'
    csv_path = REPORTS / 'historical_presence_timeline.csv'
    svg_path = REPORTS / 'historical_presence_timeline.svg'
    html_path = REPORTS / 'historical_presence_dashboard.html'
    report = {
        'generated_at_utc': datetime.now(timezone.utc).isoformat(),
        'source_file': str(INPUT.relative_to(ROOT)),
        'source_dataset': 'Database of Religious History / SCCSR v1 snapshot 2024-06-23',
        'record_count': len(rows), 'category_counts': dict(counts),
        'dated_interval_count': len(interval_records), 'dated_event_count': len(event_records), 'undated_or_partial_count': len(rows) - len(dated),
        'time_axis': {'minimum_signed_year': lo, 'maximum_signed_year': hi, 'bin_width_years': 250, 'year_zero': 'No year zero is assumed in labels; source signed-year convention is preserved and requires source-specific interpretation.'},
        'temporal_density': bins, 'records': rows,
        'coverage_status': {
            'religion_or_religious_movement': 'source-backed DRH entry intervals; sample is not a global census',
            'culture': f'{culture_event_count} UNESCO intangible-heritage records; dates are modern inscription/listing events only, not historical-presence intervals.',
            'philosophy': '15 DRH entries carry philosophy-related taxonomy tags; this is a tag-based subset, not a dedicated global philosophy catalogue.'
        },
        'limitations': [
            'DRH temporal ranges describe entry scope and are not necessarily origin, emergence, first attestation, or continuous presence.',
            'The imported SCCSR v1 snapshot is a bounded expert-curated sample with uneven regional and temporal coverage.',
            'Counts measure entries in this dataset, not followers, population share, social influence, or historical prevalence.',
            'UNESCO inscription years are modern safeguarding/listing events and must not be interpreted as cultural origin, first attestation, or historical presence.',
            'The UNESCO ICH list is a bounded contemporary safeguarding register, not a global inventory of cultures or traditions.',
            'Philosophy entries remain tag-based DRH records; a dedicated, cross-cultural philosophy catalogue is still pending.',
            'Signed years are preserved; ambiguous source conventions and intervals touching zero require review.'
        ]
    }
    json_path.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    fields = ['entity_id','name','category','categories','source_entity_type','timeline_measure','start_year_signed','end_year_signed','start_label','end_label','region','taxonomy_tags','date_basis','source_ids','source_record_id','source_poll','source_url','interpretation']
    with csv_path.open('w', encoding='utf-8-sig', newline='') as f:
        w = csv.DictWriter(f, fieldnames=fields); w.writeheader()
        for r in rows:
            x = dict(r); x['categories'] = ' | '.join(x['categories']); x['taxonomy_tags'] = ' | '.join(x['taxonomy_tags']); x['source_ids'] = ' | '.join(x['source_ids']); w.writerow(x)

    width, left, right, row_h, top = 1500, 300, 1450, 23, 90
    height = top + row_h * len(rows) + 90
    def xcoord(y): return left + (y - lo) / (hi - lo) * (right - left)
    svg = [f'<svg xmlns="http://www.w3.org/2000/svg" width="{width}" height="{height}" viewBox="0 0 {width} {height}">',
           '<rect width="100%" height="100%" fill="#0b1220"/>',
           '<text x="40" y="42" fill="#e6f4ff" font-size="27" font-family="sans-serif">Historical presence · source-reported intervals</text>',
           '<text x="40" y="68" fill="#9fb3c8" font-size="14" font-family="sans-serif">DRH / SCCSR v1 · entries, not population or proof of continuous presence</text>']
    tick = (lo // 500) * 500
    while tick <= hi:
        x = xcoord(tick)
        label = f'{abs(tick)} BCE' if tick < 0 else f'{tick} CE'
        svg.append(f'<line x1="{x:.1f}" y1="80" x2="{x:.1f}" y2="{height-50}" stroke="#27364a" stroke-width="1"/>')
        svg.append(f'<text x="{x:.1f}" y="84" fill="#a8bdd2" font-size="12" text-anchor="middle" font-family="sans-serif">{escape(label)}</text>')
        tick += 500
    palette = {'religion_or_religious_movement':'#4cc9f0','culture':'#f4a261','philosophy':'#b8a1ff'}
    for i, r in enumerate(rows):
        y = top + i * row_h
        svg.append(f'<text x="{left-12}" y="{y+15}" fill="#dce7f2" font-size="12" text-anchor="end" font-family="sans-serif">{escape(r["name"][:38])}</text>')
        if r['start_year_signed'] is not None and r['end_year_signed'] is not None:
            x1, x2 = xcoord(r['start_year_signed']), xcoord(r['end_year_signed'])
            if x2-x1 < 3: x2 = x1 + 3
            color = palette[r['category']]
            if r.get('timeline_measure') == 'modern_inscription_event':
                svg.append(f'<circle cx="{x1:.1f}" cy="{y+10}" r="6" fill="{color}" stroke="#ffffff" stroke-width="1"><title>{escape(r["name"])} · UNESCO listing/inscription: {escape(r["start_label"])} (not origin date)</title></circle>')
            else:
                svg.append(f'<rect x="{x1:.1f}" y="{y+4}" width="{x2-x1:.1f}" height="12" rx="4" fill="{color}" opacity="0.88"><title>{escape(r["name"])} · {escape(r["start_label"])} تا {escape(r["end_label"])}</title></rect>')
        else:
            svg.append(f'<text x="{left+8}" y="{y+15}" fill="#f4a261" font-size="11">تاریخ ناکامل/نامشخص</text>')
    svg.append('</svg>')
    svg_text = '\n'.join(svg)
    svg_path.write_text(svg_text, encoding='utf-8')

    table_rows = []
    for r in rows:
        table_rows.append('<tr>' + ''.join(f'<td>{escape(str(v if v is not None else "—"))}</td>' for v in [r['name'],r['category'],r['start_label'],r['end_label'],r['region'] or '—','؛ '.join(r['taxonomy_tags'][:5])]) + '</tr>')
    html = '''<!doctype html><html lang="fa" dir="rtl"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>خط زمانی حضور تاریخی | GKE</title><style>
body{margin:0;background:#0b1220;color:#e6edf5;font:15px system-ui,sans-serif}main{max-width:1500px;margin:auto;padding:24px}h1{font-size:26px}.note{background:#182638;border-right:4px solid #f4a261;padding:14px;line-height:1.9}.stats{display:flex;gap:12px;flex-wrap:wrap;margin:16px 0}.stat{background:#142235;border:1px solid #294057;border-radius:12px;padding:14px;min-width:150px}.stat b{font-size:24px;display:block}input{width:100%;box-sizing:border-box;padding:12px;border-radius:8px;border:1px solid #486078;background:#101c2c;color:white;margin:14px 0}img{max-width:100%;height:auto;border:1px solid #27364a;background:#0b1220}table{width:100%;border-collapse:collapse;font-size:13px}th,td{padding:9px;border-bottom:1px solid #28394b;text-align:right}th{position:sticky;top:0;background:#17263a}section{overflow:auto}small{color:#a8bdd2}</style><main>
<h1>خط زمانی حضور تاریخی دین‌ها، فرهنگ‌ها و فلسفه‌ها</h1><p><small>Global Knowledge Engine · نمای مبتنی بر بازه‌های زمانی گزارش‌شده در منبع</small></p>
<div class="note">این نمودار زمانِ پوشش یا بازهٔ ثبت‌شده برای هر مدخل را نشان می‌دهد؛ نه الزاماً تاریخ پیدایش، نخستین گواه یا تداوم بی‌وقفهٔ آن. تعداد مدخل‌ها معادل تعداد پیروان یا میزان نفوذ نیست.</div>
<div class="stats" id="stats"></div><h2>خط زمانی مدخل‌های منبع</h2><div id="chart"></div><input id="q" placeholder="جست‌وجوی نام، منطقه یا برچسب…"><section><table><thead><tr><th>نام</th><th>دسته</th><th>آغاز</th><th>پایان</th><th>منطقه</th><th>برچسب‌ها</th></tr></thead><tbody id="rows">__ROWS__</tbody></table></section>
<p class="note">پوشش فعلی: بازه‌های دینی از DRH/SCCSR؛ نقاط فرهنگ فقط سال ثبت/درج در فهرست میراث ناملموس یونسکو را نشان می‌دهند، نه قدمت تاریخی. فلسفه فعلاً برچسب‌های فلسفی DRH است، نه فهرست جامع مکاتب فلسفی.</p></main><script>
const stats=__STATS__;document.getElementById('stats').innerHTML=Object.entries(stats).map(([k,v])=>`<div class="stat"><b>${v}</b>${k}</div>`).join('');document.getElementById('chart').innerHTML=__SVG_JSON__;document.getElementById('q').addEventListener('input',e=>{const q=e.target.value.toLowerCase();document.querySelectorAll('#rows tr').forEach(r=>r.hidden=!r.innerText.toLowerCase().includes(q));});
</script></html>'''.replace('__ROWS__','\n'.join(table_rows)).replace('__STATS__',json.dumps({'کل مدخل‌ها':len(rows),'دین/جنبش دینی':counts.get('religion_or_religious_movement',0),'فرهنگ (رویداد ثبت یونسکو)':counts.get('culture',0),'فلسفه (برچسب DRH)':counts.get('philosophy',0),'بازه‌های زمانی منبع':len(interval_records),'رویدادهای ثبت یونسکو':len(event_records)},ensure_ascii=False)).replace('__SVG_JSON__',json.dumps(svg_text, ensure_ascii=False))
    html_path.write_text(html, encoding='utf-8')
    return {'json':str(json_path.relative_to(ROOT)),'csv':str(csv_path.relative_to(ROOT)),'svg':str(svg_path.relative_to(ROOT)),'html':str(html_path.relative_to(ROOT)),'record_count':len(rows),'category_counts':dict(counts),'dated_interval_count':len(interval_records),'dated_event_count':len(event_records),'undated_or_partial_count':len(rows)-len(dated)}
