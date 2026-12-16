# P•OS Watch, P•OS Island și Apple Health — plan pentru aplicația nativă

O aplicație web (PWA) **nu poate** rula pe Apple Watch, nu poate afișa Live Activities în Dynamic Island și nu poate citi Apple Health. De aceea aceste module apar în aplicație ca **„Necesită aplicație nativă”** și nu sunt simulate.

Ce este pregătit în PWA:

- **Snapshot de date** (`src/lib/native.ts`, pagina *Mai mult → P•OS Watch / P•OS Island → Exportă snapshot*). Conține doar ce se afișează pe ceas: fără sume, fără documente din seif.
- **Previzualizări** ale complicației de ceas și ale Dynamic Island, generate din datele reale.
- **Import CSV** în Sănătate, ca soluție intermediară pentru datele din Apple Health.

## Schema `pos.snapshot.v1`

```json
{
  "schema": "pos.snapshot.v1",
  "generatedAt": "2026-12-16T07:00:00.000Z",
  "user": "Paul",
  "summary": "Text scurt cu rezumatul zilei",
  "next": { "title": "…", "date": "YYYY-MM-DD", "time": "HH:MM|null", "category": "personal|profesional|familie|gradina", "inMinutes": 42 },
  "tasks": { "done": 2, "total": 5, "pct": 40, "overdue": 1 },
  "health": { "steps": 6400, "stepsPct": 64, "water": 5, "sleep": 7.2 },
  "countdown": { "title": "Weekend", "days": 3 }
}
```

`next`, `countdown` și `sleep` pot fi `null`.

## Arhitectură recomandată (Xcode, SwiftUI)

1. **Aplicația iOS gazdă** (SwiftUI + WKWebView sau nativă), sub același App Group cu extensiile.
2. **Sursa datelor:**
   - Pentru început, snapshot-ul este exportat din PWA, iar pe viitor citit din Firestore `posdaily/{uid}` după activarea sincronizării.
   - Se decodează cu `Codable` în modelul de mai sus.
3. **P•OS Watch:** target watchOS cu WidgetKit (complicații `accessoryCircular` pentru procentul sarcinilor și `accessoryRectangular` pentru următorul eveniment), plus o aplicație SwiftUI cu rezumatul zilei.
4. **P•OS Island:** ActivityKit (`ActivityAttributes` cu `next.title`, `next.inMinutes`), pornit de aplicația iOS cu 60 de minute înaintea evenimentului. Actualizările din fundal vin prin push ActivityKit de pe un server propriu.
5. **Apple Health:** HealthKit (`HKQuantityType` pentru pași, apă și masă corporală, `HKCategoryType` pentru somn). Valorile se scriu înapoi în starea aplicației, câmpul `health[]` cu `{date, steps, water, sleep, weight, activity}`.

Cheile pentru push sau server rămân exclusiv pe server.
