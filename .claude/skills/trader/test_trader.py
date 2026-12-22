import contextlib
import datetime as dt
import io
import json
import tempfile
import unittest
from pathlib import Path
from unittest import mock

import trader as T


def bara(i, o, h, l, c, zi=dt.date(2026, 12, 21)):
    return {"t": dt.datetime.combine(zi, dt.time(9, 30), T.ET) + dt.timedelta(minutes=5 * i), "o": o, "h": h, "l": l, "c": c, "v": 1}


class Baza(unittest.TestCase):
    def setUp(self):
        self.tmp = tempfile.TemporaryDirectory()
        self.addCleanup(self.tmp.cleanup)

    def run_(self, *a, acum=None):
        out = io.StringIO()
        with contextlib.redirect_stdout(out), contextlib.redirect_stderr(out):
            r = T.main(["--demo", "--dosar", self.tmp.name, *(["--acum", acum] if acum else []), *a])
        return r, out.getvalue()

    def json(self, n):
        return json.loads((Path(self.tmp.name) / "demo" / f"{n}.json").read_text("utf-8"))

    def pana_la_ordin(self):
        self.run_("stiri", "ZETA")
        self.run_("stiri", "--marcheaza", "ZETA", "--stare", "ok", "--motiv", "nimic azi")
        self.run_("plan", "ZETA")
        self.run_("simulare", "-n", "300")


class Reguli(unittest.TestCase):
    def setUp(self):
        T.P = T.PIETE["sua"]
        self.addCleanup(setattr, T, "P", T.PIETE["sua"])

    def test_program_pe_piete(self):
        for k, prima, ultima in (("sua", "09:30", "15:55"), ("eu", "09:00", "17:15"), ("bvb", "10:00", "17:35")):
            T.P = T.PIETE[k]
            z = dt.datetime.combine(dt.date(2026, 12, 21), dt.time.fromisoformat(prima), T.P["tz"])
            self.assertEqual(T.slot(z), 0)
            self.assertEqual(f"{z + dt.timedelta(minutes=5 * (T.P['iesire'] + 1)):%H:%M}", ultima)
            self.assertEqual(T.P["ora_iesire"], ultima)
        T.P = T.PIETE["eu"]
        self.assertEqual(T.slot(dt.datetime(2026, 12, 21, 8, 0, tzinfo=T.ZoneInfo("Europe/London"))), 0)

    def test_simbol_pe_piata_gresita(self):
        self.assertEqual(T.simbol("tsla"), "TSLA")
        for s in ("SAP.DE", "TLV.RO", "X.HK"):
            self.assertRaises(T.Stop, T.simbol, s)
        T.P = T.PIETE["eu"]
        self.assertEqual(T.simbol("azn.l"), "AZN.L")
        self.assertRaises(T.Stop, T.simbol, "TSLA")

    def test_marime_in_pence(self):
        cfg = {**T.CONFIG, "alunecare_pct": 0}
        # 1000 pence, risc 50 pence, curs 0,0115 €/penny: 50 € / 0,575 €
        self.assertEqual(T.marime(cfg, 1000, 950, 10000, .0115)["bucati"], 86)

    def test_bare_lipsa(self):
        z = T.completeaza([bara(0, 1, 1, 1, 1), bara(3, 2, 2, 2, 2)], False)
        self.assertEqual([(T.slot(b["t"]), b["c"]) for b in z], [(0, 1), (1, 1), (2, 1), (3, 2)])
        scurta = T.completeaza([bara(i, 1, 1, 1, 1) for i in range(42)], True)
        self.assertFalse(T.intreaga(scurta))

    def test_semnal_cere_inchidere_peste_maxim(self):
        b = [bara(i, 100, 101, 99, 100) for i in range(3)]
        b += [bara(3, 100, 102, 100, 100.9), bara(4, 100.9, 102, 100.5, 101.5)]
        s = T.semnal(b, 24)
        self.assertEqual((s["i"], s["stop"]), (4, 100))
        self.assertIsNone(T.semnal(b, 4)["i"])
        self.assertIsNone(T.semnal(b[1:], 24))

    def test_stopul_are_prioritate_si_golul_costa(self):
        self.assertEqual(T.urmareste([(100, 110, 90, 100)], 95, 105, 0), ("stop", 95, 0))
        self.assertEqual(T.urmareste([(92, 93, 90, 91)], 95, 105, 0), ("stop", 92, 0))
        self.assertEqual(T.urmareste([(100, 106, 99, 105)], 95, 105, 0), ("tinta", 105, 0))

    def test_marime(self):
        cfg = {**T.CONFIG, "alunecare_pct": 0}
        self.assertEqual(T.marime(cfg, 100, 95, 10000)["bucati"], 10)
        self.assertEqual(T.marime(cfg, 100, 99.9, 10000)["bucati"], 50)

    def test_simularea_fara_avantaj_nu_inventeaza_castig(self):
        ses = {}
        for b in T.demo_intraday("GAMA", dt.date(2026, 12, 18)):
            ses.setdefault(b["t"].date(), []).append(b)
        r = T.simuleaza(list(ses.values()), 10, 100, 99, 101.5, 0, 4000, "x")
        self.assertEqual(sum(r["nr"].values()), 4000)
        self.assertLess(abs(r["r_mediu"]), .12)

    def test_format_yahoo(self):
        d = {"chart": {"result": [{"timestamp": [1797863400, 1797863700], "indicators": {"quote": [
            {"open": [1, None], "high": [2, None], "low": [.5, None], "close": [1.5, None], "volume": [9, None]}]}}]}}
        b = T.bare_yahoo(d)
        self.assertEqual((len(b), b[0]["c"], T.slot(b[0]["t"])), (1, 1.5, 0))
        self.assertEqual(T.bare_yahoo({"chart": {"result": None}}), [])
        T.P = T.PIETE["eu"]
        self.assertEqual(T.bare_yahoo(d)[0]["t"].isoformat()[11:16], "15:30")


