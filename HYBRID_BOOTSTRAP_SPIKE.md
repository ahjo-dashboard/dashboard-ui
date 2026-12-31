# Hybrid Bootstrap Spike: AngularJS 1.5.11 ja Angular 22

**Status:** Approved (functional POC)  
**Last updated:** 2026-12-14  
**Implementation status:** Verified in development; production integration not verified  
**Testauspäivä:** 14.12.2026  
**AngularJS:** 1.5.11  
**Angular:** 22.3.3  
**Kohde:** Legacy-dashboardin asteittainen modernisointi

> **Rajaus:** PASS koskee hybridikäynnistyksen ja yhden Angular-komponentin manuaalisesti testattua toimintaa kehitysympäristössä. Se ei tarkoita koko sovelluksen regressiotestauksen tai tuotantobuildin hyväksyntää.

## 1. Tarkoitus

Selvittää, voidaanko nykyinen AngularJS 1.5.11 -dashboard käynnistää yhdessä Angular 22:n kanssa `@angular/upgrade/static`-paketin avulla siten, että nykyiset sivut toimivat ja uusia toimintoja voidaan kehittää Angularilla. Tämä on tekninen kokeilu (spike), ei tuotantovalmiuden hyväksyntä.

## 2. Lähtötilanne

- Selaimessa käytössä oleva AngularJS-versio on **1.5.11**, joka latautuu Bower-riippuvuudesta. npm-puolella näkyvä AngularJS 1.7.9 ei ole todettu selaimen käyttämäksi versioksi.
- Vanha käyttöliittymä rakennetaan Gruntilla; riippuvuuksia hallitaan myös Bowerilla.
- Uusi erillinen Angular-workspace käyttää Angular 22:ta ja Angular CLI:tä.
- Kehitysympäristö: Windows, VS Code, Visual Studio 2022, Git Bash ja PowerShell.
- Modernisointitapa: hybridisovellus ja vaiheittainen siirtyminen AngularJS:stä Angulariin.

## 3. POC:n tavoitteet

1. Ladata Angularin generoimat JavaScript-tiedostot vanhan dashboardin sivulle.
2. Käynnistää AngularJS ja Angular hallitussa järjestyksessä `UpgradeModule`-integraation kautta.
3. Näyttää Angular-komponentti AngularJS:n hallitsemassa näkymässä (esimerkiksi `hybrid-poc`).
4. Todentaa komponentin toiminta: laskurin arvo näkyy ja Increment-painike päivittää sitä.
5. Varmistaa, että vähintään yksi olemassa oleva AngularJS-näkymä toimii edelleen.
6. Kuvata kehitysbuildin, testauksen ja jatkoselvitystä vaativat tuotantobuildin kysymykset.

## 4. Toteutuksen tunnetut osat

### 4.1 Build- ja käynnistysmalli

Kehityksessä on käytetty kahta samanaikaista prosessia:

```bash
# Terminaali 1: Angular-workspacen jatkuva build
npm --prefix angular run watch

# Terminaali 2: vanhan sovelluksen kehityspalvelin
grunt serve
```

Angular-workspacen `package.json`-skripteistä on raportoitu:

```json
{
  "scripts": {
    "ng": "node run-cli.cjs",
    "build": "node run-cli.cjs build --configuration development",
    "watch": "node run-cli.cjs build --watch --configuration development"
  }
}
```

**Havainto:** `localhost:9000` alkoi toimia, kun myös Angularin watch-build oli käynnissä. Tämä vahvistaa kehitysympäristön käynnistymistä, mutta ei vielä Angular-komponentin onnistunutta renderöintiä.

### 4.2 Hybridikoodin tunnetut rakennuspalikat

POC:n koodissa on raportoitu käytettävän muun muassa seuraavia:

```ts
import { platformBrowserDynamic } from '@angular/platform-browser-dynamic';
import { downgradeComponent, UpgradeModule } from '@angular/upgrade/static';
import { AppModule } from './app/app-module';
```

Lisäksi Angular-komponentilla on ollut selektori `hybrid-poc`, ja sen tarkoituksena on näyttää laskuri sekä Increment-toiminto. Näistä katkelmista **ei voi päätellä**, että bootstrap, komponentin rekisteröinti AngularJS:ään tai DOM-sijoittelu olisi kokonaisuudessaan oikein.

## 5. Toiminnallisen testauksen tulokset (14.12.2026)

| Hyväksymiskriteeri | Tulos | Todiste / havainto |
|---|---|---|
| AngularJS 1.5.11 käynnistyy | PASS | `window.angular.version.full` palautti `1.5.11`; body-elementiltä löytyi AngularJS-injector. |
| Angular 22 käynnistyy | PASS | Renderöidyllä `hybrid-poc`-elementillä `ng-version="22.3.3"`. |
| Angular-bundlet latautuvat | PASS | `main.js` ja `polyfills.js` löytyivät `.tmp/angular/browser/`-hakemistosta ja selaimen Network-välilehdeltä; F5:n jälkeen nähtiin 304-vastaukset. |
| ngUpgrade-hybridikäynnistys toimii | PASS (toiminnallinen) | `main.ts` käynnistää `AppModule`-moduulin ja kutsuu `UpgradeModule.bootstrap(document.body, ['dashboard'])`; AngularJS ja Angular toimivat selaimessa yhdessä. |
| Angular-komponentti näkyy AngularJS-näkymässä | PASS | `app/views/info.html` sisältää `<hybrid-poc>`-elementin, joka renderöityi selaimessa. |
| Komponentin interaktiivisuus | PASS | Increment-painike päivitti laskurin arvon. |
| Testattujen vanhojen näkymien toiminta | PASS (rajattu) | Käyttäjä siirtyi muille sivuille ja takaisin Info-sivulle; testatut sivut toimivat kuten ennen. |
| Komponentti toimii navigoinnin jälkeen | PASS | Info-sivulle palattua laskuri toimi edelleen. |

