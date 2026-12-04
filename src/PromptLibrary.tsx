import React, { useMemo, useState } from "react";
import { englishPromptCopy } from "./promptTranslations";
import { loadSavedPromptIds, saveSavedPromptIds } from "./promptBookmarks";
import { pickRandomId, sessionModes, storyChapters, type SessionModeId } from "./sessionModes";
import type { GuidedExperienceBlockReason } from "./experienceAccess";
import { getNextStoryChapterId, loadCompletedStoryChapters, persistStoryChapterCompletion, saveCompletedStoryChapters } from "./storyProgress";
import { BOSS_MODE_STEP_COUNT, isBossModeFullyCompleted, markBossStepCompleted } from "./bossProgress";
import { clearStoryCheckpoint, loadStoryCheckpoint, saveStoryCheckpointSafely, type StoryCheckpoint } from "./storyCheckpoint";
import { completeRemoteStoryChapter, loadRemoteStoryProgress } from "./services/backend";
import { getVoiceSafetyIntent, isExplicitVoicePass, isVoiceRecognitionCurrent, stopVoiceRecognition } from "./voiceSafety";
import { readSafetyPlan } from "./safetyPlanStorage";
import { ArrowRight, Check, Copy, Heart, Shuffle, ShieldCheck } from "lucide-react";

type PromptKind = "Kinky opdrachten" | "Kinky vragen" | "Vanille & verbinding" | "Aftercare" | "Fetisj & Kink ontdekking";
type PromptItem = { id: string; kind: PromptKind; intensity: "Zacht" | "Stevig in taal" | "Reflectie"; title: string; text: string; note?: string };

