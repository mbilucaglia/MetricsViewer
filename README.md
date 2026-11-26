# Metrics Viewer

Viewer locale per metriche MATLAB, con stile derivato da TimeSeriesViewer del Behavior & Brain Lab. Nessun backend, nessun upload e nessuna dipendenza da CDN. Il campo `Fs` non viene utilizzato.

## Avvio

Aprire `index.html` nel browser, oppure eseguire `npm start` (Node.js) e aprire `http://127.0.0.1:8080`. Il pulsante **Prova un esempio** genera sei soggetti sintetici con durate e passi temporali differenti. Per riprendere il lavoro in seguito, scegli **Salva progetto**. Il browser scarica un file `.mvproj` che contiene le metriche importate, i gruppi, le selezioni, le impostazioni e una copia di immagini e video. Dopo aver riaperto Metrics Viewer, scegli **Apri progetto** e seleziona il file, anche su un altro computer. L’apertura sostituisce la sessione corrente. Salva di nuovo per conservare le modifiche successive. Ogni analisi completata viene conservata nel progetto. Tornando alla stessa metrica, allo stesso stimolo (o insieme di epoche) e alle stesse impostazioni del test, ritrovi il grafico e i risultati senza ricalcolare le permutazioni. In **Analisi statistiche → Analisi archiviate** puoi consultare le tabelle ed esportare il CSV di qualsiasi analisi conservata, anche se hai cambiato il campione o i dati. Ripetere il test con la stessa configurazione aggiorna la voce corrispondente. I vecchi progetti con un singolo risultato lo importano nell’archivio.

L'app ha due schede principali, **Serie temporali** e **Riepilogo temporale**. Dopo il caricamento, in entrambe puoi scegliere **Visualizzatore** o **Analisi statistiche**. Normalizzazione, metrica, baseline e selezione soggetti sono condivise. Quando scegli una normalizzazione, il selettore Epoca baseline compare accanto. Nelle Serie temporali il menu Stimolo / epoca seleziona una singola epoca. Nel Riepilogo temporale la barra in alto parte da Aggregazione nel tempo e il menu Stimolo / epoca permette di selezionare più epoche. Questi controlli rimangono accessibili sia in Visualizzazione sia in Analisi statistiche. Le epoche selezionate determinano il confronto nel riepilogo e la famiglia di test statistici. La ricerca filtra le opzioni senza modificare la selezione. Il campo di ricerca è all’interno del menu aperto; frecce, Invio ed Escape permettono di operare da tastiera.

## Baseline per stimolo e fattori between

Con una normalizzazione attiva, nel **Riepilogo temporale** la **Baseline predefinita** vale per tutti gli stimoli senza un'associazione specifica. **Baseline per stimolo…** permette di assegnare una baseline diversa a ogni epoca. Nelle **Serie temporali**, con una sola popolazione visualizzata si usa la baseline unica. Attivando **Per gruppo** e confrontando almeno due gruppi con soggetti selezionati e dati per lo stimolo, compare **Multibaseline…**: puoi associare una baseline a ciascun gruppo del fattore visualizzato, per lo stimolo corrente. Le associazioni rimangono memorizzate per fattore, gruppo e stimolo; tornando a un gruppo solo o disattivando Per gruppo, si usa la baseline unica senza cancellarle. La rilevazione degli outlier non cancella le associazioni. Ogni cella usa la baseline del medesimo soggetto e metrica; una baseline mancante rende inutilizzabile solo la cella interessata. Le associazioni si applicano con OK, sono salvate nel progetto e riportate nei CSV completi.

**Opzioni → Fattori e gruppi…** gestisce più fattori indipendenti (es. Gruppo con A/B/C, Genere con M/F/X). Ogni fattore ha livelli e assegnazioni propri. Il fattore scelto nell'editor determina il raggruppamento del visualizzatore. Il menu del partecipante consente di cambiare i livelli di tutti i fattori.

In **Analisi statistiche → Opzioni → Fattori del campione**, le caselle selezionano i fattori inclusi: quelli non selezionati non entrano nel modello. Il modello include effetti principali e interazioni dei fattori scelti, insieme a Epoca quando si confrontano misure ripetute. Nel campione statistico puoi scegliere quale fattore assegnare. Nei test sono richiesti soggetti completi nelle misure selezionate e almeno due soggetti per combinazione osservata. Fattori confusi o combinazioni mancanti che rendono il modello singolare producono un errore esplicito.

Il motore resta webR/permuco: ANOVA mista con Rd_kheradPajouh_renaud e Holm sugli effetti omnibus; modelli fattoriali fissi con freedman_lane. Per le serie temporali, scegli l'effetto da mostrare; max-F o massa dei cluster controllano il tempo e Bonferroni controlla gli effetti del modello. I dettagli includono anche tutti i test per effetto e istante con max-F. Con un unico riepilogo, Holm controlla gli effetti fattoriali e i post-hoc confrontano tutte le coppie di combinazioni osservate, con max-|T|. I CSV dei dati del test includono una colonna per ogni fattore.

