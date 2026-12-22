#!/usr/bin/env python3
"""Trader fictiv: scanare, știri, plan, simulare, buget, risc, ordin, raport.

Doar bani fictivi. Nu există cod care să trimită ordine la un broker.
Fiecare pas scrie un fișier pe care îl citește următorul.
"""
import argparse
import concurrent.futures as cf
import datetime as dt
import hashlib
import json
import math
import os
import random
import statistics as st
import sys
import urllib.parse
import urllib.request
from pathlib import Path
from zoneinfo import ZoneInfo

ET = ZoneInfo("America/New_York")
RO = ZoneInfo("Europe/Bucharest")
BARE_INTERVAL = 3     # primele 15 minute
DEMO_ACUM = "2026-12-21 10:05"
DEMO_SIMB = ["ALFA", "BETA", "GAMA", "DELTA", "OMEGA", "SIGMA", "ZETA", "KAPA"]
# start = minutul deschiderii; bare = bare de 5 min pe zi; iesire = ultima bară folosită;
# intarziere = cu câte minute vin prețurile Yahoo (contul rulează la ora acelor prețuri)
PIETE = {
    "sua": {
        "nume": "SUA", "tz": ET, "oras": "New York", "start": 570, "bare": 78, "iesire": 76, "ora_iesire": "15:55",
        "moneda": "$", "iso": "USD", "sufixe": (), "intarziere": 0, "pret_min": 5, "rulaj_min": 2e7,
        "cfg": {"ora_limita_intrare": "11:30"},
        "simboluri": """AAPL MSFT NVDA AMZN GOOGL META TSLA AMD AVGO NFLX CRM ORCL ADBE INTC QCOM MU
PLTR COIN SHOP UBER ABNB SNOW CRWD PANW NET DDOG XYZ PYPL HOOD SOFI RIVN F GM BA CAT DE
JPM BAC GS MS V MA DIS NKE SBUX MCD WMT COST TGT HD LOW XOM CVX SLB LLY PFE MRNA UNH
SPY QQQ IWM""".split()},
    "eu": {
        "nume": "Europa", "tz": ZoneInfo("Europe/Berlin"), "oras": "Frankfurt", "start": 540, "bare": 102, "iesire": 98,
        "ora_iesire": "17:15", "moneda": "€", "iso": "EUR",
        "sufixe": (".DE", ".PA", ".AS", ".MI", ".MC", ".BR", ".HE", ".LS", ".VI", ".L", ".SW"),
        "intarziere": 16, "pret_min": 0, "rulaj_min": 2e7,
        "cfg": {"ora_limita_intrare": "11:00", "alunecare_pct": 0.05},
        "simboluri": """SAP.DE SIE.DE ALV.DE DTE.DE MUV2.DE BAS.DE BAYN.DE BMW.DE MBG.DE VOW3.DE ADS.DE IFX.DE
RHM.DE DBK.DE CBK.DE ENR.DE AIR.PA MC.PA OR.PA TTE.PA SAN.PA BNP.PA SU.PA RMS.PA KER.PA GLE.PA SAF.PA
ASML.AS ADYEN.AS INGA.AS PRX.AS PHIA.AS UCG.MI ISP.MI ENEL.MI ENI.MI RACE.MI LDO.MI STLAM.MI SAN.MC BBVA.MC
ITX.MC IBE.MC REP.MC ABI.BR KBC.BR NOKIA.HE AZN.L SHEL.L HSBA.L ULVR.L BP.L RIO.L GSK.L BARC.L LLOY.L RR.L
BA.L NESN.SW NOVN.SW UBSG.SW ZURN.SW""".split()},
    "bvb": {
        "nume": "București", "tz": RO, "oras": "România", "start": 600, "bare": 93, "iesire": 90, "ora_iesire": "17:35",
        "moneda": "lei", "iso": "RON", "sufixe": (".RO",), "intarziere": 16, "pret_min": 0, "rulaj_min": 2e6,
        "cfg": {"ora_limita_intrare": "12:00", "alunecare_pct": 0.1},
        "simboluri": """TLV.RO SNP.RO SNG.RO BRD.RO H2O.RO TGN.RO TEL.RO EL.RO SNN.RO DIGI.RO FP.RO M.RO ONE.RO
TRP.RO AQ.RO""".split()},
}
P = PIETE["sua"]     # piața curentă, aleasă de Context


CONFIG = {
    "capital": 10000.0,            # bani fictivi, în moneda pieței ($, € sau lei)
    "risc_pe_tranzactie_pct": 0.5,
    "pierdere_max_zi_pct": 1.5,
    "tranzactii_max_zi": 3,
    "pozitii_max": 2,
    "pozitie_max_pct": 50.0,
    "tinta_r": 1.5,                # ținta = de câte ori riscul
    "alunecare_pct": 0.03,         # cost estimat la fiecare intrare și ieșire
    "ora_limita_intrare": "11:30", # ora bursei; diferă pe piețe
    "valabilitate_plan_min": 15,
}

class Stop(Exception):
    """Eroare explicabilă utilizatorului."""

# ---------------------------------------------------------------- timp, fișiere

def ora(t):
    ro = f"{t.astimezone(RO):%H:%M} România"
    return ro if P["tz"] is RO else f"{t.astimezone(P['tz']):%H:%M} {P['oras']} / {ro}"


def pr(v):
    """Rotunjire potrivită prețului: acțiunile de sub 2 lei au nevoie de 4 zecimale."""
    return round(v, zec(v))