const prompts: PromptItem[] = [
  {id:"k01",kind:"Kinky opdrachten",intensity:"Zacht",title:"De bewuste buiging",text:"Als je daar oprecht zin in hebt, neem dan een houding aan die voor jou nederigheid of toewijding symboliseert. Houd die alleen zolang het prettig voelt.",note:"Alleen op uitnodiging en zonder fysieke druk."},
  {id:"k02",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De formele toestemming",text:"Vraag met woorden om toestemming voor één vooraf besproken, niet-risicovolle handeling. Wacht op een duidelijk ja en accepteer een nee zonder discussie."},
  {id:"k03",kind:"Kinky opdrachten",intensity:"Zacht",title:"Ogen op mij",text:"Maak alleen oogcontact als dat fijn voelt. Vertel daarna in één zin wat je op dit moment nodig hebt."},
  {id:"k04",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De opdracht",text:"Geef een korte, respectvolle opdracht binnen de afgesproken grenzen, bijvoorbeeld: 'Leg je telefoon weg en kies een nummer dat bij je stemming past.' De ander mag altijd passen."},
  {id:"k05",kind:"Kinky opdrachten",intensity:"Zacht",title:"Het ritueel",text:"Kies samen een klein beginritueel: een buiging, een afgesproken aanspreekvorm of een moment stilte. Spreek vooraf af dat het optioneel blijft."},
  {id:"k06",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"Vraag en wacht",text:"Vraag om een eenvoudige gunst die eerder is goedgekeurd. Wacht op het antwoord in plaats van het in te vullen. Een weigering is een volledig antwoord."},
  {id:"k07",kind:"Kinky opdrachten",intensity:"Zacht",title:"De belofte",text:"Benoem één afspraak die je vandaag bewust wilt respecteren. Laat de ander bevestigen, aanpassen of afwijzen wat je voorstelt."},
  {id:"k08",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De rol kiezen",text:"Kies voor deze ronde een rol of dynamiek die je al hebt besproken. Beschrijf in één zin wat die rol vandaag wel en niet betekent."},
  {id:"k09",kind:"Kinky opdrachten",intensity:"Zacht",title:"Stilte op verzoek",text:"Spreek maximaal één minuut stilte af, alleen als dat voor iedereen comfortabel is. Gebruik daarna een check-in: groen, geel of rood."},
  {id:"k10",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De grens hardop",text:"Noem één grens die vandaag absoluut blijft staan. De ander herhaalt die grens in eigen woorden, zonder te onderhandelen."},
  {id:"k11",kind:"Kinky opdrachten",intensity:"Zacht",title:"De keuze uit twee",text:"Bied twee veilige, vooraf goedgekeurde opties aan. Laat de ander kiezen of allebei afwijzen."},
  {id:"k12",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"Compliment op commando",text:"Geef op verzoek één oprecht compliment over een keuze, eigenschap of inspanning. Geen opmerkingen over iemands lichaam tenzij die welkom zijn."},
  {id:"k13",kind:"Kinky opdrachten",intensity:"Zacht",title:"Het teken van vertrouwen",text:"Kies samen een klein voorwerp als symbool van vertrouwen. Leg uit wat het voor jou betekent en spreek af wanneer je het weglegt."},
  {id:"k14",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De check-in leiden",text:"Neem de leiding in een korte check-in: vraag naar groen, geel of rood, luister naar het antwoord en pas het plan aan zonder druk."},
  {id:"q01",kind:"Kinky vragen",intensity:"Reflectie",title:"Wat betekent overgave?",text:"Wanneer voelt overgave voor jou als een vrije keuze, en wat zou die vrijheid direct wegnemen?"},
  {id:"q02",kind:"Kinky vragen",intensity:"Reflectie",title:"De taal van macht",text:"Welke woorden of aanspreekvormen voelen spannend en welkom? Welke woorden zijn een harde nee?"},
  {id:"q03",kind:"Kinky vragen",intensity:"Reflectie",title:"Leiden met zorg",text:"Waaraan merk je dat iemand verantwoordelijkheid neemt zonder jouw keuzes over te nemen?"},
  {id:"q04",kind:"Kinky vragen",intensity:"Reflectie",title:"Speelse weerstand",text:"Welke vormen van plagen of uitdagende taal zijn leuk voor jou, en welke zouden echt kwetsend voelen?"},
  {id:"q05",kind:"Kinky vragen",intensity:"Reflectie",title:"Een grens die veranderde",text:"Is er iets waar je nieuwsgierig naar bent maar nog niet klaar voor bent? Wat zou je nodig hebben om er veilig over te praten?"},
  {id:"q06",kind:"Kinky vragen",intensity:"Reflectie",title:"De kracht van nee",text:"Wat helpt jou om zonder schuldgevoel nee te zeggen, ook wanneer de ander enthousiast is?"},
  {id:"q07",kind:"Kinky vragen",intensity:"Reflectie",title:"De nasleep",text:"Welke vorm van aftercare helpt je het meest: praten, stilte, warmte, ruimte of iets anders?"},
  {id:"q08",kind:"Kinky vragen",intensity:"Reflectie",title:"Een fantasie bespreken",text:"Welke fantasie zou je eerst alleen willen bespreken, zonder verwachting dat je die ooit uitvoert?"},
  {id:"q09",kind:"Kinky vragen",intensity:"Reflectie",title:"Vertrouwen verdienen",text:"Welke kleine, herhaalbare actie bouwt voor jou meer vertrouwen op dan grote beloften?"},
  {id:"q10",kind:"Kinky vragen",intensity:"Reflectie",title:"De rode lijn",text:"Welke grens wil je dat de ander onthoudt, ook als je die niet iedere keer opnieuw benoemt?"},
  {id:"v01",kind:"Vanille & verbinding",intensity:"Zacht",title:"Twee minuten aandacht",text:"Leg schermen weg en geef elkaar twee minuten onverdeelde aandacht. Je hoeft niets op te lossen of te presteren."},
  {id:"v02",kind:"Vanille & verbinding",intensity:"Zacht",title:"Kies de soundtrack",text:"Kies ieder één nummer dat je stemming beschrijft. Luister samen en vertel waarom je het koos."},
  {id:"v03",kind:"Vanille & verbinding",intensity:"Reflectie",title:"Een kleine waardering",text:"Noem iets kleins dat de ander recent deed en dat je waardeerde. Houd het concreet en oprecht."},
  {id:"v04",kind:"Vanille & verbinding",intensity:"Zacht",title:"De mini-date",text:"Bedenk samen een date van maximaal twintig minuten die weinig kost en voor beiden prettig voelt."},
  {id:"v05",kind:"Vanille & verbinding",intensity:"Reflectie",title:"Wat heb je nodig?",text:"Maak deze zin af: 'Ik voel me vandaag gesteund wanneer…' Luister zonder meteen advies te geven."},
  {id:"v06",kind:"Vanille & verbinding",intensity:"Zacht",title:"Een keuze cadeau",text:"Laat de ander kiezen tussen twee kleine activiteiten. Respecteer de keuze, ook als die anders is dan je eigen voorkeur."},
  {id:"v07",kind:"Vanille & verbinding",intensity:"Reflectie",title:"Samen groeien",text:"Welke gewoonte zou je samen willen opbouwen, en wat is de kleinste haalbare eerste stap?"},
  {id:"v08",kind:"Vanille & verbinding",intensity:"Zacht",title:"Een vriendelijk bericht",text:"Schrijf een kort bericht waarin je benoemt wat je aan de ander waardeert. Versturen is optioneel."},
  {id:"a01",kind:"Aftercare",intensity:"Zacht",title:"Groen, geel of rood?",text:"Check in zonder aannames: groen betekent oké, geel betekent vertragen en afstemmen, rood betekent onmiddellijk stoppen."},
  {id:"a02",kind:"Aftercare",intensity:"Reflectie",title:"Wat landt goed?",text:"Kies wat je nu nodig hebt: water, warmte, stilte, een gesprek, ruimte of praktische hulp. Je hoeft geen uitleg te geven."},
  {id:"a03",kind:"Aftercare",intensity:"Reflectie",title:"Geen evaluatieplicht",text:"Je hoeft niet meteen te analyseren. Spreek af of je nu, later of helemaal niet wilt napraten."},
  {id:"a04",kind:"Aftercare",intensity:"Zacht",title:"De volgende dag",text:"Plan een vrijblijvende check-in voor later: 'Hoe voel je je nu terugkijkend, en is er iets dat je nodig hebt?'"},
  {id:"a05",kind:"Aftercare",intensity:"Reflectie",title:"Wat nemen we mee?",text:"Noem één ding dat goed voelde en één ding dat je volgende keer anders wilt. Allebei mogen ook passen."},
  {id:"k15",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"Protocol op maat",text:"Kies samen één klein protocol voor deze ronde, zoals eerst vragen en dan handelen. Spreek af wanneer het geldt en wanneer je het mag onderbreken."},
  {id:"k16",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De aanspreekvorm",text:"Vraag of een afgesproken titel of aanspreekvorm vandaag welkom is. Gebruik die alleen na een duidelijk ja en stop meteen als het niet meer goed voelt."},
  {id:"k17",kind:"Kinky opdrachten",intensity:"Zacht",title:"Dienstbaarheid, zelf gekozen",text:"Kies een kleine attentie of servicehandeling die de ander echt waardeert. Vraag eerst wat welkom is en maak er geen verplichting van."},
  {id:"k18",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De speelse uitdaging",text:"Bied een speelse, vooraf goedgekeurde uitdaging aan. De ander mag de uitdaging aannemen, aanpassen of overslaan zonder straf of schuldgevoel."},
  {id:"k19",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De grens van plagen",text:"Spreek één soort plagerige taal af die welkom is en één onderwerp dat verboden terrein blijft. Check daarna of de afspraak nog goed voelt."},
  {id:"k20",kind:"Kinky opdrachten",intensity:"Zacht",title:"Regie overdragen",text:"Laat de ander voor één kleine, veilige keuze de regie nemen, zoals muziek of volgorde. Je kunt de keuze altijd terugnemen of opnieuw afstemmen."},
  {id:"q11",kind:"Kinky vragen",intensity:"Reflectie",title:"Dominantie zonder druk",text:"Welke vorm van dominante taal voelt aantrekkelijk, en waaraan merk je dat het omslaat van spannend naar onprettig?"},
  {id:"q12",kind:"Kinky vragen",intensity:"Reflectie",title:"Overgave met grenzen",text:"Wat helpt je om controle vrijwillig uit handen te geven, terwijl je weet dat je die altijd terug kunt nemen?"},
  {id:"q13",kind:"Kinky vragen",intensity:"Reflectie",title:"Regels die werken",text:"Welke afspraak maakt een power dynamic leuker of duidelijker? Welke regel zou juist te beperkend voelen?"},
  {id:"q14",kind:"Kinky vragen",intensity:"Reflectie",title:"Fantasie versus werkelijkheid",text:"Welke fantasie vind je prettig om over te praten, maar wil je niet uitvoeren? Allebei mogen waar zijn."},
  {id:"q15",kind:"Kinky vragen",intensity:"Reflectie",title:"Herstel van vertrouwen",text:"Wat zou je nodig hebben als een afspraak per ongeluk wordt gemist, en hoe kan iemand verantwoordelijkheid nemen zonder je onder druk te zetten?"},
  {id:"k21",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De formele begroeting",text:"De Dom kiest een vooraf afgesproken titel en zegt: 'Je hebt mijn aandacht. Begroet me op de manier die we hebben afgesproken.' De speler voert dit alleen uit als het nog welkom voelt; anders kiest die een andere begroeting."},
  {id:"k22",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"Drie duidelijke keuzes",text:"De Dom biedt drie veilige keuzes aan: muziek kiezen, een korte reflectie beantwoorden of een eenvoudig servicegebaar doen. De speler kiest één, stelt een alternatief voor of past."},
  {id:"k23",kind:"Kinky opdrachten",intensity:"Zacht",title:"De toestemmingstest",text:"Voordat de scène verdergaat, vraagt de Dom: 'Wil je doorgaan, aanpassen of stoppen?' Alleen een duidelijke, vrijwillige keuze betekent doorgaan."},
  {id:"k24",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"Het protocol herhalen",text:"De Dom vraagt de speler de afgesproken regels in eigen woorden te herhalen. Corrigeer rustig eventuele misverstanden en begin pas wanneer iedereen dezelfde afspraak bedoelt."},
  {id:"k25",kind:"Kinky opdrachten",intensity:"Zacht",title:"De keuze van de Dom",text:"De Dom kiest één van twee vooraf goedgekeurde, alledaagse opdrachten. De speler mag zonder uitleg weigeren of de opdracht vervangen."},
  {id:"k26",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De houding kiezen",text:"De Dom vraagt: 'Kies een houding waarin jij je comfortabel en aanwezig voelt.' Geen knielen, langdurig staan of fysieke belasting tenzij dit vooraf besproken én prettig is."},
  {id:"k27",kind:"Kinky opdrachten",intensity:"Zacht",title:"De stilte doorbreken",text:"Na maximaal dertig seconden comfortabele stilte vraagt de Dom: 'Wat wil je dat ik op dit moment weet?' Antwoorden, passen en stoppen zijn allemaal geldige keuzes."},
  {id:"k28",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De verdiende titel",text:"Kies samen een speelse titel voor deze sessie. De Dom legt uit wat die titel betekent en vraagt of de speler ermee aangesproken wil worden voordat die hem gebruikt."},
  {id:"k29",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"Het bevel met een uitweg",text:"De Dom formuleert een korte opdracht en voegt toe: 'Je mag aanpassen of passen.' De opdracht is alleen een spelvoorstel, nooit een test van liefde of loyaliteit."},
  {id:"k30",kind:"Kinky opdrachten",intensity:"Zacht",title:"De toewijdingskaart",text:"Kies een kaart, voorwerp of woord dat de dynamiek symboliseert. Vertel wat het betekent en spreek af dat je het op elk moment kunt neerleggen."},
  {id:"k31",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De complimentenregel",text:"De Dom geeft één concrete opdracht: benoem één keuze waar je trots op bent. De Dom luistert en reageert zonder de ervaring van de speler over te nemen."},
  {id:"k32",kind:"Kinky opdrachten",intensity:"Zacht",title:"Service op bestelling",text:"De Dom vraagt om één kleine servicehandeling uit een vooraf afgesproken lijst. De speler kiest de taak, doet een alternatief of past; de Dom bedankt zonder aanspraak te maken op meer."},
  {id:"k33",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De grens bevestigen",text:"De Dom noemt één afgesproken grens en vraagt: 'Staat deze grens nog steeds?' Bij twijfel wordt de scène gepauzeerd en de afspraak aangepast."},
  {id:"k34",kind:"Kinky opdrachten",intensity:"Zacht",title:"De zachte landing",text:"De Dom beëindigt de rol met een afgesproken zin. Beide spelers noemen daarna één behoefte voor aftercare en kiezen samen wat haalbaar voelt."},
  {id:"k35",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De rolwissel",text:"Wissel voor één ronde alleen de regie over een onschuldige keuze, bijvoorbeeld muziek of volgorde. De oorspronkelijke rol keert pas terug na een duidelijke check-in."},
  {id:"k36",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De plagerige uitdaging",text:"Gebruik uitsluitend plagerige woorden die vooraf als welkom zijn gekozen. De speler mag een woord direct schrappen; stop met die formulering zonder discussie."},
  {id:"k37",kind:"Kinky opdrachten",intensity:"Zacht",title:"De spiegel van vertrouwen",text:"Iedere speler noemt één ding dat vertrouwen opbouwt en één ding dat het zou schaden. Herhaal elkaars antwoord om te laten zien dat je hebt geluisterd."},
  {id:"k38",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De drie-stappenopdracht",text:"Geef maximaal drie kleine stappen, één voor één. Wacht na elke stap op toestemming en geef de volgende pas als de speler daar nog steeds voor kiest."},
  {id:"k39",kind:"Kinky opdrachten",intensity:"Zacht",title:"De afsluitende buiging",text:"Als dit prettig voelt, sluit af met een afgesproken gebaar. Het gebaar is symbolisch en kan altijd worden vervangen door een woord of helemaal worden overgeslagen."},
  {id:"k40",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De stem van de Dom",text:"De Dom kiest een rustige, lage of formele spreekstijl en geeft één eenvoudige instructie. Vraag daarna welke toon prettig was en pas die aan."},
  {id:"m01",kind:"Kinky opdrachten",intensity:"Zacht",title:"Photo Challenge · The Detail",text:"Kies samen één niet-intiem detail, zoals een ring, handschoen, schoen, sleutel of stofstructuur. Maak optioneel één foto in zacht licht. Bekijk samen en kies bewaren of verwijderen."},
  {id:"m02",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"Photo Challenge · The Pose",text:"De Dom geeft maximaal twee regie-aanwijzingen voor een volledig geklede, comfortabele pose. Eerst oefenen zonder camera; pas daarna een foto maken als iedereen opnieuw akkoord is."},
  {id:"m03",kind:"Kinky opdrachten",intensity:"Zacht",title:"Photo Challenge · The Silhouette",text:"Maak optioneel een silhouet tegen een rustige achtergrond. Controleer of gezichten, spiegels, ramen, locatiegegevens en andere herkenbare details buiten beeld blijven als dat de afspraak is."},
  {id:"m04",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"Video Challenge · Ten Seconds",text:"Neem alleen na een nieuwe duidelijke ja een clip van maximaal tien seconden op. Gebruik drie aanwijzingen: beginpositie, langzame beweging en eindbeeld. Geen verborgen opname of automatische upload."},
  {id:"m05",kind:"Kinky opdrachten",intensity:"Zacht",title:"Video Challenge · The Object",text:"Film optioneel een afgesproken voorwerp of outfitdetail in één rustige beweging. Neem geen stem of herkenbaar gezicht op tenzij dat apart is goedgekeurd."},
  {id:"m06",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"Video Challenge · Director's Cut",text:"De Dom geeft een korte creatieve aanwijzing over licht, kadrering of tempo. De speler mag 'cut' zeggen, waarna de opname onmiddellijk stopt en samen wordt besloten wat er met het bestand gebeurt."},
  {id:"m07",kind:"Kinky opdrachten",intensity:"Zacht",title:"The Private Premiere",text:"Bekijk een zelfgekozen foto of clip samen. Iedere betrokkene kiest zelfstandig: bewaren, opnieuw maken of verwijderen. Toestemming om te maken betekent nooit automatisch toestemming om te delen."},
  {id:"m08",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"The Prop Challenge",text:"Kies één veilig rekwisiet dat al is goedgekeurd. De Dom geeft een creatieve opdracht voor een foto van het voorwerp, zonder dat iemand het hoeft te dragen of gebruiken."},
  {id:"ai01",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"AI Dom · First Order",text:"Voorbeeldscript: 'Kies je toon: kalm, streng of plagerig. Noem je grenzen en kies een stopwoord. Daarna geef ik één opdracht die je mag aanpassen of overslaan.' Live AI-reacties vereisen een aangesloten AI-backend."},
  {id:"ai02",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"AI Dom · The Choice",text:"Voorbeeldscript: 'Je krijgt twee veilige opties: beschrijf je stemming in één zin of kies de soundtrack. Kies één, stel iets anders voor of zeg PASS.' De AI mag weigering nooit als toestemming interpreteren."},
  {id:"ai03",kind:"Kinky opdrachten",intensity:"Reflectie",title:"AI Dom · Mood Check",text:"Kies groen, geel of rood voordat de AI Dom verdergaat. Groen: ga door binnen afspraken. Geel: pauzeer en pas aan. Rood: beëindig de scène en schakel over naar aftercare."},
  {id:"ai04",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"AI Dom · The Protocol",text:"Voorbeeldscript: 'Herhaal de drie afspraken voor deze ronde. Ik volg die afspraken, niet andersom. Wil je doorgaan, aanpassen of stoppen?' Ga alleen verder wanneer de speler duidelijk kiest voor doorgaan."},
  {id:"ai05",kind:"Kinky opdrachten",intensity:"Zacht",title:"AI Dom · Debrief",text:"Voorbeeldscript: 'De rol is voorbij. Wil je rust, reflectie of afsluiten zonder vragen?' Sla gevoelige antwoorden niet op zonder duidelijke keuze en bied altijd een eenvoudige stopoptie."},
  {id:"q16",kind:"Kinky vragen",intensity:"Reflectie",title:"Welke titel past?",text:"Welke aanspreekvorm past bij jouw fantasie en welke zou nooit goed voelen? Wil je die altijd, alleen tijdens een scène of helemaal niet?"},
  {id:"q17",kind:"Kinky vragen",intensity:"Reflectie",title:"Wat maakt een opdracht spannend?",text:"Is het de toon, het wachten, de structuur, het rollenspel of het gevoel gezien te worden? Wat haalt de spanning juist weg?"},
  {id:"q18",kind:"Kinky vragen",intensity:"Reflectie",title:"Beeld en privacy",text:"Welke beelden wil je eventueel maken, wie mag ze bekijken en wanneer moeten ze verwijderd worden? Wat mag nooit worden opgenomen of gedeeld?"},
  {id:"q19",kind:"Kinky vragen",intensity:"Reflectie",title:"AI-grenzen",text:"Welke rol mag een AI Dom aannemen en welke onderwerpen, opdrachten of aannames moeten altijd geblokkeerd blijven?"},
  {id:"q20",kind:"Kinky vragen",intensity:"Reflectie",title:"Na de scène",text:"Wil je direct praten, eerst ontprikkelen of later terugkomen op de ervaring? Welke afspraak maakt die keuze makkelijk?"},
  {id:"a06",kind:"Aftercare",intensity:"Reflectie",title:"De lichaamsscan",text:"Zonder iets te forceren: merk op of je behoefte hebt aan zitten, bewegen, water, warmte of rust. Je hoeft niets te verklaren."},
  {id:"a07",kind:"Aftercare",intensity:"Reflectie",title:"De rol loslaten",text:"Gebruik een afgesproken afsluitzin en spreek elkaar weer aan buiten de rol. Vraag of ieder zich klaar voelt om af te ronden."},
  {id:"a08",kind:"Aftercare",intensity:"Zacht",title:"De privacycheck",text:"Controleer samen of er beelden of notities zijn gemaakt en wat ermee gebeurt. Verwijder alles wat iemand niet meer wil bewaren."},
  {id:"a09",kind:"Aftercare",intensity:"Reflectie",title:"Een check-in later",text:"Kies of je later vandaag of morgen wilt inchecken. Geen antwoordplicht en geen verwachting dat iedereen hetzelfde voelt."},

  {id:"k41",kind:"Kinky opdrachten",intensity:"Zacht",title:"De intentiekaart",text:"Kies één woord voor de sfeer die je vandaag wilt uitnodigen. De ander herhaalt het woord en vraagt wat het concreet betekent; je mag het woord altijd veranderen."},
  {id:"k42",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De duidelijke instructie",text:"Geef één korte instructie over een veilige, alledaagse keuze. Vraag expliciet of die welkom is en bied meteen de opties aan om aan te passen of te passen."},
  {id:"k43",kind:"Kinky opdrachten",intensity:"Zacht",title:"De stille check-in",text:"Neem samen dertig seconden om te voelen hoe het gaat. Geef daarna ieder een woord of kies ervoor niets te zeggen. Stilte is geen toestemming om verder te gaan."},
  {id:"k44",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De regie teruggeven",text:"De leidende partner zegt: 'Jij houdt altijd de keuze.' Nodig de ander uit om één ding te behouden, aan te passen of te stoppen. Volg het antwoord zonder discussie."},
  {id:"k45",kind:"Kinky opdrachten",intensity:"Zacht",title:"Het symbolische contract",text:"Kies één vrijwillig ritueel dat de afgesproken dynamiek symboliseert. Benoem wanneer het begint en eindigt en oefen hoe je het direct onderbreekt."},
  {id:"k46",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De toon afstemmen",text:"Kies samen een toon: rustig, formeel of speels. Zeg één korte, vooraf toegestane zin en vraag of de toon goed voelt voordat je verdergaat."},
  {id:"k47",kind:"Kinky opdrachten",intensity:"Zacht",title:"Een keuze cadeau doen",text:"Bied één kleine attentie aan, zoals muziek kiezen, een drankje pakken of een lief bericht schrijven. Vraag wat welkom is; 'nee bedankt' is ook een volledige uitkomst."},
  {id:"k48",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De PASS-oefening",text:"Oefen samen met één fictieve opdracht. De ontvanger zegt bewust 'PASS' en de ander antwoordt direct: 'Begrepen.' Er volgt geen straf, overtuiging of extra vraag."},
  {id:"k49",kind:"Kinky opdrachten",intensity:"Zacht",title:"De afspraak herschrijven",text:"Kies één afspraak die duidelijker kan. Schrijf samen een nieuwe versie die benoemt wat wel, niet en misschien is. De nieuwe afspraak geldt pas wanneer iedereen akkoord is."},
  {id:"k50",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"Het einde op jouw teken",text:"Kies vooraf een korte zin of handgebaar dat de rol beëindigt. Oefen het één keer en stop direct zodra het signaal wordt gebruikt, zonder eerst de opdracht af te maken."},
  {id:"q21",kind:"Kinky vragen",intensity:"Reflectie",title:"Wat maakt een opdracht welkom?",text:"Welke drie dingen maken een opdracht voor jou aantrekkelijk en veilig? Welke signalen betekenen dat je eerst wilt pauzeren of meer uitleg wilt?"},
  {id:"a10",kind:"Aftercare",intensity:"Reflectie",title:"De check-in van morgen",text:"Kies of je morgen wilt inchecken, en zo ja via welk kanaal en op welk moment. Je mag het plan later aanpassen of helemaal afzeggen."},
  {id:"k51",kind:"Kinky opdrachten",intensity:"Zacht",title:"Het pauzeritueel",text:"Spreek een klein pauzeritueel af, zoals de handen laten zakken en samen even zitten. Iedereen kan het overslaan; na de pauze volgt een nieuwe check-in."},
  {id:"k52",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"Eerst toestemming",text:"Vraag expliciet toestemming voor één vooraf besproken, niet-risicovolle stap. Zonder een helder ja blijft de stap achterwege en kies je samen een ander plan."},
  {id:"k53",kind:"Kinky opdrachten",intensity:"Zacht",title:"De toon kiezen",text:"Laat de ander kiezen tussen rustig, formeel of speels taalgebruik. Gebruik de gekozen toon één keer en vraag daarna of die prettig blijft."},
  {id:"k54",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"Eén stap tegelijk",text:"Geef één eenvoudige opdracht uit de vooraf goedgekeurde lijst. Wacht op een antwoord en geef pas daarna een volgende stap. Aanpassen of passen is altijd mogelijk."},
  {id:"k55",kind:"Kinky opdrachten",intensity:"Zacht",title:"De aanspreekvorm checken",text:"Vraag of de afgesproken titel vandaag nog welkom is. Een alternatief, gewone voornaam of helemaal geen titel is even geldig."},
  {id:"k56",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De leiding doorgeven",text:"Nodig de ander uit om de regie over één onschuldige keuze te nemen, zoals muziek of volgorde. Volg de keuze of vraag om een alternatief, zonder druk."},
  {id:"k57",kind:"Kinky opdrachten",intensity:"Zacht",title:"De derde optie",text:"Bied twee vooraf goedgekeurde opties aan en voeg altijd een derde optie toe: iets anders of niets doen. Laat de ander vrij kiezen."},
  {id:"k58",kind:"Kinky opdrachten",intensity:"Zacht",title:"Stilte met een eindpunt",text:"Spreek maximaal dertig seconden stilte af en kies vooraf hoe je de stilte beëindigt. Stop eerder als iemand dat wil en check daarna hoe het voelt."},
  {id:"k59",kind:"Kinky opdrachten",intensity:"Reflectie",title:"Feedback uitnodigen",text:"Vraag: 'Wat wil je behouden en wat wil je anders?' Luister zonder jezelf te verdedigen en laat ook 'nu geen feedback' een geldig antwoord zijn."},
  {id:"k60",kind:"Kinky opdrachten",intensity:"Reflectie",title:"Feedback geven met zorg",text:"Noem één concreet moment waarop duidelijke communicatie hielp. Vraag of de ander meer feedback wil of liever afrondt."},
  {id:"k61",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De formele zin",text:"Formuleer één korte, respectvolle instructie binnen de afgesproken dynamiek. Eindig met een echte keuze: uitvoeren, aanpassen of passen."},
  {id:"k62",kind:"Kinky opdrachten",intensity:"Zacht",title:"De afspraken samenvatten",text:"Vat in eigen woorden samen wat welkom is, wat uitgesloten is en welk signaal de ervaring stopt. Vraag of je iets verkeerd hebt begrepen."},
  {id:"k63",kind:"Kinky opdrachten",intensity:"Reflectie",title:"Een grens mag veranderen",text:"Vraag of een eerder besproken grens vandaag anders voelt. Een 'nee' blijft staan zonder uitleg; elke wijziging vereist opnieuw vrijwillige instemming."},
  {id:"k64",kind:"Kinky opdrachten",intensity:"Zacht",title:"Kleurcheck",text:"Kies allebei groen, geel of rood. Groen betekent doorgaan binnen de afspraak, geel betekent pauzeren en afstemmen, rood betekent onmiddellijk stoppen."},
  {id:"k65",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De uitgangszin",text:"Kies een zin waarmee iedereen de rol kan beëindigen, bijvoorbeeld 'We zijn klaar'. Oefen die zin en reageer er altijd direct op."},
  {id:"k66",kind:"Kinky opdrachten",intensity:"Zacht",title:"De rolgrens",text:"Benoem één ding dat alleen binnen de afgesproken scene geldt en één ding dat daarbuiten niet geldt. Controleer of beiden hetzelfde begrijpen."},
  {id:"k67",kind:"Kinky opdrachten",intensity:"Reflectie",title:"Begin en einde markeren",text:"Kies een eenvoudig beginsignaal en eindsignaal voor de rol. Leg vast dat het eindsignaal altijd voorrang heeft, ook midden in een opdracht."},
  {id:"k68",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De speelse zin",text:"Kies één plagerige zin die vooraf expliciet welkom is. Zeg hem één keer en vraag of die toon mag blijven; schrappen kan meteen."},
  {id:"k69",kind:"Kinky opdrachten",intensity:"Zacht",title:"Het servicemenu",text:"Stel drie kleine, praktische attenties voor, zoals muziek kiezen, water halen of een lief bericht schrijven. De ander kiest, stelt iets anders voor of past."},
  {id:"k70",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"Twee minuten, vrijwillig",text:"Bied een eenvoudige taak aan die hooguit twee minuten duurt. Maak duidelijk dat de timer geen verplichting creëert en dat stoppen altijd direct mag."},
  {id:"k71",kind:"Kinky opdrachten",intensity:"Zacht",title:"Muziek als keuze",text:"Laat de ander een nummer of sfeer kiezen die past bij het moment. Als muziek niet prettig voelt, mag de ervaring ook in stilte verdergaan."},
  {id:"k72",kind:"Kinky opdrachten",intensity:"Reflectie",title:"Een rustig moment",text:"Neem samen een rustige minuut en merk op wat je om je heen ziet en hoort. Forceer geen ademhaling, aanraking of oogcontact; iedereen kiest wat prettig is."},
  {id:"k73",kind:"Kinky opdrachten",intensity:"Zacht",title:"De ankerkeuze",text:"Laat de ander één vertrouwd anker kiezen, zoals een deken, drankje, favoriete muziek of wat ruimte. Vraag of dat op dit moment helpt."},
  {id:"k74",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De stem zonder opname",text:"Zeg een korte, vooraf afgesproken zin hardop, zonder opname. Vraag of de spreeksnelheid en toon fijn voelen en pas die aan of stop."},
  {id:"k75",kind:"Kinky opdrachten",intensity:"Zacht",title:"De veilige compositie",text:"Maak eerst een compositie zonder camera met een voorwerp of outfitdetail. Alleen bij een nieuwe duidelijke ja mag een foto volgen; bewaren en delen vragen aparte toestemming."},
  {id:"k76",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De privéfoto-check",text:"Als iedereen dat opnieuw wil, maak dan een foto van een afgesproken niet-herkenbaar detail. Bekijk die samen, controleer de achtergrond en kies bewaren of verwijderen."},
  {id:"k77",kind:"Kinky opdrachten",intensity:"Zacht",title:"Video zonder herkenning",text:"Bespreek eerst of een clip überhaupt gewenst is. Als iedereen opnieuw akkoord is, film maximaal tien seconden van een voorwerp; neem geen stem of gezicht op zonder aparte toestemming."},
  {id:"k78",kind:"Kinky opdrachten",intensity:"Reflectie",title:"De waardering",text:"Noem één concrete keuze of communicatiehandeling die je waardeerde. Richt je op gedrag en inzet, niet op gehoorzaamheid of uiterlijk."},
  {id:"k79",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"Vraag opnieuw",text:"Vraag vóór een volgende stap: 'Wil je doorgaan, aanpassen, pauzeren of stoppen?' Ga alleen verder wanneer het antwoord duidelijk en vrijwillig ja is."},
  {id:"k80",kind:"Kinky opdrachten",intensity:"Zacht",title:"Het pauzesignaal oefenen",text:"Kies een verbaal of non-verbaal pauzesignaal en oefen het één keer. Stop de activiteit meteen wanneer het signaal klinkt of wordt getoond."},
  {id:"k81",kind:"Kinky opdrachten",intensity:"Reflectie",title:"Het stopwoord paraat",text:"Herhaal samen het afgesproken stopwoord en een non-verbaal alternatief. Spreek af dat geen uitleg nodig is en dat stoppen geen verlies of straf oplevert."},
  {id:"k82",kind:"Kinky opdrachten",intensity:"Zacht",title:"De korte reflectie",text:"Beantwoord optioneel één vraag: 'Wat voelde helder en wat voelde onduidelijk?' Luister naar elkaar en maak geen aannames over wat een ander bedoelde."},
  {id:"k83",kind:"Kinky opdrachten",intensity:"Stevig in taal",title:"De controle overdragen",text:"Laat de ander bepalen of de ronde verdergaat, wordt aangepast of eindigt. Bevestig de keuze en verander die niet zonder opnieuw te vragen."},
  {id:"k84",kind:"Kinky opdrachten",intensity:"Zacht",title:"De veilige verrassing",text:"Kies uit drie vooraf goedgekeurde, lichte opties één verrassingskaart. Vertel wat erop staat voordat iemand instemt; geheimhouding geldt nooit voor risico's of grenzen."},
  {id:"k85",kind:"Kinky opdrachten",intensity:"Reflectie",title:"Aftercare op maat",text:"Iedereen kiest één mogelijke aftercare-optie: praten, stilte, water, rust of ruimte. De keuze is persoonlijk en mag veranderen zonder uitleg."},
  {id:"k86",kind:"Kinky opdrachten",intensity:"Zacht",title:"De rol afsluiten",text:"Zeg de afgesproken afsluitzin, leg eventuele symbolische attributen weg en spreek elkaar weer aan als gelijkwaardige partners. Vraag wat nu prettig voelt."},
  {id:"k87",kind:"Kinky opdrachten",intensity:"Reflectie",title:"De afspraak voor later",text:"Vraag of een rustige check-in later welkom is. Spreek alleen een moment af wanneer dat beiden helpt; geen antwoord of een nee is volledig geldig."},
  {id:"f01",kind:"Fetisj & Kink ontdekking",intensity:"Zacht",title:"Latex & glans",text:"Bespreek wat je aanspreekt in latex of glanzende materialen: de uitstraling, het geluid, de textuur of het verkleedmoment. Kies eventueel samen één kledingdetail om te bekijken. Aantrekken of aanraken gebeurt alleen als dat vooraf welkom is.",note:"Check materiaalallergieën, warmte en comfort."},
  {id:"f02",kind:"Fetisj & Kink ontdekking",intensity:"Zacht",title:"Leer en attitude",text:"Kies een leren accessoire of outfitdetail dat bij een gewenste sfeer past. Vertel welke rol, herinnering of emotie het oproept. Het voorwerp is een stijlkeuze, geen teken van toestemming.",note:"Een accessoire geeft niemand automatisch toegang."},
  {id:"f03",kind:"Fetisj & Kink ontdekking",intensity:"Zacht",title:"Boots & presence",text:"Bespreek wat laarzen of schoenen voor jou symboliseren: kracht, elegantie, uniformiteit of een specifieke esthetiek. Maak samen een outfitcombinatie of moodboard, zonder druk om iets te dragen.",note:"Voet- en schoenfetisj blijft een gesprek over voorkeuren en grenzen."},
  {id:"f04",kind:"Fetisj & Kink ontdekking",intensity:"Zacht",title:"Handschoenenritueel",text:"Kies samen een type handschoen als stijl- of rollenspelattribuut. Spreek af of het alleen visueel is, of aanraking welkom is. Vraag opnieuw toestemming voordat je de afspraak uitbreidt.",note:"Let op latexallergie en materiaalgevoeligheid."},
  {id:"f05",kind:"Fetisj & Kink ontdekking",intensity:"Reflectie",title:"De betekenis van een collar",text:"Wat betekent een collar voor jou: vertrouwen, eigenaarschap als fantasiethema, verbinding of alleen esthetiek? Bespreek wanneer het symbool gedragen wordt en wanneer het afgaat.",note:"Een symbool vervangt nooit vrije, actuele toestemming."},
  {id:"f06",kind:"Fetisj & Kink ontdekking",intensity:"Zacht",title:"Masker en anonimiteit",text:"Verken maskers of een anonieme persona als visueel thema. Bepaal vooraf wat iemand nog kan zien, horen en zeggen. Je mag het masker altijd afzetten of de scène verlaten.",note:"Geen blinddoek of beperking van zicht zonder aparte, expliciete afspraak."},
  {id:"f07",kind:"Fetisj & Kink ontdekking",intensity:"Zacht",title:"Textuuratelier",text:"Kies drie stoffen, bijvoorbeeld satijn, katoen en imitatieleer. Rangschik ze van prettig naar liever niet en bespreek of aanraking überhaupt gewenst is. Alleen voelen met toestemming, zonder verrassing.",note:"Stop bij irritatie, pijn of twijfel."},
  {id:"f08",kind:"Fetisj & Kink ontdekking",intensity:"Reflectie",title:"Geluid als trigger voor sfeer",text:"Welke geluiden passen bij jouw kink-esthetiek: een ritmische soundtrack, voetstappen, een zachte stem of stilte? Maak een playlist en spreek af welk volume prettig blijft.",note:"Geluid mag nooit een afgesproken stopsignaal overstemmen."},
  {id:"f09",kind:"Fetisj & Kink ontdekking",intensity:"Reflectie",title:"Geur en associatie",text:"Bespreek of geur onderdeel mag zijn van de sfeer. Kies alleen een vertrouwde, milde optie en vraag naar allergieën, migraine of gevoeligheid. Geen geurproduct wordt onverwacht gebruikt.",note:"Geur is optioneel; overslaan is altijd prima."},
  {id:"f10",kind:"Fetisj & Kink ontdekking",intensity:"Zacht",title:"Uniform & roleplay",text:"Kies een fictieve rol of uniformstijl, zoals ceremonieel, formeel of backstage. Spreek af welke woorden en handelingen bij het rollenspel horen en welke onderwerpen buiten het verhaal blijven.",note:"Fantasie en echte bevoegdheid blijven strikt gescheiden."},
  {id:"f11",kind:"Fetisj & Kink ontdekking",intensity:"Reflectie",title:"Pet play, op jouw voorwaarden",text:"Als volwassen rollenspel met een pet-persona je aanspreekt, bespreek dan de gewenste sfeer, aanspreekvorm en grenzen. Kies ook hoe je uit de rol stapt en hoe je na afloop weer gelijkwaardig contact maakt.",note:"Dit gaat uitsluitend over volwassen, consensueel rollenspel."},
  {id:"f12",kind:"Fetisj & Kink ontdekking",intensity:"Reflectie",title:"Rope aesthetic",text:"Wat spreekt je aan in touw als beeldtaal: patronen, kleur, fotografie of het rituele karakter? Maak desgewenst een moodboard. Deze kaart geeft geen knoop-, fixatie- of suspensie-instructies.",note:"Geen binding of beperking op basis van deze kaart."},
  {id:"f13",kind:"Fetisj & Kink ontdekking",intensity:"Reflectie",title:"Restraint: eerst de afspraken",text:"Bespreek uitsluitend op hoofdlijnen of het idee van boeien of beperking interessant is. Benoem wat absoluut uitgesloten is, hoe iemand direct vrij komt en welk stopsignaal altijd werkt. Zonder kennis en passende voorbereiding blijft het bij gesprek.",note:"Geen improvisatie, druk op gewrichten of beperking van ademhaling."},
  {id:"f14",kind:"Fetisj & Kink ontdekking",intensity:"Zacht",title:"Praise kink",text:"Welke complimenten voelen oprecht en spannend: waardering voor communicatie, inzet, uitstraling of een gekozen rol? Maak een korte lijst met woorden die welkom zijn en woorden die niet bij je passen.",note:"Complimenten zijn uitnodigingen, geen beloning voor gehoorzaamheid."},
  {id:"f15",kind:"Fetisj & Kink ontdekking",intensity:"Stevig in taal",title:"Brat energy",text:"Bespreek speelse tegenspraak en plagerige taal als rollenspel. Kies drie zinnen die leuk voelen en drie die te ver gaan. De ander mag op ieder moment uit de rol stappen.",note:"Geen echte intimidatie, dreiging of straf buiten expliciete afspraken."},
  {id:"f16",kind:"Fetisj & Kink ontdekking",intensity:"Stevig in taal",title:"Protocol op maat",text:"Ontwerp samen een mini-protocol van maximaal drie vrijwillige stappen, zoals een begroeting, een check-in en een afsluitzin. Iedere stap is aanpasbaar en mag worden overgeslagen.",note:"Een protocol geldt alleen binnen de afgesproken context."},
  {id:"f17",kind:"Fetisj & Kink ontdekking",intensity:"Zacht",title:"Service menu",text:"Maak een menu met drie kleine, niet-belastende servicekeuzes: muziek klaarzetten, een drankje aanbieden of een ruimte gezellig maken. De ontvanger kiest, past aan of slaat alles over.",note:"Dienstbaarheid blijft vrijwillig en wederkerig."},
  {id:"f18",kind:"Fetisj & Kink ontdekking",intensity:"Reflectie",title:"Voice & command tone",text:"Welke toon spreekt je aan: rustig, formeel, direct, speels of ceremonieel? Test alleen woorden en zinnen, niet de uitvoering van een opdracht. Geef na iedere zin feedback.",note:"Een stem of persona geeft geen toestemming."},
  {id:"f19",kind:"Fetisj & Kink ontdekking",intensity:"Zacht",title:"Switch: wissel van regie",text:"Bespreek of je soms wilt leiden, volgen of wisselen. Kies een eenvoudig moment waarop je opnieuw afstemt wie welke rol wil, zonder dat eerdere keuzes automatisch doorlopen.",note:"Iedere wissel vraagt een nieuwe, vrije keuze."},
  {id:"f20",kind:"Fetisj & Kink ontdekking",intensity:"Reflectie",title:"Impact play: grenzen bespreken",text:"Als impact play je nieuwsgierig maakt, bespreek dan alleen de fantasie, gewenste intensiteit, absolute no-go's en aftercare. Voer niets uit op basis van deze kaart en zoek deskundige, betrouwbare veiligheidsinformatie voordat je ooit iets overweegt.",note:"Geen lichaamslocaties, technieken of krachtinstructies in deze kaart."},
  {id:"f21",kind:"Fetisj & Kink ontdekking",intensity:"Reflectie",title:"Humiliation: taal met grenzen",text:"Bespreek of vernedering als fantasiethema welkom is, welke woorden verboden zijn en hoe je voorkomt dat rollenspel echte onzekerheden raakt. Spreek een duidelijke uitweg en aftercare af.",note:"Geen discriminatie, bedreiging, trauma-inzet of echte persoonlijke aanvallen."},
  {id:"f22",kind:"Fetisj & Kink ontdekking",intensity:"Reflectie",title:"Voyeurism & privacy",text:"Verken de fantasie van kijken of bekeken worden alleen als gesprek of volledig private, afgesproken scène. Leg vast wie aanwezig mag zijn, wat zichtbaar is en dat filmen of delen een aparte toestemming vereist.",note:"Nooit heimelijk filmen, fotograferen of anderen betrekken."},
  {id:"f23",kind:"Fetisj & Kink ontdekking",intensity:"Zacht",title:"Footwear moodboard",text:"Maak een privé-moodboard rond schoenen, sokken, laarzen of materialen die je esthetisch aanspreken. Bespreek wat je mooi vindt en wat je liever privé houdt.",note:"Geen aanraking of foto van iemand zonder toestemming."},
  {id:"f24",kind:"Fetisj & Kink ontdekking",intensity:"Reflectie",title:"Body worship, met respect",text:"Bespreek welke vorm van waardering welkom is en welke woorden of lichaamsdelen buiten de afspraak blijven. Maak duidelijk dat iemand complimenten mag ontvangen, aanpassen of afwijzen.",note:"Geen opmerkingen over gewicht, littekens of andere gevoelige onderwerpen zonder expliciete uitnodiging."},
];
export const promptLibrary: readonly PromptItem[] = prompts;


const kinds: Array<"Alles" | PromptKind> = ["Alles","Kinky opdrachten","Kinky vragen","Fetisj & Kink ontdekking","Vanille & verbinding","Aftercare"];

type GameRound = { title: string; setup: string; task: string; debrief: string };
type ExperienceGame = { id: string; title: string; subtitle: string; level: string; duration: string; description: string; rounds: GameRound[] };
const experienceGames: ExperienceGame[] = [
 {id:"protocol",title:"The Protocol",subtitle:"Power exchange · Beginner",level:"Beginner",duration:"20–30 min",description:"Bouw een duidelijke D/s-dynamiek op met afgesproken aanspreekvormen, opdrachten en een bewust einde.",rounds:[
  {title:"01 · The Contract",setup:"Ga tegenover elkaar zitten. De leidende partner leest de afspraken rustig voor; de ontvangende partner mag elke regel wijzigen of weigeren.",task:"Spreek één aanspreekvorm, één gewenste vorm van leiding en twee grenzen af. Kies ook een stopwoord en een non-verbaal stopsignaal. Laat ieder de afspraken in eigen woorden herhalen.",debrief:"Vraag: voelt dit als een vrije keuze? Verander of schrap alles waar twijfel over bestaat."},
  {title:"02 · The First Instruction",setup:"De leidende partner gebruikt een kalme, duidelijke stem. Geen geschreeuw, vernedering of onverwachte aanrakingen.",task:"Geef maximaal drie concrete, niet-fysieke opdrachten binnen de afgesproken grenzen, bijvoorbeeld: leg je telefoon weg, kies de soundtrack en beschrijf welke rol je vandaag wilt aannemen. Na elke opdracht wacht je op een duidelijk akkoord.",debrief:"Bespreek welke toon en formulering prettig, spannend of juist niet passend voelde. Een opdracht overslaan heeft geen straf of consequentie."},
  {title:"03 · The Protocol",setup:"Kies samen één klein ritueel, zoals toestemming vragen vóór een volgende stap of een afgesproken begroeting.",task:"Voer het ritueel drie keer rustig uit. De leidende partner checkt tussendoor: groen, geel of rood? Geel betekent pauzeren en heronderhandelen; rood betekent direct stoppen.",debrief:"Beëindig de rollen bewust. Kies aftercare: water, stilte, een gesprek of ruimte. Leg vast wat je volgende keer wilt behouden of aanpassen."}
 ]},
 {id:"command",title:"The Command Room",subtitle:"Dominant language · Intermediate",level:"Intermediate",duration:"25–35 min",description:"Oefen met dominante taal, duidelijke opdrachten en vrijwillige overgave zonder druk of onverwachte escalatie.",rounds:[
  {title:"01 · Set the Tone",setup:"Kies vooraf welke aanspreekvormen en soorten dominante taal welkom zijn. Noteer verboden woorden of thema's.",task:"De leidende partner zegt drie korte, zelfverzekerde zinnen die binnen de afspraken vallen. De ontvangende partner geeft na elke zin feedback met groen, geel of rood. Geen enkele zin verplicht tot een handeling.",debrief:"Welke woorden gaven de gewenste sfeer? Welke woorden moeten uit het script blijven?"},
  {title:"02 · Three Commands",setup:"Kies alleen al goedgekeurde, alledaagse en risicoloze opdrachten. Spreek af dat 'pass' altijd voldoende is.",task:"Geef om de beurt maximaal drie opdrachten, zoals: kies een nummer, ga op een comfortabele plek zitten of beschrijf één behoefte. Wacht na iedere opdracht op een expliciet ja. Accepteer een nee direct en zonder discussie.",debrief:"Bespreek tempo, toon en keuzevrijheid. Was er ergens druk, verwarring of een onverwachte verwachting? Pas het script aan."},
  {title:"03 · Reclaim the Choice",setup:"De ontvangende partner krijgt bewust de regie terug.",task:"De ontvangende partner kiest hoe de scène eindigt: afronden, een rustige check-in doen of stoppen. De leidende partner bevestigt de keuze en bedankt voor de duidelijke communicatie.",debrief:"Sluit af met aftercare en een korte check-in later. Geen punten of beloningen worden toegekend voor het negeren van grenzen."}
 ]},
 {id:"service",title:"The Service Ritual",subtitle:"Service & devotion · Beginner",level:"Beginner",duration:"15–25 min",description:"Maak van vrijwillige dienstbaarheid een persoonlijk ritueel met aandacht, keuze en duidelijke waardering.",rounds:[
  {title:"01 · What Service Means",setup:"Iedereen benoemt wat dienstbaarheid voor hem of haar betekent en wat nadrukkelijk niet gewenst is.",task:"De ontvangende partner kiest één van twee vooraf afgesproken, eenvoudige gebaren, bijvoorbeeld de muziek kiezen of een drankje klaarzetten. De ander vraagt eerst toestemming en voert alleen de gekozen taak uit.",debrief:"Was de taak attent en welkom? Vermijd aannames dat een rol automatisch toegang of gehoorzaamheid geeft."},
  {title:"02 · The Presentation",setup:"Kies een optioneel presentatie- of begroetingsritueel, zoals een buiging, een formele zin of een moment stilte.",task:"Voer het ritueel uit en spreek daarna ieder één zin uit: wat voelde passend en wat wil je veranderen? Herhaal alleen als iedereen dat wil.",debrief:"Een ritueel is een gezamenlijke afspraak, geen verplichting buiten de afgesproken context."},
  {title:"03 · Recognition",setup:"De leidende partner erkent de aandacht en inzet; de ontvangende partner mag aangeven hoe waardering prettig voelt.",task:"Geef één concreet compliment over de zorg, communicatie of aandacht die je zag. Wissel daarna van rol of sluit de ervaring af.",debrief:"Kies aftercare en benoem één ding dat je waardeerde. Vraag toestemming voordat je persoonlijke feedback deelt of bewaart."}
 ]},
 {id:"trust",title:"The Trust Exercise",subtitle:"Boundaries & connection · All levels",level:"All levels",duration:"20–30 min",description:"Een intensieve gespreksgame waarin grenzen, spanning en vertrouwen expliciet worden gemaakt voordat je iets uitvoert.",rounds:[
  {title:"01 · Green / Amber / Red",setup:"Iedereen kiest een stopwoord en een non-verbaal signaal dat ook werkt als spreken lastig wordt.",task:"Noem om de beurt drie categorieën: welkom, misschien na overleg en niet toegestaan. De ander vat samen zonder te onderhandelen. Elke twijfel blijft buiten de scène.",debrief:"Controleer of de lijst klopt en makkelijk terug te vinden is. Geen toestemming betekent niet doorgaan."},
  {title:"02 · The Scenario",setup:"Kies een fictieve, niet-fysieke D/s-situatie, bijvoorbeeld een formeel protocol of een rollenspel met opdrachten.",task:"Speel de situatie twee minuten na met alleen vooraf goedgekeurde taal en eenvoudige handelingen. Stop halverwege bewust voor een check-in en vraag wat aangepast moet worden.",debrief:"Benoem het verschil tussen fantasie, toestemming voor een specifieke handeling en toestemming voor iets anders."},
  {title:"03 · Close with Care",setup:"Laat de rollen los en spreek elkaar weer als gelijken aan.",task:"Iedereen maakt de zin af: 'Op dit moment heb ik behoefte aan…' Kies samen water, rust, praten of ruimte. Plan alleen een vervolg als dat voor beiden welkom is.",debrief:"Een check-in achteraf is geen beoordeling. Geef ruimte voor gemengde gevoelens en verander toekomstige afspraken waar nodig."}
 ]},
 {id:"camera-director",title:"The Camera Director",subtitle:"Photo & video challenges · Intermediate",level:"Intermediate",duration:"15–30 min",description:"Maak een private, cinematic foto- of videoprompt met regie, poses, details en een duidelijke opt-out. Niets wordt automatisch opgenomen of gedeeld.",rounds:[
  {title:"01 · The Frame",setup:"Bespreek eerst wat gefotografeerd mag worden, welke lichaamsdelen of details buiten beeld blijven en of het materiaal uitsluitend privé blijft. Camera blijft uit tot iedereen ja zegt.",task:"De Dom geeft een concrete regie-opdracht: 'Kies een plek met zacht licht. Zet het object of detail dat we hebben afgesproken in beeld. Maak één testfoto van de compositie, zonder herkenbare of intieme details tenzij die expliciet zijn afgesproken.' Bekijk de foto samen en kies bewaren of direct verwijderen.",debrief:"Vraag of de regie prettig voelde en of het beeld binnen de afspraken bleef. Geen foto betekent ook een volwaardige deelname."},
  {title:"02 · The 10-Second Scene",setup:"Kies samen een volledig geklede, niet-expliciete scène: een silhouet, handen die een lint vasthouden, een sleutel, laarzen, handschoenen of een detail van een outfit. Geen gezicht of herkenbare achtergrond zonder expliciete toestemming.",task:"Maak optioneel een clip van maximaal 10 seconden. De Dom geeft drie regie-aanwijzingen: 'Kies je startpositie', 'Beweeg langzaam naar het afgesproken detail' en 'Eindig stil in het licht'. Eerst test je zonder opname; daarna pas opnemen als iedereen opnieuw akkoord is. Geen verborgen opname en geen automatische upload.",debrief:"Bekijk de clip samen, zonder druk om hem te bewaren. Kies privé bewaren, opnieuw opnemen of verwijderen. Deel of upload nooit zonder aparte, expliciete toestemming van iedereen die herkenbaar is."},
  {title:"03 · The Private Premiere",setup:"Iedereen behoudt zeggenschap over eigen beeld, stem, kleding, herkenbaarheid en opslag. Spreek af wie het bestand kan zien en wanneer het wordt verwijderd.",task:"Kies één van drie opties: alleen bekijken op het toestel, bewaren in een afgeschermde privéruimte als die beschikbaar is, of definitief verwijderen. Geef elkaar één compliment over creativiteit of regie, niet over uiterlijk tenzij dat welkom is.",debrief:"Check: voelde de opname vrijwillig en veilig? Leg vast dat toestemming voor maken geen toestemming voor uploaden, delen of hergebruik betekent."}
 ]},
 {id:"ai-dom",title:"AI Dom · The Director",subtitle:"AI-led roleplay · Personalised prompts",level:"Adaptive",duration:"10–30 min",description:"Een dominante AI-persona geeft duidelijke, aanpasbare opdrachten en reageert op je gekozen intensiteit. Dit is de begeleide game-ervaring; live AI-chat vereist een aangesloten AI-backend.",rounds:[
  {title:"01 · Choose Your Dynamic",setup:"Kies de gewenste aanspreekvorm, toon (kalm, streng of plagerig), intensiteit en onderwerpen die verboden terrein zijn. Stel stopwoord en pauze-/stopknop in voordat de rol begint.",task:"AI Dom opent met: 'Welkom. Jij kiest de grenzen; ik geef de richting. Kies je toon en intensiteit, en vertel me wat vandaag buiten de scène blijft.' Selecteer alleen wat bij je past. Geen keuze wordt als toestemming geïnterpreteerd.",debrief:"Controleer de instellingen. Als een onderwerp niet expliciet is goedgekeurd, blijft het buiten het spel."},
  {title:"02 · The Command Sequence",setup:"De Dom-rol gebruikt alleen de vooraf gekozen toon en goedgekeurde onderwerpen. Iedere opdracht moet overslaanbaar zijn.",task:"Voorbeeldscript: 'Sta even stil en kies je houding als dat comfortabel voelt. Beschrijf daarna in één zin wat je van deze scène verwacht.' Volgende stap: 'Kies één van mijn twee veilige opdrachten, of zeg PASS.' De speler kan aanpassen, pauzeren of stoppen; er volgt geen straf voor grenzen.",debrief:"Na elke opdracht kiest de speler groen, geel of rood. Geel pauzeert de scène voor aanpassing; rood beëindigt de scène onmiddellijk."},
  {title:"03 · The Debrief",setup:"De AI Dom verlaat de rol zodra de speler op Stop drukt of de ronde eindigt.",task:"Afsluitende tekst: 'De scène is voorbij. Je hoeft niets te bewijzen. Wil je rust, een korte reflectie of de ervaring afsluiten zonder vragen?' Kies aftercare en geef alleen feedback die je wilt delen.",debrief:"Een echte AI Dom-chat moet server-side grenzen, leeftijdspoort, consent-instellingen en stopcontrole gebruiken. Deze voorbeeldscène doet niet alsof live AI of opgeslagen chat al is aangesloten."}
 ]},
 {id:"boss-mode",title:"BOSS MODE · The Five Trials",subtitle:"Five-step focused experience",level:"Focused",duration:"15–25 min",description:"Een intensievere focusronde in vijf fasen: intentie, keuze, grenzen, herziening en aftercare. Geen fysieke escalatie en nooit belonen dat iemand over grenzen gaat.",rounds:[
  {title:"01 · The Invitation",setup:"Begin buiten de rol. Iedereen kiest vrijwillig een sfeer en benoemt wat vandaag buiten de ervaring blijft.",task:"De leidende partner doet één concreet voorstel en vraagt expliciet of het welkom is. Een nee, stilte of twijfel betekent dat de stap niet doorgaat.",debrief:"Wat maakt de uitnodiging duidelijk en vrij van druk? Pas de formulering aan als dat helpt."},
  {title:"02 · The Choice",setup:"Kies twee eenvoudige, vooraf goedgekeurde opties en bied ook een derde optie: iets anders of niets doen.",task:"De ontvanger kiest zelf, past aan of past volledig. De leidende partner bevestigt de keuze zonder overreding.",debrief:"Was de keuze echt vrij? Voeg geen punten toe voor gehoorzaamheid of het negeren van twijfel."},
  {title:"03 · The Boundary",setup:"Neem een moment om een harde grens, een misschien en een gewenst signaal te bevestigen.",task:"Herhaal de afspraken in eigen woorden. Oefen één keer een pauzesignaal en stop direct zodra het wordt gebruikt.",debrief:"Bij onduidelijkheid blijft de betreffende activiteit buiten de scène. Er is geen plicht om een grens toe te lichten."},
  {title:"04 · The Reframe",setup:"Kies alleen een voorstel dat al binnen de afgesproken grenzen valt. De moeilijkheid zit in afstemmen, niet in intensiteit.",task:"Bespreek of je wilt doorgaan, een detail wijzigen, pauzeren of afronden. Ga alleen door met een duidelijke, vrijwillige ja.",debrief:"Noem één aanpassing die de ervaring veiliger of prettiger maakte. PASS en STOP kosten niets en leveren geen straf op."},
  {title:"05 · The Aftercare",setup:"De rollen verlaten de scène zodra iemand dat aangeeft. Haal de timer of prestatieverwachting weg.",task:"Iedereen kiest eventueel water, rust, stilte, een gesprek of ruimte. Geef alleen feedback die je vrijwillig wilt delen.",debrief:"Bevestig dat de ervaring klaar is. Een latere check-in gebeurt alleen als die welkom is; noteer geen gevoelige details zonder toestemming."}
 ]},
 {id:"brat-playbook",title:"The Brat's Playbook",subtitle:"Brat dynamics · Intermediate",level:"Intermediate",duration:"20–30 min",description:"Speel met uitdagende energie, speelse tegenspraak en duidelijke afspraken. De spanning zit in timing en taal, nooit in echte straf of druk.",rounds:[
  {title:"01 · Define the Game",setup:"Bespreek wat speelse weerstand voor ieder betekent. Kies woorden, thema's en situaties die welkom zijn en benoem wat absoluut buiten het spel blijft.",task:"Maak samen twee korte lijsten: drie plagerige zinnen die welkom zijn en drie die niet gebruikt mogen worden. Kies ook een neutrale zin waarmee iedereen direct uit de rol stapt.",debrief:"Voelt het onderscheid tussen spel en werkelijkheid helder? Pas woorden aan zodra er twijfel is."},
  {title:"02 · The Playful Exchange",setup:"Kies één van de vooraf goedgekeurde zinnen en spreek af wie de speelse rol opent. Houd de uitwisseling verbaal en kort.",task:"Wissel maximaal drie speelse replieken uit. Na iedere repliek kan de ontvanger groen, geel, rood of PASS aangeven. Geel betekent pauzeren en de toon aanpassen; rood beëindigt de scène.",debrief:"Welke toon voelde speels en welke kwam te dichtbij? Schrap alles wat niet prettig landde, zonder discussie."},
  {title:"03 · Reset the Dynamic",setup:"Beëindig bewust de rollen met de afgesproken exit-zin. Niemand hoeft de energie vast te houden buiten de scène.",task:"Iedereen benoemt één ding dat leuk werkte en één aanpassing voor een volgende keer. Kies samen of je wilt afronden, rustig napraten of direct stoppen.",debrief:"Bevestig dat er geen echte straf, schuld of consequentie aan PASS of STOP verbonden is. Kies passende aftercare."}
 ]},
 {id:"velvet-protocol",title:"The Velvet Protocol",subtitle:"Praise kink · Ritual & devotion",level:"Beginner",duration:"15–25 min",description:"Ontdek praise, ceremonie en symbolische toewijding met woorden en kleine rituelen die samen gekozen worden.",rounds:[
  {title:"01 · The Words That Land",setup:"Bespreek welke complimenten welkom zijn: waardering voor communicatie, stijl, aandacht, creativiteit of een gekozen rol. Benoem ook woorden en onderwerpen die niet gebruikt mogen worden.",task:"Iedereen kiest drie zinnen die oprecht en prettig zouden voelen. Lees alleen een zin voor nadat de ander heeft aangegeven dat die vandaag welkom is. Een compliment hoeft niet verdiend te worden.",debrief:"Welke woorden voelden persoonlijk en respectvol? Verwijder formuleringen die als druk, beoordeling of beloning kunnen klinken."},
  {title:"02 · A Ritual of Choice",setup:"Kies een klein symbolisch ritueel, zoals een begroeting, een afgesproken titel of het neerleggen van een voorwerp. Het ritueel blijft optioneel.",task:"Voer het gekozen ritueel één keer uit en vraag daarna of het betekenisvol voelde. Deelnemers mogen het aanpassen, vervangen of overslaan.",debrief:"Wat symboliseerde het ritueel voor ieder? Spreek af wanneer het begint en eindigt, zodat het niet automatisch buiten de scène geldt."},
  {title:"03 · Recognition & Release",setup:"Laat de rol langzaam los en spreek elkaar weer buiten de dynamiek aan.",task:"Geef elkaar één concrete waardering voor aandacht of duidelijke communicatie. Kies daarna bewust voor afronden, stilte, praten of een andere aftercare-optie.",debrief:"Waardering is geen score en schept geen verplichting. Bespreek alleen wat ieder vrijwillig wil meenemen."}
 ]},
 {id:"sensory-atelier",title:"The Sensory Atelier",subtitle:"Sensory preferences · All levels",level:"All levels",duration:"15–20 min",description:"Bouw een persoonlijke sfeerkaart rond textuur, geluid, licht en geur. Deze ervaring draait om voorkeuren ontdekken, niet om onverwachte prikkels.",rounds:[
  {title:"01 · The Sensory Map",setup:"Bespreek eerst gevoeligheden, allergieën, migraine-triggers en prikkels die je liever vermijdt. Je hoeft niets fysiek uit te proberen.",task:"Kies per categorie één voorkeur: zacht of stevig materiaal, muziek of stilte, warm of neutraal licht, geur of geurloos. Zet er steeds bij: graag, misschien of liever niet.",debrief:"Welke voorkeuren waren verrassend of nieuw? Onzeker blijft 'misschien' en wordt niet automatisch een ja."},
  {title:"02 · Curate the Atmosphere",setup:"Kies samen maximaal twee sfeer-elementen uit de lijst die allebei prettig vinden. Geen geur, aanraking of verandering van licht als verrassing.",task:"Maak een playlist, moodboard of korte beschrijving van de gewenste setting. Als je iets in de ruimte aanpast, vraag je eerst opnieuw of dat welkom is.",debrief:"Welke elementen hielpen en welke waren overbodig? Houd rekening met comfort en de mogelijkheid om alles direct uit te zetten."},
  {title:"03 · Keep Your Preferences",setup:"Rond de ontdekking af zonder de gekozen voorkeuren als toestemming voor toekomstige sessies te behandelen.",task:"Iedereen kiest één element om te bewaren als idee en één element dat niet opnieuw hoeft. Je mag ook niets opslaan of delen.",debrief:"Voorkeuren kunnen per dag verschillen. Vraag opnieuw en bewaar persoonlijke of gevoelige antwoorden alleen met expliciete toestemming."}
 ]},
];

const roundChallengeVariants: Record<string, string[]> = {
 "protocol-0": ["Laat de speler zelf één protocolregel formuleren en vraag de Dom die letterlijk te herhalen.", "Kies samen een openingszin en oefen die tweemaal: eerst buiten de rol, daarna alleen als beiden dat willen.", "Laat de speler één afspraak kiezen die deze ronde extra duidelijk wordt nageleefd."],
 "protocol-1": ["Geef één opdracht over muziek of sfeer en wacht op een expliciet akkoord.", "Vraag de speler een veilige voorkeur te kiezen uit twee opties en bevestig de keuze rustig.", "Gebruik een afgesproken aanspreekvorm en vraag na de opdracht of die nog prettig voelt."],
 "protocol-2": ["Laat de speler het ritueel afronden met een eigen gekozen zin en een check-in.", "Wissel de volgorde van het ritueel en de reflectie, mits beiden akkoord zijn.", "Sluit af met een korte waardering voor duidelijke communicatie en kies aftercare."],
 "command-0": ["Kies een formele aanspreekvorm en test die met drie verschillende, vooraf goedgekeurde zinnen.", "De Dom beschrijft de gewenste sfeer in één zin; de speler kiest wat behouden of aangepast wordt.", "Spreek één verboden woord af en laat de Dom een alternatieve formulering gebruiken."],
 "command-1": ["Geef één creatieve opdracht rond muziek, een voorwerp of een korte reflectie.", "Bied twee veilige taken aan en laat de speler kiezen, aanpassen of passen.", "Geef de instructie in een andere afgesproken toon en check of die beter werkt."],
 "command-2": ["De speler kiest een eigen eindzin waarmee de rol wordt afgesloten.", "De speler geeft de Dom één concrete aanwijzing voor een betere volgende ronde.", "Rond af met groen/geel/rood en kies samen of er aftercare nodig is."],
 "service-0": ["Kies een servicehandeling uit een lijst van drie kleine, veilige gebaren.", "Vraag welke vorm van aandacht welkom is: praktisch, creatief of verbaal.", "Laat de speler zelf een attent gebaar bedenken en vraag vóór uitvoering toestemming."],
 "service-1": ["Maak een optioneel begroetingsritueel met een voorwerp of afgesproken zin.", "Laat de speler twee mogelijke rituelen vergelijken en er één kiezen of beide afwijzen.", "Verander één detail van het ritueel en check of het nog steeds betekenisvol voelt."],
 "service-2": ["Geef waardering voor aandacht, communicatie of creativiteit, niet voor gehoorzaamheid op zich.", "Laat beide spelers één ding benoemen dat ze van de ander geleerd hebben.", "Sluit af met een zelfgekozen aftercare-optie en bespreek wat je wilt bewaren."],
 "trust-0": ["Bespreek een grens rond taal, aanraking en privacy afzonderlijk.", "Laat iedereen één 'misschien' omzetten naar ja, nee of eerst meer informatie.", "Oefen één keer met pauzeren en hervatten nadat een afspraak is verduidelijkt."],
 "trust-1": ["Speel een formele begroeting of een veilige opdrachtenscène van maximaal twee minuten.", "Oefen een rollenspel waarin de speler een opdracht aanpast en de Dom dat direct respecteert.", "Laat de Dom drie mogelijke opdrachten noemen; de speler kiest alleen wat welkom is."],
 "trust-2": ["Iedereen kiest één aftercare-optie en mag die zonder uitleg veranderen.", "Geef een korte terugkoppeling: één prettig detail en één aanpassing voor later.", "Sluit af met de vraag: wil je afronden, pauzeren of een vervolg plannen?"],
 "camera-director-0": ["Maak een testcompositie van een afgesproken rekwisiet en controleer de achtergrond op herkenbare details.", "Kies samen tussen close-up, zijaanzicht of silhouet; maak pas een foto na een nieuwe ja.", "Laat de speler zelf de kadrering bepalen en vraag de Dom alleen om feedback als die welkom is."],
 "camera-director-1": ["Film maximaal tien seconden van een afgesproken object met één langzame camerabeweging.", "Maak eerst een proefronde zonder opname; start daarna alleen na opnieuw bevestigde toestemming.", "Kies een beginbeeld, één beweging en een eindbeeld; controleer daarna samen of de clip bewaard mag worden."],
 "camera-director-2": ["Bekijk het materiaal één keer en kies bewust bewaren, opnieuw maken of verwijderen.", "Controleer metadata, achtergrond en herkenbaarheid voordat je besluit iets privé te bewaren.", "Bevestig afzonderlijk toestemming voor opslag en voor eventueel delen; standaard is niet delen."],
 "ai-dom-0": ["Laat de speler eerst toon, aanspreekvorm en drie grenzen kiezen voordat de persona spreekt.", "Begin met een korte check-in en laat de speler één thema voor deze ronde selecteren.", "Laat de AI Dom de afspraken samenvatten en vraag de speler of de samenvatting klopt."],
 "ai-dom-1": ["Geef één korte opdracht met twee veilige keuzes en een expliciete PASS-optie.", "Bied een service-, reflectie- of creatieve opdracht aan; laat de speler kiezen zonder druk.", "Vraag na één opdracht of de toon kalmer, strenger, speelser of helemaal uit moet."],
 "ai-dom-2": ["Laat de speler kiezen tussen aftercare, reflectie of meteen afsluiten.", "Vraag één optionele feedbackvraag en bied daarnaast een knop om niets te delen.", "Beëindig de rol expliciet en wis tijdelijke prompts als de speler daarvoor kiest."]
};



const englishGameCopy: Record<string, { description: string; rounds: Array<{ title: string; setup: string; task: string; debrief: string }> }> = {
  protocol: { description: "Build a clear D/s dynamic with agreed forms of address, tasks and a thoughtful ending.", rounds: [
    {title:"01 · The Contract",setup:"Sit facing each other. The leading partner calmly reads the agreements; the receiving partner may change or refuse any rule.",task:"Agree on one form of address, one preferred style of guidance and two boundaries. Choose a safeword and a non-verbal stop signal. Each person repeats the agreements in their own words.",debrief:"Ask: does this feel freely chosen? Change or remove anything that feels uncertain."},
    {title:"02 · The First Instruction",setup:"The leading partner uses a calm, clear voice. No shouting, humiliation or unexpected touch.",task:"Give up to three clear, non-physical instructions within the agreed boundaries, such as putting away a phone, choosing the soundtrack or describing the role you want today. Wait for clear agreement after each instruction.",debrief:"Discuss which tone and wording felt comfortable, exciting or unsuitable. Skipping a task has no penalty or consequence."},
    {title:"03 · The Protocol",setup:"Choose one small ritual together, such as asking permission before the next step or using an agreed greeting.",task:"Perform the ritual calmly three times. Check in between: green, yellow or red? Yellow means pause and renegotiate; red means stop immediately.",debrief:"Consciously end the roles. Choose aftercare: water, quiet, conversation or space. Note what to keep or change next time."}
  ]},
  command: { description: "Practise dominant language, clear instructions and freely chosen surrender without pressure or unexpected escalation.", rounds: [
    {title:"01 · Set the Tone",setup:"Agree in advance on forms of address and types of dominant language that are welcome. List any forbidden words or themes.",task:"The leading partner says three short, confident lines within the agreement. After each line, the receiving partner responds green, yellow or red. No line obliges anyone to act.",debrief:"Which words created the desired atmosphere? Which words should stay out of the script?"},
    {title:"02 · Three Commands",setup:"Choose only approved, everyday, low-risk tasks. Agree that saying “pass” is always enough.",task:"Take turns giving up to three tasks, such as choosing a song, sitting somewhere comfortable or naming one need. Wait for an explicit yes each time. Accept no immediately, without debate.",debrief:"Discuss pace, tone and freedom of choice. Was there any pressure, confusion or unexpected expectation? Adjust the script."},
    {title:"03 · Reclaim the Choice",setup:"The receiving partner deliberately takes the lead again.",task:"The receiving partner chooses how the scene ends: finish, have a calm check-in or stop. The leading partner confirms the choice and thanks them for communicating clearly.",debrief:"Finish with aftercare and a brief later check-in. No points or rewards are given for ignoring boundaries."}
  ]},
  service: { description: "Turn voluntary service into a personal ritual built around attention, choice and appreciation.", rounds: [
    {title:"01 · What Service Means",setup:"Each person describes what service means to them and what they explicitly do not want.",task:"The receiving partner chooses one of two pre-agreed, simple gestures, such as choosing music or preparing a drink. The other asks permission first and performs only the selected task.",debrief:"Did the task feel thoughtful and welcome? A role never automatically grants access or obedience."},
    {title:"02 · The Presentation",setup:"Choose an optional presentation or greeting ritual, such as a bow, a formal phrase or a moment of silence.",task:"Perform the ritual, then each person says what felt right and what they would change. Repeat only if everyone wants to.",debrief:"A ritual is a shared agreement, not an obligation outside the agreed context."},
    {title:"03 · Recognition",setup:"The leading partner acknowledges the care and effort; the receiving partner can say what kind of appreciation feels good.",task:"Give one specific compliment about care, communication or attention. Then switch roles or close the experience.",debrief:"Choose aftercare and name one thing you appreciated. Ask permission before sharing or saving personal feedback."}
  ]},
  trust: { description: "A focused conversation game that makes boundaries, tension and trust explicit before acting.", rounds: [
    {title:"01 · Green / Amber / Red",setup:"Each person chooses a safeword and a non-verbal signal that also works when speaking is difficult.",task:"Take turns naming three categories: welcome, maybe after discussion, and not allowed. The other person summarises without negotiating. Anything uncertain stays outside the scene.",debrief:"Check that the list is accurate and easy to find. No consent means do not proceed."},
    {title:"02 · The Scenario",setup:"Choose a fictional, non-physical D/s situation, such as a formal protocol or a roleplay with instructions.",task:"Act out the situation for two minutes using only pre-approved language and simple actions. Pause halfway for a check-in and ask what should change.",debrief:"Discuss the difference between fantasy, consent to a specific action and consent to something else."},
    {title:"03 · Close with Care",setup:"Leave the roles behind and address each other as equals again.",task:"Each person completes: “Right now, I need…” Choose water, rest, talking or space together. Plan a follow-up only if both welcome it.",debrief:"A debrief is not a performance review. Make room for mixed feelings and update future agreements when needed."}
  ]},
  "camera-director": { description: "Create a private, cinematic photo or video prompt with clear direction, consent and an easy opt-out.", rounds: [
    {title:"01 · The Frame",setup:"Agree what may be photographed, which body parts or details stay out of frame, and whether the material remains private. The camera stays off until everyone says yes.",task:"The Dom gives a clear direction: choose soft light, frame the agreed object or detail, and take one test photo without identifying or intimate details unless explicitly agreed. Review it together and choose to keep or delete it.",debrief:"Ask whether the direction felt comfortable and the image stayed within the agreement. Taking no photo is also full participation."},
    {title:"02 · The 10-Second Scene",setup:"Choose a fully clothed, non-explicit scene together: a silhouette, hands holding a ribbon, a key, boots, gloves or an outfit detail. No face or identifying background without explicit consent.",task:"Optionally record a clip up to 10 seconds. Give three directions: choose your starting position, move slowly toward the agreed detail, then finish still in the light. Rehearse without recording first; record only after renewed agreement. No hidden recording or automatic upload.",debrief:"Review together without pressure to keep it. Choose private storage, re-recording or deletion. Never share or upload without separate, explicit consent from everyone identifiable."},
    {title:"03 · The Private Premiere",setup:"Everyone controls their own image, voice, clothing, identifiability and storage. Agree who can view the file and when it will be deleted.",task:"Choose one option: view only on this device, keep it in a protected private space if available, or permanently delete it. Compliment creativity or direction, not appearance unless that is welcome.",debrief:"Check whether recording felt voluntary and safe. Consent to create a file is not consent to upload, share or reuse it."}
  ]},
  "ai-dom": { description: "A Dom persona offers clear, adjustable tasks and responds to your chosen intensity. Live AI chat still requires a connected AI backend.", rounds: [
    {title:"01 · Choose Your Dynamic",setup:"Choose your form of address, tone (calm, strict or teasing), intensity and off-limit topics. Set a safeword and pause/stop control before roleplay begins.",task:"AI Dom opens: “Welcome. You choose the boundaries; I set the direction. Choose your tone and intensity, and tell me what stays outside the scene today.” Select only what suits you. No choice is treated as consent.",debrief:"Review the settings. Anything not explicitly approved stays outside the game."},
    {title:"02 · The Command Sequence",setup:"The Dom role uses only the chosen tone and approved topics. Every task must be skippable.",task:"Example: “Pause for a moment and choose a comfortable posture if you wish. Then describe in one sentence what you want from this scene.” Next: “Choose one of my two safe tasks, or say PASS.” You can change, pause or stop; boundaries never bring punishment.",debrief:"After each task, choose green, yellow or red. Yellow pauses the scene for adjustment; red ends it immediately."},
    {title:"03 · The Debrief",setup:"The AI Dom leaves role as soon as the player presses Stop or the round ends.",task:"Closing line: “The scene is over. You have nothing to prove. Would you like quiet, a short reflection, or to finish without questions?” Choose aftercare and share only the feedback you want to share.",debrief:"A real AI Dom chat needs server-side safety boundaries, an age gate, consent settings and stop controls. This sample does not pretend live AI or saved chat is already connected."}
  ]},
  "boss-mode": { description: "A focused five-stage experience: intention, choice, boundaries, adjustment, and aftercare. No physical escalation and no reward for crossing a boundary.", rounds: [
    {title:"01 · The Invitation",setup:"Begin outside the role. Everyone freely chooses a mood and names what stays outside the experience today.",task:"The leading partner makes one clear proposal and explicitly asks whether it is welcome. A no, silence, or uncertainty means the step does not happen.",debrief:"What makes the invitation clear and free from pressure? Adjust the wording if helpful."},
    {title:"02 · The Choice",setup:"Choose two simple, pre-approved options and always offer a third: something else or nothing at all.",task:"The receiving partner chooses, adapts, or passes completely. The leading partner confirms the choice without persuasion.",debrief:"Was the choice genuinely free? Never award points for obedience or ignoring uncertainty."},
    {title:"03 · The Boundary",setup:"Take a moment to confirm one hard boundary, one maybe, and the signal everyone can use.",task:"Repeat the agreements in your own words. Practise a pause signal once and stop immediately when it is used.",debrief:"Anything unclear stays outside the scene. No one is required to explain a boundary."},
    {title:"04 · The Reframe",setup:"Choose only an option that already fits the agreements. The challenge is alignment, not intensity.",task:"Discuss whether to continue, change one detail, pause, or finish. Continue only with a clear, voluntary yes.",debrief:"Name one adjustment that made the experience safer or more comfortable. Passing or stopping has no cost or penalty."},
    {title:"05 · The Aftercare",setup:"Leave the roles whenever anyone signals. Remove the timer or any performance expectation.",task:"Each person may choose water, rest, silence, conversation, or space. Share only feedback you freely wish to share.",debrief:"Confirm the experience is over. A later check-in happens only if welcomed; do not record sensitive details without consent."}
  ]},
  "brat-playbook": { description: "Play with challenging energy, playful resistance, and clear agreements. The tension comes from timing and language, never real punishment or pressure.", rounds: [
    {title:"01 · Define the Game",setup:"Discuss what playful resistance means to each of you. Choose welcome words, themes, and situations, and name what stays outside the game.",task:"Make two short lists together: three teasing lines that are welcome and three that must not be used. Choose a neutral phrase that lets anyone step out of role immediately.",debrief:"Does the line between play and reality feel clear? Change any wording as soon as there is uncertainty."},
    {title:"02 · The Playful Exchange",setup:"Choose one pre-approved line and agree who opens the playful role. Keep the exchange verbal and brief.",task:"Exchange up to three playful replies. After each one, the receiver may say green, yellow, red, or PASS. Yellow means pause and adjust the tone; red ends the scene.",debrief:"Which tone felt playful, and which came too close? Remove anything that did not land well, without debate."},
    {title:"03 · Reset the Dynamic",setup:"End the roles deliberately with the agreed exit phrase. Nobody has to maintain the energy outside the scene.",task:"Each person names one thing that worked and one adjustment for next time. Decide together whether to finish, talk quietly, or stop now.",debrief:"Confirm that PASS and STOP carry no real punishment, guilt, or consequence. Choose suitable aftercare."}
  ]},
  "velvet-protocol": { description: "Explore praise, ceremony, and symbolic devotion through words and small rituals chosen together.", rounds: [
    {title:"01 · The Words That Land",setup:"Discuss which compliments are welcome: appreciation for communication, style, attention, creativity, or a chosen role. Name words and topics that must stay out.",task:"Each person chooses three phrases that would feel sincere and welcome. Read a phrase only after the other person confirms it is welcome today. A compliment never has to be earned.",debrief:"Which words felt personal and respectful? Remove wording that sounds like pressure, judgement, or a reward."},
    {title:"02 · A Ritual of Choice",setup:"Choose a small symbolic ritual, such as a greeting, agreed title, or placing an object down. The ritual remains optional.",task:"Try the chosen ritual once and ask whether it felt meaningful. Anyone may adapt, replace, or skip it.",debrief:"What did the ritual symbolise for each person? Agree when it begins and ends so it does not automatically apply outside the scene."},
    {title:"03 · Recognition & Release",setup:"Let the roles go deliberately and address each other outside the dynamic again.",task:"Offer one specific appreciation for attention or clear communication. Then choose to finish, sit quietly, talk, or take another aftercare option.",debrief:"Appreciation is not a score and creates no obligation. Discuss only what each person freely wants to carry forward."}
  ]},
  "sensory-atelier": { description: "Build a personal atmosphere map around texture, sound, light, and scent. This experience is about discovering preferences, never unexpected stimulation.", rounds: [
    {title:"01 · The Sensory Map",setup:"First discuss sensitivities, allergies, migraine triggers, and stimuli you prefer to avoid. Nothing needs to be physically tested.",task:"Choose one preference in each category: soft or firm material, music or silence, warm or neutral light, scented or scent-free. Mark each as welcome, maybe, or not for me.",debrief:"Which preferences were new or surprising? Uncertainty stays 'maybe' and is never treated as a yes."},
    {title:"02 · Curate the Atmosphere",setup:"Choose up to two atmosphere elements that everyone likes. No scent, touch, or lighting change should be introduced as a surprise.",task:"Create a playlist, moodboard, or short description of the desired setting. If you change anything in the room, ask again first.",debrief:"Which elements helped and which were unnecessary? Keep comfort and the ability to switch everything off in mind."},
    {title:"03 · Keep Your Preferences",setup:"Finish the exploration without treating today's preferences as consent for future sessions.",task:"Each person chooses one element to keep as an idea and one they do not need to revisit. You may also choose not to save or share anything.",debrief:"Preferences can change from day to day. Ask again, and store personal or sensitive answers only with explicit consent."}
  ]},

  protocol: { description: "Build a clear D/s dynamic with agreed forms of address, tasks, and a thoughtful ending.", rounds: [
    {title:"01 · The Contract",setup:"Sit facing each other. The leading partner calmly reads the agreements; the receiving partner may change or refuse any rule.",task:"Agree on one form of address, one preferred style of guidance, and two boundaries. Choose a safeword and a non-verbal stop signal. Each person repeats the agreements in their own words.",debrief:"Ask whether this feels freely chosen. Change or remove anything that feels uncertain."},
    {title:"02 · The First Instruction",setup:"The leading partner uses a calm, clear voice. No shouting, humiliation, or unexpected touch.",task:"Give up to three clear, non-physical prompts within the agreements, such as putting a phone away, choosing the soundtrack, or describing today's preferred role. Wait for a clear yes after each prompt.",debrief:"Discuss which tone and wording felt comfortable, exciting, or unsuitable. Skipping a prompt has no penalty."},
    {title:"03 · The Protocol",setup:"Choose one small ritual together, such as asking before a next step or using an agreed greeting.",task:"Repeat the ritual up to three times, checking in between: green, yellow, or red. Yellow means pause and renegotiate; red means stop immediately.",debrief:"End the roles deliberately. Choose aftercare: water, quiet, conversation, or space. Note only what you freely want to keep for next time."}
  ]},
  command: { description: "Explore dominant language, clear prompts, and voluntary surrender without pressure or unexpected escalation.", rounds: [
    {title:"01 · Set the Tone",setup:"Choose in advance which forms of address and styles of dominant language are welcome. Write down forbidden words or themes.",task:"The leading partner says three short, confident lines within the agreement. After each line, the receiver gives green, yellow, or red feedback. No line requires an action.",debrief:"Which words created the desired atmosphere? Which words should stay out of the script?"},
    {title:"02 · Three Commands",setup:"Choose only everyday, low-risk prompts that were already approved. Agree that PASS is always enough.",task:"Take turns offering up to three prompts, such as choosing a song, sitting somewhere comfortable, or describing one need. Wait for explicit agreement each time. Accept no immediately and without debate.",debrief:"Discuss pace, tone, and freedom of choice. Was there any pressure, confusion, or unexpected expectation? Adjust the script."},
    {title:"03 · Reclaim the Choice",setup:"The receiving partner deliberately takes the lead again.",task:"The receiving partner chooses how the scene ends: finish, have a calm check-in, or stop. The leading partner confirms the choice and thanks them for communicating clearly.",debrief:"Close with aftercare and an optional later check-in. Never reward ignoring boundaries."}
  ]},
  service: { description: "Turn voluntary service into a personal ritual built on attention, choice, and clear appreciation.", rounds: [
    {title:"01 · What Service Means",setup:"Each person explains what service means to them and what they do not want it to mean.",task:"The receiving partner chooses one of two previously agreed, simple gestures, such as choosing music or preparing a drink. Ask first and do only the selected task.",debrief:"Did the gesture feel thoughtful and welcome? A role never grants automatic access or obedience."},
    {title:"02 · The Presentation",setup:"Choose an optional presentation or greeting ritual, such as a bow, a formal phrase, or a moment of silence.",task:"Try the ritual once, then each person says what felt fitting and what they would change. Repeat only if everyone wants to.",debrief:"A ritual is a shared agreement, not an obligation outside its agreed context."},
    {title:"03 · Recognition",setup:"The leading partner acknowledges the attention and effort. The receiving partner may say how appreciation feels best.",task:"Give one specific compliment about care, communication, or attention. Then switch roles or close the experience.",debrief:"Choose aftercare and name one thing you appreciated. Ask before sharing or saving personal feedback."}
  ]},
  trust: { description: "A focused conversation game that makes boundaries, anticipation, and trust explicit before anything is acted on.", rounds: [
    {title:"01 · Green / Amber / Red",setup:"Everyone chooses a safeword and a non-verbal signal that also works if speaking becomes difficult.",task:"Take turns naming three categories: welcome, maybe after discussion, and not allowed. The other person summarises without negotiating. Anything uncertain stays outside the scene.",debrief:"Check that the list is accurate and easy to find. No consent means do not proceed."},
    {title:"02 · The Scenario",setup:"Choose a fictional, non-physical D/s situation, such as a formal protocol or a roleplay with simple prompts.",task:"Act out the scenario for two minutes using only pre-approved language and simple actions. Pause halfway for a check-in and ask what should change.",debrief:"Discuss the difference between fantasy, consent to one specific action, and consent to something else."},
    {title:"03 · Close with Care",setup:"Leave the roles and address each other as equals again.",task:"Each person finishes the sentence: 'Right now, I need…' Choose water, rest, conversation, or space. Plan a follow-up only if both welcome it.",debrief:"A debrief is not a performance review. Make room for mixed feelings and adjust future agreements if needed."}
  ]},
};
const localizeGame = (game: ExperienceGame, language: "nl" | "en"): ExperienceGame => {
  if (language === "nl") return game;
  const copy = englishGameCopy[game.id];
  return copy ? { ...game, description: copy.description, rounds: copy.rounds } : game;
};

export default function PromptLibrary({ onBack, onComplete, onCaptureAssignment, onSafetyAction, experienceStartBlockedReason, onRequestConsent, playerId = "local-profile", remoteProfileId = null, language = "nl" }: { onBack: () => void; onComplete: (chapterId?: string) => void; onCaptureAssignment?: (assignment: { title: string; task: string }) => void; onSafetyAction?: (action: "pause" | "resume" | "stop") => boolean | void; experienceStartBlockedReason: GuidedExperienceBlockReason; onRequestConsent: () => void; playerId?: string; remoteProfileId?: string | null; language?: "nl" | "en" }) {
  const t = (nl: string, en: string) => language === "nl" ? nl : en;
  const speechLocale = language === "nl" ? "nl-NL" : "en-US";
  const getCurrentVoiceSafetyIntent = (spoken: string) => {
    const plan = readSafetyPlan(playerId);
    return getVoiceSafetyIntent(spoken, language, { stopWord: plan.safeword, pauseWord: plan.amberSignal });
  };
  const historyKey = `afterhours.prompt-history.v2:${playerId}`;
  const gameHistoryKey = `afterhours.game-variant-history.v1:${playerId}`;
  const domPreferenceKey = `afterhours.dom-preference.v1:${playerId}`;
  const [selectedDom, setSelectedDom] = useState<"masculine" | "feminine">(() => { try { return localStorage.getItem(domPreferenceKey) === "masculine" ? "masculine" : "feminine"; } catch { return "feminine"; } });
  const [kind, setKind] = useState<(typeof kinds)[number]>("Alles");
  const [mode, setMode] = useState<"games" | "cards">("games");
  const [sessionMode, setSessionMode] = useState<SessionModeId | null>(null);
  const [activeStoryChapter, setActiveStoryChapter] = useState<number | null>(null);
  const [activeGame, setActiveGame] = useState<string | null>(null);
  const [gameRound, setGameRound] = useState(0);
  const [completedBossSteps, setCompletedBossSteps] = useState<number[]>([]);
  const [bossStatusMessage, setBossStatusMessage] = useState("");
  const [selectedPromptId, setSelectedPromptId] = useState<string | null>(null);
  const [seenPromptIds, setSeenPromptIds] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(historyKey) || "[]").filter((id: unknown) => typeof id === "string"); } catch { return []; } });
  const [seenGameVariants, setSeenGameVariants] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem(gameHistoryKey) || "[]").filter((id: unknown) => typeof id === "string"); } catch { return []; } });
  const [activeVariant, setActiveVariant] = useState<{ key: string; text: string } | null>(null);
  const [savedState, setSavedState] = useState<{ playerId: string; ids: string[] }>(() => ({ playerId, ids: loadSavedPromptIds(playerId) }));
  const saved = savedState.playerId === playerId ? savedState.ids : loadSavedPromptIds(playerId);
  const [copied, setCopied] = useState(false);
  const [completed, setCompleted] = useState<string[]>([]);
  const [storySyncState, setStorySyncState] = useState<"idle" | "syncing" | "synced" | "error">("idle");
  const [storySyncError, setStorySyncError] = useState("");
  const [storySyncRetry, setStorySyncRetry] = useState(0);
  const [storyProgressState, setStoryProgressState] = useState<{ playerId: string; ids: string[] }>(() => ({ playerId, ids: loadCompletedStoryChapters(playerId) }));
  const completedStoryChapters = storyProgressState.playerId === playerId ? storyProgressState.ids : loadCompletedStoryChapters(playerId);
  const nextStoryChapterId = getNextStoryChapterId(completedStoryChapters);
  const nextStoryChapterIndex = storyChapters.findIndex((chapter) => chapter.id === nextStoryChapterId);
  const [storyCheckpointState, setStoryCheckpointState] = useState<{ playerId: string; checkpoint: StoryCheckpoint | null }>(() => ({
    playerId,
    checkpoint: loadStoryCheckpoint(playerId),
  }));
  const [storyCheckpointWarning, setStoryCheckpointWarning] = useState("");
  const storyCheckpoint = storyCheckpointState.playerId === playerId
    ? storyCheckpointState.checkpoint
    : loadStoryCheckpoint(playerId);
  const visibleStoryCheckpoint = storyCheckpoint && !completedStoryChapters.includes(storyCheckpoint.chapterId)
    ? storyCheckpoint
    : null;
  const storyCheckpointChapter = visibleStoryCheckpoint
    ? storyChapters.find((chapter) => chapter.id === visibleStoryCheckpoint.chapterId)
    : undefined;
  const storyCheckpointRoundCount = storyCheckpointChapter
    ? experienceGames.find((game) => game.id === storyCheckpointChapter.gameId)?.rounds.length ?? 3
    : 3;
  const persistStoryCheckpoint = (chapterId: string, roundIndex: number) => {
    const checkpoint = { chapterId, roundIndex };
    const saved = saveStoryCheckpointSafely(playerId, checkpoint);
    setStoryCheckpointState({ playerId, checkpoint: saved ? checkpoint : null });
    setStoryCheckpointWarning(saved ? "" : t(
      "Je kunt doorgaan, maar Story Mode-voortgang kon niet veilig op dit apparaat worden opgeslagen. Hervatten na afsluiten is niet beschikbaar.",
      "You can continue, but Story Mode progress could not be saved on this device. Resuming after closing the app is unavailable.",
    ));
    return saved;
  };
  const removeStoryCheckpoint = () => {
    clearStoryCheckpoint(playerId);
    setStoryCheckpointState({ playerId, checkpoint: null });
    setStoryCheckpointWarning("");
  };
  React.useEffect(() => {
    const expectedUserId = remoteProfileId;
    if (!expectedUserId) {
      setStorySyncState("idle");
      setStorySyncError("");
      return;
    }
    let active = true;
    const syncStoryProgress = async () => {
      setStorySyncState("syncing");
      setStorySyncError("");
      try {
        const localIds = loadCompletedStoryChapters(playerId);
        const remoteIds = await loadRemoteStoryProgress(expectedUserId);
        if (!active) return;
        const merged = [...new Set([...remoteIds, ...localIds])];
        if (merged.length !== localIds.length || merged.some((id, index) => id !== localIds[index])) {
          saveCompletedStoryChapters(playerId, merged);
          setStoryProgressState({ playerId, ids: merged });
        }
        const pending = merged.filter((id) => !remoteIds.some((remoteId) => remoteId === id));
        for (const chapterId of pending) {
          if (!active) return;
          const error = await completeRemoteStoryChapter(chapterId, expectedUserId);
          if (error) throw new Error(error);
        }
        if (active) setStorySyncState("synced");
      } catch (error) {
        if (!active) return;
        setStorySyncError(error instanceof Error ? error.message : "Synchronisatie is tijdelijk niet beschikbaar.");
        setStorySyncState("error");
      }
    };
    void syncStoryProgress();
    return () => { active = false; };
  }, [playerId, remoteProfileId, storySyncRetry]);
  const completeActiveStoryChapter = async () => {
    const chapterId = activeStoryChapter === null ? null : storyChapters[activeStoryChapter]?.id;
    if (!chapterId) {
      if (activeStoryChapter !== null) {
        setStorySyncError(t("Dit hoofdstuk kon niet veilig worden afgerond. Probeer opnieuw.", "This chapter could not be completed safely. Please try again."));
        setStorySyncState("error");
      }
      return null;
    }

    setStorySyncState("syncing");
    setStorySyncError("");
    const result = await persistStoryChapterCompletion(playerId, chapterId, completedStoryChapters, {
      remoteProfileId,
      completeRemote: completeRemoteStoryChapter,
    });

    if (!result.ok) {
      const message = result.reason === "local-save-failed"
        ? t("Je voortgang kon niet worden opgeslagen. Je checkpoint blijft bewaard; probeer opnieuw.", "Your progress could not be saved. Your checkpoint is preserved; please try again.")
        : result.error ?? t("De hoofdstukvoltooiing kon niet worden bevestigd. Je checkpoint blijft bewaard.", "Chapter completion could not be confirmed. Your checkpoint is preserved.");
      setStorySyncError(message);
      setStorySyncState("error");
      return null;
    }

    setStoryProgressState({ playerId, ids: result.chapterIds });
    setStorySyncState(remoteProfileId ? "synced" : "idle");
    setStorySyncError("");
    removeStoryCheckpoint();
    setActiveStoryChapter(null);
    return chapterId;
  };
  const [voiceListening, setVoiceListening] = useState(false);
  const [voicePaused, setVoicePaused] = useState(false);
  const [voiceSupported, setVoiceSupported] = useState(true);
  const [voiceTranscript, setVoiceTranscript] = useState("");
  const [domReply, setDomReply] = useState("");
  const [voiceError, setVoiceError] = useState("");
  const recognitionRef = React.useRef<any>(null);
  const recognitionProfileIdRef = React.useRef<string | null>(null);
  const voiceProfileIdRef = React.useRef(playerId);
  voiceProfileIdRef.current = playerId;
  const cancelCurrentVoiceRecognition = () => {
    const recognition = recognitionRef.current;
    recognitionRef.current = null;
    recognitionProfileIdRef.current = null;
    stopVoiceRecognition(recognition);
  };

  React.useEffect(() => {
    if (!experienceStartBlockedReason || !activeGame) return;
    removeStoryCheckpoint();
    cancelCurrentVoiceRecognition();
    try {
      window.speechSynthesis?.cancel();
    } catch { /* Losing access must stop the guided game even if speech APIs fail. */ }
    setVoiceListening(false);
    setVoicePaused(true);
    setActiveGame(null);
    setGameRound(0);
    setActiveVariant(null);
    setActiveStoryChapter(null);
    if (sessionMode === "boss") {
      setCompletedBossSteps([]);
      setBossStatusMessage(t("BOSS MODE gestopt omdat consent of accounttoegang niet meer bevestigd is. Er is geen voltooiing geregistreerd.", "BOSS MODE stopped because consent or account access is no longer verified. No completion was recorded."));
    }
  }, [experienceStartBlockedReason, activeGame, sessionMode]);
  const pool = useMemo(() => prompts.filter((item) => kind === "Alles" || item.kind === kind), [kind]);
  const displayKind = (value: string) => language === "en" ? ({ "Kinky opdrachten": "Kinky tasks", "Kinky vragen": "Kinky questions", "Fetisj & Kink ontdekking": "Fetish & Kink discovery", "Vanille & verbinding": "Vanilla & connection", "Aftercare": "Aftercare", "Alles": "All" } as Record<string,string>)[value] ?? value : value;
  const displayIntensity = (value: string) => language === "en" ? ({ "Zacht": "Gentle", "Stevig in taal": "Firm language", "Reflectie": "Reflection" } as Record<string,string>)[value] ?? value : value;
  const recentPromptIds = seenPromptIds.slice(-Math.max(3, Math.min(12, Math.ceil(pool.length / 4))));
  const current = pool.find((item) => item.id === selectedPromptId) ?? pool.find((item) => !seenPromptIds.includes(item.id)) ?? pool.find((item) => !recentPromptIds.includes(item.id)) ?? pool[0];
  const displayCurrent = language === "en" ? { ...current, ...(englishPromptCopy[current.id] ?? {}) } : current;

  React.useEffect(() => {
    if (!current) return;
    setSeenPromptIds((previous) => {
      const nextHistory = previous[previous.length - 1] === current.id ? previous : [...previous, current.id].slice(-1000);
      try { localStorage.setItem(historyKey, JSON.stringify(nextHistory)); } catch { /* Local history is optional. */ }
      return nextHistory;
    });
  }, [current?.id, historyKey]);

  React.useEffect(() => { try { localStorage.setItem(gameHistoryKey, JSON.stringify(seenGameVariants.slice(-1000))); } catch { /* Local history is optional. */ } }, [gameHistoryKey, seenGameVariants]);
  React.useEffect(() => { try { localStorage.setItem(domPreferenceKey, selectedDom); } catch { /* Preference is optional. */ } }, [domPreferenceKey, selectedDom]);
  React.useEffect(() => {
    const speechWindow = window as any;
    if (!speechWindow.SpeechRecognition && !speechWindow.webkitSpeechRecognition) setVoiceSupported(false);
    const profileIdAtSetup = playerId;
    return () => {
      if (recognitionProfileIdRef.current === profileIdAtSetup) {
        stopVoiceRecognition(recognitionRef.current);
        recognitionRef.current = null;
        recognitionProfileIdRef.current = null;
      }
      try { window.speechSynthesis?.cancel(); } catch { /* Speech may already be idle. */ }
      if (voiceProfileIdRef.current !== profileIdAtSetup) {
        setVoiceListening(false);
        setVoicePaused(false);
        setVoiceTranscript("");
        setDomReply("");
        setVoiceError("");
      }
    };
  }, [playerId]);
  const advanceVoicePass = () => {
    if (mode === "cards") {
      if (!pool.length) return false;
      next();
      return true;
    }

    const active = experienceGames.find((game) => game.id === activeGame);
    if (!active || gameRound >= active.rounds.length - 1) return false;

    const nextRound = Math.min(gameRound + 1, active.rounds.length - 1);
    setGameRound(nextRound);
    if (sessionMode === "story" && activeStoryChapter !== null) {
      const chapterId = storyChapters[activeStoryChapter]?.id;
      if (chapterId) persistStoryCheckpoint(chapterId, nextRound);
    }
    setActiveVariant(null);
    return true;
  };

  const createDomReply = (spoken: string, safetyIntent = getCurrentVoiceSafetyIntent(spoken)) => {
    if (safetyIntent) {
      try { window.speechSynthesis?.cancel(); } catch { /* Safety action must not depend on speech engine state. */ }
      cancelCurrentVoiceRecognition();
      setVoiceListening(false);
      if (safetyIntent === "stop") {
        removeStoryCheckpoint();
        setVoicePaused(false);
        onSafetyAction?.("stop");
        return t("We stoppen nu. Je hoeft niets uit te leggen. De app heeft STOP toegepast; wil je aftercare of liever even stilte?", "We stop now. You do not need to explain. The app has applied STOP; would you like aftercare or a quiet moment?");
      }
      setVoicePaused(true);
      onSafetyAction?.("pause");
      return t("We pauzeren nu. De ervaring blijft gepauzeerd totdat jij zelf hervat.", "We are pausing now. The experience stays paused until you choose to resume.");
    }

    if (isExplicitVoicePass(spoken, language)) {
      const advanced = advanceVoicePass();
      return advanced
        ? t("Begrepen. Deze kaart of ronde is overgeslagen. Geen straf en geen puntenaftrek.", "Understood. This card or round was skipped. No penalty and no points are deducted.")
        : t("Je mag altijd passen. Dit is de laatste ronde; er wordt niets automatisch afgerond.", "You can always pass. This is the final round; nothing is completed automatically.");
    }

    const message = spoken
      .normalize("NFKC")
      .replace(/[’‘]/g, "'")
      .replace(/[.,!?;:]+/g, " ")
      .replace(/\s+/g, " ")
      .trim()
      .toLocaleLowerCase(language === "nl" ? "nl-NL" : "en-US");
    const goIntent = language === "nl"
      ? /^(?:groen|doorgaan|verder|ja graag|ik wil wel)$/u
      : /^(?:green|continue|go on|yes please|i want to)$/u;
    if (goIntent.test(message)) return t("Ik hoor je. We blijven binnen de afspraken die je hebt gekozen. Wil je dezelfde opdracht voortzetten of een andere veilige optie kiezen?", "I hear you. We will stay within the boundaries you chose. Would you like to continue this task or choose another safe option?");
    return t("Ik heb je gehoord. Vertel me alleen wat je wilt delen. Wil je doorgaan, de opdracht aanpassen of pauzeren? Je grenzen blijven leidend.", "I hear you. Share only what you feel comfortable sharing. Would you like to continue, change the task, or pause? Your boundaries come first.");
  };
  const speakAsDom = (text: string) => {
    if (!("speechSynthesis" in window)) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = speechLocale;
    const voices = window.speechSynthesis.getVoices().filter((voice) => voice.lang.toLowerCase().startsWith(language));
    const genderTerms = selectedDom === "masculine" ? /male|man|martijn|ruben|xander/i : /female|vrouw|sara|claire|ellen|lotte/i;
    utterance.voice = voices.find((voice) => genderTerms.test(voice.name)) ?? voices[0] ?? null;
    utterance.rate = selectedDom === "masculine" ? 0.91 : 0.96;
    utterance.pitch = selectedDom === "masculine" ? 0.82 : 1.08;
    window.speechSynthesis.speak(utterance);
  };
  const readAssignment = (text: string) => {
    setVoiceError("");
    if (!("speechSynthesis" in window)) { setVoiceError(t("Voorlezen wordt niet ondersteund in deze browser.", "Text-to-speech is not supported in this browser.")); return; }
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = speechLocale;
    utterance.rate = selectedDom === "masculine" ? 0.9 : 0.96;
    utterance.pitch = selectedDom === "masculine" ? 0.84 : 1.08;
    const voices = window.speechSynthesis.getVoices().filter((voice) => voice.lang.toLowerCase().startsWith(language));
    const genderTerms = selectedDom === "masculine" ? /male|man|martijn|ruben|xander/i : /female|vrouw|sara|claire|ellen|lotte/i;
    utterance.voice = voices.find((voice) => genderTerms.test(voice.name)) ?? voices[0] ?? null;
    window.speechSynthesis.speak(utterance);
  };
  const startVoiceReply = () => {
    if (voicePaused) return;
    setVoiceError("");
    const speechWindow = window as any;
    const Recognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!Recognition) { setVoiceSupported(false); setVoiceError(t("Spraakherkenning wordt niet ondersteund in deze browser. Probeer Safari of Chrome en controleer de microfoonrechten.", "Speech recognition is not supported in this browser. Try Safari or Chrome and check microphone permissions.")); return; }
    try {
      const recognitionProfileId = playerId;
      const recognition = new Recognition();
      recognitionRef.current = recognition;
      recognitionProfileIdRef.current = recognitionProfileId;
      const isCurrentRecognition = () => isVoiceRecognitionCurrent(
        voiceProfileIdRef.current,
        recognitionProfileId,
        recognitionRef.current,
        recognition,
      );
      recognition.lang = speechLocale;
      // This control captures one reply per tap; it is not continuous safeword monitoring.
      recognition.continuous = false;
      recognition.interimResults = false;
      recognition.maxAlternatives = 1;
      recognition.onstart = () => { if (isCurrentRecognition()) setVoiceListening(true); };
      recognition.onend = () => {
        if (!isCurrentRecognition()) return;
        setVoiceListening(false);
        cancelCurrentVoiceRecognition();
      };
      recognition.onerror = (event: any) => {
        if (!isCurrentRecognition()) return;
        const message = event?.error === "not-allowed"
          ? t("Microfoontoegang is geblokkeerd. Geef AFTER HOURS toestemming in je browserinstellingen.", "Microphone access is blocked. Allow AFTER HOURS in your browser settings.")
          : t("Ik kon je niet goed verstaan. Probeer het opnieuw of controleer je microfoon.", "I couldn’t understand that. Please try again or check your microphone.");
        cancelCurrentVoiceRecognition();
        setVoiceListening(false);
        setVoiceError(message);
      };
      recognition.onresult = (event: any) => {
        if (!isCurrentRecognition()) return;
        const transcript = String(event?.results?.[0]?.[0]?.transcript ?? "").trim();
        if (!transcript) { setVoiceError(t("Ik heb geen spraak herkend. Probeer het nog eens.", "No speech was detected. Please try again.")); return; }
        setVoiceTranscript(transcript);
        const safetyIntent = getCurrentVoiceSafetyIntent(transcript);
        const reply = createDomReply(transcript, safetyIntent);
        setDomReply(reply);
        if (safetyIntent !== "stop") speakAsDom(reply);
      };
      recognition.start();
    } catch { setVoiceListening(false); setVoiceError("De microfoon kon niet starten. Controleer de browserrechten en probeer opnieuw."); }
  };
  const stopVoiceReply = () => {
    cancelCurrentVoiceRecognition();
    setVoiceListening(false);
  };
  const resumeVoiceExperience = () => {
    const resumed = onSafetyAction?.("resume");
    if (resumed === false) {
      setVoiceError(t("De sessie kan nog niet veilig worden hervat. Controleer consent en de verbinding.", "The session cannot safely resume yet. Check consent and your connection."));
      return;
    }
    setVoiceError("");
    setVoicePaused(false);
  };

  const domTitle = language === "en" ? (selectedDom === "masculine" ? "Master" : "Mistress") : (selectedDom === "masculine" ? "Meester" : "Meesteres");
  const domGreeting = t("Ik neem de leiding binnen de grenzen die jij hebt gekozen. Je mag altijd aanpassen, pauzeren of stoppen.","I will guide the experience within the boundaries you chose. You can adjust, pause, or stop at any time.");
  const domVoice = selectedDom === "masculine"
    ? t("Meester zegt: “Kijk naar je afspraken. Kies bewust, antwoord duidelijk en onthoud dat jouw grenzen leidend blijven.”","Master says: “Remember your agreements. Choose deliberately, answer clearly, and keep your boundaries in the lead.”")
    : t("Meesteres zegt: “Kijk naar je afspraken. Kies bewust, antwoord duidelijk en onthoud dat jouw grenzen leidend blijven.”","Mistress says: “Remember your agreements. Choose deliberately, answer clearly, and keep your boundaries in the lead.”");

  const changeKind = (next: (typeof kinds)[number]) => { setKind(next); setSelectedPromptId(null); setCopied(false); };
  function next() {
    if (!pool.length) return;
    const recent = seenPromptIds.slice(-Math.max(3, Math.min(12, Math.ceil(pool.length / 4))));
    const unused = pool.filter((item) => !seenPromptIds.includes(item.id) && item.id !== current?.id);
    const cycle = pool.filter((item) => !recent.includes(item.id) && item.id !== current?.id);
    const candidates = unused.length ? unused : cycle.length ? cycle : pool.filter((item) => item.id !== current?.id);
    const choice = candidates[Math.floor(Math.random() * candidates.length)] ?? pool[0];
    setSelectedPromptId(choice.id);
    setCopied(false);
  }

  const startGame = (gameId: string, initialRound = 0) => {
    if (experienceStartBlockedReason) return;
    const game = experienceGames.find((item) => item.id === gameId);
    if (!game || !game.rounds.length) return;
    const safeRoundIndex = Math.max(0, Math.min(Number.isInteger(initialRound) ? initialRound : 0, game.rounds.length - 1));
    if (gameId === "boss-mode") {
      setCompletedBossSteps([]);
      setBossStatusMessage("");
    }
    setActiveGame(gameId);
    setGameRound(safeRoundIndex);
    setVoicePaused(false);
    setVoiceError("");
    chooseGameVariant(gameId, safeRoundIndex);
  };

  const chooseSessionMode = (nextMode: SessionModeId) => {
    if (nextMode !== "boss") {
      setCompletedBossSteps([]);
      setBossStatusMessage("");
    }
    setSessionMode(nextMode);
    setActiveStoryChapter(null);
    setActiveGame(null);
    if (nextMode === "story") { setMode("games"); return; }
    if (nextMode === "random") { const candidates = prompts.filter((item) => item.kind === "Kinky opdrachten"); const chosenId = pickRandomId(candidates); setMode("cards"); setKind("Kinky opdrachten"); setSelectedPromptId(chosenId); setCopied(false); return; }
    if (nextMode === "custom") { setMode("cards"); setKind("Alles"); setSelectedPromptId(null); return; }
    if (nextMode === "surprise") {
      setMode("games");
      const available = experienceGames.filter((game) => game.id !== "boss-mode");
      const chosenId = pickRandomId(available);
      if (chosenId) startGame(chosenId);
      return;
    }
    setMode("games");
    startGame("boss-mode");
  };

  const startStoryChapter = (chapterIndex: number, requestedRoundIndex = 0) => {
    if (experienceStartBlockedReason) return;
    const chapter = storyChapters[chapterIndex];
    const chapterGame = chapter ? experienceGames.find((game) => game.id === chapter.gameId) : undefined;
    if (!chapter || !chapterGame?.rounds.length) return;
    const safeRoundIndex = Math.max(0, Math.min(
      Number.isInteger(requestedRoundIndex) ? requestedRoundIndex : 0,
      chapterGame.rounds.length - 1,
    ));
    persistStoryCheckpoint(chapter.id, safeRoundIndex);
    setSessionMode("story");
    setActiveStoryChapter(chapterIndex);
    setMode("games");
    startGame(chapter.gameId, safeRoundIndex);
  };

  const resumeStoryChapter = () => {
    if (!visibleStoryCheckpoint || experienceStartBlockedReason) return;
    const chapterIndex = storyChapters.findIndex((chapter) => chapter.id === visibleStoryCheckpoint.chapterId);
    if (chapterIndex < 0) {
      removeStoryCheckpoint();
      return;
    }
    startStoryChapter(chapterIndex, visibleStoryCheckpoint.roundIndex);
  };

  const chooseGameVariant = (gameId: string, roundIndex: number) => {
    const key = `${gameId}-${roundIndex}`;
    const variants = roundChallengeVariants[key] ?? [];
    if (!variants.length) { setActiveVariant(null); return; }
    const unused = variants.map((text, i) => ({ key: `${key}-v${i}`, text })).filter((variant) => !seenGameVariants.includes(variant.key));
    const recent = seenGameVariants.slice(-12);
    const fallback = variants.map((text, i) => ({ key: `${key}-v${i}`, text })).filter((variant) => !recent.includes(variant.key));
    const options = unused.length ? unused : fallback.length ? fallback : variants.map((text, i) => ({ key: `${key}-v${i}`, text }));
    const chosen = options[Math.floor(Math.random() * options.length)];
    setActiveVariant(chosen);
    setSeenGameVariants((previous) => [...previous, chosen.key].slice(-1000));
  };
  const finishBossMode = (nextCompletedSteps: number[]) => {
    const fullyCompleted = isBossModeFullyCompleted(nextCompletedSteps);
    setCompletedBossSteps(nextCompletedSteps);
    setBossStatusMessage(fullyCompleted
      ? t("BOSS MODE voltooid. Alle vijf stappen zijn bewust afgerond.", "BOSS MODE complete. All five steps were deliberately completed.")
      : t(`BOSS MODE afgesloten. ${nextCompletedSteps.length} van de ${BOSS_MODE_STEP_COUNT} stappen zijn afgerond. PASS blijft zonder straf.`, `BOSS MODE closed. ${nextCompletedSteps.length} of ${BOSS_MODE_STEP_COUNT} steps were completed. PASS carries no penalty.`));
    setActiveGame(null);
    setGameRound(0);
    setActiveVariant(null);
    setVoicePaused(false);
  };

  const completeBossStep = () => {
    if (experienceStartBlockedReason || voicePaused || activeGame !== "boss-mode") return;
    const nextCompletedSteps = markBossStepCompleted(completedBossSteps, gameRound);
    if (gameRound >= BOSS_MODE_STEP_COUNT - 1) {
      finishBossMode(nextCompletedSteps);
      return;
    }
    setCompletedBossSteps(nextCompletedSteps);
    setBossStatusMessage(t(`Stap ${gameRound + 1} afgerond. Je kunt de volgende stap bekijken of later passen.`, `Step ${gameRound + 1} completed. You can continue to the next step or pass later.`));
    const nextRound = gameRound + 1;
    setGameRound(nextRound);
    chooseGameVariant("boss-mode", nextRound);
  };

  const passBossStep = () => {
    if (experienceStartBlockedReason || voicePaused || activeGame !== "boss-mode") return;
    if (gameRound >= BOSS_MODE_STEP_COUNT - 1) {
      finishBossMode(completedBossSteps);
      return;
    }
    setBossStatusMessage(t(`Stap ${gameRound + 1} overgeslagen. Geen straf; deze stap telt niet als voltooid.`, `Step ${gameRound + 1} skipped. No penalty; this step does not count as completed.`));
    const nextRound = gameRound + 1;
    setGameRound(nextRound);
    chooseGameVariant("boss-mode", nextRound);
  };

  const toggleSaved = () => {
    const next = saved.includes(current.id) ? saved.filter((id) => id !== current.id) : [...saved, current.id];
    if (!saveSavedPromptIds(playerId, next)) return;
    setSavedState({ playerId, ids: next });
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(`AFTER HOURS · ${displayKind(current.kind).toUpperCase()}\n${displayCurrent.title}\n\n${displayCurrent.text}\n\nAlleen met vrije, expliciete en herroepbare toestemming.`); setCopied(true); }
    catch { setCopied(false); }
  };

  return <main className="prompt-library">
    <section className="prompt-hero"><span className="eyebrow">AFTER HOURS · THE DECK</span><h2>{t("Kies jouw spanning.","Choose your tension.")}</h2><p>{t("Van zachte verbinding tot duidelijke power dynamics. Jij kiest wat past, wat niet past en wanneer je stopt.","From gentle connection to clear power dynamics. You choose what fits, what does not, and when to stop.")}</p>
      <div className="prompt-filters" role="group" aria-label={t("Kies weergave","Choose view")}><button className={mode === "games" ? "active" : ""} onClick={() => {setMode("games");setActiveGame(null)}}>{t("Complete games","Complete games")}</button><button className={mode === "cards" ? "active" : ""} onClick={() => {setMode("cards");setActiveGame(null)}}>{t("Losse kaarten","Prompt cards")}</button></div>{mode === "cards" && <div className="prompt-filters" role="group" aria-label={t("Filter opdrachten","Filter prompts")}>{kinds.map((item) => <button key={item} className={kind === item ? "active" : ""} onClick={() => changeKind(item)}>{displayKind(item)}</button>)}</div>}{mode === "cards" && sessionMode && <div className="session-mode-current"><span><strong>{sessionModes.find((item) => item.id === sessionMode)?.title}</strong><small>{t("Jij bepaalt wat je doet, aanpast of overslaat.","You decide what to do, adapt, or skip.")}</small></span><button type="button" onClick={() => {setMode("games");setSessionMode(null);setActiveStoryChapter(null);setActiveGame(null)}}>{t("Andere modus","Change mode")}</button></div>}
      <div className="dom-picker" role="group" aria-label={t("Kies je Dom-persona","Choose your Dom persona")}>
        <div><span className="eyebrow">YOUR DOM · PERSONA</span><p>{t("Kies de stem en aanspreekvorm die bij jouw ervaring past. Je kunt dit altijd veranderen.","Choose the voice and form of address for your experience. You can change it at any time.")}</p></div>
        <button type="button" className={selectedDom === "masculine" ? "selected" : ""} aria-pressed={selectedDom === "masculine"} onClick={() => setSelectedDom("masculine")}><span className="dom-picker-symbol" aria-hidden="true">♜</span><span><strong>{t("Mannelijke Dom","Male Dom")}</strong><small>{t("Meester · mannelijke stem","Master · masculine voice")}</small></span><span className="dom-picker-check">{selectedDom === "masculine" ? "✓" : "+"}</span></button>
        <button type="button" className={selectedDom === "feminine" ? "selected" : ""} aria-pressed={selectedDom === "feminine"} onClick={() => setSelectedDom("feminine")}><span className="dom-picker-symbol" aria-hidden="true">♛</span><span><strong>{t("Vrouwelijke Dom","Female Dom")}</strong><small>{t("Meesteres · vrouwelijke stem","Mistress · feminine voice")}</small></span><span className="dom-picker-check">{selectedDom === "feminine" ? "✓" : "+"}</span></button>
      </div>
    </section>
    {mode === "games" && experienceStartBlockedReason && <section className="consent-panel" role="alert" aria-live="assertive">
      <ShieldCheck/>
      <div>
        <strong>{experienceStartBlockedReason === "consent" ? t("Consent vereist voor begeleide ervaringen", "Consent is required for guided experiences") : t("Accountstatus niet bevestigd", "Account status is not verified")}</strong>
        <span>{experienceStartBlockedReason === "consent" ? t("Bevestig eerst vrijwillige toestemming. Er start niets automatisch nadat je consent hebt bevestigd.", "Confirm voluntary consent first. Nothing starts automatically after you confirm.") : t("Log in of herstel de beveiligde serververbinding voordat je een begeleide ervaring start.", "Sign in or restore the verified server connection before starting a guided experience.")}</span>
      </div>
      <button type="button" onClick={onRequestConsent}>{experienceStartBlockedReason === "consent" ? t("Consent bevestigen", "Review consent") : t("Account controleren", "Check account")}</button>
    </section>}
    {mode === "games" ? <section className="experience-catalog">
      {bossStatusMessage && <p className="story-sync-status" role="status" aria-live="polite">{bossStatusMessage}</p>}
      {!activeGame ? <><section className="session-mode-section" aria-label={t("Kies een spelmodus","Choose a game mode")}><div className="session-mode-section-heading"><span className="eyebrow">TEN WAYS INTO AFTER HOURS</span><h3>{t("Kies jouw spelmodus","Choose your game mode")}</h3><p>{t("Elke modus is een andere route. Jij houdt altijd de regie: aanpassen, passen of stoppen blijft mogelijk.","Each mode offers a different route. You stay in control: adapting, passing, or stopping is always allowed.")}</p></div><div className="session-mode-grid">{sessionModes.map((item) => <button type="button" className={sessionMode === item.id ? "session-mode-card selected" : "session-mode-card"} key={item.id} onClick={() => chooseSessionMode(item.id)} aria-pressed={sessionMode === item.id}><span className="session-mode-index">{String(sessionModes.findIndex((modeItem) => modeItem.id === item.id) + 1).padStart(2,"0")}</span><strong>{language === "en" ? item.titleEN : item.title}</strong><span>{language === "en" ? item.descriptionEN : item.descriptionNL}</span><small>{language === "en" ? item.hintEN : item.hintNL}</small></button>)}</div>{sessionMode === "story" && <div className="story-chapters"><div className="session-mode-section-heading"><span className="eyebrow">STORY MODE · 7 CHAPTERS</span><h3>{t("Jouw verhaal begint hier","Your story starts here")}</h3>{storyCheckpointWarning && <p className="story-sync-status" role="status" aria-live="polite">{storyCheckpointWarning}</p>}{remoteProfileId && <div className="story-sync-status" role="status" aria-live="polite">{storySyncState === "syncing" ? t("Voortgang synchroniseren…","Syncing progress…") : storySyncState === "synced" ? t("Voortgang veilig gekoppeld aan je account","Progress linked to your account") : storySyncState === "error" ? <><span>{t("Account-sync mislukt: ","Account sync failed: ")}{storySyncError}</span><button type="button" className="read-assignment" onClick={() => setStorySyncRetry((value) => value + 1)}>{t("Opnieuw proberen","Try again")}</button></> : null}</div>}</div>{visibleStoryCheckpoint && storyCheckpointChapter && <div className="story-resume-card"><div className="story-resume-copy"><span className="eyebrow">{t("HERVAT JE HOOFDSTUK","RESUME YOUR CHAPTER")}</span><strong>{storyCheckpointChapter.title}</strong><p>{t(`Je was bij ronde ${visibleStoryCheckpoint.roundIndex + 1} van ${storyCheckpointRoundCount}. Hervatten gebeurt pas wanneer je zelf kiest.`,`You left at round ${visibleStoryCheckpoint.roundIndex + 1} of ${storyCheckpointRoundCount}. It resumes only when you choose.`)}</p></div><button type="button" className="story-resume-action" disabled={Boolean(experienceStartBlockedReason)} onClick={resumeStoryChapter}>{t("Hervatten","Resume")} <ArrowRight/></button></div>}{completedStoryChapters.length > 0 && (nextStoryChapterIndex >= 0 ? <div className="story-resume-card"><div className="story-resume-copy"><span className="eyebrow">{t("VERDER MET JE VERHAAL","CONTINUE YOUR STORY")}</span><strong>{storyChapters[nextStoryChapterIndex].title}</strong><p>{t("Je volgende open hoofdstuk staat klaar. Het start pas wanneer je zelf kiest.","Your next open chapter is ready. It starts only when you choose.")}</p></div><button type="button" className="story-resume-action" disabled={Boolean(experienceStartBlockedReason)} onClick={() => startStoryChapter(nextStoryChapterIndex)}>{t("Verdergaan","Continue")} <ArrowRight/></button></div> : <p className="story-complete-status" role="status">{t("Alle zeven hoofdstukken zijn voltooid. Je kunt elk hoofdstuk hieronder opnieuw openen.","All seven chapters are complete. You can replay any chapter below.")}</p>)}<div className="story-chapter-grid">{storyChapters.map((chapter,index) => <button type="button" key={chapter.id} className={`story-chapter-card${activeStoryChapter === index ? " selected" : ""}${completedStoryChapters.includes(chapter.id) ? " completed" : ""}`} disabled={Boolean(experienceStartBlockedReason)} onClick={() => startStoryChapter(index)}><span className="story-chapter-number">0{chapter.index}</span><strong>{chapter.title}</strong><p>{language === "en" ? chapter.descriptionEN : chapter.descriptionNL}</p><small>{completedStoryChapters.includes(chapter.id) ? t("VOLTOOID · Opnieuw spelen","COMPLETED · Replay") : t("Start hoofdstuk","Start chapter")} <ArrowRight/></small></button>)}</div></div>}</section><div className="experience-intro"><span className="eyebrow">THE EXPERIENCE COLLECTION</span><h3>{t("Kies je game.","Choose your game.")}</h3><p>{t("Volledige, begeleide scenario's met drie rondes, concrete opdrachten en een bewuste afsluiting. Alle deelnemers zijn 18+, stemmen vrij in en mogen op ieder moment passen of stoppen.","Complete guided scenarios with three rounds, clear tasks and a thoughtful closing. All participants are 18+, give free consent, and may pass or stop at any time.")}</p></div>
        <div className="experience-grid">{experienceGames.map((sourceGame) => { const game = localizeGame(sourceGame, language); return <article className="prompt-card experience-card" key={game.id}><div className="prompt-card-top"><span className="eyebrow">{game.subtitle}</span><span className="prompt-intensity">{game.duration}</span></div><div className="prompt-glyph" aria-hidden="true">✦</div><h3>{game.title}</h3><p>{game.description}</p><div className="prompt-consent"><ShieldCheck/><span>{game.rounds.length} rounds · Consent-first · {game.level}</span></div><button className="gold" disabled={Boolean(experienceStartBlockedReason)} onClick={() => startGame(game.id)}><ArrowRight/> Start experience</button></article>; })}</div>
      </> : (() => { const game = localizeGame(experienceGames.find((item) => item.id === activeGame)!, language); const round = game.rounds[gameRound]; return <article className="prompt-card experience-play"><div className="prompt-card-top"><span className="eyebrow">{sessionMode === "story" && activeStoryChapter !== null ? `STORY MODE · ${storyChapters[activeStoryChapter].title}` : sessionMode === "boss" ? "BOSS MODE · THE FIVE TRIALS" : sessionMode === "surprise" ? `SURPRISE MODE · ${game.title}` : game.title}</span><span className="prompt-intensity">ROUND {gameRound + 1} / {game.rounds.length}</span></div>{storyCheckpointWarning && sessionMode === "story" && <p className="story-sync-status" role="status" aria-live="polite">{storyCheckpointWarning}</p>}<div className="prompt-glyph" aria-hidden="true">✦</div><h3>{round.title}</h3>{sessionMode === "story" && activeStoryChapter !== null && gameRound === 0 && <p className="story-opening">{language === "en" ? storyChapters[activeStoryChapter].openingEN : storyChapters[activeStoryChapter].openingNL}</p>}<p><strong>{t("ZET DE SCÈNE","SET THE SCENE")}</strong><br/>{round.setup}</p><p className="dom-voice"><strong>{domTitle.toUpperCase()} · {t("JOUW DOM","YOUR DOM")}</strong><br/>{domVoice}</p><p className="assignment-captions"><strong>{t("JOUW OPDRACHT · ONDERTITELING","YOUR ASSIGNMENT · CAPTIONS")}</strong><br/>{language === "en" ? round.task : (activeVariant?.text ?? round.task)}</p><button type="button" className="read-assignment" onClick={() => readAssignment(`${round.title}. ${t("Opdracht","Assignment")}: ${language === "en" ? round.task : (activeVariant?.text ?? round.task)}. ${round.debrief}`)} aria-label="Lees opdracht en afsluiting hardop voor">{t("🔊 Lees opdracht hardop voor","🔊 Read assignment aloud")}</button>{onCaptureAssignment&&<button type="button" className="read-assignment" disabled={voicePaused} onClick={()=>onCaptureAssignment({title:round.title,task:language==="en"?round.task:(activeVariant?.text??round.task)})}>◉ {t("Maak foto/video voor deze opdracht","Capture photo/video for this assignment")}</button>}<p><strong>{t("CHECK-IN & NABESPREKING","CHECK-IN & DEBRIEF")}</strong><br/>{round.debrief}</p><div className="prompt-consent"><ShieldCheck/><span>{t("Stopwoord en non-verbaal signaal blijven actief. Geel = pauze en afstemmen. Rood = direct stoppen.","Your safeword and non-verbal signal remain active. Yellow = pause and check in. Red = stop immediately.")}</span></div>{storySyncError && sessionMode === "story" && <p className="story-sync-status" role="alert" aria-live="assertive">{storySyncError}</p>}<div className="prompt-actions"><button onClick={() => {if (sessionMode === "boss") { setCompletedBossSteps([]); setBossStatusMessage(t("BOSS MODE verlaten. Er is geen voltooiing geregistreerd.", "BOSS MODE exited. No completion was recorded.")); } setActiveGame(null);setGameRound(0);setActiveVariant(null);setActiveStoryChapter(null)}}>{t("Spel verlaten","Exit game")}</button>{sessionMode === "boss" ? <><button disabled={voicePaused || Boolean(experienceStartBlockedReason)} onClick={passBossStep}><ArrowRight/> {gameRound < game.rounds.length - 1 ? t("PASS · Volgende stap","PASS · Next step") : t("PASS · Afsluiten","PASS · Finish")}</button><button className="gold" disabled={voicePaused || Boolean(experienceStartBlockedReason)} onClick={completeBossStep}><Check/> {gameRound < game.rounds.length - 1 ? t("Ronde afronden","Complete step") : t("Laatste stap afronden","Complete final step")}</button></> : gameRound < game.rounds.length - 1 ? <button className="gold" disabled={voicePaused} onClick={() => { const nextRound = gameRound + 1; setGameRound(nextRound); if (sessionMode === "story" && activeStoryChapter !== null) { const chapterId = storyChapters[activeStoryChapter]?.id; if (chapterId) persistStoryCheckpoint(chapterId, nextRound); } chooseGameVariant(game.id, nextRound); }}><ArrowRight/> {t("PASS · Volgende ronde","PASS · Next round")}</button> : <button className="gold" disabled={voicePaused || (activeStoryChapter !== null && storySyncState === "syncing")} onClick={async () => {const chapterId = await completeActiveStoryChapter();if (sessionMode === "story" && activeStoryChapter !== null && !chapterId) return;setActiveGame(null);setGameRound(0);setActiveVariant(null);onComplete(chapterId ?? undefined)}}><Check/> {activeStoryChapter !== null && storySyncState === "syncing" ? t("Hoofdstuk veilig opslaan…","Saving chapter safely…") : t("Hoofdstuk afronden","Complete chapter")}</button>}</div></article>; })()}
    </section> : <>
    <section className="prompt-card">
      <div className="prompt-card-top"><span className="eyebrow">{current.kind.toUpperCase()}</span><span className="prompt-intensity">{displayIntensity(current.intensity)}</span></div>
      <div className="prompt-glyph" aria-hidden="true">✦</div><h3>{displayCurrent.title}</h3>{displayCurrent.title.startsWith("AI Dom") && <p className="dom-voice"><strong>{domTitle.toUpperCase()} · AI PERSONA</strong><br/>{domGreeting}</p>}<p className="assignment-captions">{displayCurrent.text}</p><button type="button" className="read-assignment" onClick={() => readAssignment(`${displayCurrent.title}. ${displayCurrent.text}`)} aria-label="Lees deze opdracht hardop voor">🔊 Lees opdracht hardop voor</button>{onCaptureAssignment&&<button type="button" className="read-assignment" disabled={voicePaused} onClick={()=>onCaptureAssignment({title:displayCurrent.title,task:displayCurrent.text})}>◉ {t("Maak foto/video voor deze opdracht","Capture photo/video for this assignment")}</button>}
      {displayCurrent.note && <p className="prompt-note">{displayCurrent.note}</p>}
      <div className="prompt-consent"><ShieldCheck/><span>{t("18+ · Vrijwillig · Je mag altijd passen of stoppen. Nieuwe kaarten worden per speler lokaal bijgehouden om herhaling te beperken.","18+ · Voluntary · You can always pass or stop. Cards are tracked locally per player to reduce repetition.")}</span></div>
      <div className="prompt-actions"><button className="gold" disabled={voicePaused} onClick={next}><Shuffle/> {t("PASS · Volgende kaart","PASS · Next card")}</button><button onClick={toggleSaved}><Heart fill={saved.includes(current.id) ? "currentColor" : "none"}/>{saved.includes(current.id) ? t("Bewaard","Saved") : t("Bewaar","Save")}</button><button disabled={voicePaused} onClick={() => { if (!completed.includes(current.id)) { setCompleted((items) => [...items, current.id]); onComplete(); } }}>{completed.includes(current.id) ? <Check/> : <ArrowRight/>}{completed.includes(current.id) ? "Gedaan" : "Markeer gedaan"}</button><button onClick={() => void copy()}>{copied ? <Check/> : <Copy/>}{copied ? "Gekopieerd" : "Kopieer"}</button></div>
    </section>

    </>}
    {((mode === "games" && !!activeGame) || mode === "cards") && <section className="voice-dom-panel" aria-label={t("Praat met je Dom","Talk to your Dom")}>
      <div className="voice-dom-heading"><span className="voice-dom-orb" aria-hidden="true">{selectedDom === "masculine" ? "♜" : "♛"}</span><div><span className="eyebrow">HANDS-FREE · VOICE MODE</span><h3>{t("Praat met","Talk to")} {domTitle}</h3><p>{t("Spreek één antwoord per keer in. Je hoeft niets te typen.","Speak one response at a time. No typing needed.")}</p></div></div>
      <div className="voice-dom-controls">{voicePaused ? <button type="button" className="voice-listen" onClick={resumeVoiceExperience}>{t("▶ Hervat wanneer je er klaar voor bent","▶ Resume when you are ready")}</button> : <button type="button" className={voiceListening ? "voice-listen listening" : "voice-listen"} onClick={voiceListening ? stopVoiceReply : startVoiceReply} aria-pressed={voiceListening} aria-describedby="voice-mode-safety-note">{voiceListening ? t("■ Stop luisteren","■ Stop listening") : t("🎙️ Spreek je antwoord in","🎙️ Speak your response")}</button>}<button type="button" className="voice-replay" disabled={!domReply || voicePaused} onClick={() => speakAsDom(domReply)}>{t("▶ Herhaal stem","▶ Replay voice")}</button></div>
      {voicePaused && <p className="voice-status" role="status">{t("Gepauzeerd. De ervaring gaat pas verder na jouw bewuste keuze om te hervatten.", "Paused. The experience will continue only after you deliberately choose to resume.")}</p>}
      {voiceListening && <p className="voice-status" role="status">{t("Ik luister… spreek rustig en zeg duidelijk “geel” voor pauze of “rood” om te stoppen.","Listening… speak clearly and say “yellow” to pause or “red” to stop.")}</p>}
      <p className="voice-privacy" id="voice-mode-safety-note" role="note">{t("Spraakherkenning verwerkt één antwoord per druk op de knop. Ze luistert niet voortdurend en kan stopwoorden missen. Spreek altijd ook een non-verbaal stopsignaal af en gebruik de zichtbare PAUZE- en STOP-knoppen wanneer nodig.","Speech recognition processes one response per button press. It does not listen continuously and may miss safewords. Always agree on a non-verbal stop signal too, and use the visible PAUSE and STOP controls whenever needed.")}</p>
      {voiceTranscript && <div className="voice-transcript"><span className="eyebrow">{t("JOUW ANTWOORD","YOUR RESPONSE")}</span><p>{voiceTranscript}</p></div>}
      {domReply && <div className="voice-reply"><span className="eyebrow">{domTitle.toUpperCase()} {t("ANTWOORDT","REPLIES")}</span><p>{domReply}</p></div>}
      {voiceError && <p className="voice-error" role="alert">{voiceError}</p>}
      {!voiceSupported && <p className="voice-error">{t("Deze browser ondersteunt geen ingebouwde spraakherkenning. Gebruik een actuele Safari- of Chrome-browser en sta microfoontoegang toe.","This browser does not support built-in speech recognition. Use an up-to-date Safari or Chrome browser and allow microphone access.")}</p>}
      <p className="voice-privacy">{t("Microfoon wordt alleen gebruikt wanneer je op de spreekknop drukt. Browser-spraakherkenning kan afhankelijk van je toestel via de spraakdienst van de browser verlopen. Je lokaal ingestelde stopwoord en pauzesignaal worden ook herkend en blijven op dit apparaat. STOP/rood activeert de app-stop; geel pauzeert de ervaring totdat jij hervat.","The microphone is used only when you tap the speak button. Depending on your device, browser speech recognition may use the browser’s speech service. Your locally configured safeword and pause signal are also recognized and stay on this device. STOP/red activates the app stop; yellow pauses the experience until you resume.")}</p>
    </section>}
    {mode === "cards" && <section className="prompt-count"><span>{pool.length} {t("kaarten in deze selectie","cards in this selection")}</span><span>{pool.filter((item) => !seenPromptIds.includes(item.id)).length} {t("nog niet gezien","not seen yet")}</span><span>{saved.length} {t("lokaal bewaard","saved locally")}</span></section>}
    <button className="prompt-back" onClick={onBack}><ArrowRight/> Terug</button>
  </main>;
}
