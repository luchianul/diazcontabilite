"""Builds www/guides/mail-<lang>.pdf: the step-by-step guide for 'Invoices from email', in each app language.
Run locally with the app served on http://localhost:8765 (python3 -m http.server 8765 -d www). Needs playwright + pillow."""
import json, os, pathlib, io
from PIL import Image
from playwright.sync_api import sync_playwright
ROOT = pathlib.Path(__file__).resolve().parent.parent; OUT = ROOT / "www" / "guides"; OUT.mkdir(exist_ok=True)
TMP = pathlib.Path("/tmp/mailguide"); TMP.mkdir(exist_ok=True)
I18N = None

BADGE = """(list)=>{for(const [sel,n,dx,dy] of list){const el=document.querySelector(sel);if(!el)continue;const r=el.getBoundingClientRect();const X=r.left+scrollX,Y=r.top+scrollY;
const b=document.createElement('div');b.textContent=n;b.className='gbadge';b.style.cssText=`position:absolute;left:${X+(dx==null?r.width-16:dx)}px;top:${Y+(dy??-14)}px;width:30px;height:30px;border-radius:50%;background:#e5476f;color:#fff;font:800 16px/30px Inter,sans-serif;text-align:center;z-index:9999;box-shadow:0 0 0 3px #fff`;document.body.appendChild(b);
const o=document.createElement('div');o.className='gbadge';o.style.cssText=`position:absolute;left:${X-4}px;top:${Y-4}px;width:${r.width+8}px;height:${r.height+8}px;border:3px solid #e5476f;border-radius:14px;z-index:9998;pointer-events:none`;document.body.appendChild(o)}}"""

def jpg(src, dst, crop=None):
    im = Image.open(src).convert("RGB")
    if crop: im = im.crop(crop)
    im.save(dst, quality=84, optimize=True)

def shots(pg, lang, T):
    pg.goto("http://localhost:8765/index.html#home")
    pg.evaluate("l=>{localStorage.clear();localStorage.setItem('diazcomptabilite.lang',l);localStorage.setItem('diazcomptabilite.theme','light')}", lang); pg.reload(); pg.wait_for_timeout(1200)
    pg.evaluate(BADGE, [["#meSide", "1", None, -14]]); pg.wait_for_timeout(100)
    pg.screenshot(path=str(TMP/"a.png"), clip={"x":0,"y":0,"width":250,"height":915}); jpg(TMP/"a.png", TMP/f"s1-{lang}.jpg")
    pg.goto("http://localhost:8765/index.html#settings"); pg.wait_for_timeout(800)
    pg.evaluate("""(T)=>{settingsTab('inv');mailDesk.hidden=false;mailPhone.hidden=true;mUser.value='firma.ta@gmail.com';mPass.value='abcdabcdabcdabcd';
      mFrom.value='efact.be, vivaqua.be, totalenergies.be';mSince.value='2026-01-01';mAuto.checked=true;mStatus.textContent=T.status;mReport.hidden=false}""", T)
    pg.locator("#mailCard").scroll_into_view_if_needed(); pg.wait_for_timeout(300)
    pg.evaluate(BADGE, [["#mUser","2",None],["#mPass","3",None],["#mFrom","4",None],["#mSince","5",None],["#mAuto","6",30,-6],["#mSave","7",None]])
    pg.locator("#mailCard").screenshot(path=str(TMP/"b.png")); jpg(TMP/"b.png", TMP/f"s2-{lang}.jpg")
    pg.evaluate("document.querySelectorAll('.gbadge').forEach(e=>e.remove())")
    pg.evaluate("""(R)=>{mReport.open=true;mReportBody.innerHTML=R.map(([d,s,c,l])=>`<tr><td>${d}</td><td>${s}</td><td><span class="chip ${c}">${l}</span></td></tr>`).join('')}""", T["rows"])
    pg.wait_for_timeout(200); pg.evaluate(BADGE, [["#mStatus","8",None,-12],["#mReportBody tr:nth-child(3)","9",None,-12]])
    pg.locator("#mailCard").screenshot(path=str(TMP/"c.png")); jpg(TMP/"c.png", TMP/f"s3-{lang}.jpg")

CSS = open(pathlib.Path(__file__).with_name("guide.css")).read()

def html(lang, T):
    li = lambda xs: "".join(f"<li>{x}</li>" for x in xs)
    leg = lambda xs: "".join(f'<li><span class="num">{n}</span>{x}</li>' for n,x in xs)
    rows = "".join(f"<tr><td>{a}</td><td>{b}</td></tr>" for a,b in T["trouble"])
    return f"""<!DOCTYPE html><html lang="{lang}"><head><meta charset="utf-8"><title>{T['title']}</title><style>{CSS}</style></head><body>
<h1>{T['title']}</h1><p class="lead">{T['lead']}</p>
<div class="box"><b>{T['needT']}</b><ul>{li(T['need'])}</ul><span class="small">{T['phone']}</span></div>
<div class="box warn">{T['before']}</div>
<h2><b>1</b>{T['h1']}</h2><p>{T['p1']}</p><ol>{li(T['steps1'])}</ol>
<div class="mock"><div class="t">{T['mockNote']}</div><div><b>{T['mockTitle']}</b></div><div class="f"><span class="in">Diaz Comptabilité PC</span><span class="bt">{T['mockBtn']}</span></div>
<div class="t" style="margin-top:10px">{T['mockAfter']}</div><div class="pw">abcd efgh ijkl mnop</div> <span class="small">← {T['mockCode']}</span></div>
<div class="box">{T['na']}</div>
<h2><b>2</b>{T['h2']}</h2><div class="two"><img src="{TMP}/s1-{lang}.jpg" alt=""><div>{T['p2']}</div></div>
<h2><b>3</b>{T['h3']}</h2><img class="shot" src="{TMP}/s2-{lang}.jpg" alt=""><ul class="legend">{leg(T['leg3'])}</ul><div class="box">{T['tip3']}</div>
<h2><b>4</b>{T['h4']}</h2><img class="shot" src="{TMP}/s3-{lang}.jpg" alt=""><ul class="legend">{leg(T['leg4'])}</ul><div class="box">{T['tip4']}</div>
<h2><b>5</b>{T['h5']}</h2><table><tr><th style="width:38%">{T['th1']}</th><th>{T['th2']}</th></tr>{rows}</table>
<p class="small" style="margin-top:14px">{T['privacy']}</p></body></html>"""

TEXTS = json.load(open(pathlib.Path(__file__).with_name("mail_guide_texts.json"), encoding="utf-8"))
with sync_playwright() as p:
    b = p.chromium.launch(); pg = b.new_page(viewport={"width":1400,"height":960}, device_scale_factor=2)
    for lang, T in TEXTS.items():
        shots(pg, lang, T)
        f = TMP/f"guide-{lang}.html"; f.write_text(html(lang, T), encoding="utf-8")
        d = b.new_page(); d.goto(f"file://{f}"); d.wait_for_timeout(600)
        d.pdf(path=str(OUT/f"mail-{lang}.pdf"), format="A4", print_background=True, display_header_footer=True, header_template="<span></span>",
              footer_template=f'<div style="font-size:8pt;color:#8a93a6;width:100%;text-align:center">Diaz Comptabilité · {T["foot"]} · <span class="pageNumber"></span>/<span class="totalPages"></span></div>',
              margin={"top":"16mm","bottom":"18mm","left":"15mm","right":"15mm"}); d.close()
        print(lang, os.path.getsize(OUT/f"mail-{lang}.pdf"))
    b.close()