def zec(v):
    return 2 if v >= 20 else 3 if v >= 2 else 4


def fp(v):
    return f"{v:.{zec(v)}f}"

def slot(t):
    t = t.astimezone(P["tz"])
    return (t.hour * 60 + t.minute - P["start"]) // 5

class Context:
    def __init__(self, a):
        global P
        P = PIETE["sua" if a.demo else a.piata]
        self.demo = a.demo
        text = a.acum or (DEMO_ACUM if a.demo else None)
        if text:
            try:
                self.acum = dt.datetime.strptime(text, "%Y-%m-%d %H:%M").replace(tzinfo=P["tz"])
            except ValueError:
                raise Stop('--acum are forma "2026-12-21 10:20" (ora bursei).')
            if not a.demo and self.acum > dt.datetime.now(P["tz"]):
                raise Stop("--acum nu poate fi în viitor.")
        else:
            # la date întârziate, tot contul rulează la ora prețurilor: altfel ar cumpăra la un preț vechi
            self.acum = dt.datetime.now(P["tz"]) - dt.timedelta(minutes=P["intarziere"])
        # conturi separate, ca exersarea să nu se amestece cu piața de azi
        self.mod = "demo" if a.demo else "reluare" if a.acum else "cont"
        self.dir = Path(a.dosar) / ("demo" if a.demo else f"{a.piata}-{self.mod}")
        self.dir.mkdir(parents=True, exist_ok=True)
        self.cfg = {**CONFIG, **P["cfg"], **self.citeste("config", {})}
        self._cache = {}
        self._moneda = {}

    def citeste(self, nume, implicit=None):
        p = self.dir / f"{nume}.json"
        return json.loads(p.read_text("utf-8")) if p.exists() else implicit

    def scrie(self, nume, val):
        p = self.dir / f"{nume}.json"
        tmp = p.with_suffix(".tmp")
        tmp.write_text(json.dumps(val, ensure_ascii=False, indent=1), "utf-8")
        os.replace(tmp, p)

    def cont(self):
        return self.citeste("orders", {"pozitii": [], "istoric": []})

    # ---------- date; întoarce numai ce se știa la momentul `acum`
    def intraday(self, s):
        if s not in self._cache:
            b = demo_intraday(s, self.acum.date()) if self.demo else self.yahoo(s, "5m", "60d")
            self._cache[s] = b
        lim = self.acum - dt.timedelta(minutes=5)
        zile = {}
        for x in self._cache[s]:
            if x["t"] <= lim and 0 <= slot(x["t"]) < P["bare"] and x["t"].minute % 5 == 0 and x["t"].second == 0:
                zile.setdefault(x["t"].astimezone(P["tz"]).date(), []).append(x)
        return {d: completeaza(z, d < self.acum.date()) for d, z in zile.items()}

    def yahoo(self, s, interval, durata):
        d = http_json(f"https://query1.finance.yahoo.com/v8/finance/chart/{urllib.parse.quote(s)}"
                      f"?interval={interval}&range={durata}&includePrePost=false")
        b = bare_yahoo(d)
        if not b:
            raise Stop(f"Nu există date pentru {s}.")
        self._moneda[s] = d["chart"]["result"][0].get("meta", {}).get("currency") or P["iso"]
        return b

    def moneda(self, s):
        return self._moneda.get(s, P["iso"])

    def curs(self, s):
        """Cât valorează o unitate din prețul acțiunii în moneda contului."""
        m = self.moneda(s)
        if m == P["iso"]:
            return 1.0
        k, m = (.01, "GBP") if m in ("GBp", "GBX") else (1, m)
        if m == P["iso"]:
            return k
        b = [x for x in bare_yahoo(http_json(f"https://query1.finance.yahoo.com/v8/finance/chart/{m}{P['iso']}=X?interval=5m&range=60d"))
             if x["t"] <= self.acum - dt.timedelta(minutes=5)]
        if not b:
            raise Stop(f"Nu am curs {m}/{P['iso']}.")
        return k * b[-1]["c"]

    def zilnic(self, s):
        if self.demo:
            zi = {}
            for x in demo_intraday(s, self.acum.date()):
                zi.setdefault(x["t"].date(), []).append(x)
            b = [{"t": v[0]["t"], "o": v[0]["o"], "h": max(x["h"] for x in v),
                  "l": min(x["l"] for x in v), "c": v[-1]["c"], "v": sum(x["v"] for x in v)}
                 for v in zi.values()]
        else:
            b = self.yahoo(s, "1d", "1y")
        azi = self.acum.date()
        gata = [x for x in b if x["t"].astimezone(P["tz"]).date() < azi]
        # din ziua curentă folosim doar deschiderea, și numai după ce a avut loc
        azi_o = next((x["o"] for x in b if x["t"].astimezone(P["tz"]).date() == azi and slot(self.acum) >= 0), None)
        return gata, azi_o

def http_json(url):
    r = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
    try:
        with urllib.request.urlopen(r, timeout=20) as f:
            return json.load(f)
    except (OSError, ValueError) as e:
        gazda = urllib.parse.urlsplit(url).hostname
        raise Stop(f"Nu am putut citi date de la {gazda}: {e}. "
                   "Dacă rețeaua blochează gazda, permite-o în setări sau folosește --demo.")

