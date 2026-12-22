"""Pagina HTML a panoului: totul într-un singur fișier, fără resurse externe."""
import datetime as dt
from html import escape as e

CSS = """
:root{color-scheme:light;--bg:#f9f9f9;--s:#fff;--t:#191919;--m:#666;--g:#e7e7e7;--ax:#c2c2c2;--b:rgba(11,11,11,.1);
--open:#257de0;--stop:#f47230;--tinta:#00b894;--good:#0aac23;--crit:#dc3c3d}
@media(prefers-color-scheme:dark){:root{color-scheme:dark;--bg:#0b0b0b;--s:#191919;--t:#efefef;--m:#9c9c9c;--g:#303030;
--ax:#474747;--b:rgba(255,255,255,.1);--open:#338ced;--stop:#e76624;--tinta:#00a888}}
*{box-sizing:border-box}body{margin:0;background:var(--bg);color:var(--t);font:16px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:1040px;margin:auto;padding:20px 16px 48px}h1{font-size:24px;margin:0}h2{font-size:17px;margin:0 0 2px}
.m{color:var(--m);font-size:14px;margin:0 0 12px}.ban{border:1px solid var(--ax);border-radius:8px;padding:10px 14px;margin:14px 0}
.k,.gr{display:grid;gap:12px;margin:14px 0}.k{grid-template-columns:repeat(auto-fit,minmax(150px,1fr))}
.gr{grid-template-columns:repeat(auto-fit,minmax(min(100%,430px),1fr))}.c{background:var(--s);border:1px solid var(--b);border-radius:12px;padding:16px;min-width:0}
.k b{display:block;font-size:24px;font-weight:600}.k span{color:var(--m);font-size:14px}
svg{display:block;width:100%;height:auto;overflow:visible}text{font-size:12px;fill:var(--m)}text.v{fill:var(--t);font-weight:600}
.lg{display:flex;flex-wrap:wrap;gap:4px 16px;font-size:13px;color:var(--m);margin-top:8px}.lg i{display:inline-block;width:12px;height:12px;border-radius:3px;margin-right:6px;vertical-align:-1px}
[data-tip]{cursor:default}[data-tip]:hover,[data-tip]:focus{filter:brightness(1.12);outline:none}
#tip{position:fixed;pointer-events:none;background:var(--t);color:var(--s);padding:6px 10px;border-radius:6px;font-size:13px;max-width:250px;display:none;z-index:9}
.w{overflow-x:auto}table{border-collapse:collapse;width:100%;font-size:14px}td,th{text-align:left;padding:7px 10px 7px 0;border-bottom:1px solid var(--g);font-variant-numeric:tabular-nums}th{color:var(--m);font-weight:500}
ul{list-style:none;margin:0;padding:0;font-size:14px}li{display:flex;gap:8px;padding:6px 0;border-bottom:1px solid var(--g)}li b{flex:0 0 72px}td:nth-child(-n+3){white-space:nowrap}
.ok:before{content:"✓ ";color:var(--good)}.no:before{content:"✕ ";color:var(--crit)}details{margin-top:10px;font-size:14px}summary{cursor:pointer;color:var(--m)}
"""
JS = """
const t=document.getElementById('tip');
function arata(el,x,y){t.textContent=el.dataset.tip;t.style.display='block';
t.style.left=Math.max(8,Math.min(x+12,innerWidth-t.offsetWidth-8))+'px';t.style.top=Math.max(8,y-t.offsetHeight-12)+'px'}
document.querySelectorAll('[data-tip]').forEach(el=>{
el.addEventListener('pointermove',v=>arata(el,v.clientX,v.clientY));el.addEventListener('pointerleave',()=>t.style.display='none');
el.addEventListener('focus',()=>{const r=el.getBoundingClientRect();arata(el,r.left,r.top)});el.addEventListener('blur',()=>t.style.display='none')});
"""
FEL = {"tinta": "Ținta prima", "stop": "Stopul primul", "inchidere": "Deschis la final", "manual": "Închis manual"}
CUL = {"tinta": "tinta", "stop": "stop", "inchidere": "open", "manual": "open"}


