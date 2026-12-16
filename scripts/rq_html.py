"""Render the open questions and risks as one self-contained, English, LTR HTML page.

Public API: render_html(questions, risks, generated_on) -> str
No external requests; inline CSS and vanilla JS only; output is deterministic.
"""
import hashlib
import json
from html import escape as _e

GROUPS = [
    ("owner-material", "A", "Needs owner material or a check"),
    ("cost-security", "B", "Cost, hosting, security and privacy"),
    ("product-default", "C", "Product definitions with a recommended default"),
    ("architect-owned", "D", "Architect-owned, no owner action"),
]
RISK_STATUSES = ["open", "mitigated-planned", "mitigated-implemented", "accepted"]
STATUS_MARK = {"open": "○", "blocked": "■", "resolved": "✓",
               "withdrawn": "–", "superseded": "↪"}


def _s(v):
    return "" if v is None else str(v)


def _list(v):
    if not v:
        return []
    if isinstance(v, (list, tuple)):
        return [_s(x) for x in v]
    return [_s(v)]


def _answered(q):
    a = q.get("answer") or {}
    return bool(_s(a.get("value")).strip())


def _safe_json(obj):
    s = json.dumps(obj, ensure_ascii=True, sort_keys=True, separators=(",", ":"))
    return s.replace("</", "<\\/").replace("<!--", "<\\!--")


def _group_of(q):
    g = _s(q.get("group"))
    return g if g in {x[0] for x in GROUPS} else "product-default"


def _summary(questions, risks):
    live = [q for q in questions if _s(q.get("status")) in ("open", "blocked")]
    blocked = [q for q in live if _s(q.get("status")) == "blocked"]
    owner_action = [q for q in live if _group_of(q) != "architect-owned"
                    and _s(q.get("decider")) != "architect" and not _answered(q)]
    bulk = [q for q in owner_action if q.get("bulk_ok") is True and _s(q.get("default")).strip()]
    arch = [q for q in questions if _group_of(q) == "architect-owned"]
    counts = {s: 0 for s in RISK_STATUSES}
    for r in risks:
        st = _s(r.get("status"))
        counts[st] = counts.get(st, 0) + 1
    rtxt = ", ".join("%d %s" % (n, s) for s, n in counts.items() if n or s in RISK_STATUSES)
    return ("%d open questions (%d blocked); %d need owner action; %d eligible for bulk OK; "
            "%d architect-owned. Risks: %d total (%s)."
            % (len(live), len(blocked), len(owner_action), len(bulk), len(arch), len(risks), rtxt))


def _chip(text, cls="", title=""):
    t = ' title="%s"' % _e(title) if title else ""
    return '<span class="chip %s"%s>%s</span>' % (cls, t, text)