def bare_yahoo(d):
    r = (d.get("chart", {}).get("result") or [None])[0]
    if not r or not r.get("timestamp"):
        return []
    q = r["indicators"]["quote"][0]
    out = []
    for i, t in enumerate(r["timestamp"]):
        o, h, l, c, v = (q[k][i] for k in ("open", "high", "low", "close", "volume"))
        if None in (o, h, l, c):
            continue
        out.append({"t": dt.datetime.fromtimestamp(t, P["tz"]), "o": o, "h": h, "l": l, "c": c, "v": v or 0})
    return out

def completeaza(z, trecuta):
    """Pune bare plate unde nu s-a tranzacționat nimic; o zi scurtată rămâne incompletă."""
    out = []
    for b in z:
        while out and slot(b["t"]) > slot(out[-1]["t"]) + 1:
            out.append(plata(out[-1]))
        out.append(b)
    if trecuta and len(z) >= .9 * (P["iesire"] + 1):
        while slot(out[-1]["t"]) < P["iesire"]:
            out.append(plata(out[-1]))
    return out


def plata(b):
    return {"t": b["t"] + dt.timedelta(minutes=5), "o": b["c"], "h": b["c"], "l": b["c"], "c": b["c"], "v": 0}


def intreaga(z):
    return [slot(b["t"]) for b in z[:P["iesire"] + 1]] == list(range(P["iesire"] + 1))


def simbol(s):
    """Verifică dacă acțiunea ține de piața aleasă."""
    s = s.upper()
    gasit = next((k for k, v in PIETE.items() if any(s.endswith(q) for q in v["sufixe"])), None)
    if gasit is None:
        if "." in s:
            raise Stop(f"Bursa simbolului {s} nu este acoperită.")
        gasit = "sua"
    if PIETE[gasit] is not P:
        raise Stop(f"{s} ține de piața {PIETE[gasit]['nume']}. Pune --piata {gasit} înaintea comenzii.")
    return s


def demo_intraday(s, azi):
    """Prețuri INVENTATE, mereu aceleași pentru același simbol."""
    rnd = random.Random(f"{s}-demo")
    d, date = dt.date(2026, 8, 31), []   # început fix: istoria nu se schimbă de la o zi la alta
    while d <= azi:
        if d.weekday() < 5:
            date.append(d)
        d += dt.timedelta(days=1)
    p, out = rnd.uniform(40, 300), []
    baza_vol = rnd.uniform(.0014, .0026)
    for d in date:
        p *= math.exp(rnd.gauss(.0005, .008))
        t = dt.datetime.combine(d, dt.time(9, 30), ET)
        for i in range(PIETE["sua"]["bare"]):
            sig = baza_vol * (1.7 - 1.1 * math.sin(math.pi * i / 77))
            o = p
            c = o * math.exp(rnd.gauss(0, sig))
            out.append({"t": t + dt.timedelta(minutes=5 * i), "o": o, "c": c,
                        "h": max(o, c) * math.exp(abs(rnd.gauss(0, sig / 2))),
                        "l": min(o, c) * math.exp(-abs(rnd.gauss(0, sig / 2))),
                        "v": int(rnd.uniform(2e5, 6e5))})
            p = c
    return out

# ---------------------------------------------------------------- 1. scanare

def nota(gata, azi_o, pence=False):
    if len(gata) < 51:
        return None
    c = [x["c"] for x in gata]
    ult = gata[-1]
    vol20 = st.mean(x["v"] for x in gata[-21:-1])
    atr = st.mean(max(b["h"] - b["l"], abs(b["h"] - a["c"]), abs(b["l"] - a["c"]))
                  for a, b in zip(gata[-15:-1], gata[-14:])) / c[-1] * 100
    if c[-1] < P["pret_min"] or vol20 * c[-1] / (100 if pence else 1) < P["rulaj_min"] or atr < 1:
        return None
    m20, m50 = st.mean(c[-20:]), st.mean(c[-50:])
    max20 = max(x["h"] for x in gata[-20:])
    rv = ult["v"] / vol20
    gap = (azi_o / c[-1] - 1) * 100 if azi_o else None
    p, motive = 0, []
    for cond, pct, m in [
        (c[-1] > m20 > m50, 2, "trend crescător"),
        (c[-1] >= max20 * .98, 2, "aproape de maximul pe 20 de zile"),
        (rv >= 1.3, 1, f"volum de {rv:.1f}x față de medie"),
        (atr >= 2.5, 1, f"mișcare zilnică de {atr:.1f}%"),
        (gap is not None and .5 <= gap <= 6, 1, f"deschis cu {gap or 0:+.1f}%"),
    ]:
        if cond:
            p += pct
            motive.append(m)
    return {"pret": pr(c[-1]), "puncte": p, "miscare_pct": round(atr, 2), "motive": motive}