def fp(v):
    return f"{v:.{2 if v >= 20 else 3 if v >= 2 else 4}f}"


def tabel(cap, randuri):
    h = "".join(f"<th>{e(c)}</th>" for c in cap)
    r = "".join("<tr>" + "".join(f"<td>{e(str(c))}</td>" for c in x) + "</tr>" for x in randuri)
    return f'<div class="w"><table><thead><tr>{h}</tr></thead><tbody>{r}</tbody></table></div>'


def ref(y, text, x1=0, x2=350):
    return (f'<line x1="{x1}" x2="{x2}" y1="{y:.1f}" y2="{y:.1f}" stroke="var(--m)" stroke-width="1.5" stroke-dasharray="6 4"/>'
            f'<text x="{x2 + 6}" y="{y + 4:.1f}" class="v">{e(text)}</text>')


def lumanari(p):
    niv = [p["sus"], p["jos"], p["stop"]] + [p[k] for k in ("intrare", "tinta") if k in p]
    mx, mn = max([b[2] for b in p["bare"]] + niv), min([b[3] for b in p["bare"]] + niv)
    H = 260
    y = lambda v: 10 + (mx - v) / ((mx - mn) or 1) * H
    pas = min(24, 350 / len(p["bare"]))
    o = [f'<rect x="0" y="{y(p["sus"]):.1f}" width="350" height="{y(p["jos"]) - y(p["sus"]):.1f}" fill="var(--open)" opacity=".1"/>']
    # nivelurile apropiate și-ar suprapune etichetele: le grupăm pe un rând
    grup = []
    for nume, v in sorted([("Prag", p["sus"]), ("Stop", p["stop"])] +
                          [(n, p[k]) for n, k in (("Intrare", "intrare"), ("Țintă", "tinta")) if k in p], key=lambda q: -q[1]):
        yy = y(v)
        ty = max(yy, grup[-1] + 15) if grup else yy
        grup.append(ty)
        o.append(f'<line x1="0" x2="350" y1="{yy:.1f}" y2="{yy:.1f}" stroke="var(--m)" stroke-width="1.5" stroke-dasharray="6 4"/>'
                 f'<path d="M350 {yy:.1f}L358 {ty:.1f}" stroke="var(--ax)" fill="none"/><text x="361" y="{ty + 4:.1f}" class="v">{nume} {fp(v)}</text>')
    for i, (t, a, h, l, c) in enumerate(p["bare"]):
        cx, sus = (i + .5) * pas, c >= a
        w = max(2, min(12, pas - 2))
        ora = t[11:16]
        cul = "var(--tinta)" if sus else "var(--stop)"
        corp = (f'<rect x="{cx - w / 2:.1f}" y="{y(max(a, c)):.1f}" width="{w:.1f}" height="{max(1.5, abs(y(a) - y(c))):.1f}" rx="1" '
                + (f'fill="{cul}"/>' if sus else f'fill="var(--s)" stroke="{cul}" stroke-width="1.5"/>'))
        o.append(f'<g tabindex="0" data-tip="{ora} · deschis {fp(a)}, maxim {fp(h)}, minim {fp(l)}, închis {fp(c)}">'
                 f'<rect x="{i * pas:.1f}" y="10" width="{pas:.1f}" height="{H}" fill="transparent"/>'
                 f'<line x1="{cx:.1f}" x2="{cx:.1f}" y1="{y(h):.1f}" y2="{y(l):.1f}" stroke="{cul}" stroke-width="1.5"/>{corp}</g>')
        if i % max(3, len(p["bare"]) // 5) == 0:
            o.append(f'<text x="{cx:.1f}" y="292" text-anchor="middle">{ora}</text>')
    return f'<svg viewBox="0 0 460 300" role="img" aria-label="Prețul pe bare de 5 minute">{"".join(o)}</svg>'


def trasee(p, s, final):
    marja = (p["tinta"] - p["stop"]) * .06
    mx, mn = p["tinta"] + marja, p["stop"] - marja
    y = lambda v: 10 + (mx - min(mx, max(mn, v))) / (mx - mn) * 260
    lung = max(len(t["p"]) for t in s["trasee"]) - 1 or 1
    o = []
    for t in s["trasee"]:
        d = " ".join(f"{i / lung * 350:.1f},{y(v):.1f}" for i, v in enumerate(t["p"]))
        o.append(f'<polyline points="{d}" fill="none" stroke="var(--{CUL[t["fel"]]})" stroke-width="1.2" opacity=".45"/>')
    o += [ref(y(p["tinta"]), f'Țintă {fp(p["tinta"])}'), ref(y(p["intrare"]), f'Intrare {fp(p["intrare"])}'), ref(y(p["stop"]), f'Stop {fp(p["stop"])}')]
    o.append(f'<text x="0" y="292">intrare</text><text x="350" y="292" text-anchor="end">{final}</text>')
    return f'<svg viewBox="0 0 460 300" role="img" aria-label="Trasee simulate">{"".join(o)}</svg>'


def bare_final(s):
    o = []
    for i, k in enumerate(("tinta", "stop", "inchidere")):
        q = s["nr"][k] / s["n"] * 100
        y, w = 14 + i * 46, q / 100 * 260
        o.append(f'<g tabindex="0" data-tip="{q:.1f}% · {FEL[k]}: {s["nr"][k]} din {s["n"]} zile simulate"><rect x="0" y="{y - 8}" width="460" height="38" fill="transparent"/>'
                 f'<text x="0" y="{y + 15}">{FEL[k]}</text><path d="M120 {y}h{max(0, w - 4):.1f}q4 0 4 4v14q0 4 -4 4h-{max(0, w - 4):.1f}z" fill="var(--{CUL[k]})"/>'
                 f'<text x="{130 + w:.1f}" y="{y + 15}" class="v">{q:.1f}%</text></g>')
    return f'<svg viewBox="0 0 460 150" role="img" aria-label="Cum s-au încheiat simulările"><line x1="120" x2="120" y1="6" y2="138" stroke="var(--ax)"/>{"".join(o)}</svg>'


def pagina(pi, mod, ora, azi, cfg, cap, cont, lista, p, s, verif):
    rez = cap - cfg["capital"]
    azi_r = sum(t["rezultat"] for t in cont["istoric"] if t["iesit_la"][:10] == azi)
    tile = [("Cont fictiv", f"{cap:.2f} {pi['moneda']}"), ("De la început", f"{rez:+.2f} {pi['moneda']}"), ("Azi", f"{azi_r:+.2f} {pi['moneda']}"),
            ("Poziții deschise", str(len(cont["pozitii"])))]
    h = [f'<h1>Trader fictiv · {pi["nume"]}</h1><p class="m">{e(ora)} · bani fictivi, nu sfat financiar</p>']
    if mod == "demo":
        h.append('<div class="ban"><b>Demo.</b> Simbolurile și prețurile sunt inventate.</div>')
    if mod == "reluare":
        h.append('<div class="ban"><b>Reluare.</b> Exersezi pe un moment din trecut.</div>')
    if mod == "cont" and pi["intarziere"]:
        h.append('<div class="ban">Prețurile vin cu circa 15 minute întârziere, iar contul rulează la ora lor.</div>')
    h.append('<div class="k">' + "".join(f'<div class="c"><span>{a}</span><b>{b}</b></div>' for a, b in tile) + "</div>")
    c = []
    if p:
        info = f'{p["stare"].capitalize()}' + (f' · {p["motiv"]}' if p.get("motiv") else f' · {p["bucati"]} acțiuni, pierdere estimată la stop {p["pierdere"]:.2f} {pi["moneda"]}')
        c.append(f'<section class="c"><h2>{e(p["simbol"])}: planul</h2><p class="m">{e(info)}</p>{lumanari(p)}'
                 '<div class="lg"><span><i style="background:var(--tinta)"></i>bară în urcare (plină)</span><span><i style="border:2px solid var(--stop)"></i>bară în scădere (goală)</span>'
                 '<span><i style="background:var(--open);opacity:.25"></i>primele 15 minute</span></div>'
                 '<details><summary>Vezi ca tabel</summary>' + tabel(["Ora", "Deschis", "Maxim", "Minim", "Închis"], [[b[0][11:16]] + [fp(v) for v in b[1:]] for b in p["bare"]]) + "</details></section>")
    if s and p:
        lg = "".join(f'<span><i style="background:var(--{CUL[k]})"></i>{FEL[k]}</span>' for k in ("tinta", "stop", "inchidere"))
        c.append(f'<section class="c"><h2>Restul zilei, simulat</h2><p class="m">{len(s["trasee"])} trasee din {s["n"]}, făcute din {s["zile"]} zile ale acțiunii</p>{trasee(p, s, pi["ora_iesire"])}<div class="lg">{lg}</div></section>')
        c.append(f'<section class="c"><h2>Cum s-au încheiat simulările</h2><p class="m">Rezultat mediu {s["r_mediu"]:+.3f} R, cu costuri. 1 R = suma riscată.</p>{bare_final(s)}</section>')
        ist = s["istoric"]
        if ist:
            med = sum(t["r"] for t in ist) / len(ist)
            ic = f', interval 95%: {s["istoric_ic"][0]:+.2f} … {s["istoric_ic"][1]:+.2f}' if s["istoric_ic"] else ""
            c.append(f'<section class="c"><h2>Aceeași regulă, pe zilele din istoric</h2><p class="m">{len(ist)} tranzacții, {sum(t["r"] > 0 for t in ist)} pe plus, medie {med:+.2f} R{ic}</p>'
                     f'<p><b>{e(s["verdict"])}</b></p><details><summary>Vezi fiecare zi</summary>' + tabel(["Ziua", "Final", "Rezultat"], [[t["zi"], FEL[t["fel"]], f'{t["r"]:+.2f} R'] for t in ist]) + "</details></section>")
    if verif:
        c.append('<section class="c"><h2>Verificarea riscului</h2><p class="m">Un singur „blocat” oprește ordinul</p><ul>' +
                 "".join(f'<li><b class="{"ok" if ok else "no"}">{"OK" if ok else "Blocat"}</b><span>{e(n)}: {e(str(d))}</span></li>' for n, ok, d in verif) + "</ul></section>")
    if lista:
        c.append(f'<section class="c"><h2>Lista de urmărit</h2><p class="m">Scanate {lista["scanate"]} · {dt.datetime.fromisoformat(lista["la"]):%d.%m.%Y %H:%M} {pi["oras"]}</p>' +
                 tabel(["Simbol", "Preț", "Puncte", "De ce"], [[r["simbol"], f'{fp(r["pret"])} {r["moneda"]}', f'{r["puncte"]}/7', ", ".join(r["motive"]) or "fără semnale"] for r in lista["lista"]]) + "</section>")
    if cont["pozitii"] or cont["istoric"]:
        c.append('<section class="c"><h2>Jurnal</h2><p class="m">Tranzacții fictive</p>' + tabel(["Intrat (ora bursei)", "Simbol", "Acțiuni", "Stare", "Rezultat"],
                 [[t["intrat_la"][:16].replace("T", " "), t["simbol"], t["bucati"], "Deschis", "—"] for t in cont["pozitii"]] +
                 [[t["intrat_la"][:16].replace("T", " "), t["simbol"], t["bucati"], {"tinta": "Țintă", "stop": "Stop", "inchidere": "Închis la final", "manual": "Închis manual"}[t["fel"]], f'{t["rezultat"]:+.2f} {pi["moneda"]}'] for t in reversed(cont["istoric"])]) + "</section>")
    h.append('<div class="gr">' + "".join(c) + "</div>")
    return ('<!DOCTYPE html><html lang="ro"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
            f'<title>Trader fictiv</title><style>{CSS}</style></head><body><main>{"".join(h)}</main><div id="tip" role="status"></div><script>{JS}</script></body></html>')