def _question_row(q):
    qid = _s(q.get("id"))
    grp = _group_of(q)
    arch = grp == "architect-owned"
    status = _s(q.get("status")) or "open"
    bulk_ok = q.get("bulk_ok") is True and not arch
    default = _s(q.get("default")).strip()
    h = ['<article class="row" data-id="%s" data-group="%s" data-status="%s" data-blocking="%s"%s>'
         % (_e(qid), _e(grp), _e(status), "1" if (_s(q.get("blocks")).strip() or _s(q.get("needed_by")).strip()) else "0",
            ' data-arch="1"' if arch else "")]
    h.append('<div class="sel">')
    if arch:
        h.append('<span class="sel-na" aria-hidden="true"></span>')
    else:
        h.append('<input type="checkbox" class="rowcheck" aria-label="Select %s">' % _e(qid))
    h.append('</div><div class="main">')
    h.append('<div class="head"><span class="qid">%s</span> <strong class="title">%s</strong></div>'
             % (_e(qid), _e(_s(q.get("title")))))
    chips = [_chip("%s %s" % (STATUS_MARK.get(status, "?"), _e(status)), "st st-" + _e(status), "Status: " + status)]
    if status == "blocked" and _list(q.get("blocked_by")):
        chips.append(_chip("blocked by: " + _e(", ".join(_list(q.get("blocked_by")))), "warn"))
    if _s(q.get("blocks")).strip():
        chips.append(_chip("Blocks: " + _e(_s(q.get("blocks"))), "blk"))
    if _s(q.get("needed_by")).strip():
        chips.append(_chip("Needed by: " + _e(_s(q.get("needed_by"))), "blk"))
    if not arch:
        if bulk_ok:
            chips.append(_chip("bulk OK allowed", "ok"))
        else:
            chips.append(_chip("needs individual answer", "indiv"))
    if _s(q.get("decider")):
        chips.append(_chip("decider: " + _e(_s(q.get("decider"))), "dim"))
    h.append('<div class="chips">%s</div>' % "".join(chips))
    h.append('<p class="qtext">%s</p>' % _e(_s(q.get("text"))))
    if default:
        h.append('<p class="default"><span class="lbl">Recommended default:</span> %s</p>' % _e(default))
    refs = _list(q.get("refs"))
    if refs:
        h.append('<p class="refs">Refs: %s</p>' % _e(", ".join(refs)))
    if _s(q.get("details")).strip():
        h.append('<details class="det"><summary>Details</summary><div class="detbody">%s</div></details>'
                 % _e(_s(q.get("details"))))
    if arch:
        h.append('<p class="ro">Read-only: the architect decides.</p>')
    else:
        h.append('<div class="answer" aria-live="polite"></div>')
        h.append('<div class="btns" role="group" aria-label="Answer %s">' % _e(qid))
        for val, label in (("ok", "OK"), ("approve", "Approve"), ("reject", "Reject"),
                           ("discuss", "Discuss"), ("other", "Other…")):
            dis = ""
            if val == "ok" and not default:
                dis = ' disabled title="No recommended default to accept"'
            h.append('<button type="button" class="ab" data-val="%s" aria-pressed="false"%s>%s</button>'
                     % (val, dis, label))
        h.append('<button type="button" class="clear" hidden>Clear</button></div>')
        h.append('<div class="noterow" hidden><label>Note <input type="text" class="note" maxlength="500"></label>'
                 '<button type="button" class="notesave">Save note</button></div>')
    h.append('</div></article>')
    return "".join(h)


def _risk_row(r):
    st = _s(r.get("status"))
    confirmed = r.get("status_confirmed") is True
    label = _e(st) + ("" if confirmed else " (proposed)")
    cells = [
        ("ID", _e(_s(r.get("id")))),
        ("Risk", "<strong>%s</strong><br>%s" % (_e(_s(r.get("title"))), _e(_s(r.get("text"))))),
        ("Status", '<span class="chip st rst-%s">%s</span>' % (_e(st), label)),
        ("Mitigation", _e(_s(r.get("mitigation")))),
        ("Next action", _e(_s(r.get("next_action")))),
        ("Owner role", _e(_s(r.get("owner_role")))),
        ("Last reviewed", _e(_s(r.get("last_reviewed")))),
    ]
    return '<tr class="rrow" data-status="%s">%s</tr>' % (
        _e(st), "".join('<td data-label="%s">%s</td>' % (k, v) for k, v in cells))


def render_html(questions, risks, generated_on):
    questions = list(questions or [])
    risks = list(risks or [])
    data = {
        "q": [{"id": _s(q.get("id")), "group": _group_of(q), "bulk_ok": q.get("bulk_ok") is True and _group_of(q) != "architect-owned",
               "default": _s(q.get("default")).strip(), "status": _s(q.get("status")) or "open",
               "title": _s(q.get("title")),
               "answer": {"value": _s((q.get("answer") or {}).get("value")).strip(),
                          "note": _s((q.get("answer") or {}).get("note")),
                          "basis": _s((q.get("answer") or {}).get("basis"))}}
              for q in questions],
    }
    digest = hashlib.sha256(_safe_json({"q": questions, "r": risks}).encode("utf-8")).hexdigest()[:16] \
        if _can_json(questions, risks) else "nohash"
    sections = []
    for gid, letter, title in GROUPS:
        rows = [q for q in questions if _group_of(q) == gid]
        arch = gid == "architect-owned"
        sel = ('<label class="gsel"><input type="checkbox" class="groupcheck" aria-label="Select all eligible in group %s"> '
               '<span>select all / none (eligible only)</span></label>' % letter) if not arch else ""
        sections.append(
            '<details class="group" data-group="%s"%s><summary><span class="gl">%s</span> %s '
            '<span class="gcount" data-for="%s">(%d)</span></summary>'
            '<div class="gbar">%s</div><div class="rows">%s</div>%s</details>'
            % (gid, "" if arch else " open", letter, _e(title), gid, len(rows), sel,
               "".join(_question_row(q) for q in rows),
               '<p class="empty" hidden>No questions match the filters.</p>'))
    rrows = "".join(_risk_row(r) for r in risks)
    page = _TEMPLATE
    for k, v in (
        ("__SUMMARY__", _e(_summary(questions, risks))),
        ("__GENERATED__", _e(_s(generated_on))),
        ("__SECTIONS__", "".join(sections)),
        ("__RISKS__", rrows or '<tr><td colspan="7">No risks recorded.</td></tr>'),
        ("__RISKOPTS__", "".join('<option value="%s">%s</option>' % (s, s) for s in RISK_STATUSES)),
        ("__DIGEST__", digest),
        ("__DATA__", _safe_json(data)),
    ):
        page = page.replace(k, v)
    return page