def cmd_scanare(x, a):
    simb = [simbol(s) for s in a.simboluri] or (DEMO_SIMB if x.demo else P["simboluri"])
    erori, rez = {}, []

    def unul(s):
        z = x.zilnic(s)
        return s, nota(*z, x.moneda(s) in ("GBp", "GBX"))
    with cf.ThreadPoolExecutor(6) as ex:
        for f, s in [(ex.submit(unul, s), s) for s in simb]:
            try:
                _, n = f.result()
                if n:
                    rez.append({"simbol": s, "moneda": x.moneda(s), **n})
            except Stop as e:
                erori[s] = str(e)
    if len(erori) == len(simb):
        raise Stop(next(iter(erori.values())))
    rez.sort(key=lambda r: (-r["puncte"], -r["miscare_pct"], r["simbol"]))
    rez = rez[:a.top]
    x.scrie("watchlist", {"la": x.acum.isoformat(), "scanate": len(simb) - len(erori), "lista": rez})
    print(f"Scanate: {len(simb) - len(erori)} din {len(simb)}. Lista de urmărit:")
    for r in rez:
        print(f"  {r['simbol']:9} {fp(r['pret']):>9} {r['moneda']}  {r['puncte']}/7 puncte  {', '.join(r['motive']) or 'fără semnale'}")
    if erori:
        print("Fără date:", ", ".join(erori))

# ---------------------------------------------------------------- 2. știri

CUVINTE = ("earnings", "results", "guidance", "merger", "acqui", "fda", "lawsuit", "sec ",
           "probe", "offering", "downgrade", "bankrupt", "recall", "halt")

def cmd_stiri(x, a):
    n = x.citeste("news", {})
    azi = str(x.acum.date())
    if a.marcheaza:
        s = simbol(a.marcheaza)
        if n.get(s, {}).get("zi") != azi:
            raise Stop(f"Citește întâi știrile pentru {s}: stiri {s}")
        if not a.motiv:
            raise Stop("Adaugă --motiv, ca să rămână scris de ce.")
        n[s].update(stare=a.stare, motiv=a.motiv)
        x.scrie("news", n)
        print(f"{s}: {a.stare} — {a.motiv}")
        return
    simb = [simbol(s) for s in a.simboluri] or [r["simbol"] for r in x.citeste("watchlist", {"lista": []})["lista"][:5]]
    if not simb:
        raise Stop("Nu e nicio listă de urmărit. Rulează întâi scanare.")
    if x.mod == "reluare":
        print("Atenție: la reluare, știrile sunt cele de acum, nu cele din ziua reluată.")
    for s in simb:
        if x.demo:
            st_ = [{"titlu": f"{s}: știre inventată pentru demo", "sursa": "Demo", "link": "", "la": x.acum.isoformat()}]
        else:
            d = http_json("https://query1.finance.yahoo.com/v1/finance/search?quotesCount=0&newsCount=8&q=" + urllib.parse.quote(s))
            st_ = [{"titlu": i.get("title", ""), "sursa": i.get("publisher", ""), "link": i.get("link", ""),
                    "la": dt.datetime.fromtimestamp(i.get("providerPublishTime", 0), P["tz"]).isoformat()} for i in d.get("news", [])]
        n[s] = {"zi": azi, "stare": "neverificat", "motiv": "", "stiri": st_}
        print(f"\n{s} — {len(st_)} știri")
        for i in st_:
            semn = " [DE VERIFICAT]" if any(c in i["titlu"].lower() for c in CUVINTE) else ""
            print(f"  {i['la'][:16].replace('T', ' ')}  {i['titlu']} ({i['sursa']}){semn}\n    {i['link']}")
        if not st_:
            print("  Yahoo nu are nimic; caută știrile pe web înainte de a marca.")
    x.scrie("news", n)
    print("\nDupă citire: stiri --marcheaza SIMBOL --stare ok|atentie --motiv \"...\"")

# ---------------------------------------------------------------- 3-4. plan

def semnal(bare, limita):
    """Prima închidere de 5 minute peste maximul primelor 15 minute."""
    if len(bare) < BARE_INTERVAL or [slot(b["t"]) for b in bare[:3]] != [0, 1, 2]:
        return None
    sus = max(b["h"] for b in bare[:3])
    jos = min(b["l"] for b in bare[:3])
    r = {"sus": sus, "jos": jos, "stop": (sus + jos) / 2, "i": None}
    for i, b in enumerate(bare[3:], 3):
        if slot(b["t"]) + 1 > limita:
            break
        if b["c"] > sus:
            r["i"] = i
            break
    return r

def slot_limita(cfg):
    h, m = map(int, cfg["ora_limita_intrare"].split(":"))
    return (h * 60 + m - P["start"]) // 5

