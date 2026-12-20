# Kelionė po Lietuvą 2.0 – žemėlapio duomenų šaltiniai ir licencijos

Failai: `assets/travel-lithuania/map/atlas.json` ir `assets/travel-lithuania/map/routes.json`.
Sukurti scenarijumi `tools/travel_geo.py` (duomenys atsisiųsti 2026-11-30).

## Ką žaidime būtina parodyti

Žemėlapio ekrane (kampe arba „Apie“ lange) turi būti matomas šis tekstas – jis jau įrašytas ir `atlas.json` lauke `credits`:

> Žemėlapio duomenys © OpenStreetMap contributors (ODbL). Miškai: OpenFreeMap © OpenMapTiles, duomenys iš OpenStreetMap.

Jei vietos mažai, užtenka trumpos eilutės žemėlapio kampe **„© OpenStreetMap contributors“**, o pilną tekstą galima rodyti „Apie“ lange.
Kur įmanoma, žodžius „OpenStreetMap“ reikėtų susieti su https://www.openstreetmap.org/copyright (žaidimui veikiant be interneto – pakanka teksto).

## 1. OpenStreetMap – visi žemėlapio sluoksniai ir maršrutai

- Kas paimta: jūros krantas (Kuršių nerija ir marios), valstybių sienos, upės, ežerai ir tvenkiniai, keliai, geležinkeliai, keltų ir laivų linijos, geležinkelio stotys, miestų centrų taškai (koordinačių patikrai).
- Licencija: **Open Database License (ODbL) 1.0** – https://opendatacommons.org/licenses/odbl/1-0/
- Privalomas priskyrimas: **© OpenStreetMap contributors** – https://www.openstreetmap.org/copyright
- Gauta per „Overpass API“ (vieši serveriai `overpass-api.de`, `maps.mail.ru/osm/tools/overpass`, `overpass.kumi.systems`). Duomenų būklė: 2026-11-30 (00:07–01:21 UTC).
- Tikslios užklausos įrašomos į `cache/osm/_queries.json` kiekvieną kartą paleidus scenarijų; jų šablonai – `tools/geo_fetch.py`, funkcija `queries()`. Trumpai:
  - krantas: `way[natural=coastline](53.35,19.0,57.3,22.2)`
  - Lietuvos siena: `rel["ISO3166-1"="LT"][admin_level=2][boundary=administrative]`
  - kitos sienos: `rel[boundary=administrative][admin_level=2](bbox); way(r)(bbox)`
  - upės: `way[waterway~"^(river|canal)$"][name~"^(Nemunas|Neris|Šventoji|Nevėžis|…)( |$)"](bbox)` – 31 upė, sąrašas `geo_fetch.RIVERS`
  - ežerai: `way/rel[natural=water][name][water!~"river|canal|pond|…"](if:length()>6000)(bbox)`
  - keliai: `way[highway~"^(motorway|trunk)(_link)?$"](bbox)` ir `way[highway~"^(primary|secondary)(_link)?$"]` penkiais stačiakampiais per Lietuvą
  - geležinkeliai: `way[railway=rail][!service](bbox)`, `way[railway=narrow_gauge][!service](bbox)`
  - keltai ir laivai: `way[route=ferry](55.15,20.9,55.8,21.6)`
  - stotys: `node[railway~"^(station|halt)$"]` Lietuvoje; miestų taškai: `node[place~"city|town|village|suburb"][name~"…25 vardai…"]`
  - čia `bbox` = `53.35,19.95,56.95,27.85`
- **Svarbu apie ODbL.** `atlas.json` ir `routes.json` yra iš OSM išvestos duomenų bazės, todėl jiems taip pat galioja ODbL: juos platinant reikia nurodyti šaltinį ir licenciją (tai daro šis failas ir laukas `credits`), o pakeitus – dalytis tomis pačiomis sąlygomis. Pats nupieštas žemėlapis žaidime yra „pagamintas darbas“ – jam užtenka priskyrimo eilutės. Tai nėra teisinė konsultacija; jei žaidimas būtų platinamas plačiau nei šeimai, verta dar kartą peržiūrėti https://osmfoundation.org/wiki/Licence/Attribution_Guidelines

## 2. OpenFreeMap / OpenMapTiles – miškų fonas