Metodi e formule seguono la [documentazione ufficiale di permuco](https://jaromilfrossard.github.io/permuco/), incluse [ANOVA a permutazioni](https://jaromilfrossard.github.io/permuco/reference/aovperm.html) e [analisi dei segnali](https://jaromilfrossard.github.io/permuco/reference/clusterlm.html).

## Esportazione interattiva da MATLAB

Aggiungere la cartella `matlab` al percorso MATLAB e lanciare:

```matlab
exportMetricsJSON
```

1. Selezionare uno o più file MAT. Sono riconosciute variabili struct, array di struct e cell array di struct, incluso `cell_out`.
2. Scegliere nome e cartella del JSON. Tutti i soggetti caricati vengono inclusi senza una seconda selezione.

Annullare una finestra interrompe l'operazione senza scrivere file. Si deve scegliere una sola registrazione per soggetto. L'export conserva i campioni e i tempi, non applica normalizzazione o aggregazione.

Per partire da variabili già presenti nel workspace:

```matlab
exportMetricsJSON(S)                      % tutti i soggetti forniti e salvataggio
exportMetricsJSON({S1, S2, S3})           % nessun cellarray aggregato preliminare necessario
exportMetricsJSON(S, "subject.json")     % senza finestre
exportMetricsJSON(cell_out, "group.json") % senza finestre
D = exportMetricsJSON(S, "", Interactive=false); % restituisce il dataset, non salva
exportMetricsJSON(cell_out, "group.json", Interactive=true); % tutti i soggetti forniti
```

Richiede MATLAB R2021a o successivo, senza toolbox aggiuntivi. Verificato con R2025b.

## Importazione XLSX legacy

**Scegli file** e il trascinamento accettano JSON e XLSX anche nella stessa importazione. Nei file XLSX legacy, ogni foglio dati si chiama `Metrica @ Epoca`. La prima riga contiene i nomi dei soggetti e una colonna `Time [s]`; il viewer usa i tempi originali e tratta le celle vuote come valori mancanti. Il file `EEG_TimeSeries_demo_sintetico_2_stimoli.xlsx` è un esempio di questo formato.

La lettura avviene nel browser, anche offline, con [SheetJS CE 0.20.3](https://docs.sheetjs.com/docs/getting-started/installation/standalone/) incluso in `js/vendor/`. La licenza Apache 2.0 è in [LICENSE.sheetjs.txt](js/vendor/LICENSE.sheetjs.txt).

## Formato JSON v1

```json
{
  "schema_version": 1,
  "time_unit": "s",
  "recordings": [
    {
      "id": "SBJ_01",
      "subject": "SBJ_01",
      "metadata": {"date": "06-NOV-2026"},
      "epochs": [
        {
          "id": "baseline",
          "metrics": {
            "AWI": {"time": [0, 0.5, 1], "values": [1, 2, 3]}
          }
        },
        {
          "id": "task1",
          "metrics": {
            "AWI": {"time": [0, 0.5, 1, 1.5], "values": [2, 4, null, 3]}
          }
        }
      ]
    }
  ]
}
```

- `recordings`, `epochs`, `time` e `values` sono sempre array, anche con un solo elemento.
- Quando importi più file, anche in momenti diversi, il viewer unisce i soggetti con lo stesso nome esatto (`subject`) e le epoche con lo stesso ID. Mantiene l’ID di registrazione del primo file per ciascun soggetto. Integra le metriche mancanti e ignora le copie identiche. Se la stessa serie contiene tempi o valori discordanti, l’intera importazione si ferma e il dataset già caricato resta disponibile.
- `time` contiene secondi dall'inizio dell'epoca, finiti, non negativi e strettamente crescenti. Non deve necessariamente contenere un campione a zero: il primo campione non viene spostato.
- `time` e `values` hanno la stessa lunghezza. Sono consentite serie vuote, metrica/epoca assente in un soggetto e durate/passaggi temporali differenti.
- `values` ammette numeri finiti e `null`. L'esportatore converte NaN/Inf in `null`, mantenendo i tempi e le posizioni; i tempi non finiti sono rifiutati.
- `metrics.<nome>{k}` e `metrics_time.<nome>{k}` della struct MATLAB sono associati a `epoch_id(k)`. Per ciascuna metrica devono esserci tante celle quante epoche.
- `Fs`, dati EEG grezzi, percorsi locali e canali non sono necessari per questo formato. Sono conservati come metadati solo `date` e `origin`, quando presenti.

Nessun limite fisso in MB per i JSON importati. Lettura e parsing avvengono in memoria nel browser: la dimensione gestibile dipende dalla memoria disponibile e dai dati. La griglia di allineamento resta limitata a 50.000 istanti e 2 milioni di celle soggetto × tempo; aumentare il passo per griglie più grandi.

## Replay ET e timeline AOI

Su desktop **Timeline AOI** si apre sotto il grafico nella colonna sinistra. La lista Soggetti conserva il proprio spazio a destra. Nel layout a colonna singola la timeline segue la lista Soggetti. Puoi aprire o richiudere la timeline dal titolo. La scala in secondi rimane visibile mentre scorri le righe dei soggetti.

Apri **Carica esempio → Stimolo sincronizzato** sullo stimolo arancia. I primi sei soggetti hanno campioni sintetici a 120 Hz e il video contiene due AOI dimostrative. La selezione dei soggetti controlla i punti colorati sul video e le righe della timeline. Il cerchio indica una fissazione, il rombo una saccade. Puoi scegliere uno dei due tipi oppure entrambi. Nel secondo caso una fissazione ha precedenza se entrambe le coppie sono valide allo stesso istante.

La timeline assegna ogni campione di fissazione all’AOI che lo contiene al suo timestamp, usando la forma e la stabilizzazione dell’editor. In caso di sovrapposizione prevale l’ultima AOI disegnata nell’elenco. Saccadi, fissazioni fuori AOI e dati mancanti hanno colori distinti. Un clic sulla riga mette in pausa e sposta il video a quel tempo. Da tastiera usa le frecce per passi di 0,1 s oppure Home e Fine. Chiudendo l’editor, la timeline riflette le correzioni.

Nel pannello **Eye tracking** scegli **Punti**, **Heatmap** oppure **Scanpath**. Overlay e timeline seguono la selezione dei soggetti, la ricerca, il filtro gruppo e i comandi **Isola traccia**, **Solo outlier** e **Ripristina vista**. In **Punti** e **Heatmap** puoi filtrare fissazioni e saccadi. Il viewer conserva il filtro quando passi a **Scanpath** e lo ripropone al ritorno.

**Heatmap** accumula i campioni nell’intervallo effettivo del fotogramma, pesandoli per la durata osservata al suo interno. La sfumatura gaussiana ha raggio regolabile in percentuale della larghezza del video. La mappa di ciascun soggetto è rapportata al suo tempo ET valido nel frame. Il viewer fa la media fra i soggetti con dati validi e mantiene la stessa scala colore durante il replay. Sotto i controlli compaiono il numero di soggetti con punti del tipo selezionato sul video e la percentuale di tempo ET valido sull’intera selezione.

**Scanpath** mostra insieme fissazioni e saccadi negli ultimi due secondi di ciascun percorso. Ogni fissazione è un cerchio centrato sulla posizione media osservata, pesata per il tempo. Dal primo campione la sua area cresce con la durata della fissazione. Alla fine conserva la dimensione raggiunta finché rimane nella scia. Durante la saccade, un segmento parte dal cerchio e segue lo spostamento corrente. All’inizio della fissazione successiva collega i due centri con una freccia nel verso del movimento. Ogni canale può includere un array opzionale `event_id` allineato a `time`. In sua assenza il viewer raggruppa i campioni consecutivi dello stesso tipo. I tratti si interrompono dove mancano dati. Nell’esempio sul video arancia, osserva **DEMO_01** fra **1,8 e 2,2 s** per seguire il passaggio fra le due zone.

Il JSON v1 accetta un blocco opzionale per epoca. Un file di soli dati ET può omettere `metrics` e si unisce agli altri file con lo stesso `subject` e ID epoca.

```json
{
  "id": "stim_arancia_",
  "eye_tracking": {
    "time": [0, 0.008, 0.016],
    "video_start_s": 0,
    "coordinates": {"reference": "video", "origin": "top_left", "unit": "normalized"},
    "fixations": {"x": [0.35, null, null], "y": [0.42, null, null]},
    "saccades": {"x": [null, 0.39, null], "y": [null, 0.45, null]}
  }
}
```

`time` è in secondi dall’inizio dell’epoca. `video_start_s` è il tempo epoca del primo fotogramma e vale zero se omesso. Ogni canale presente ha una coppia di array della stessa lunghezza di `time`. Una coordinata mancante rende la coppia inutilizzabile. Il replay usa il campione più recente. Per un intervallo superiore a tre passi mediani mantiene il punto solo per un passo mediano. Anche l’ultimo campione ha questa durata. Le coordinate normalizzate vanno da 0 a 1. Per i pixel specifica `"unit":"px"`, `width` e `height`. Per `"reference":"screen"` indica le dimensioni dello schermo in pixel e `video_rect` con `x`, `y`, `width` e `height` in pixel del contenuto video durante la presentazione.

## Normalizzazione e riepiloghi

Per la metrica selezionata, la normalizzazione viene precalcolata su tutte le epoche e tutti i soggetti e riutilizzata dalle due modalità. Cambiare epoca visualizzata, selezione dei soggetti, intervallo di analisi o griglia non ricalcola la normalizzazione. Cambiare dati, metrica, metodo, baseline, intervallo baseline o scala MAD invalida il risultato memorizzato.

Per ogni soggetto e metrica le statistiche sono stimate sui campioni originali della baseline selezionata, eventualmente limitata dall'intervallo baseline:

- z-score: `(x - mediaBaseline) / sdBaseline`, con deviazione standard campionaria, denominatore N−1.
- z-MAD: `(x - medianaBaseline) / MAD`, con MAD grezza oppure moltiplicata per 1,4826 (predefinita).
- Variazione percentuale: `100 * (x - mediaBaseline) / mediaBaseline`. Si conserva il segno della media baseline.

Campioni null esclusi dalle statistiche. Baseline mancante, vuota, con SD/MAD/media nulla o insufficienti campioni: serie non utilizzabile, con avviso; nessuna sostituzione silenziosa con zeri. Non vengono condivise baseline tra soggetti o metriche.

Il riepilogo temporale usa i campioni originali normalizzati nell'intervallo di analisi: media dei campioni, mediana, media pesata per durata, deviazione standard, minimo o massimo. La media pesata integra trapezi tra campioni validi, ritaglia i segmenti sui limiti dell'intervallo ed esclude lacune; riporta la durata valida nel CSV. Non richiede una griglia comune.

## Allineamento temporale

La griglia è ancorata allo zero dell'epoca. **Intervallo comune** usa la sovrapposizione delle coperture temporali; **intervallo completo** conserva le code, con null per i soggetti terminati e N effettivo a ogni istante.

Il passo automatico è il massimo dei passi mediani delle serie utilizzabili; il passo manuale è in secondi. Il metodo di interpolazione è lineare o più vicino. Non si estrapola. I null interrompono l'interpolazione; la soglia predefinita per le lacune è tre volte il passo mediano della singola serie, modificabile manualmente. La soglia lacune vale anche per le medie pesate.

Nel downsampling si usa un filtro boxcar temporale di larghezza pari al passo finale, integrato sui tempi nativi. Questo semplice filtro attenua le alte frequenze, ma non è un anti-aliasing ideale; le finestre ai bordi sono troncate. Se una finestra attraversa dati mancanti o lacune eccessive, il risultato è null. L'allineamento è in tempo reale, non in percentuale della durata.

## Outlier

I metodi puntuali sono recuperati da `TimeSeriesViewer/js/data.js` e conservati in `js/outliers.js`. Il confronto è sempre tra soggetti per la stessa metrica ed epoca, dopo normalizzazione. Le soglie usano tutti i soggetti caricati e utilizzabili, indipendentemente dalla selezione manuale, come nell'app originale.

**Time series**:

- IQR: limiti Q1−1,5×IQR / Q3+1,5×IQR a ciascun istante confrontabile.
- MAD: z robusto `0.6745 * abs(x - mediana) / MAD > 3.5`.
- Minimo 5 soggetti a ogni istante. Un soggetto è segnalato con almeno 3 istanti devianti e almeno il 10% degli istanti valutabili; N/D con meno di 3 istanti valutabili.
- Media temporale IQR: IQR tra medie pesate native, almeno 5 medie valide. Rispetto all'originale, le lacune ora sono escluse dall'integrale.
- Per passi differenti i confronti puntuali usano la griglia comune sull'unione delle coperture, limitata all'intervallo di analisi.

**Riepilogo temporale**:

- IQR o MAD sul valore individuale restituito dalla funzione di aggregazione selezionata, separatamente per ogni epoca.
- Almeno 5 riepiloghi validi. Non si applicano le soglie temporali del 10% e dei 3 istanti: ogni soggetto ha un valore per epoca.
- La tabella individuale e il CSV riportano un flag per soggetto × epoca. I badge laterali riassumono le epoche selezionate: Sì (N) se il soggetto è outlier in almeno un’epoca, No se non ci sono flag nelle epoche valutabili, N/D se nessuna epoca è valutabile. Il tooltip elenca epoche segnalate ed eventuali epoche non valutabili. Il selettore della singola epoca è visibile solo nelle time series.

MAD nulla: un valore diverso dalla mediana oltre la tolleranza numerica è segnalato; valori uguali non lo sono. I flag **non escludono automaticamente nessuno**. I controlli di selezione determinano chi contribuisce ai grafici e ai test. Nel pannello Campione, **◎** evidenzia una singola traccia e attenua le altre, come in TimeSeriesViewer. **Isola outlier (N)** evidenzia gli outlier tra i soggetti selezionati per la metrica/epoca corrente nelle time series; nel riepilogo considera l’unione degli outlier delle epoche selezionate. Durante l’isolamento la lista Soggetti mostra solo gli outlier evidenziati. Lo stesso pulsante diventa **Ripristina vista** e ripristina la lista completa. Questi comandi sono solo visivi: non modificano selezione, medie, CSV o risultati statistici. Quando non ci sono outlier selezionati il pulsante collettivo è disabilitato. Cambiare metrica, epoca o impostazioni di calcolo ripristina la vista; deselezionare un soggetto isolato annulla l’isolamento.

## Analisi statistiche

**Mostra dettagli** apre una tabella per tipo di test e le relative descrittive. I test t riportano la differenza media, l’errore standard, l’IC 95% puntuale di Student e Cohen d (d_z per i confronti appaiati). I test F riportano i gradi di libertà, i quadrati medi e η² parziale. Per i cluster sono riportati intervallo, direzione, soglia, massa e statistica al picco. Gli IC sono calcolati per ciascuna stima e i p-value dalla distribuzione di permutazione. I ricampionamenti riportati includono la configurazione osservata.

**Esporta analisi CSV** include tutte le righe, le descrittive associate ai test puntuali e le impostazioni dell’analisi. **Esporta dati del test**, nel pannello Dettagli, salva la matrice effettivamente passata a webR, con ordine di soggetti e campioni, gruppi e interruzioni. I due CSV consentono di ricostruire il campione e le impostazioni del calcolo.

Nelle **Serie temporali**, scegli **Max‑T per istante** o **Massa dei cluster** in **Opzioni → Correzione**. Max‑T valuta ogni istante. La modalità cluster valuta gli intervalli nel loro insieme. La soglia di formazione è α = 0,05, a due code per t e a coda superiore per F. Le lacune e i cambi di segno separano i cluster t. Il CSV dei cluster contiene inizio, fine, massa e p del cluster.

Tutte le analisi statistiche usano [webR](https://docs.r-wasm.org/webr/latest/serving.html) e [permuco](https://jaromilfrossard.github.io/permuco/reference/compute_maxT.html). Il primo avvio scarica il runtime e il pacchetto. Se il caricamento fallisce, il viewer mostra un messaggio e consente di riprovare. Il CSV riporta il seed e il numero effettivo di ricampionamenti di ciascun test, inclusa la configurazione osservata.

In **Opzioni → Campione statistico**, gli outlier sono evidenziati in giallo. Spunta un soggetto per escluderlo dai test. I soggetti deselezionati in **Soggetti** compaiono già spuntati. Per escludere in blocco gli outlier visibili, usa **Isola outlier** nella lista **Soggetti** e poi **Escludi dai test**. Le esclusioni valgono per tutte le analisi del dataset aperto e quelle esplicite compaiono nel CSV statistico. **Annulla esclusioni manuali** rimuove le esclusioni applicate ai soli test.

Il motore usa questi schemi di permutazione:

- Test a un campione: statistica t contro un valore nullo, con sign-flipping dei residui per soggetto; test a due code.
- Gruppi indipendenti: F omnibus, con permutazione delle etichette dei soggetti e dimensioni dei gruppi conservate. I gruppi si creano e si assegnano nella sezione **Opzioni → Campione statistico**. Servono almeno due soggetti per gruppo. Nel riepilogo, i post-hoc identificano le coppie tramite permutazioni globali delle etichette e correzione congiunta max-|T| su coppie × epoche.
- Stessa trasformazione del soggetto a tutti gli istanti/epoche in ogni permutazione, preservando la dipendenza entro soggetto.
- P-value puntuale e corretto max-|T| / max-F, con correzione Monte Carlo `(eccedenze + 1) / (permutazioni + 1)`.

Nel viewer temporale la famiglia comprende tutti gli istanti analizzati della metrica × epoca selezionata. Si mantengono solo istanti validi per tutti i soggetti con una serie utilizzabile; il numero di istanti omessi è riportato.

Nel riepilogo il disegno predefinito è **Epoche degli stessi soggetti · appaiato / misure ripetute**. Le checkbox determinano le epoche del confronto. Si usano solo soggetti con riepiloghi validi in tutte le epoche selezionate, mantenendo l’abbinamento per ID; i soggetti esclusi sono elencati. Omnibus, post-hoc e grafici statistici usano lo stesso insieme di soggetti completi.

- **Due epoche:** statistica t sulle differenze individuali A − B, test a due code mediante cambi di segno per soggetto. Un solo confronto, quindi p grezzo e p finale coincidono.
- **Tre o più epoche:** statistica F a un fattore entro soggetto, con rimozione dell’effetto del soggetto. La distribuzione nulla è ottenuta permutando le etichette delle epoche separatamente entro ciascun soggetto. Il p omnibus è un singolo test e non richiede correzione multipla.
- **Post-hoc:** tutte le K(K−1)/2 coppie delle epoche selezionate, statistiche t appaiate a due code. Ogni permutazione applica lo stesso segno a tutte le differenze di un soggetto, preservando la dipendenza tra contrasti. Il massimo |T| su tutte le coppie genera i p-value corretti per la famiglia. I post-hoc sono riportati anche se l’omnibus non è significativo; la correzione max-|T| riguarda la famiglia dei post-hoc, non unisce l’omnibus alla famiglia.
- **Output:** statistiche, differenza media A − B, N, p grezzi e finali, correzione applicata. Il CSV aggiunge epoche A/B, gradi di libertà descrittivi, soggetti inclusi/esclusi, normalizzazione, aggregazione, seed e numero di permutazioni. L’ordine A/B segue quello delle epoche nell’app ed è esplicito in tabella/CSV.

Il numero scelto indica le permutazioni richieste per ciascuna fase. Con almeno tre epoche, l’omnibus a misure ripetute usa B permutazioni entro soggetto e la configurazione osservata. Per altri test, permuco può enumerare tutte le configurazioni quando sono meno di B + 1. Nei confronti tra gruppi, omnibus e post-hoc condividono le permutazioni delle etichette. Puoi annullare il calcolo mentre webR è in esecuzione.

I disegni preesistenti contro valore nullo e tra gruppi indipendenti rimangono disponibili: in questi casi si testa separatamente ogni epoca, correggendo su tutte le epoche selezionate, e non si confrontano le epoche tra loro.

La famiglia non comprende metriche diverse o esecuzioni separate. Non si assume normalità per i p-value, ma sono necessari soggetti indipendenti e trasformazioni valide sotto il nullo. Il cambio di segno appaiato richiede simmetria delle differenze; per max-|T| serve simmetria congiunta del vettore dei contrasti nulli rispetto al cambio di segno per soggetto. L’omnibus richiede scambiabilità delle epoche entro soggetto sotto il nullo: non è automaticamente valido per strutture arbitrarie di dipendenza o varianze diverse tra epoche. Nei test preesistenti lo scambio dei gruppi richiede scambiabilità tra gruppi. Selezione manuale e flag non correggono questi presupposti. Gli IC 95% delle barre restano descrittivi basati su t di Student e non sono IC simultanei o IC delle differenze appaiate.

Riferimento per gli schemi di permutazione appaiati: [documentazione SciPy, permutation_test](https://docs.scipy.org/doc/scipy/reference/generated/scipy.stats.permutation_test.html).

Novità: seed riproducibile, annullamento e invalidazione dei risultati quando cambiano dati/impostazioni; limite del carico di calcolo con messaggio esplicito. I grafici statistici mostrano medie per gruppo e IC 95% t (stessa tabella critica dell'originale), oltre ai p-value corretti. Il CSV riporta selezioni, normalizzazione, gruppi, seed e parametri del test. I grafici descrittivi mostrano la media tra soggetti con IC 95% t di Student, come banda nelle serie temporali e come barre nel riepilogo. Clic su un punto oppure il pulsante di isolamento evidenzia il soggetto in tutte le epoche. Le analisi statistiche mantengono barre con IC 95% t di Student. Gli IC non sono corretti per confronti multipli e non vengono mostrati con meno di due soggetti. I valori individuali restano visualizzabili tramite isolamento; tabella e CSV includono i limiti degli IC del riepilogo.

## Sviluppo e verifica

```text
npm test
```

In ambienti che impediscono la creazione di processi Node:

```text
node --test --test-isolation=none tests/core.test.js tests/analysis.test.js
```

Test MATLAB:

```matlab
results = runtests("tests/ExportMetricsJSONTest.m");
assertSuccess(results)
```

I dati reali di ricerca non sono inclusi nella repository. `private-data/` e i MAT sono esclusi da Git.

L’esportatore parte dalla versione fornita dall’utente: usa `jsonencode` e mostra barre di avanzamento per lettura MAT, conversione e scrittura. Le barre si chiudono anche in caso di errore o annullamento; `Progress=false` le disabilita. Le misure della precedente implementazione non si applicano a questa versione.

## Avanzamento delle operazioni

Un popup modale indica le fasi di lettura e verifica dei file JSON e XLSX, preparazione dei grafici, ricerca outlier ed esportazione CSV. Le elaborazioni di dataset grandi (almeno 20.000 campioni della metrica o 100 registrazioni) mostrano anche le fasi di normalizzazione e allineamento. Il browser riceve tempo per disegnare il popup prima dei calcoli. I passaggi sincroni più costosi possono comunque occupare il thread principale; non viene mostrata una percentuale inventata.

Nei test statistici l’avanzamento mostra il numero effettivo di permutazioni completate. Il pulsante Annulla analisi (o Escape) interrompe il test al successivo blocco di permutazioni. Il popup si chiude anche in caso di errore e riporta il focus al controllo precedente.

L’esportatore include tutti i soggetti dei file selezionati, senza una seconda lista di selezione. Una metrica rappresentata da un singolo NaN (epoca troppo corta) viene esportata come serie vuota; se nell’epoca restano solo metriche non disponibili, l’epoca viene omessa per quel soggetto. I soggetti senza epoche restanti vengono omessi; se non rimane alcun soggetto, l’esportazione termina con un messaggio senza scrivere il file. Il numero di epoche omesse viene riportato nella Command Window.

Trascina le maniglie dei panner per fare zoom o la finestra centrale per spostare la vista. Il panner orizzontale mostra le curve nel tempo e parte dal primo campione. Durante la riproduzione segue il cursore mantenendo l’ampiezza della finestra. Il panner verticale mostra l’istogramma dei valori. Le caselle accanto alle icone riflettono i limiti visibili mentre trascini le maniglie. Puoi anche digitare valori, inclusi quelli oltre i dati, e confermare con Invio. Il pulsante di scala automatica adatta Y, la lente attiva lo zoom a selezione e la freccia ripristina entrambi gli assi.

Il clic fuori dai controlli di isolamento e dai punti interattivi, oppure Escape, ripristina la vista dei soggetti. Nei grafici statistici del riepilogo le parentesi collegano tutte le coppie testate. Le etichette seguono le soglie del p finale impostate in **Opzioni**. I valori iniziali sono * ≤ 0,05, ** ≤ 0,01, *** ≤ 0,001 e n.s. > 0,05. Le parentesi sono continue anche per i confronti n.s. Per i post-hoc si usano i p corretti max-|T|; il p omnibus non determina le parentesi. Le annotazioni restano sopra il grafico anche con scala Y personalizzata.

Annotazioni statistiche del riepilogo: nel disegno entro soggetto le parentesi collegano epoche; per gruppi indipendenti collegano le barre dei gruppi nella stessa epoca; contro valore nullo compare un asterisco sulla singola barra. I post-hoc indipendenti usano statistiche t pooled a due code. A ogni permutazione le etichette di tutti i gruppi vengono riassegnate ai soggetti, conservando le numerosità; la stessa assegnazione vale in tutte le epoche. Il massimo |T| su tutte le coppie × tutte le epoche produce una sola distribuzione nulla e i p corretti, senza fattori Bonferroni. Anche i p grezzi provengono da questa permutazione globale. La famiglia dei post-hoc è separata dagli omnibus. Servono scambiabilità tra tutti i gruppi sotto il nullo globale e, per controllo forte sotto nulli parziali, la condizione di subset pivotality; distribuzioni o varianze diverse non sono automaticamente ammesse. B permutazioni congiunte per la fase post-hoc, non B per coppia. CSV: gruppi, epoche, differenza A-B, numerosità, p grezzo/finale e correzione.


## Video sincronizzato

Nella modalità **Time series**, apri **Associa video alle epoche** e scegli un video locale per ogni stimolo. Il lettore mostra automaticamente il video dell’epoca selezionata; puoi sostituire o rimuovere ogni associazione.

Lo zero del video coincide con lo zero dell’epoca. Nei grafici temporali, trascina il riquadro con i secondi o la fascia sull’asse dei tempi per spostarti nel video. Con la fascia a fuoco, le frecce destra e sinistra spostano il tempo di un secondo. La ricerca viene limitata alla durata del video. Fuori dall’intervallo visibile il cursore è nascosto.

Il cambio di epoca riparte da zero; il riepilogo temporale mette in pausa e nasconde il video. Cambiare metrica o filtri mantiene il tempo. I video restano locali, non vengono esportati nel JSON/CSV e devono essere riassociati al ricaricamento della pagina. Usa un formato e codec supportato dal browser (ad esempio MP4 o WebM).


### Momenti significativi e video

Il filtro dei risultati significativi e le anteprime video usano la soglia di * (0,05 inizialmente). In **Opzioni** puoi modificare le soglie e applicarle ai risultati già calcolati. Per i cluster la soglia di formazione resta α = 0,05. Il CSV mantiene tutti i risultati, i p-value corretti e le soglie impostate.

Dopo un’analisi Time series, **Momenti significativi nel video** raggruppa solo campioni significativi adiacenti sulla griglia originale; campioni non significativi o mancanti separano gli intervalli. Non è un test cluster-based e non implica significatività tra i campioni. Per ogni intervallo puoi andare al video, scaricare il **frame PNG al p minimo** o una **clip dal primo all’ultimo campione significativo**. Gli istanti isolati offrono il frame, senza inventare una durata significativa. Il riepilogo per epoca non produce intervalli temporali.

Associa prima il video dell’epoca, oppure aggiungilo dopo l’analisi. L’estrazione usa un lettore separato e non sposta quello principale. Le clip sono ricodificate localmente, con audio originale, a circa 30 fps in WebM o MP4 secondo il browser; la registrazione richiede la durata della clip e la scheda deve restare visibile. È possibile annullarla. Un intervallo non coperto dalla durata del video viene segnalato e non esportato. I file portano metrica, epoca e tempi nel nome. Nessun video viene caricato su un server.

Ogni intervallo dispone di un mini player con audio originale, play/pausa, ricerca limitata al segmento e volume. Parte un solo mini player alla volta. Gli istanti isolati mostrano un fotogramma con riproduzione disabilitata.


### Esempio con video già associati

**Prova file di esempio** carica i dati di `metrics_demo_2_stimoli.json` (35 soggetti sintetici, 10 metriche, incluse AWI_60Hz e WL_60Hz) e collega automaticamente i video di arancia, Coca-Cola e della baseline nera di 10 secondi. Parte dalla metrica AWI e dall’epoca arancia, senza normalizzazione. Funziona anche da `file://`: `js/demo-data.js` contiene una copia del JSON, verificata dai test. Per rigenerarla dopo una modifica del JSON, aggiornare il bundle prima di pubblicare. I tre MP4 devono restare nella cartella accanto a `index.html`. Per esportare i fotogrammi anche aprendo direttamente il file HTML, `js/demo-videos.js` fornisce copie inline degli stessi MP4, caricate solo al primo export locale. Dopo modifiche ai video, rigenerare questa risorsa con `npm run build:demo-videos`; i test verificano che i byte coincidano con gli MP4. Vedi [DEMO_VIDEO.md](DEMO_VIDEO.md) per provare le analisi e i mini player.


### Estrazione descrittiva di istanti e clip

In **Time series → Visualizzazione → Estrai istanti e clip dal segnale** scegli la media dei soggetti selezionati oppure un singolo soggetto. Sono disponibili massimo/minimo globale e picchi/valli locali, ordinati per valore con distanza minima regolabile. Un plateau è un solo estremo; i bordi e le lacune non vengono trattati come picchi locali. Il calcolo usa la griglia temporale, la normalizzazione e l'intervallo correnti. Non è un test di significatività.

Imposta quanti picchi estrarre e i secondi prima/dopo l'istante. Le clip sono limitate ai tratti di dati continui. Ogni risultato offre mini player con audio, salto al video, frame PNG all'istante scelto e clip esportabile. Se il video non copre la finestra richiesta, l'esportazione lo segnala. Cambiando dati o criteri, i risultati precedenti vengono invalidati. L'estrazione è locale e richiede un video associato all'epoca.

Gli istanti estratti sono indicati da cerchi cliccabili sulla serie temporale. Clic oppure Invio/Spazio selezionano il risultato e posizionano il mini player sul relativo istante, anche in presenza di clip sovrapposte. Cambiando criteri o dati, i cerchi precedenti vengono rimossi.

I cerchi aprono anteprime numerate sotto il grafico. Il numero 1 indica il massimo più alto o il minimo più basso, secondo il criterio scelto. Le anteprime restano nell’ordine dei numeri e il grafico recupera tutto lo spazio quando le chiudi. Il numero collega il cerchio all’anteprima. Clic sul video o Invio/Spazio avvia o mette in pausa la riproduzione. **⋯** mostra i comandi di ricerca ed esportazione. **×** chiude l’anteprima. Un solo player alla volta riproduce audio.

I comandi **Soggetti** e **Media ± IC 95%** cambiano solo la visualizzazione e conservano le anteprime. Cambiando dati, epoca, metrica, normalizzazione o criteri, i risultati vengono invalidati.

La barra sopra il grafico trova massimi o minimi della media: con numero 1 seleziona l’estremo globale, con più risultati cerca gli estremi locali. Ogni clip di un picco copre una sola cella temporale centrata sul campione, con durata pari al passo del segnale visualizzato; i cluster coprono soltanto la propria fascia temporale. Riproduzione, scorrimento ed export rispettano questi limiti e la durata del media. Nelle analisi statistiche le fasce verdi aprono anteprime numerate sotto il grafico. Il p finale determina quali intervalli mostrare. La numerazione parte dall’intervallo con la differenza massima più grande: distanza dal valore nullo per un campione, oppure distanza fra le medie dei gruppi. **Opzioni** contiene i fattori del modello, le permutazioni, il seed e l’assegnazione ai gruppi. Il riepilogo riporta le scelte attive e le assegnazioni ai gruppi vengono conservate nella sessione del browser.


### Disegno misto a permutazioni

Nel **Riepilogo temporale → Analisi statistiche → Opzioni**, seleziona **Disegno misto · epoche × gruppi**. Scegli le epoche ripetute negli stessi soggetti e assegna i gruppi nel Campione statistico. Puoi proporre due gruppi scegliendo due stimoli esclusivi. Conferma le assegnazioni con **OK**.

L’omnibus usa in webR la formula permuco `value ~ group * epoch + Error(subject/epoch)`, con metodo `Rd_kheradPajouh_renaud`. Riporta gruppo, epoca e interazione, con correzione Holm sui tre effetti. I confronti semplici comprendono tutte le coppie di epoche entro ciascun gruppo e tutti i confronti tra gruppi per epoca. I p-value derivano da cambi di segno per i confronti appaiati e permutazioni delle etichette entro la coppia di gruppi per quelli indipendenti. Holm corregge congiuntamente questa famiglia di confronti semplici.

Ogni soggetto deve avere dati in tutte le epoche ripetute. Servono almeno due soggetti per gruppo. Per gruppi sbilanciati il report segnala l’approssimazione del test omnibus permuco. Il CSV dei risultati contiene formula, metodo, correzioni, conteggi effettivi e soggetti inclusi/esclusi. Il CSV dei dati conserva la matrice appaiata e l’assegnazione dei gruppi.

### Lista soggetti e anteprime

La lista **Soggetti** include chi ha valori utilizzabili per la metrica, l’intervallo e almeno uno degli stimoli visualizzati. Nel riepilogo ogni soggetto ha una riga con gli stimoli disponibili. Il giallo indica gli stimoli per cui è outlier. I filtri di stimolo e gruppo restringono la lista e si combinano con ricerca e isolamento outlier. Le checkbox dei soggetti controllano il campione. All’apertura viene selezionato un solo stimolo del riepilogo.

Il clic su un punto del visualizzatore o sul badge di uno stimolo apre lo stesso menu vicino all'elemento selezionato. La lista mostra soltanto quel partecipante, con la riga evidenziata da uno sfondo tenue. La chiusura del popup (X, Escape, clic esterno o scelta di un flag) annulla l'evidenziazione e ripristina l'elenco completo senza cambiare le checkbox del campione né i flag già applicati. Anche **Ripristina vista** ripristina l'elenco completo. **Outlier** e **Non outlier** impostano un flag manuale per soggetto × stimolo × metrica, con aggiornamento dei punti, dei badge e del filtro **Solo outlier**. **Ripristina criterio automatico** rimuove la scelta manuale. I flag restano attivi durante i cambi di vista, normalizzazione e aggregazione nel dataset aperto. Svuotare il dataset o ricaricare l'esempio li azzera. I dati originali restano conservati. Le celle outlier, automatiche o manuali, sono escluse da plot, medie/IC, CSV e input dei test per la specifica combinazione soggetto × stimolo × metrica. Le altre celle dello stesso soggetto restano incluse. «Non outlier» reinserisce la cella; «Ripristina criterio automatico» riapplica il criterio corrente. La lista conserva anche le celle escluse per permetterne il ripristino. Le esclusioni manuali del Campione statistico restano un comando separato per escludere l’intero soggetto dai test. I confronti appaiati/misti continuano a richiedere casi completi per il test.

Il CSV del riepilogo distingue origine manuale/automatica e stato automatico del flag. I CSV delle serie e dei risultati statistici includono anche le annotazioni manuali in `manual_outlier_flags`, con soggetto, stimolo, metrica e scelta.

I menu a selezione multipla restano aperti durante la selezione e applicano insieme le scelte alla chiusura. Il pulsante **OK** chiude il menu e conferma le scelte. I menu a selezione singola si chiudono e applicano la scelta al clic. Tutti i menu mostrano una spunta sulle voci selezionate. Nei PIP, tempo e stime condividono la riga del numero nel formato compatto `13 s · 3,34 (1,05; 3,45)`. Il tooltip conserva i dettagli statistici. Numeri e colori distinti collegano punti e anteprime in entrambe le viste. **⋯** apre un popup con il video, i comandi di riproduzione e l'esportazione. **Annulla** ripristina il volume precedente, mentre i comandi di riproduzione e di esportazione sono azioni immediate.

webR e permuco vengono precaricati in background all’apertura della pagina. Le analisi riutilizzano la sessione pronta. Durante l’inizializzazione compaiono fase e tempo trascorso. Il calcolo emette conteggi reali delle permutazioni per ciascuna fase.


### Esportazione della vista

L'icona a sinistra dei comandi del grafico apre un menu con CSV dei dati, PNG ad alta risoluzione, SVG vettoriale e PowerPoint modificabile. Le esportazioni conservano vista corrente, testi, colori e annotazioni ed escludono panner e comandi interattivi.

PNG e SVG includono i PiP aperti il cui punto numerato è visibile. I fotogrammi rappresentano l'istante indicato nella didascalia. I PiP compaiono sotto al grafico in ordine temporale, mantenendo numero e colore della graduatoria. Posizioni, righe e segmenti vengono ricalcolati sulla larghezza della vista al momento dell'export. Senza PiP aperti viene esportato il solo grafico. I segmenti compaiono soltanto nei file esportati, mai nella pagina.

Nel PPTX, ogni PiP è un gruppo di immagine, numero, didascalia modificabile e riquadro. I connettori nativi sono agganciati al punto numerato e al riquadro interno del PiP. Seguono spostamento e ridimensionamento dei gruppi. Grafico vettoriale e punti sono raggruppati insieme, così anche il ridimensionamento del grafico mantiene gli agganci. Molti PiP vengono distribuiti su più slide per mantenerli leggibili.

PptxGenJS 4.0.1 e JSZip 3.10.1 sono inclusi localmente con le rispettive licenze MIT in `js/vendor`. Vengono caricati solo per il PowerPoint; esportazione e preparazione dei fotogrammi avvengono nel browser.

### Posizione degli stimoli nel riepilogo

L'icona **Scala automatica X**, accanto a quella Y, ripristina la distanza automatica e le posizioni degli stimoli, adattate allo spazio disponibile. Trascina una barra, i suoi punti o l'etichetta per spostare orizzontalmente quello stimolo. Barra, punti, IC e parentesi dei confronti seguono la stessa posizione nel visualizzatore e nelle analisi statistiche. Le frecce sull'etichetta spostano lo stimolo; Home ne ripristina la posizione. Lo spostamento verticale avviene dal panner laterale. Il pan dell'intero grafico è attivo solo dopo lo zoom. Nelle serie temporali resta entro la durata dei dati. Il layout non modifica dati, campione o risultati dei test.

### Confronto diretto fra stimoli di soggetti diversi

Per confrontare stimoli esclusivi, selezionali nel **Riepilogo temporale** e scegli **Opzioni → Fattore tra soggetti → Stimolo presentato**. Ogni soggetto contribuisce con il valore aggregato del solo stimolo visto. Lo stimolo determina il gruppo, con almeno due soggetti per stimolo. Un soggetto con dati in più stimoli selezionati richiede un disegno con misure ripetute.

Due stimoli producono un confronto t indipendente a due code con p da permutazioni. Con più stimoli sono disponibili l’omnibus F e tutti i post-hoc con correzione max-|T|. Le medie e gli IC sono disegnati per stimolo. Il CSV dei dati del test conserva lo stimolo effettivo di ciascun soggetto.

Nella lista Soggetti, i badge dello stimolo sono cliccabili. Il loro nome completo resta nel tooltip. Il clic su un punto o su un badge evidenzia la coppia soggetto–stimolo e porta la riga corrispondente in vista.

### Stimoli video e immagini

«Aggiungi file» accetta insieme JSON/XLSX, video e immagini. La sidebar riunisce «File e progetto», le due modalità di analisi e «Opzioni». «Altri comandi…» contiene esempio, associazioni e svuotamento. Trascina il bordo destro della sidebar per regolarne la larghezza. Puoi usare anche le frecce della tastiera sul divisore o il doppio clic per ripristinare la larghezza iniziale. Su desktop la doppia freccia accanto al titolo riduce la sidebar alle icone. Si apre un ramo alla volta. Lo sfondo viola pieno indica la modalità di analisi attiva anche quando apri i file. Il rientro e la linea verticale collegano le sottovoci al ramo aperto. Sul telefono la sidebar si apre dal pulsante di navigazione. Nella finestra «Associa stimoli alle epoche» il nome del file propone l’associazione; le modifiche diventano effettive con OK. Puoi aggiungere altri stimoli durante la sessione. Le immagini usano un cursore temporale e restano visibili per la durata dell’epoca (ultimo istante presente nei dati), oppure per una durata esplicita in secondi. Anche le anteprime e gli export supportano le immagini; le clip statiche sono prive di audio. Aprendo un progetto salvato ritrovi anche la libreria dei media e le associazioni alle epoche.

Su desktop il layout usa la larghezza della finestra e adatta l’altezza iniziale allo spazio disponibile. Trascina il divisore sopra «Come vengono elaborati i dati» per allungare/accorciare insieme i pannelli; doppio clic ripristina l’altezza automatica. Con il divisore a fuoco, usa le frecce, Home o End. Su schermi piccoli i pannelli si dispongono in verticale.

Le opzioni statistiche seguono un’unica struttura entro/tra soggetti: le epoche selezionate definiscono le misure, mentre il fattore tra soggetti può essere assente, assegnato nel campione o determinato dallo stimolo presentato a soggetti distinti. Il motore ricava il confronto dalla struttura. Per le serie temporali il metodo predefinito è la massa dei cluster, con Max-T disponibile come alternativa. «P-value e soglie» è l’ultima sezione espandibile e applica le modifiche soltanto con OK.

### Gruppi nel Visualizzatore e CSV della vista

La voce «Opzioni → Fattori e gruppi…» permette di creare e rinominare gruppi, cercare soggetti e assegnarli singolarmente o in blocco. Le assegnazioni e i nomi sono condivisi con le analisi statistiche e diventano effettivi su OK. «Per gruppo» mostra medie e IC 95% separati nelle serie temporali e nei riepiloghi; la preferenza è salvata anche nei progetti.

Il CSV completo include tutti i dati della configurazione corrente, anche fuori dallo zoom: tempi/stimoli, valori individuali, appartenenza ai gruppi, medie, IC 95% e informazioni di elaborazione. Rispetta soggetti, epoche, metrica, normalizzazione, aggregazione e intervalli impostati nei parametri. Lo zoom del grafico non limita le righe esportate. Gli IC non stimabili rimangono vuoti. I CSV delle analisi statistiche conservano i dettagli dei test.

La ricerca degli estremi viene svolta separatamente per ogni gruppo: i PiP sono organizzati in righe con una testatina sopra le anteprime: forma del gruppo, nome e numerosità. Il numero riparte da 1 per gruppo e la forma distingue il gruppo (cerchio, quadrato, triangolo, rombo, esagono). I numeri e le forme sono mantenuti anche negli export.

Nel Visualizzatore, il menu Esporta offre anche «CSV · solo media e IC 95%»: nelle serie temporali una riga per istante con tempo in secondi; nel riepilogo temporale una riga per stimolo. Ogni riga contiene la media e i limiti inferiore/superiore dell’IC 95%. Con «Per gruppo» attivo vengono esportate le colonne separate per ciascun gruppo; altrimenti viene riportata la media complessiva. Include l’intervallo temporale configurato per intero, indipendentemente dallo zoom. Il CSV completo rimane disponibile.

Il rilevamento automatico degli outlier è calcolato sul pool originale, prima delle esclusioni, per evitare variazioni ricorsive delle soglie. Il CSV completo e i risultati statistici riportano le celle escluse in «excluded_cells»; i CSV di sole medie/IC contengono soltanto statistiche ricalcolate sulle celle incluse.

## Editor AOI

**Stabilizzazione** regola per ciascuna AOI quanto attenuare il tremolio delle stime automatiche di posizione e dimensione. **Nessuna** mostra il tracking originale ed è il valore iniziale. **Leggera** e **Forte** tengono conto delle stime immediatamente precedente e successiva. Le correzioni manuali restano ancorate al loro fotogramma e ogni tratto visibile viene filtrato separatamente. La regolazione si applica subito anche ai progetti esistenti, conserva le stime originali e si salva nel progetto. Rivedi i cambi bruschi di direzione con il replay: una stabilizzazione più forte può arrotondarli. I nuovi frame catturati e i frame degli eventi usano il contorno corrente. Per aggiornare un frame rappresentativo già catturato, selezionalo di nuovo nell’editor e premi **Usa frame nel riepilogo**.

Seleziona un’AOI sul video o nel menu **Area selezionata**. La matita accanto al menu, oppure **F2**, permette di rinominarla. **Invio** o un clic fuori dal campo salva il nome, **Esc** annulla. Il cestino elimina l’intera AOI, compresi traiettoria, fotogrammi chiave e anteprima. **Annulla eliminazione** ripristina l’ultima area rimossa dal video e può essere ripetuto per recuperare più aree, anche riaprendo l’editor nella stessa sessione. **Salva progetto** conserva il risultato delle modifiche.

La barra sopra il video raccoglie gli strumenti di disegno. Passa il puntatore su un’icona per leggerne il nome. Con la freccia di selezione e il video in pausa, trascina l’interno di un’AOI per spostarla o una delle quattro maniglie per ridimensionarla. Il rilascio salva la modifica come fotogramma chiave all’istante corrente. Fai doppio clic su un poligono o sul contorno a mano libera per modificarne i vertici. Trascina l’intestazione per spostare la finestra e la maniglia in basso a destra per ridimensionarla. Il pulsante accanto alla chiusura alterna la vista estesa e le dimensioni precedenti.

**AOI ellittica** si disegna trascinando tra due angoli del riquadro che contiene l’ellisse. Per modificarla in un altro fotogramma usa **Correggi qui** e trascina di nuovo. Il tracking confronta i dettagli interni all’ellisse. Con **AOI a mano libera** tieni premuto, segui il bordo dell’oggetto e rilascia. Il viewer chiude il tratto e lo converte in un contorno con vertici modificabili. Entrambe le forme sono incluse nel progetto e nei fotogrammi del riepilogo.

La barra sotto il video riunisce Play/Pausa, passo di un fotogramma indietro e avanti, posizione, volume e schermo intero. I pulsanti per fotogramma sono ai lati di Play/Pausa anche nel replay AOI. Il passo mette il video in pausa e usa i tempi di presentazione dei fotogrammi, anche quando la frequenza varia. Al primo passo il browser indicizza la traccia video del file. La lettura avviene localmente con [Mediabunny 1.66.4](https://www.npmjs.com/package/mediabunny/v/1.66.4), incluso nella cartella `js/vendor` con licenza MPL-2.0. Se l’indice non è disponibile il player segnala il problema.

Nella barra della serie temporale, subito a sinistra della lente di zoom, i tre pulsanti permettono di tornare al campione precedente, riprodurre o mettere in pausa e passare al campione successivo. Il passo segue la griglia temporale della metrica visualizzata e mette in pausa la riproduzione. I comandi funzionano anche senza uno stimolo associato.

Nel popup, **Zoom** ingrandisce il video dal 100% al 400%. Attiva **Sposta vista** e trascina per raggiungere il dettaglio desiderato. Disattiva il pulsante per riprendere la modifica. **Ripristina zoom** mostra di nuovo l’intero fotogramma.

Durante **Correggi qui**, clicca un lato del poligono per inserire un vertice, anche sul lato di chiusura. Puoi trascinarlo subito. Per eliminarlo selezionalo e premi **Rimuovi vertice selezionato** o il tasto Canc. Il poligono deve mantenere almeno tre vertici. **Salva fotogramma chiave** applica queste modifiche al fotogramma corrente. Il viewer interpola il contorno anche tra chiavi con numeri diversi di vertici.

In **Serie temporali → Stimolo sincronizzato → Editor AOI**, il video si apre in un popup con replay ingrandito. Con **Nuova AOI rettangolare** trascina un rettangolo sul fotogramma. Con **Nuova AOI poligonale** clicca in ordine lungo il contorno, anche concavo, poi clicca il primo vertice o premi **Chiudi poligono**. Servono almeno tre vertici e i lati devono formare un contorno semplice. Durante il disegno puoi rimuovere l’ultimo vertice.

**Segui oggetto** stima posizione e scala confrontando i dettagli interni all’AOI. In **Frequenza tracking** puoi lasciare **12 volte al secondo** (valore iniziale) o scegliere **Ogni fotogramma** per seguire un movimento rapido. La seconda modalità usa i tempi dei singoli fotogrammi del video, anche quando gli intervalli variano. Nei video con più di 12 fotogrammi al secondo richiede più tempo. La scelta si salva per ciascuna AOI e si applica quando avvii **Segui oggetto** dal fotogramma desiderato.

Per adattare un poligono a una rotazione o a un cambio di forma, porta il replay all’istante desiderato, scegli **Correggi qui**, trascina i singoli vertici e premi **Salva fotogramma chiave**. I vertici corrispondenti vengono interpolati tra posizioni annotate. **Annulla modifica** scarta la bozza. Tutta l’elaborazione avviene nel browser.

Puoi fermare il tracking, scorrere il replay o digitare il tempo preciso. Con **Correggi qui** ridisegni il rettangolo e inserisci un fotogramma chiave. La correzione sostituisce le stime successive fino alla prossima chiave manuale. **Segui oggetto** ricalcola quel tratto. Tra le posizioni annotate il rettangolo viene interpolato. Quando il tracker perde l’oggetto, si ferma. Riprendendo con **Correggi qui** dopo l’interruzione crei un nuovo intervallo visibile. Per una zona fissa puoi disegnare lo stesso rettangolo all’inizio e alla fine dell’intervallo. Il selettore **Fotogrammi chiave** torna a una correzione. Chiudendo l’editor, il player principale mostra le AOI al tempo del replay.

**Usa frame nel riepilogo** conserva un’immagine del fotogramma con il contorno dell’AOI selezionata. Nel **Riepilogo temporale**, sotto il grafico, **Fotogrammi AOI** permette di ingrandire la miniatura e salvarla come PNG. Per le aggregazioni minimo e massimo il selettore offre anche il fotogramma dell’estremo per ciascun soggetto, calcolato nella finestra di analisi sulla metrica visualizzata. A parità di valore usa la prima occorrenza. Per questi frame il contorno proviene dalla traiettoria all’istante dell’evento. Un evento fuori dal tratto annotato è segnalato. Un frame rappresentativo conserva invece il contorno al momento della cattura e può essere sostituito dall’editor. **Salva progetto** conserva le AOI e i frame rappresentativi dei video associati nel file .mvproj.