def cmd_plan(x, a):
    s = simbol(a.simbol)
    zile = x.intraday(s)
    azi = zile.get(x.acum.date())
    if not azi:
        ultima = max(zile) if zile else "-"
        raise Stop(f"Nu există bare pentru {s} azi ({x.acum.date()}); ultima zi cu date: {ultima}. "
                   f'Pentru exersare: --acum "{ultima} {(P["start"] + 50) // 60}:{(P["start"] + 50) % 60:02}"')
    if len(azi) < BARE_INTERVAL:
        raise Stop("Primele 15 minute nu s-au încheiat.")
    f = semnal(azi, slot_limita(x.cfg))
    if f is None:
        raise Stop("Lipsesc bare din primele 15 minute, planul nu ar fi de încredere.")
    p = {"simbol": s, "la": x.acum.isoformat(), "sus": f["sus"], "jos": f["jos"], "stop": pr(f["stop"]), "moneda": x.moneda(s)}
    ult = azi[-1]
    motiv = None
    if x.acum - (ult["t"] + dt.timedelta(minutes=5)) > dt.timedelta(minutes=25):
        stare, motiv = "EXPIRAT", "ultimele date sunt prea vechi"
    elif f["i"] is None:
        gata = slot(x.acum) >= slot_limita(x.cfg)
        stare = "EXPIRAT" if gata else "AȘTEAPTĂ"
        motiv = "nu a trecut de prag până la ora limită" if gata else f"intră numai dacă o bară închide peste {fp(f['sus'])}"
    else:
        b = azi[f["i"]]
        p["semnal_la"], p["semnal_pret"] = b["t"].isoformat(), pr(b["c"])
        dist = b["c"] - f["stop"]
        dupa = azi[f["i"] + 1:]
        if any(y["l"] <= f["stop"] for y in dupa):
            stare, motiv = "EXPIRAT", "prețul a atins deja stopul"
        elif ult["c"] <= f["sus"]:
            stare, motiv = "EXPIRAT", "prețul a recăzut sub prag"
        elif len(dupa) > 6:
            stare, motiv = "EXPIRAT", "semnalul e mai vechi de 30 de minute"
        elif ult["c"] > b["c"] + .25 * dist:
            stare, motiv = "EXPIRAT", "prețul a fugit prea departe, nu alerga după el"
        else:
            stare = "ACTIV"
            p["intrare"] = pr(ult["c"] * (1 + x.cfg["alunecare_pct"] / 100))
            p["risc_actiune"] = round(p["intrare"] - p["stop"], 6)
            p["tinta"] = pr(p["intrare"] + x.cfg["tinta_r"] * p["risc_actiune"])
            p["curs"] = x.curs(s)
            p.update(marime(x.cfg, p["intrare"], p["stop"], capital(x), p["curs"]))
    p["stare"], p["motiv"] = stare, motiv
    p["bare"] = [[b["t"].isoformat()] + [round(b[k], 4) for k in "ohlc"] for b in azi]
    x.scrie("plan", p)
    print(f"{s} · {ora(x.acum)} · {stare}" + (f" — {motiv}" if motiv else ""))
    print(f"  Primele 15 minute: {fp(f['jos'])} – {fp(f['sus'])} {p['moneda']}")
    if stare == "ACTIV":
        print(f"  Intrare {fp(p['intrare'])}  Stop {fp(p['stop'])}  Țintă {fp(p['tinta'])}  Închidere automată {P['ora_iesire']} {P['oras']}")
        print(f"  {p['bucati']} acțiuni = {p['valoare']:.2f} {P['moneda']}; pierdere estimată la stop {p['pierdere']:.2f} {P['moneda']} ({p['limitat_de']})")

# ---------------------------------------------------------------- 6. buget

def capital(x):
    return x.cfg["capital"] + sum(t["rezultat"] for t in x.cont()["istoric"])

def marime(cfg, intrare, stop, cap, curs=1):
    pe_buc = (intrare - stop * (1 - cfg["alunecare_pct"] / 100)) * curs
    intrare *= curs
    n_risc = math.floor(cap * cfg["risc_pe_tranzactie_pct"] / 100 / pe_buc)
    n_val = math.floor(cap * cfg["pozitie_max_pct"] / 100 / intrare)
    n = max(0, min(n_risc, n_val))
    return {"bucati": n, "valoare": round(n * intrare, 2), "pierdere": round(n * pe_buc, 2),
            "limitat_de": "limitat de risc" if n_risc <= n_val else "limitat de valoarea maximă a poziției"}

# ---------------------------------------------------------------- 5. simulare

def urmareste(bare, stop, tinta, al):
    """bare: (deschis, maxim, minim, închis). Dacă o bară atinge ambele, contează stopul."""
    for i, (o, h, l, c) in enumerate(bare):
        if l <= stop:
            return "stop", min(o, stop) * (1 - al), i
        if h >= tinta:
            return "tinta", tinta, i
    return "inchidere", bare[-1][3] * (1 - al), len(bare) - 1

def simuleaza(sesiuni, start, intrare, stop, tinta, al, n, samanta):
    """Zile noi din bucăți de 30 min. luate, la aceeași oră, din zile reale ale acțiunii."""
    rel, toate = [], []
    for z in sesiuni:
        r = [None] + [(math.log(b["o"] / a["c"]), math.log(b["h"] / a["c"]),
                       math.log(b["l"] / a["c"]), math.log(b["c"] / a["c"])) for a, b in zip(z, z[1:])]
        rel.append(r)
        toate += [y[3] for y in r[start:P["iesire"] + 1]]
    trend = st.mean(toate)   # scos, ca o lună norocoasă să nu umfle rezultatul
    rnd = random.Random(samanta)
    nr = {"tinta": 0, "stop": 0, "inchidere": 0}
    r_tot, r2, trasee = 0.0, 0.0, []
    for k in range(n):
        p, bare = intrare, []
        for s in range(start, P["iesire"] + 1, 6):
            for y in rnd.choice(rel)[s:min(s + 6, P["iesire"] + 1)]:
                bare.append(tuple(p * math.exp(v - trend) for v in y))
                p = bare[-1][3]
        fel, iesire, i = urmareste(bare, stop, tinta, al)
        nr[fel] += 1
        r = (iesire - intrare) / (intrare - stop)
        r_tot += r
        r2 += r * r
        if k < 90:
            trasee.append({"fel": fel, "p": [pr(v) for v in (intrare, *(b[3] for b in bare[:i]), iesire)]})
    m = r_tot / n
    return {"n": n, "nr": nr, "r_mediu": m, "eroare": math.sqrt(max(0, r2 / n - m * m) / n), "trasee": trasee}