### Käynnistys ja build

Kehitysympäristössä käytettiin kahta prosessia:

```bash
npm --prefix angular run watch
# Toisessa terminaalissa:
grunt serve
```

Sovellus avattiin osoitteessa `http://localhost:9000`. `angular/angular.json` määrittää `outputPath`-arvoksi `../.tmp/angular`, ja `@angular/build:application` tuottaa selaimen resurssit `browser`-alihakemistoon. `app/index.html` lataa `/angular/browser/polyfills.js`- ja `/angular/browser/main.js`-tiedostot moduuliscripteinä.

### Bootstrapin toteutus

`app/index.html`-tiedostosta on poistettu `data-ng-app="dashboard"`, jolloin kyseinen automaattinen käynnistys ei ole käytössä. `angular/src/main.ts` rekisteröi Angular-komponentin AngularJS:ään:

```typescript
angularJS.module('dashboard').directive(
  'hybridPoc',
  downgradeComponent({ component: PocPageComponent }),
);

platformBrowserDynamic()
  .bootstrapModule(AppModule)
  .then((platformRef) => {
    platformRef.injector.get(UpgradeModule).bootstrap(document.body, ['dashboard']);
  })
  .catch((error) => {
    console.error('Angular hybrid bootstrap failed', error);
    throw error;
  });
```

Selaimen Console ei näyttänyt tarkistuksessa kysyttyjä Angularin bootstrap- tai injector-virheitä. Tämä sekä toimiva komponentti tukevat onnistunutta hybridikäynnistystä. **Koko koodikannan kaikkia mahdollisia muita bootstrap-kutsuja ei ole kattavasti auditoitu.**

## 6. Hyväksyntä ja jatkotestauksen rajaus

**Päätös: PASS – Hybrid Bootstrap POC:n toiminnallinen osuus hyväksytty 14.12.2026.**

Hyväksyntä perustuu selaimessa tehtyihin manuaalisiin testeihin. Todennettu integraatio mahdollistaa Angular-komponentin käytön AngularJS:n hallitsemassa näkymässä, eikä testattu navigointi rikkoutunut.

**Ei vielä todennettu:**

- Koko sovelluksen automaattinen tai kattava manuaalinen regressiotestaus.
- Legacy-only-kehitysympäristön ja buildin toiminta ilman Angular-watchia.
- Tuotantobuild, julkaisu, CI/CD ja rollback.
- AngularJS:n ja Angularin välinen palveluiden injektointi ja laajempi change detection.
- Reitityksen ja komponenttien elinkaaren toiminta muissa migraatiotilanteissa.
- Bootstrap-kutsujen kattava staattinen auditointi ja puhtaan ympäristön toistettavuustesti.

## 7. Riskit ja avoimet arkkitehtuurikysymykset

- **AngularJS:n elinkaari:** 1.5.11 on elinkaarensa päättänyt; hybridi on väliaikainen siirtymäratkaisu.
- **Versioyhteensopivuus:** testattu POC toimii, mutta tämä ei yksin osoita kaikkien kirjastojen tai tuotantotilanteiden yhteensopivuutta.
- **Bootstrap:** käytetty `UpgradeModule.bootstrap` on vahvistettu koodista ja toiminnasta; mahdolliset muut käynnistysreitit tarkistetaan tarvittaessa erikseen.
- **Build:** Angular CLI:n ja Gruntin tuotokset tulee yhdistää niin, ettei Angular-bundleja käsitellä vahingossa legacy-minifioinnilla.
- **Reititys ja DI:** frameworkien välinen reititys, palveluiden jakaminen ja elinkaari vaativat omat testinsä.
- **Tuotantovalmius:** kehitysympäristön onnistunut testi ei osoita tuotantobuildin tai julkaisuputken toimivuutta.

## 8. Päätös ja suositeltu eteneminen

1. Säilytetään toimiva POC ja dokumentaatio Gitissä, kun muutosten sisältö ja pois jätettävät generoidut tiedostot on tarkistettu.
2. Tarkistetaan erikseen legacy-only-käynnistys ja kirjataan mahdolliset erot hybriditilaan.
3. Valitaan ensimmäinen pieni Angularilla toteutettava toiminnallisuus, jonka riippuvuudet ovat rajatut.
4. Suunnitellaan tuotantobuildin, reitityksen ja palvelurajojen jatkotyö erillisiksi tehtäviksi.
5. Otetaan Codex käyttöön vasta sovitun POC-vaiheen dokumentoinnin ja tallennuksen jälkeen.

## 9. Dokumentin rajaus ja lähdetiedot

Dokumentin alkuperäinen lähtötilanne rekonstruoitiin 11.12.2026 käytyjen kehityskeskustelujen perusteella. **14.12.2026 tehdyt selainhavainnot sekä käyttäjän toimittamat `git diff`-, `angular.json`-, `main.ts`- ja hakemistolistaukset päivittävät toiminnallisen tilanteen.**

Testitulokset perustuvat käyttäjän raportoimiin havaintoihin, eivät automaattiseen testiraporttiin tai koko lähdekoodin riippumattomaan auditointiin. Aiemmat avoimet bootstrap-tavoitteet on korvattu tämän dokumentin ajantasaisella hyväksyntätaulukolla.
