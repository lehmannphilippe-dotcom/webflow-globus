# Familien-Stammbäume

Erste Testvisualisierung: **Mohoidae**. Diese Dateien sind vorbereitet, aber noch nicht mit dem Familienpanel in globus.js verbunden. Die bestehende Website bleibt unverändert.

- renderer.js: gemeinsamer SVG-Renderer aus der vorhandenen Mohoidae-Studie; Aufruf renderPhylogram(container, dataset), Rückgabe {svg, destroy()}.
- phylograms.css: ausschließlich auf .phylogram-view begrenzte Stile. Zentrierung und 40 px Innenabstand; der umgebende Ansichtsbereich muss eine definierte Höhe erhalten.
- families/mohoidae.json: vorhandene Baumdaten, Skala, Inselbänder, Gruppen und Quellen. Fünf Arten im datierten Baum plus zwei ungeklärte Formen. Die Felder speciesId entsprechen den bestehenden Art-IDs aus webflow-data.
- preview.html: separater Test ohne Webflow oder Cesium.

## Lokaler Test

Repository herunterladen und im Hauptverzeichnis einen lokalen HTTP-Server starten, beispielsweise mit Python: python3 -m http.server 8000. Anschließend http://localhost:8000/phylograms/preview.html öffnen. ES-Module und JSON-Fetch funktionieren nicht zuverlässig beim direkten Öffnen per file://. GitHub zeigt HTML-Quelltext; für die Vorschau ist ein HTTP-Server nötig.

## Weitere Familien und spätere Interaktionen

Für fehlende Stammbäume keine leeren JSON-Dateien anlegen. Bei der späteren Verknüpfung bedeutet fehlendes visualization-Feld bzw. visualization: null: Kartenansicht verwenden, Stammbaum-Tab ausblenden. webflow-data wird in diesem Schritt nicht geändert.

Jeder Artpunkt trägt data-species-id und data-species-name. Die Verbindung zum vorhandenen Art-Tooltip und zum Artpanel folgt später. Die bereits vorhandenen Gruppen-/Gattungs-Hervorhebungen und nativen SVG-Namen bleiben erhalten. Tabs und verstellbare Panelbreite sind noch nicht eingebaut.

## Quellen

Übernommen aus der bestehenden lokalen Studie phylogramm-mohoidae. Baum: McTavish et al., A complete and dynamic tree of birds, PNAS (2025), https://doi.org/10.1073/pnas.2409658122. Daten: https://github.com/McTavishLab/AvesData, Aves 1.3, Clements 2023 (CC BY 4.0). Anpassungen: Mohoidae-Teilbaum extrahiert, andere Äste entfernt und Astlängen zusammengefasst, Äste für die Darstellung gedreht; zwei ungeklärte Formen ohne datierte Baumposition ergänzt. Inselaltersbereiche aus der Studie übernommen, nicht unabhängig geprüft.