def istoric(sesiuni, cfg):
    al, out = cfg["alunecare_pct"] / 100, []
    for z in sesiuni:
        f = semnal(z, slot_limita(cfg))
        if not f or f["i"] is None:
            continue
        intrare = z[f["i"]]["c"] * (1 + al)
        tinta = intrare + cfg["tinta_r"] * (intrare - f["stop"])
        rest = [(b["o"], b["h"], b["l"], b["c"]) for b in z[f["i"] + 1:P["iesire"] + 1]]
        fel, iesire, _ = urmareste(rest, f["stop"], tinta, al)
        out.append({"zi": str(z[0]["t"].date()), "fel": fel, "r": round((iesire - intrare) / (intrare - f["stop"]), 3)})
    return out

def cmd_simulare(x, a):
    p = x.citeste("plan")
    if not p or p["stare"] != "ACTIV":
        raise Stop("Simularea are nevoie de un plan ACTIV.")
    la = dt.datetime.fromisoformat(p["la"])
    ses = [z for d, z in sorted(x.intraday(p["simbol"]).items()) if d < la.date() and intreaga(z)]
    if len(ses) < 20:
        raise Stop(f"Doar {len(ses)} zile complete; sunt necesare minimum 20.")
    r = simuleaza(ses, slot(la), p["intrare"], p["stop"], p["tinta"], x.cfg["alunecare_pct"] / 100, a.n, p["simbol"] + p["la"])
    h = istoric(ses, x.cfg)
    rs = [t["r"] for t in h]
    ic = None
    if len(rs) >= 2:
        e = 1.96 * st.stdev(rs) / math.sqrt(len(rs))
        ic = [st.mean(rs) - e, st.mean(rs) + e]
    if not ic or len(rs) < 30:
        verdict = "Prea puține tranzacții ca să spună ceva despre strategie."
    elif ic[0] > 0:
        verdict = "Pozitiv în trecut pe această perioadă; nu garantează nimic mai departe."
    elif ic[1] < 0:
        verdict = "Pe această perioadă, regula a pierdut bani."
    else:
        verdict = "Rezultatul nu se distinge de noroc."
    x.scrie("sim", {"plan_la": p["la"], "simbol": p["simbol"], "zile": len(ses), **r,
                    "istoric": h, "istoric_ic": ic, "verdict": verdict})
    q = {k: v / r["n"] * 100 for k, v in r["nr"].items()}
    print(f"{p['simbol']}: {r['n']} zile simulate, din {len(ses)} zile reale (tendința perioadei e scoasă)")
    print(f"  Ținta prima {q['tinta']:.1f}% · Stopul primul {q['stop']:.1f}% · Deschis la {P['ora_iesire']} {q['inchidere']:.1f}%")
    print(f"  Rezultat mediu: {r['r_mediu']:+.3f} R (1 R = suma riscată), costuri incluse")
    if rs:
        print(f"  Aceeași regulă pe zilele reale: {len(rs)} tranzacții, {sum(v > 0 for v in rs)} pe plus, medie {st.mean(rs):+.2f} R"
              + (f", interval 95%: {ic[0]:+.2f} … {ic[1]:+.2f} R" if ic else ""))
    print(f"  {verdict}")

# ---------------------------------------------------------------- 7. risc

def verificari(x, p):
    c, cfg, cap = x.cont(), x.cfg, capital(x)
    azi = str(x.acum.date())
    la = dt.datetime.fromisoformat(p["la"])
    v = [("Plan activ", p["stare"] == "ACTIV", p.get("motiv") or "da")]
    if p["stare"] != "ACTIV":
        return v
    varsta = (x.acum - la).total_seconds() / 60
    v.append(("Plan recent", 0 <= varsta <= cfg["valabilitate_plan_min"], f"{varsta:.0f} min, maximum {cfg['valabilitate_plan_min']}"))
    v.append(("Ora de intrare", slot(x.acum) <= slot_limita(cfg), f"limita {cfg['ora_limita_intrare']} {P['oras']}"))
    n = x.citeste("news", {}).get(p["simbol"], {})
    stare = n.get("stare", "neverificat") if n.get("zi") == azi else "neverificat"
    v.append(("Știri verificate azi", stare == "ok", stare + (f": {n['motiv']}" if n.get("motiv") else "")))
    s = x.citeste("sim")
    v.append(("Simulare făcută", bool(s and s["plan_la"] == p["la"] and s["simbol"] == p["simbol"]), "pentru acest plan"))
    v.append(("Număr de acțiuni", p["bucati"] >= 1, f"{p['bucati']}"))
    lim = cap * cfg["risc_pe_tranzactie_pct"] / 100
    v.append(("Pierdere pe tranzacție", p["pierdere"] <= lim + .01, f"{p['pierdere']:.2f} {P['moneda']} din maximum {lim:.2f} {P['moneda']}"))
    azi_ist = [t for t in c["istoric"] if t["intrat_la"][:10] == azi]
    pierdut = -sum(t["rezultat"] for t in c["istoric"] if t["iesit_la"][:10] == azi)
    expus = sum(t["pierdere"] for t in c["pozitii"])
    lim = cap * cfg["pierdere_max_zi_pct"] / 100
    rau = pierdut + expus + p["pierdere"]
    v.append(("Pierdere pe zi", rau <= lim + .01, f"în cel mai rău caz {max(rau, 0):.2f} {P['moneda']} din maximum {lim:.2f} {P['moneda']}"))
    nr = len(azi_ist) + sum(t["intrat_la"][:10] == azi for t in c["pozitii"])
    v.append(("Tranzacții pe zi", nr < cfg["tranzactii_max_zi"], f"{nr} făcute, maximum {cfg['tranzactii_max_zi']}"))
    v.append(("Poziții deschise", len(c["pozitii"]) < cfg["pozitii_max"], f"{len(c['pozitii'])}, maximum {cfg['pozitii_max']}"))
    v.append(("Fără dublură", all(t["simbol"] != p["simbol"] for t in c["pozitii"]), p["simbol"]))
    liber = cap - sum(t["bucati"] * t["intrare"] * t["curs"] for t in c["pozitii"])
    v.append(("Bani disponibili", p["valoare"] <= liber, f"{p['valoare']:.2f} {P['moneda']} din {liber:.2f} {P['moneda']}"))
    return v