class Flux(Baza):
    def test_fara_date_din_viitor(self):
        a = T.argparse.Namespace(demo=True, acum="2026-12-21 10:22", dosar=self.tmp.name)
        x = T.Context(a)
        ultima = x.intraday("ZETA")[dt.date(2026, 12, 21)][-1]["t"]
        self.assertEqual((ultima.hour, ultima.minute), (10, 15))

    def test_ordin_blocat_fara_stiri(self):
        self.run_("plan", "ZETA")
        r, out = self.run_("ordin")
        self.assertEqual(r, 1)
        self.assertIn("BLOCAT  Știri", out)

    def test_fluxul_complet(self):
        self.pana_la_ordin()
        r, out = self.run_("ordin")
        self.assertEqual(r, 0, out)
        self.assertIn("NEPLASAT", out)
        self.assertFalse(self.json("orders")["pozitii"])
        self.assertEqual(self.run_("ordin", "--confirma", "gresit")[0], 1)
        r, out = self.run_("ordin", "--confirma", out.split("--confirma ")[1].split()[0])
        self.assertEqual(r, 0, out)
        poz = self.json("orders")["pozitii"][0]
        self.assertLessEqual(poz["pierdere"], 50.01)
        # același plan nu se poate plasa de două ori
        self.assertEqual(self.run_("ordin")[0], 1)
        self.run_("raport", acum="2026-12-21 16:05")
        c = self.json("orders")
        self.assertEqual((len(c["pozitii"]), len(c["istoric"])), (0, 1))
        r, out = self.run_("panou")
        self.assertEqual(r, 0, out)

    def test_recadere_sub_prag(self):
        self.run_("plan", "ZETA", acum="2026-12-21 10:20")
        p = self.json("plan")
        self.assertEqual((p["stare"], p["motiv"]), ("EXPIRAT", "prețul a recăzut sub prag"))

    def test_plan_vechi_blocat(self):
        self.pana_la_ordin()
        r, out = self.run_("ordin", acum="2026-12-21 10:40")
        self.assertEqual(r, 1)
        self.assertIn("BLOCAT  Plan recent", out)

    def test_limita_zilnica(self):
        self.pana_la_ordin()
        f = Path(self.tmp.name) / "demo" / "orders.json"
        f.write_text(json.dumps({"pozitii": [], "istoric": [{"intrat_la": "2026-12-21T09:50", "iesit_la": "2026-12-21T10:00", "rezultat": -140, "r": -1}]}))
        r, out = self.run_("risc")
        self.assertEqual(r, 2)
        self.assertIn("BLOCAT  Pierdere pe zi", out)

    def test_config_gresit(self):
        for v in ("capital=-1", "capital=nan", "altceva=1", "ora_limita_intrare=x"):
            self.assertEqual(self.run_("config", "--set", v)[0], 1, v)

    def test_gazda_blocata_da_mesaj_clar(self):
        out = io.StringIO()
        with mock.patch("urllib.request.urlopen", side_effect=OSError("403")), contextlib.redirect_stderr(out):
            self.assertEqual(T.main(["--dosar", self.tmp.name, "scanare", "TSLA"]), 1)
        self.assertIn("query1.finance.yahoo.com", out.getvalue())


if __name__ == "__main__":
    unittest.main()
