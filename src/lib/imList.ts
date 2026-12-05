// The list of durable goods under mandatory warranty ("kötelező jótállás"):
// 10/2024. (VI. 28.) IM rendelet, 1. melléklet. Source:
// https://net.jogtar.hu/jogszabaly?docid=a2400010.im (checked 5 Dec 2026).
// The decree applies to NEW goods on this list sold for at least 10,000 Ft
// (see src/lib/warranty.ts). Gemini only picks the item number for a line
// (`imItem`, 0 = not on the list); whether the warranty applies, and for how
// long, is decided in code.
//
// `hu` is the decree's wording (shortened examples in brackets), `en` a short
// gloss of our own.

export type ImItem = { n: number; hu: string; en: string };

export const imList: ImItem[] = [
  { n: 1, hu: "háztartási készülék (hűtő, fagyasztó, tűzhely, mosógép, szárítógép, mosogatógép, vasaló, vízmelegítő, fűtő- és légkondicionáló berendezés, porszívó, gőztisztító, varrógép, villanybojler, szivattyú)", en: "household appliance (fridge, freezer, cooker, washing machine, dryer, dishwasher, iron, water heater, heating and air conditioning, vacuum cleaner, steam cleaner, sewing machine, boiler, pump)" },
  { n: 2, hu: "villamos konyhai kisgép (mikró, kenyérsütő, kenyérpirító, kávéfőző, kávédaráló, tejhabosító, vízforraló, robotgép, turmixgép, húsdaráló, grill-, olaj-, gofri-, szendvicssütő, forrólevegős sütő, rizsfőző, tojásfőző, ételpároló, aszaló)", en: "small electric kitchen appliance (microwave, bread maker, toaster, coffee machine, grinder, milk frother, kettle, food processor, blender, mincer, grill, fryer, waffle or sandwich maker, air fryer, rice or egg cooker, steamer, dehydrator)" },
  { n: 3, hu: "gázkészülék", en: "gas appliance" },
  { n: 4, hu: "motoros kerti gép és nem motoros kertészeti eszköz (fűnyíró, fűkasza, kapálógép, kerti traktor)", en: "garden machine or garden tool (lawn mower, trimmer, tiller, garden tractor)" },
  { n: 5, hu: "motoros kézi szerszám (láncfűrész, fúrógép, sarokcsiszoló, körfűrész, gyalu)", en: "power tool (chainsaw, drill, angle grinder, circular saw, planer)" },
  { n: 6, hu: "közlekedési eszköz (kerékpár, e-bike, roller, e-roller, motor, autó, lakókocsi, utánfutó)", en: "vehicle (bicycle, e-bike, scooter, e-scooter, motorbike, car, caravan, trailer)" },
  { n: 7, hu: "motoros vízi jármű", en: "motor boat or watercraft" },
  { n: 8, hu: "nyílt kategóriás drón", en: "open-category drone" },
  { n: 9, hu: "nyílászáró (ablak, ajtó, garázsajtó)", en: "window or door (incl. garage door)" },
  { n: 10, hu: "árnyékolástechnikai eszköz (redőny, reluxa, napellenző)", en: "shading (roller shutter, blinds, awning)" },
  { n: 11, hu: "kaputelefon, kamerás megfigyelőrendszer", en: "door phone, camera surveillance system" },
  { n: 12, hu: "kapumeghajtás, vezérlés", en: "gate motor and control" },
  { n: 13, hu: "riasztó- és jelzőberendezés", en: "alarm and signalling device" },
  { n: 14, hu: "elektronikus hírközlő végberendezés (telefon, mobiltelefon)", en: "telecom terminal (phone, mobile phone)" },
  { n: 15, hu: "híradástechnikai készülék (tévé, projektor, rádió, autórádió, GPS, játékkonzol, médialejátszó, hangrendszer, erősítő, hangszóró, mikrofon, fülhallgató, headset)", en: "audio-visual device (TV, projector, radio, car radio, GPS, game console, media player, sound system, amplifier, speaker, microphone, headphones, headset)" },
  { n: 16, hu: "információtechnikai készülék (számítógép, laptop, tablet, monitor, fényképezőgép, kamera, e-könyv olvasó, pendrive, memóriakártya, számológép)", en: "IT device (computer, laptop, tablet, monitor, camera, video camera, e-reader, USB stick, memory card, calculator)" },
  { n: 17, hu: "irodatechnika (nyomtató, szkenner, fénymásoló, iratmegsemmisítő, laminálógép)", en: "office equipment (printer, scanner, copier, shredder, laminator)" },
  { n: 18, hu: "írásvetítő és filmtechnikai berendezés", en: "overhead projector and film equipment" },
  { n: 19, hu: "világítástechnikai termék (lámpatest, fényforrás)", en: "lighting (light fitting, bulb)" },
  { n: 20, hu: "villamos szépségápolási eszköz (hajszárító, hajformázó, epilátor, villanyborotva)", en: "electric beauty device (hair dryer, styler, epilator, electric shaver)" },
  { n: 21, hu: "mérőműszer, generátor, tápegység, akkumulátortöltő", en: "measuring instrument, generator, power supply, battery charger" },
  { n: 22, hu: "lőfegyver", en: "firearm" },
  { n: 23, hu: "sporteszköz, vadász- és horgászeszköz", en: "sports, hunting and fishing equipment" },
  { n: 24, hu: "bel- és kültéri bútor, matrac", en: "indoor and outdoor furniture, mattress" },
  { n: 25, hu: "fürdőszobai berendezés, kád, medence (csaptelep, zuhanyfej, mosdó, WC, zuhanykabin, masszázsmedence)", en: "bathroom fittings, bath, pool (tap, shower head, washbasin, toilet, shower cabin, hot tub)" },
  { n: 26, hu: "napkollektor, napelemrendszer", en: "solar collector, solar panel system" },
  { n: 27, hu: "villamos játék (hoverboard, elektromos játékroller, játékdrón)", en: "electric toy (hoverboard, electric toy scooter, toy drone)" },
  { n: 28, hu: "gyermekmegfigyelő (bébiőr, légzésfigyelő)", en: "baby monitor (incl. breathing monitor)" },
  { n: 29, hu: "bel- és kültéri gyermekjáték (hinta, csúszda)", en: "indoor and outdoor play equipment (swing, slide)" },
  { n: 30, hu: "gyermekgondozási cikk (babakocsi, etetőszék, gyerekülés, pelenkázó)", en: "childcare article (pram, high chair, child car seat, changing table)" },
  { n: 31, hu: "egészségmegőrző és gyógyászati eszköz (elektromos masszírozó, elektromos fogkefe, inhalátor, lázmérő)", en: "health device (electric massager, electric toothbrush, inhaler, thermometer)" },
  { n: 32, hu: "gyógyászati segédeszköz", en: "medical aid" },
  { n: 33, hu: "látásjavító eszköz (szemüveg, napszemüveg)", en: "vision aid (glasses, sunglasses)" },
  { n: 34, hu: "optikai eszköz (távcső, mikroszkóp, teleszkóp)", en: "optical instrument (binoculars, microscope, telescope)" },
  { n: 35, hu: "hangszer", en: "musical instrument" },
  { n: 36, hu: "óra és ékszer", en: "watch and jewellery" },
  { n: 37, hu: "háziállat villamos felszerelése (etető, itató, nyírógép, nyakörv, nyomkövető)", en: "electric pet equipment (feeder, waterer, clipper, collar, tracker)" },
  { n: 38, hu: "a fentiek tartozéka, alkotórésze", en: "accessory or part of any of the above (e.g. a phone charger or cable)" },
];

export const getImItem = (n: number | null | undefined) =>
  n ? imList.find((x) => x.n === n) : undefined;

// The decree's short name for an item: the text before the brackets.
export const imShort = (item: ImItem, lang: "en" | "hu" = "hu") =>
  (lang === "hu" ? item.hu : item.en).replace(/\s*\(.*$/, "");