def cmd_risc(x, a):
    p = x.citeste("plan")
    if not p:
        raise Stop("Nu există plan.")
    v = verificari(x, p)
    for nume, ok, det in v:
        print(f"  {'OK     ' if ok else 'BLOCAT '} {nume}: {det}")
    bun = all(o for _, o, _ in v)
    print("Poate trece la ordin." if bun else "Ordinul este blocat.")
    return bun

# ---------------------------------------------------------------- 8. ordin

def cod(p):
    return hashlib.sha256(json.dumps([p[k] for k in ("simbol", "la", "intrare", "stop", "tinta", "bucati")]).encode()).hexdigest()[:6]

def cmd_ordin(x, a):
    actualizeaza(x)
    p = x.citeste("plan")
    if not p:
        raise Stop("Nu există plan.")
    if not cmd_risc(x, a):
        raise Stop("Nu s-a plasat nimic.")
    if not a.confirma:
        print(f"\nORDIN FICTIV · cumpără {p['bucati']} {p['simbol']} la ~{fp(p['intrare'])} {p['moneda']}, în total {p['valoare']:.2f} {P['moneda']}")
        print(f"  Stop {fp(p['stop'])} · Țintă {fp(p['tinta'])} · Pierdere estimată la stop {p['pierdere']:.2f} {P['moneda']}")
        print(f"  NEPLASAT. Așteaptă „da” de la utilizator, apoi: ordin --confirma {cod(p)}")
        return
    if a.confirma != cod(p):
        raise Stop("Codul nu corespunde planului de acum. Arată din nou ordinul și cere iar confirmarea.")
    bare = x.intraday(p["simbol"]).get(x.acum.date())
    if not bare:
        raise Stop("Nu există preț curent.")
    pret = pr(bare[-1]["c"] * (1 + x.cfg["alunecare_pct"] / 100))
    if pret <= p["stop"] or abs(pret - p["intrare"]) > .1 * p["risc_actiune"]:
        raise Stop(f"Prețul s-a mutat la {fp(pret)} față de {fp(p['intrare'])}. Refă planul.")
    pierdere = round(p["curs"] * p["bucati"] * (pret - p["stop"] * (1 - x.cfg["alunecare_pct"] / 100)), 2)
    c = x.cont()
    c["pozitii"].append({"simbol": p["simbol"], "bucati": p["bucati"], "intrare": pret, "stop": p["stop"],
                         "moneda": p["moneda"], "curs": p["curs"],
                         "tinta": p["tinta"], "pierdere": pierdere, "intrat_la": x.acum.isoformat()})
    x.scrie("orders", c)
    print(f"\nPLASAT FICTIV: {p['bucati']} {p['simbol']} la {fp(pret)} {p['moneda']}, {ora(x.acum)}")

def inchide(c, poz, pret, fel, la):
    c["pozitii"].remove(poz)
    rez = round((pret - poz["intrare"]) * poz["bucati"] * poz["curs"], 2)
    c["istoric"].append({**poz, "iesire": pr(pret), "fel": fel, "iesit_la": la.isoformat(), "rezultat": rez,
                         "r": round((pret - poz["intrare"]) / (poz["intrare"] - poz["stop"]), 2)})
    print(f"ÎNCHIS {poz['simbol']}: {fel}, {rez:+.2f} {P['moneda']}")

def actualizeaza(x):
    c = x.cont()
    al = x.cfg["alunecare_pct"] / 100
    for poz in list(c["pozitii"]):
        la = dt.datetime.fromisoformat(poz["intrat_la"])
        if x.acum < la:
            continue
        try:
            zi = x.intraday(poz["simbol"]).get(la.astimezone(P["tz"]).date(), [])
        except Stop as e:
            print(f"{poz['simbol']}: {e}")
            continue
        # numai bare începute după intrare: în bara curentă nu știm ce a fost înainte
        bare = [b for b in zi if b["t"] >= la and slot(b["t"]) <= P["iesire"]]
        if not bare:
            if x.acum.date() > la.date():
                print(f"{poz['simbol']}: lipsesc datele din ziua intrării, poziția rămâne nerezolvată.")
            continue
        fel, pret, i = urmareste([(b["o"], b["h"], b["l"], b["c"]) for b in bare], poz["stop"], poz["tinta"], al)
        if fel == "inchidere" and slot(bare[-1]["t"]) < P["iesire"] and x.acum.date() == la.date():
            continue
        inchide(c, poz, pret, fel, bare[i]["t"] + dt.timedelta(minutes=5))
    x.scrie("orders", c)