def _can_json(*a):
    try:
        _safe_json(a)
        return True
    except (TypeError, ValueError):
        return False


_TEMPLATE = r"""<!doctype html>
<html lang="en" dir="ltr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Open questions and risks</title>
<style>
:root{--bg:#f6f7f9;--fg:#1b1f24;--muted:#58606b;--card:#fff;--line:#cfd5dc;--accent:#0b5cc4;--accent-fg:#fff;
--def:#fff4c2;--defline:#c9a400;--ok:#0d6b2f;--okbg:#e1f4e7;--warn:#9a3b00;--warnbg:#ffe9db;--chip:#eceff3;--sel:#e6f0ff}
@media (prefers-color-scheme:dark){:root{--bg:#14171b;--fg:#e6e9ed;--muted:#a1a9b3;--card:#1d2127;--line:#3a414a;--accent:#6aa8ff;--accent-fg:#0a1220;
--def:#3a3306;--defline:#b39a1a;--ok:#6fd18c;--okbg:#17321f;--warn:#ffa670;--warnbg:#3b2314;--chip:#2a3038;--sel:#1b2b46}}
*{box-sizing:border-box}
[hidden]{display:none!important}
body{margin:0;background:var(--bg);color:var(--fg);font:16px/1.5 system-ui,-apple-system,"Segoe UI",Roboto,Helvetica,Arial,sans-serif;padding-bottom:84px}
.wrap{max-width:1100px;margin:0 auto;padding:0 16px}
h1{font-size:1.4rem;margin:16px 0 4px}h2{font-size:1.2rem;margin:28px 0 8px}
.meta{color:var(--muted);margin:0 0 8px;font-size:.9rem}
button,input,select{font:inherit;color:inherit}
button{background:var(--card);border:1px solid var(--line);border-radius:6px;padding:6px 12px;cursor:pointer;min-height:36px}
button:hover:not(:disabled){border-color:var(--accent)}
button:disabled{opacity:.45;cursor:not-allowed}
button[aria-pressed=true]{background:var(--accent);color:var(--accent-fg);border-color:var(--accent);font-weight:700}
button[aria-pressed=true]::before{content:"\2713 "}
:focus-visible{outline:3px solid var(--accent);outline-offset:2px}
input[type=text],input[type=search],select{background:var(--card);border:1px solid var(--line);border-radius:6px;padding:6px 8px;min-height:36px}
input[type=checkbox]{width:20px;height:20px}
.top{position:sticky;top:0;z-index:20;background:var(--bg);border-bottom:1px solid var(--line);padding:8px 0}
.top .sum{margin:0 0 6px;font-size:.9rem}
.top .bar{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.counter{font-weight:700;margin-right:auto}
.filters{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;margin:12px 0}
.filters label{display:flex;gap:6px;align-items:center}
.group{margin:14px 0;border:1px solid var(--line);border-radius:8px;background:var(--bg)}
.group>summary{cursor:pointer;padding:10px 12px;font-weight:700;font-size:1.05rem}
.gl{display:inline-block;background:var(--accent);color:var(--accent-fg);border-radius:4px;padding:0 8px;margin-right:6px}
.gbar{padding:0 12px 8px}.gsel{display:inline-flex;gap:8px;align-items:center}
.rows{display:flex;flex-direction:column;gap:10px;padding:0 10px 10px}
.row{display:flex;gap:12px;background:var(--card);border:1px solid var(--line);border-radius:8px;padding:12px}
.row.selected{background:var(--sel);border-color:var(--accent)}
.row[hidden],.rrow[hidden]{display:none}
.sel{flex:0 0 24px;padding-top:2px}.main{flex:1;min-width:0}
.qid{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.9rem;color:var(--muted)}
.title{font-size:1.05rem}
.chips{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0}
.chip{display:inline-block;background:var(--chip);border:1px solid var(--line);border-radius:999px;padding:0 10px;font-size:.8rem}
.chip.warn,.chip.indiv{background:var(--warnbg);color:var(--warn);border-color:var(--warn)}
.chip.ok{background:var(--okbg);color:var(--ok);border-color:var(--ok)}
.chip.dim{color:var(--muted)}
.qtext{margin:6px 0;white-space:pre-wrap;overflow-wrap:anywhere}
.default{margin:6px 0;background:var(--def);border-left:4px solid var(--defline);padding:6px 10px;border-radius:4px;overflow-wrap:anywhere;white-space:pre-wrap}
.lbl{font-weight:700}.refs,.ro{margin:4px 0;color:var(--muted);font-size:.9rem}
.det{margin:6px 0}.det summary{cursor:pointer;color:var(--accent)}.detbody{white-space:pre-wrap;padding:6px 0;overflow-wrap:anywhere}
.answer{margin:8px 0 4px;font-weight:700;min-height:0}
.answer .got{display:inline-block;padding:2px 10px;border-radius:6px;background:var(--okbg);color:var(--ok);border:1px solid var(--ok)}
.answer .got.rej{background:var(--warnbg);color:var(--warn);border-color:var(--warn)}
.answer .src{font-weight:400;color:var(--muted);margin-left:8px;font-size:.85rem}
.btns{display:flex;flex-wrap:wrap;gap:6px;margin-top:6px}
.noterow{margin-top:8px;display:flex;flex-wrap:wrap;gap:8px;align-items:center}.noterow label{display:flex;gap:6px;align-items:center;flex:1 1 260px}.noterow input{flex:1;min-width:0}
.row[data-arch="1"]{opacity:.9}
table{width:100%;border-collapse:collapse;background:var(--card)}
th,td{border:1px solid var(--line);padding:8px;text-align:left;vertical-align:top;overflow-wrap:anywhere}
th{background:var(--chip)}
.chip.st{white-space:nowrap}
.bottom{position:fixed;left:0;right:0;bottom:0;z-index:30;background:var(--card);border-top:2px solid var(--accent)}
.bottom .in{max-width:1100px;margin:0 auto;padding:8px 16px}
.bottom .line{display:flex;flex-wrap:wrap;gap:8px;align-items:center}
.bottom .line .hint{flex:1 1 260px;font-size:.85rem;color:var(--muted)}
#blk{width:100%;height:150px;margin-top:8px;font-family:ui-monospace,Menlo,Consolas,monospace;font-size:.9rem;background:var(--bg);border:1px solid var(--line);border-radius:6px;padding:8px}
.msg{font-size:.85rem;color:var(--warn);min-height:1.2em}
@media (max-width:700px){
 .top{position:static}
 .bottom .line .hint{display:none}
 .row{flex-direction:row;padding:10px}
 table,thead,tbody,tr,td{display:block}thead{position:absolute;left:-9999px}
 tr.rrow{margin:0 0 10px;border:1px solid var(--line);border-radius:8px;overflow:hidden}
 td{border:0;border-bottom:1px solid var(--line)}td::before{content:attr(data-label)": ";font-weight:700;color:var(--muted)}
 body{padding-bottom:100px}
}
</style>
</head>
<body>
<header class="top" id="top"><div class="wrap">
<p class="sum" id="summary">__SUMMARY__</p>
<div class="bar">
<span class="counter" id="counter" aria-live="polite">0 answered / 0 selected</span>
<button type="button" id="selElig" title="Select every unanswered row that allows a blanket OK; untick the exceptions, then press OK">OK all eligible except the ones I deselect</button>
<span role="group" aria-label="Apply to selected">Apply to selected:
<button type="button" class="bulk" data-val="ok">OK</button>
<button type="button" class="bulk" data-val="approve">Approve</button>
<button type="button" class="bulk" data-val="reject">Reject</button></span>
<button type="button" id="selNone">Deselect all</button>
<button type="button" id="reset">Reset</button>
</div>
<div class="msg" id="msg" role="status"></div>
</div></header>
<main class="wrap">
<h1>Open questions and risks</h1>
<p class="meta">Generated on __GENERATED__. Pick an answer per row, or select several rows and use the bulk bar. Rows marked "needs individual answer" are never answered by a bulk button.</p>
<h2>Questions</h2>
<div class="filters" role="search">
<label>Search <input type="search" id="fq" placeholder="id, title, text"></label>
<label>Status <select id="fs"><option value="">all</option><option>open</option><option>blocked</option><option>resolved</option><option>withdrawn</option><option>superseded</option></select></label>
<label>Group <select id="fg"><option value="">all</option><option value="owner-material">A owner material</option><option value="cost-security">B cost / security</option><option value="product-default">C product default</option><option value="architect-owned">D architect-owned</option></select></label>
<label><input type="checkbox" id="fb"> blocking only</label>
<label><input type="checkbox" id="fu"> unanswered only</label>
</div>
__SECTIONS__
<h2>Risks (read-only)</h2>
<div class="filters"><label>Status <select id="rs"><option value="">all</option>__RISKOPTS__</select></label></div>
<table id="risks"><thead><tr><th>ID</th><th>Risk</th><th>Status</th><th>Mitigation</th><th>Next action</th><th>Owner role</th><th>Last reviewed</th></tr></thead>
<tbody>__RISKS__</tbody></table>
</main>
<aside class="bottom" aria-label="Answer block"><div class="in">
<div class="line"><strong>Answer block <span id="bcount">(0)</span></strong>
<button type="button" id="copy">Copy to clipboard</button>
<button type="button" id="dl">Download .txt</button>
<button type="button" id="tog" aria-expanded="false">Show block</button>
<span class="hint">Paste this block into the chat with the coordinator, who applies it with <code>python3 scripts/rq.py apply-answers</code>.</span></div>
<textarea id="blk" readonly hidden aria-label="Generated answer block"></textarea>
</div></aside>
<script type="application/json" id="data">__DATA__</script>
<script>
(function(){
"use strict";
var DATA=JSON.parse(document.getElementById("data").textContent);
var KEY="rq-html:__DIGEST__";
var byId={};DATA.q.forEach(function(q){byId[q.id]=q;});
var st={a:{},sel:{}};   // a[id]={value,note,blanket} or null (cleared)
function load(){try{var s=localStorage.getItem(KEY);if(s){var o=JSON.parse(s);if(o&&o.a&&o.sel){st=o;}}}catch(e){}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(st));}catch(e){}}
function $(s,r){return (r||document).querySelector(s);}
function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s));}
function rows(){return $$(".row");}
function cur(id){ // effective answer
  if(Object.prototype.hasOwnProperty.call(st.a,id)){return st.a[id];}
  var d=byId[id].answer;return d.value?{value:d.value,note:d.note,blanket:d.basis==="blanket",saved:true}:null;}
function changed(id){ // answered this session and differs from data
  var a=st.a[id];if(!a||!Object.prototype.hasOwnProperty.call(st.a,id)){return false;}
  var d=byId[id].answer;
  return !(a.value===d.value&&(a.note||"")===(d.note||"")&&!!a.blanket===(d.basis==="blanket"));}
function line(id){var a=st.a[id];var s=id+" "+a.value;
  var n=(a.note||"").replace(/\s+/g," ").trim();if(n){s=id+" "+a.value+": "+n;}
  if(a.blanket){s+=" blanket";}return s;}
function block(){var l=["# rq-answers v1"];
  DATA.q.forEach(function(q){if(changed(q.id)){l.push(line(q.id));}});
  return {text:l.join("\n")+"\n",n:l.length-1};}
function label(v){return {ok:"OK (accept default)",approve:"Approve",reject:"Reject",discuss:"Discuss",other:"Other"}[v]||v;}
function eligible(id,val){var q=byId[id];if(!q.bulk_ok){return false;}if(val==="ok"&&!q.default){return false;}return true;}
function setAnswer(id,val,note,blanket){
  if(blanket&&!eligible(id,val)){return false;}   // HARD RULE
  st.a[id]={value:val,note:note||"",blanket:!!blanket};return true;}
function paint(){
  var answered=0,selected=0;
  rows().forEach(function(r){
    var id=r.dataset.id,q=byId[id];
    var a=cur(id);var isSel=!!st.sel[id];
    r.classList.toggle("selected",isSel);
    var cb=$(".rowcheck",r);if(cb){cb.checked=isSel;}
    if(isSel){selected++;}
    if(a&&q.group!=="architect-owned"){answered++;}
    var box=$(".answer",r);if(!box){return;}
    box.textContent="";
    if(a){var sp=document.createElement("span");sp.className="got"+(a.value==="reject"?" rej":"");
      sp.textContent="✓ Answer: "+label(a.value)+(a.note?" — "+a.note:"")+(a.blanket?" [blanket]":"");
      box.appendChild(sp);
      var src=document.createElement("span");src.className="src";
      src.textContent=a.saved?"(recorded in data)":(changed(id)?"(this session, not yet applied)":"");box.appendChild(src);}
    $$(".ab",r).forEach(function(b){b.setAttribute("aria-pressed",a&&a.value===b.dataset.val?"true":"false");});
    $(".clear",r).hidden=!a;
  });
  $("#counter").textContent=answered+" answered / "+selected+" selected";
  var b=block();$("#blk").value=b.text;$("#bcount").textContent="("+b.n+")";
  // group checkboxes
  $$(".group").forEach(function(g){var gc=$(".groupcheck",g);if(!gc){return;}
    var el=rows().filter(function(r){return r.closest(".group")===g&&!r.hidden&&byId[r.dataset.id].bulk_ok;});
    gc.disabled=el.length===0;
    gc.checked=el.length>0&&el.every(function(r){return st.sel[r.dataset.id];});});
  save();}
function msg(t){$("#msg").textContent=t||"";}
function applyFilters(){
  var q=$("#fq").value.toLowerCase().trim(),s=$("#fs").value,g=$("#fg").value,fb=$("#fb").checked,fu=$("#fu").checked;
  rows().forEach(function(r){var id=r.dataset.id;var ok=true;
    if(q&&r.textContent.toLowerCase().indexOf(q)<0){ok=false;}
    if(s&&r.dataset.status!==s){ok=false;}
    if(g&&r.dataset.group!==g){ok=false;}
    if(fb&&r.dataset.blocking!=="1"){ok=false;}
    if(fu&&(cur(id)||r.dataset.arch==="1")){ok=false;}
    r.hidden=!ok;});
  $$(".group").forEach(function(gr){var n=rows().filter(function(r){return r.closest(".group")===gr&&!r.hidden;}).length;
    $(".gcount",gr).textContent="("+n+")";$(".empty",gr).hidden=n!==0;});
  var rs=$("#rs").value;$$(".rrow").forEach(function(r){r.hidden=!!rs&&r.dataset.status!==rs;});
  paint();}
// per-row interactions
document.addEventListener("click",function(e){
  var t=e.target;if(!(t instanceof Element)){return;}
  var row=t.closest(".row");
  if(t.classList.contains("ab")&&row){var id=row.dataset.id,v=t.dataset.val,nr=$(".noterow",row);
    msg("");
    if(v==="other"||v==="discuss"){nr.hidden=false;var inp=$(".note",nr);
      var c=cur(id);inp.value=(c&&c.value===v)?c.note:"";
      if(v==="discuss"){setAnswer(id,"discuss",inp.value,false);paint();}
      nr.dataset.mode=v;inp.focus();return;}
    nr.hidden=true;setAnswer(id,v,"",false);paint();return;}
  if(t.classList.contains("notesave")&&row){var id2=row.dataset.id,nr2=$(".noterow",row),m=nr2.dataset.mode;
    var val=$(".note",nr2).value.trim();
    if(m==="other"&&!val){msg(id2+": 'Other' needs a note.");$(".note",nr2).focus();return;}
    setAnswer(id2,m,val,false);nr2.hidden=true;msg("");paint();return;}
  if(t.classList.contains("clear")&&row){st.a[row.dataset.id]=null;$(".noterow",row).hidden=true;paint();if($("#fu").checked){applyFilters();}return;}
  if(t.classList.contains("bulk")){var bv=t.dataset.val,done=0,skipped=[];
    Object.keys(st.sel).forEach(function(id){if(!st.sel[id]){return;}
      var r=$('.row[data-id="'+id+'"]');if(!r||r.hidden){return;}
      if(setAnswer(id,bv,"",true)){done++;}else{skipped.push(id);}});
    msg(done+" answered as blanket"+(skipped.length?"; skipped (need individual answer"+(bv==="ok"?" or have no default":"")+"): "+skipped.join(", "):"")+".");
    paint();return;}
});
document.addEventListener("keydown",function(e){
  if(e.key==="Enter"&&e.target.classList&&e.target.classList.contains("note")){e.preventDefault();$(".notesave",e.target.closest(".noterow")).click();}});
document.addEventListener("change",function(e){
  var t=e.target;
  if(t.classList.contains("rowcheck")){var id=t.closest(".row").dataset.id;if(t.checked){st.sel[id]=true;}else{delete st.sel[id];}paint();return;}
  if(t.classList.contains("groupcheck")){var g=t.closest(".group");
    rows().forEach(function(r){if(r.closest(".group")===g&&!r.hidden&&byId[r.dataset.id].bulk_ok){
      if(t.checked){st.sel[r.dataset.id]=true;}else{delete st.sel[r.dataset.id];}}});
    paint();return;}
  if(t.id==="fs"||t.id==="fg"||t.id==="fb"||t.id==="fu"||t.id==="rs"){applyFilters();}
});
$("#fq").addEventListener("input",applyFilters);
$("#selElig").addEventListener("click",function(){var n=0;
  rows().forEach(function(r){var id=r.dataset.id,q=byId[id];
    if(!r.hidden&&q.bulk_ok&&q.default&&!cur(id)&&q.status!=="resolved"){st.sel[id]=true;n++;}});
  msg(n+" eligible rows selected. Untick the exceptions, then press the OK bulk button.");paint();});
$("#selNone").addEventListener("click",function(){st.sel={};msg("");paint();});
$("#reset").addEventListener("click",function(){
  if(!window.confirm("Discard all answers and selections made in this session?")){return;}
  st={a:{},sel:{}};msg("");paint();});
$("#tog").addEventListener("click",function(){var h=$("#blk").hidden;$("#blk").hidden=!h;
  this.setAttribute("aria-expanded",h?"true":"false");this.textContent=h?"Hide block":"Show block";});
$("#copy").addEventListener("click",function(){var t=block().text,ta=$("#blk");
  function fb(){ta.hidden=false;$("#tog").textContent="Hide block";ta.focus();ta.select();
    var ok=false;try{ok=document.execCommand("copy");}catch(e){}
    msg(ok?"Copied.":"Select the text above and copy it manually.");}
  if(navigator.clipboard&&navigator.clipboard.writeText){
    navigator.clipboard.writeText(t).then(function(){msg("Copied.");},fb);}else{fb();}});
$("#dl").addEventListener("click",function(){var b=new Blob([block().text],{type:"text/plain"});
  var a=document.createElement("a");a.href=URL.createObjectURL(b);a.download="rq-answers.txt";
  document.body.appendChild(a);a.click();document.body.removeChild(a);
  setTimeout(function(){URL.revokeObjectURL(a.href);},1000);});
// drop stale selections of ids not in data
Object.keys(st.sel).forEach(function(id){if(!byId[id]){delete st.sel[id];}});
Object.keys(st.a).forEach(function(id){if(!byId[id]){delete st.a[id];}});
load();
Object.keys(st.sel).forEach(function(id){if(!byId[id]){delete st.sel[id];}});
Object.keys(st.a).forEach(function(id){if(!byId[id]){delete st.a[id];}});
applyFilters();
})();
</script>
</body>
</html>
"""