- Kas paimta: apibendrinti miškų plotai (sluoksnis `landcover`, klasė `wood`) iš 9 vektorinių plytelių, 7 mastelio lygis (x 71–73, y 39–41), rinkinys `20261122_124456_pt`. Iš jų scenarijus pats pagamina stambių miškų masyvų kontūrus.
- Šaltinis: https://tiles.openfreemap.org/planet (OpenFreeMap – nemokama, be raktų). Duomenys – OpenStreetMap (ODbL), plytelių schema – OpenMapTiles.
- Privalomas priskyrimas (taip nurodo pats šaltinis): **OpenFreeMap © OpenMapTiles Data from OpenStreetMap**
  - https://openfreemap.org · https://www.openmaptiles.org/ · https://www.openstreetmap.org/copyright
- Jei šio papildomo priskyrimo nenorima – iš `atlas.json` galima tiesiog nenaudoti lauko `forest`; tada užtenka „© OpenStreetMap contributors“.

## 3. Natural Earth – tik patikrai, į žaidimą nepatenka

- https://www.naturalearthdata.com – viešoji nuosavybė (public domain), priskyrimas neprivalomas. Vektoriniai failai imti iš https://github.com/nvkelso/natural-earth-vector (žyma `v5.1.2`): `ne_10m_admin_0_countries`, `ne_10m_rivers_lake_centerlines`, `ne_10m_populated_places`.
- Užduotyje Natural Earth 1:10m buvo numatytas pagrindiniu šaltiniu, bet patikrinus jis pasirodė per stambus tikram atlasui, todėl piešiama iš OpenStreetMap:
  - Lietuvos kontūras ten – 562 taškai; nuo OSM sienos ir kranto jis nutolęs vidutiniškai 0,7 km, 10 % taškų – daugiau kaip 1,9 km, daugiausia 3,7 km;
  - Nemunas visame žemėlapio plote – 61 taškas (iki 9 km nuo tikrosios vagos), Nevėžio visai nėra;
  - Lietuvoje tik 5 gyvenvietės (Vilnius, Kaunas, Klaipėda, Šiauliai, Panevėžys), jų taškai iki 6 km nuo centrų (Kaunas);
  - kelių sluoksnyje visame plote tik ~2100 taškų, miškų sluoksnio nėra.
- Natural Earth palikta kaip nepriklausoma patikra (`report/report.json`, laukas `natural_earth_check`).

## Kas žemėlapyje iš kur – sąžiningai

| Sluoksnis | Šaltinis | Tikslumas / pastabos |
|---|---|---|
| Lietuva, kaimynės, jūra, Kuršių marios, nerija | OSM krantas + OSM valstybių sienos | supaprastinta ~60 m tikslumu (kaimynių tarpusavio sienos ~135 m) |
| Upės (31) | OSM vagos linijos | smulkūs vingiai (< ~150–350 m) išlyginti, ne „sulaužyti“ |
| Ežerai, tvenkiniai (128) | OSM | Lietuvoje nuo 2 km², užsienyje nuo 12 km²; salos nepiešiamos |
| Keliai m / t / p | OSM `motorway` / `trunk` / `primary` | užsienyje tik `motorway` ir `trunk`; abi juostos sujungtos į vieną liniją |
| Keliai s | OSM `secondary` | tik tos atkarpos, kuriomis eina kelionių maršrutai (visi – per daug) |
| Geležinkeliai | OSM `railway=rail` (be stočių atšakų) | siaurasis – tik Panevėžys–Anykščiai–Rubikiai |
| Miškai | OSM per OpenFreeMap plyteles | tik stambūs masyvai (nuo ~6 km²), kontūrai apytiksliai – tai švelnus fonas, ne miškų žemėlapis |
| Reljefas | – | nėra: aukščio duomenys nenaudoti |
| Užrašų vietos (šalys, jūra, marios, regionai) | parinktos ranka | regionų centrai – apytiksliai |
| Maršrutai keliais ir geležinkeliu | OSM tinklas, trumpiausias (keliais – greičiausias) kelias | ilgiai km – apytiksliai |
| Maršrutai vandeniu | OSM laivų linijos ir Nemuno vaga | atkarpa Klaipėda–uosto vartai–Palanga nubrėžta ranka palei krantą (OSM tokios linijos nėra) |