def cmd_inchide(x, a):
    actualizeaza(x)
    c = x.cont()
    poz = next((q for q in c["pozitii"] if q["simbol"] == simbol(a.simbol)), None)
    if not poz:
        raise Stop(f"Nu există poziție deschisă pe {a.simbol.upper()}.")
    bare = x.intraday(poz["simbol"]).get(x.acum.date())
    if not bare:
        raise Stop("Nu există preț curent.")
    inchide(c, poz, bare[-1]["c"] * (1 - x.cfg["alunecare_pct"] / 100), "manual", x.acum)
    x.scrie("orders", c)

def cmd_raport(x, a):
    actualizeaza(x)
    c = x.cont()
    ist = c["istoric"]
    print(f"Cont fictiv {P['nume']} ({x.mod}): {capital(x):.2f} {P['moneda']} din {x.cfg['capital']:.2f} {P['moneda']} la început")
    for t in c["pozitii"]:
        print(f"  DESCHIS {t['simbol']} {t['bucati']} buc. la {fp(t['intrare'])}, stop {fp(t['stop'])}, țintă {fp(t['tinta'])} {t['moneda']}")
    for t in ist:
        print(f"  {t['iesit_la'][:10]} {t['simbol']} {t['fel']} {t['rezultat']:+.2f} {P['moneda']} ({t['r']:+.2f} R)")
    if ist:
        print(f"  {len(ist)} încheiate, {sum(t['rezultat'] > 0 for t in ist)} pe plus, medie {st.mean(t['r'] for t in ist):+.2f} R")
        if len(ist) < 30:
            print("  Sub 30 de tranzacții: prea puțin ca să judeci strategia.")

# ---------------------------------------------------------------- panou

def cmd_panou(x, a):
    from panou import pagina
    actualizeaza(x)
    p, s = x.citeste("plan"), x.citeste("sim")
    if s and (not p or s["plan_la"] != p["la"] or s["simbol"] != p["simbol"]):
        s = None
    plasat = p and any(t["simbol"] == p["simbol"] and t["intrat_la"][:10] == p["la"][:10]
                       for t in x.cont()["pozitii"] + x.cont()["istoric"])
    f = x.dir / "panou.html"
    f.write_text(pagina(P, x.mod, ora(x.acum), str(x.acum.date()), x.cfg, capital(x), x.cont(),
                        x.citeste("watchlist"), p, s, verificari(x, p) if p and not plasat else []), "utf-8")
    print(f.resolve())

def cmd_config(x, a):
    if a.set:
        c = x.citeste("config", {})
        for kv in a.set:
            k, _, v = kv.partition("=")
            if k not in CONFIG:
                raise Stop(f"Setare necunoscută: {k}")
            try:
                c[k] = type(CONFIG[k])(v)
                if k == "ora_limita_intrare":
                    dt.datetime.strptime(v, "%H:%M")
                elif not (math.isfinite(c[k]) and (c[k] > 0 or k == "alunecare_pct" and c[k] == 0)):
                    raise ValueError
                if k.endswith("_pct") and c[k] > 100:
                    raise ValueError
            except ValueError:
                raise Stop(f"Valoare greșită pentru {k}: {v}")
        x.scrie("config", c)
        x.cfg = {**CONFIG, **P["cfg"], **c}
    for k, v in x.cfg.items():
        print(f"  {k} = {v}")

def main(argv=None):
    ap = argparse.ArgumentParser(description="Trader fictiv — pentru învățat și testat, nu sfat financiar.")
    ap.add_argument("--demo", action="store_true", help="prețuri inventate, fără internet")
    ap.add_argument("--acum", help='reia un moment din trecut, ora bursei: "2026-12-21 10:20"')
    ap.add_argument("--piata", choices=list(PIETE), default="sua")
    ap.add_argument("--dosar", default="trader-date")
    sp = ap.add_subparsers(dest="cmd", required=True)
    q = sp.add_parser("scanare"); q.add_argument("simboluri", nargs="*"); q.add_argument("--top", type=int, default=8)
    q = sp.add_parser("stiri"); q.add_argument("simboluri", nargs="*"); q.add_argument("--marcheaza")
    q.add_argument("--stare", choices=["ok", "atentie"], default="atentie"); q.add_argument("--motiv")
    q = sp.add_parser("plan"); q.add_argument("simbol")
    q = sp.add_parser("simulare"); q.add_argument("-n", type=int, default=10000)
    sp.add_parser("risc")
    q = sp.add_parser("ordin"); q.add_argument("--confirma")
    q = sp.add_parser("inchide"); q.add_argument("simbol")
    sp.add_parser("raport"); sp.add_parser("panou")
    q = sp.add_parser("config"); q.add_argument("--set", nargs="*")
    a = ap.parse_args(argv)
    if getattr(a, "n", 1) < 1:
        ap.error("-n trebuie să fie cel puțin 1")
    try:
        x = Context(a)
        if x.demo:
            print("[DEMO: simboluri și prețuri inventate]")
        elif x.mod == "cont" and P["intarziere"]:
            print(f"[{P['nume']}: prețuri întârziate cu circa 15 minute; contul rulează la ora lor, {ora(x.acum)}]")
        r = globals()["cmd_" + a.cmd](x, a)
        return 2 if r is False else 0
    except Stop as e:
        print(f"OPRIT: {e}", file=sys.stderr)
        return 1

if __name__ == "__main__":
    sys.exit(main())
