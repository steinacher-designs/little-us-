import { GAME } from './game'
import type { PatternId } from '../engine/types'
/** Farbsatz: [Name, Grundfarbe, Bauch/Hell, Akzent, Dunkel] */
export type Coat = [string, string, string, string, string]
export type Move = 'lauf' | 'huepf' | 'watschel' | 'kriech' | 'schwimm' | 'schleich'
export interface Species {
  id: string; name: string; group: 'Haustiere' | 'Bauernhoftiere' | 'Besondere Tiere'
  birth: 'traechtig' | 'ei' | 'laich'; litter: [number, number]; young: string
  habitats: string[]; diet: string[]; coats: Coat[]; rare: Coat[]; patterns: PatternId[]
  mark: string                       // artspezifisches Merkmal (genes.mark)
  kg: [number, number]; cm: [number, number]  // Neugeborenes -> ausgewachsen
  size: number                       // Darstellungsgröße in der Welt
  move: Move; unlock: number; price: number; blurb: string
}
const S = (id: string, name: string, group: Species['group'], birth: Species['birth'], litter: [number, number], young: string, habitats: string, diet: string, mark: string, kg: [number, number], cm: [number, number], size: number, move: Move, unlock: number, price: number, patterns: string, coats: Coat[], rare: Coat[], blurb: string): Species =>
  ({ id, name, group, birth, litter, young, habitats: habitats.split(' '), diet: diet.split(' '), mark, kg, cm, size, move, unlock, price: price * GAME.priceScale, patterns: patterns.split(' ') as PatternId[], coats, rare, blurb })
const H = 'Haustiere', B = 'Bauernhoftiere', X = 'Besondere Tiere'

export const SPECIES: Species[] = [
  S('hund', 'Hund', H, 'traechtig', [2, 4], 'Welpe', 'wohnung wiese wald hof kueste garten dorf berge', 'knochen napf karotte kuerbis', 'Zottelfell', [.4, 14], [12, 48], 1, 'lauf', 0, 0, 'uni flecken maske sattel',
    [['Creme', '#efe3cd', '#f8f1e2', '#8f8270', '#3a3029'], ['Karamell', '#c08a56', '#e8d2ad', '#8a5a34', '#3a2519'], ['Anthrazit', '#4b4945', '#8d877c', '#2d2b29', '#171717'], ['Rostrot', '#a9583a', '#e6cba8', '#73351f', '#2f1a12']], [['Blaugrau', '#7f8d92', '#d3d8d4', '#56646a', '#23292b']], 'Treu, zottelig und immer für eine Runde zu haben.'),
  S('katze', 'Katze', H, 'traechtig', [2, 4], 'Kätzchen', 'wohnung dorf garten hof wiese japan', 'fisch napf kaese', 'Schnurrhaare', [.1, 4.5], [8, 27], .86, 'schleich', 60_000, 250, 'uni streifen flecken maske',
    [['Rauch', '#77756f', '#cfcac0', '#4b4a46', '#1d1c1b'], ['Ingwer', '#d08a4e', '#f1dcbb', '#a55e2c', '#3b2116'], ['Schnee', '#ece6da', '#faf6ec', '#b9ae9c', '#3a332c'], ['Nacht', '#33322f', '#5b5852', '#1f1e1c', '#0f0f0f']], [['Schildpatt', '#8b5a3c', '#e2c49a', '#2c2420', '#17120f']], 'Entscheidet selbst, wann sie Gesellschaft möchte.'),
  S('meerschwein', 'Meerschweinchen', H, 'traechtig', [2, 4], 'Junges', 'wohnung wiese gewaechshaus hof', 'heu salat karotte loewenzahn', 'Wirbel', [.09, 1.1], [6, 24], .56, 'watschel', 40_000, 150, 'flecken maske uni sattel',
    [['Tricolor', '#b9713f', '#f3ead9', '#322a25', '#231a15'], ['Sahne', '#e9d9ba', '#f7f0df', '#b99e74', '#4a3a2a'], ['Schoko', '#6b4530', '#cdaf8e', '#3f281c', '#1f130d']], [['Lilac', '#a79aa0', '#e4dcdd', '#74686f', '#352d31']], 'Pfeift vor Freude, sobald der Salat raschelt.'),
  S('hamster', 'Hamster', H, 'traechtig', [3, 5], 'Junges', 'wohnung wiese gewaechshaus', 'koerner nuesse karotte kaese', 'Backen', [.01, .14], [3, 13], .46, 'watschel', 25_000, 120, 'uni sattel maske',
    [['Gold', '#cf9651', '#f5e8cf', '#a06a30', '#3a2618'], ['Zimt', '#b9714a', '#f0ddc3', '#87482a', '#3a2016'], ['Grau', '#8d8a83', '#ece7dc', '#615e58', '#262523']], [['Perle', '#d9d6d1', '#f8f6f1', '#a7a5a2', '#3b3937']], 'Hortet Vorräte für Winter, die nie kommen.'),
  S('kaninchen', 'Kaninchen', H, 'traechtig', [3, 5], 'Junges', 'wiese wohnung hof wald garten', 'karotte salat heu loewenzahn', 'Ohrlänge', [.05, 2.2], [7, 32], .7, 'huepf', 80_000, 250, 'uni flecken maske sattel',
    [['Hase', '#a98c6c', '#efe4cf', '#7c6147', '#2f251c'], ['Weiß', '#eee8dc', '#fbf8f0', '#d6a99a', '#4a3a34'], ['Schiefer', '#6d6e6d', '#c6c4bb', '#474847', '#1d1d1d']], [['Harlekin', '#d79b5c', '#f2e2c4', '#2f2925', '#1a1613']], 'Macht Luftsprünge, wenn niemand hinsieht.'),
  S('schildkroete', 'Schildkröte', H, 'ei', [2, 4], 'Schlüpfling', 'garten gewaechshaus wueste wohnung tropen', 'salat loewenzahn beeren kuerbis', 'Panzermuster', [.02, 6], [4, 28], .66, 'kriech', 200_000, 400, 'uni tupfen streifen',
    [['Olive', '#8a8b56', '#cfc38e', '#5b5a35', '#2b2a1a'], ['Sand', '#b39a63', '#e2d2a0', '#7c6538', '#33291a'], ['Moos', '#6f7f55', '#c2c594', '#46542f', '#20271a']], [['Bernstein', '#d0964a', '#f0d79d', '#8a5420', '#38220f']], 'Hat es nicht eilig und kommt trotzdem an.'),
  S('chinchilla', 'Chinchilla', H, 'traechtig', [1, 2], 'Junges', 'wohnung berge gewaechshaus', 'heu nuesse loewenzahn', 'Schwanzfächer', [.04, .6], [6, 26], .58, 'huepf', 450_000, 600, 'uni sattel',
    [['Silber', '#9a9b9c', '#e9e7e2', '#6d6e70', '#28282a'], ['Beige', '#cdb99b', '#f3ebdc', '#a08b6c', '#43382b'], ['Ebenholz', '#4b4a4b', '#86847f', '#2f2e2f', '#151515']], [['Violett', '#a39db0', '#e8e4e8', '#756f84', '#2f2b37']], 'Das weichste Fell der Welt, gepflegt im Staubbad.'),
  S('frettchen', 'Frettchen', H, 'traechtig', [2, 5], 'Welpe', 'wohnung hof wald dorf', 'napf fisch kaese knochen', 'Maske', [.01, 1.2], [6, 38], .66, 'schleich', 300_000, 500, 'maske uni sattel',
    [['Iltis', '#8b7560', '#e9dcc3', '#4e3d30', '#241a14'], ['Champagner', '#d8bd95', '#f4ead6', '#a98a60', '#4a3725'], ['Albino', '#efe8d8', '#fbf8ef', '#d8cbb2', '#7a4a44']], [['Silber', '#a5a6a4', '#eceae4', '#6c6e6d', '#2a2b2b']], 'Klaut Socken. Bereut nichts.'),
  S('farbmaus', 'Farbmaus', H, 'traechtig', [3, 6], 'Junges', 'wohnung wiese hof gewaechshaus', 'koerner kaese beeren nuesse', 'Ohrgröße', [.002, .035], [2, 9], .4, 'schleich', 50_000, 120, 'uni flecken maske',
    [['Grau', '#918d86', '#d9d3c7', '#d8a79a', '#2a2826'], ['Reh', '#c39468', '#f0dfc6', '#dba896', '#3f2a1b'], ['Weiß', '#efe9de', '#fcfaf4', '#e2b0a4', '#5b3f3a']], [['Taube', '#aab0b3', '#e9ebea', '#d9aaa2', '#363b3e']], 'Klein genug für jede Teetasse.'),
  S('ratte', 'Ratte', H, 'traechtig', [3, 6], 'Junges', 'wohnung dorf hof', 'koerner kaese apfel nuesse napf', 'Kapuze', [.006, .4], [4, 22], .54, 'schleich', 150_000, 300, 'maske uni sattel',
    [['Husky', '#6e6d6b', '#efeae0', '#d3a096', '#242322'], ['Champagner', '#dcc6a4', '#f7f0e2', '#dba89a', '#5a4030'], ['Schwarz', '#393735', '#e9e3d7', '#c79a90', '#151414']], [['Russischblau', '#7c8791', '#e6e9ea', '#d3a49c', '#262c31']], 'Löst Rätsel schneller als ihre Besitzer.'),
  S('wellensittich', 'Wellensittich', H, 'ei', [2, 4], 'Küken', 'wohnung garten gewaechshaus tropen', 'koerner salat apfel beeren', 'Wellenzeichnung', [.002, .04], [3, 18], .5, 'huepf', 100_000, 250, 'streifen uni',
    [['Grasgrün', '#8fa650', '#e9d97a', '#4f6272', '#2a3020'], ['Himmel', '#7fa4b5', '#f0ede2', '#3f5a78', '#22303a'], ['Gelb', '#e2c65c', '#f7eebf', '#a98d2f', '#4d4017']], [['Regenbogen', '#a48fb0', '#f0d9a2', '#4b7f8c', '#2f2a3c']], 'Erzählt den ganzen Tag, was er gehört hat.'),
  S('papagei', 'Papagei', H, 'ei', [1, 2], 'Küken', 'tropen gewaechshaus wohnung', 'nuesse beeren apfel koerner', 'Haubenfedern', [.02, .9], [6, 60], .82, 'huepf', 900_000, 900, 'uni sattel',
    [['Ara Rot', '#c94f38', '#efd9b8', '#3f6f8f', '#27211f'], ['Ara Blau', '#416f94', '#e0b04a', '#2c4d66', '#1c2730'], ['Amazone', '#5f8a4d', '#e3c964', '#b3402f', '#1f2b1c']], [['Hyazinth', '#38508c', '#e8c24a', '#25365f', '#141b30']], 'Merkt sich Pfeifmelodien über Jahre.'),

  S('minischwein', 'Minischwein', B, 'traechtig', [2, 5], 'Ferkel', 'hof wiese wald', 'apfel kuerbis karotte salat', 'Schlappohren', [.4, 38], [14, 42], .92, 'lauf', 250_000, 500, 'flecken uni sattel',
    [['Rosa', '#dfaa98', '#f1cfc0', '#c1816f', '#4b2c26'], ['Gescheckt', '#e2b3a0', '#f4dccd', '#3c3532', '#241d1b'], ['Dunkel', '#5b504c', '#8f7f78', '#3a322f', '#1a1615']], [['Kupfer', '#b5663f', '#e2ab86', '#7a3c20', '#321a10']], 'Findet jeden Apfel im Umkreis von hundert Metern.'),
  S('schaf', 'Schaf', B, 'traechtig', [1, 2], 'Lamm', 'hof wiese berge kueste', 'heu loewenzahn salat', 'Wolle', [3, 65], [30, 72], 1.05, 'lauf', 350_000, 600, 'uni maske',
    [['Natur', '#ece2cc', '#f8f2e2', '#c9baa0', '#33302d'], ['Schwarzkopf', '#efe7d6', '#faf6ea', '#4a4540', '#1c1a19'], ['Braun', '#8a6448', '#b98f6c', '#5d412d', '#251811']], [['Grau meliert', '#a5a29c', '#d6d3cb', '#6c6a66', '#232221']], 'Eine Wolke mit Beinen.'),
  S('ziege', 'Ziege', B, 'traechtig', [1, 3], 'Zicklein', 'berge hof wiese garten', 'heu salat apfel loewenzahn', 'Hörner', [3, 45], [30, 66], 1, 'lauf', 500_000, 700, 'maske sattel flecken uni',
    [['Weiß', '#eae2d1', '#f9f4e8', '#b8a991', '#453a30'], ['Reh', '#b2835a', '#e6d1ae', '#4b3626', '#261a12'], ['Graphit', '#66645f', '#c4beb1', '#3a3936', '#191818']], [['Mond', '#c5cace', '#f0f1ef', '#848c92', '#2e3337']], 'Steht grundsätzlich auf dem höchsten Punkt.'),
  S('alpaka', 'Alpaka', B, 'traechtig', [1, 1], 'Cria', 'berge hof wiese', 'heu loewenzahn karotte', 'Haarschopf', [7, 65], [45, 95], 1.2, 'lauf', 1_200_000, 1200, 'uni maske sattel',
    [['Vanille', '#eadcc0', '#f8f0df', '#c8b490', '#40352a'], ['Fuchs', '#b57548', '#dcae82', '#82492a', '#2f1c12'], ['Kaffee', '#5f4636', '#90725b', '#402d22', '#1a110c']], [['Roségrau', '#b79f97', '#e3d4cb', '#87706a', '#33292a']], 'Summt leise, wenn es zufrieden ist.'),
  S('esel', 'Esel', B, 'traechtig', [1, 1], 'Fohlen', 'hof garten wueste dorf', 'heu karotte apfel', 'Aalstrich', [18, 160], [60, 110], 1.22, 'lauf', 1_500_000, 1300, 'uni sattel',
    [['Grau', '#8f8a82', '#e2dccf', '#57534e', '#242220'], ['Dunkelbraun', '#5e4839', '#d6c3a8', '#36281f', '#18110d'], ['Sand', '#c0a685', '#efe4d0', '#8a7256', '#3a2d20']], [['Weiß', '#e8e2d6', '#faf7ef', '#bcb2a2', '#4a423a']], 'Denkt nach, bevor er losgeht. Lange.'),
  S('pony', 'Pony', B, 'traechtig', [1, 1], 'Fohlen', 'hof wiese kueste', 'heu apfel karotte', 'Mähne', [20, 180], [62, 116], 1.26, 'lauf', 1_900_000, 1500, 'uni flecken maske',
    [['Fuchs', '#a9623a', '#d9a97e', '#e5cda1', '#331d13'], ['Falbe', '#c7a06c', '#ead5af', '#3b2c22', '#241a13'], ['Rappe', '#403b38', '#6d655f', '#242120', '#121111'], ['Schecke', '#ece3d3', '#f8f3e9', '#8a5535', '#33221a']], [['Apfelschimmel', '#b2b5b4', '#e5e6e2', '#6b7072', '#292c2d']], 'Trägt den Wind in der Mähne.'),
  S('ente', 'Ente', B, 'ei', [3, 6], 'Küken', 'hof wiese kueste japan', 'salat koerner algen wurm', 'Bürzellocke', [.05, 1.6], [8, 38], .62, 'watschel', 120_000, 300, 'uni sattel maske',
    [['Weiß', '#efe8d6', '#fbf7ea', '#d9913f', '#3a322a'], ['Stock', '#8c7a63', '#d8cbb4', '#d3a243', '#2f5243'], ['Braun', '#9a724c', '#dcc19a', '#c98b3d', '#3a2819']], [['Blau', '#8399a5', '#dfe5e4', '#cf8f45', '#2c383f']], 'Geht zu Fuß, schwimmt aber lieber.'),
  S('huhn', 'Huhn', B, 'ei', [3, 6], 'Küken', 'hof wiese dorf garten', 'koerner wurm salat', 'Kamm', [.04, 2.4], [6, 42], .64, 'watschel', 180_000, 350, 'uni tupfen sattel',
    [['Rostbraun', '#a8603a', '#d79a68', '#c43f30', '#3b1f14'], ['Sussex', '#eee6d5', '#fbf7ec', '#c94434', '#2b2826'], ['Gesperbert', '#8f908d', '#d6d4cb', '#c2443a', '#2e2f2f']], [['Lavendel', '#b3b0bb', '#e4e2e5', '#c4574c', '#3b3944']], 'Führt Buch über jeden Regenwurm.'),
  S('kuh', 'Kuh', B, 'traechtig', [1, 1], 'Kalb', 'hof wiese berge', 'heu loewenzahn apfel', 'Hörner', [35, 450], [75, 138], 1.36, 'lauf', 2_400_000, 1800, 'flecken uni maske',
    [['Schwarzbunt', '#efe8da', '#e6b9aa', '#2e2b29', '#191817'], ['Fleckvieh', '#f0e5d2', '#e3b3a0', '#a4532f', '#3a1f14'], ['Braunvieh', '#9b8069', '#d8c6ae', '#5f4a3a', '#2a1f18']], [['Gürtel', '#322d2b', '#e8b5a5', '#ece4d5', '#141211']], 'Kaut nach und hat eine Meinung.'),

  S('fuchs', 'Fuchs', X, 'traechtig', [2, 4], 'Welpe', 'wald wiese schnee berge', 'beeren wurm fisch apfel', 'Rute', [.1, 7], [9, 40], .9, 'schleich', 700_000, 900, 'uni maske',
    [['Rot', '#c8683a', '#f4e8d4', '#8d3f1f', '#231c1a'], ['Silber', '#62625f', '#c9c7bf', '#3d3d3b', '#171717'], ['Kreuz', '#a4643f', '#e4cba9', '#3b2a21', '#1b1411']], [['Polar', '#e6e8e6', '#fbfbf7', '#b3bcc0', '#33393c']], 'Schleicht sich ins Bild und in die Speisekammer.'),
  S('waschbaer', 'Waschbär', X, 'traechtig', [2, 4], 'Junges', 'wald dorf kueste', 'fisch beeren nuesse apfel', 'Ringelschwanz', [.08, 8], [9, 36], .88, 'watschel', 1_000_000, 1000, 'maske',
    [['Grau', '#8b877f', '#e8e2d5', '#4a4744', '#1f1d1c'], ['Braun', '#94775c', '#ecdcc2', '#4d3a2c', '#241912']], [['Blond', '#d1b98f', '#f6edda', '#8d7248', '#3d2f1e']], 'Wäscht erst das Essen, dann die Hände.'),
  S('otter', 'Otter', X, 'traechtig', [1, 3], 'Welpe', 'kueste wasser japan', 'fisch algen', 'Schwimmschwanz', [.15, 9], [12, 44], .9, 'watschel', 1_400_000, 1200, 'uni maske',
    [['Kastanie', '#76543c', '#d9c2a1', '#4d3425', '#20150f'], ['Umbra', '#5c4a3d', '#c9b69c', '#3b2e25', '#1a1410']], [['Honig', '#b58a56', '#efdcb9', '#805a30', '#352313']], 'Hält beim Schlafen Pfötchen.'),
  S('igel', 'Igel', X, 'traechtig', [3, 5], 'Junges', 'wald garten wiese', 'wurm beeren apfel napf', 'Stacheln', [.015, .9], [5, 20], .5, 'watschel', 220_000, 400, 'uni maske',
    [['Wald', '#6f5946', '#e5d2b3', '#3f3128', '#1f1712'], ['Hell', '#a58b6a', '#f1e4cb', '#6d5539', '#2f2419']], [['Schnee', '#e6dece', '#faf5e9', '#b9ac95', '#5a3c38']], 'Rollt sich ein, wenn der Tag zu laut ist.'),
  S('eichhoernchen', 'Eichhörnchen', X, 'traechtig', [2, 4], 'Junges', 'wald garten dorf', 'nuesse koerner beeren apfel', 'Pinselohren', [.01, .35], [5, 23], .56, 'huepf', 280_000, 450, 'uni',
    [['Rot', '#b5603a', '#f1e2c9', '#7e3a20', '#2c1710'], ['Schwarzbraun', '#4a3a31', '#e0d2bc', '#2f241e', '#15100d'], ['Grau', '#8e8c86', '#eeeae0', '#605e5a', '#242322']], [['Weiß', '#ece6da', '#fbf8f0', '#c1b5a2', '#40332c']], 'Vergisst die Hälfte der Nüsse. So wachsen Wälder.'),
  S('roterpanda', 'Roter Panda', X, 'traechtig', [1, 2], 'Junges', 'bambus berge japan', 'bambus beeren apfel', 'Ringelschwanz', [.11, 5], [9, 34], .84, 'watschel', 3_000_000, 2200, 'maske',
    [['Kupfer', '#b4552e', '#f2e2c8', '#3a221a', '#1d1310'], ['Dunkelrot', '#8d3d28', '#ead4b7', '#2d1a15', '#180f0c']], [['Honig', '#cf8d4c', '#f8ecd4', '#5d3a22', '#2a1a10']], 'Hebt beide Arme, um größer zu wirken.'),
  S('pinguin', 'Pinguin', X, 'ei', [1, 2], 'Küken', 'schnee kueste wasser', 'fisch algen', 'Halsband', [.1, 14], [12, 70], .84, 'watschel', 2_000_000, 1700, 'uni',
    [['Klassisch', '#353a3f', '#f2ece0', '#d9a044', '#17191b'], ['Schiefer', '#5a6871', '#f3eee4', '#cf8a42', '#252c31']], [['Blond', '#c7ac83', '#f8f3e6', '#d98f4a', '#4e3d29']], 'Rutscht lieber, als dass er läuft.'),
  S('koala', 'Koala', X, 'traechtig', [1, 1], 'Joey', 'tropen garten gewaechshaus', 'eukalyptus', 'Ohrbüschel', [.05, 9], [8, 42], .88, 'watschel', 3_500_000, 2400, 'uni',
    [['Grau', '#96948f', '#ece8de', '#6a6864', '#23211f'], ['Braungrau', '#8d7c6c', '#e8dcc9', '#5f5145', '#241d18']], [['Creme', '#d9cbb2', '#f8f2e4', '#ab9b80', '#4b3f33']], 'Schläft zwanzig Stunden, umarmt die übrigen vier.'),
  S('faultier', 'Faultier', X, 'traechtig', [1, 1], 'Junges', 'tropen gewaechshaus', 'salat beeren eukalyptus', 'Augenstreif', [.3, 6], [15, 48], .92, 'kriech', 4_000_000, 2600, 'uni maske',
    [['Graubraun', '#9a8a70', '#e9dcc0', '#5e4f3d', '#2a221a'], ['Moosig', '#87896a', '#e2dcbd', '#525540', '#24261b']], [['Hell', '#cdbd9c', '#f7efdc', '#8f7d5d', '#3d3324']], 'Lächelt. Morgen lächelt es immer noch.'),
  S('capybara', 'Capybara', X, 'traechtig', [2, 4], 'Junges', 'tropen japan kueste wiese', 'salat heu kuerbis algen', 'Schnauze', [1.5, 52], [16, 56], 1.08, 'lauf', 2_800_000, 2000, 'uni sattel',
    [['Rötlich', '#a2714a', '#cfaa7e', '#6f482c', '#2c1b11'], ['Umbra', '#7d6048', '#b3957a', '#523c2c', '#231811']], [['Sand', '#cfb68c', '#eedfc0', '#9a7f56', '#41321f']], 'Mit allen befreundet. Wirklich allen.'),
  S('axolotl', 'Axolotl', X, 'laich', [3, 6], 'Larve', 'wasser', 'wurm fisch algen', 'Kiemenäste', [.001, .25], [2, 26], .66, 'schwimm', 5_000_000, 3000, 'uni tupfen',
    [['Leuzistisch', '#ecc8bd', '#f8e5dc', '#c96a5c', '#3a2523'], ['Wildtyp', '#6a6650', '#a9a283', '#8b4a45', '#22211a'], ['Gold', '#e4bf6a', '#f7e7b3', '#d07f5c', '#4b3319']], [['Mosaik', '#8c7f8e', '#eccabf', '#c9655d', '#292431']], 'Lächelt unter Wasser und wächst einfach nach.'),
  S('frosch', 'Frosch', X, 'laich', [3, 6], 'Kaulquappe', 'japan tropen gewaechshaus wald', 'wurm algen beeren', 'Schallblase', [.001, .06], [2, 9], .5, 'huepf', 400_000, 500, 'uni tupfen streifen',
    [['Laub', '#7f9a4c', '#e3dfac', '#536b2d', '#232c17'], ['Erd', '#96764f', '#dfcda6', '#664c30', '#2b2015'], ['Teich', '#5f8468', '#d4dcb9', '#3c5a45', '#1c2a21']], [['Blau', '#4f7d99', '#dfe3cf', '#2f546b', '#17262f']], 'Gibt jeden Abend ein Konzert.'),
  S('gecko', 'Gecko', X, 'ei', [2, 2], 'Schlüpfling', 'wueste gewaechshaus tropen wohnung', 'wurm beeren', 'Schwanzfett', [.002, .07], [4, 23], .58, 'kriech', 600_000, 700, 'tupfen streifen uni',
    [['Leopard', '#dcb45f', '#f3e6be', '#4b3b2a', '#241c14'], ['Mandarine', '#d98b4c', '#f6e1bd', '#8d4c26', '#33200f'], ['Moos', '#82905a', '#e0e0b4', '#4b562f', '#22281a']], [['Schnee', '#e4dccd', '#faf6ec', '#9c8f7d', '#3f3731']], 'Schläft mit offenen Augen. Meistens.'),
  S('schnecke', 'Schnecke', X, 'ei', [4, 6], 'Winzling', 'garten wald gewaechshaus wiese', 'salat loewenzahn beeren kuerbis', 'Gehäusewindung', [.001, .03], [1, 6], .44, 'kriech', 30_000, 100, 'streifen uni tupfen',
    [['Weinberg', '#c9a878', '#e9d6b2', '#8d5f38', '#3d2817'], ['Bänder', '#cfb68f', '#f1e4c2', '#4b3a2c', '#2a1e15'], ['Rosé', '#cfa294', '#f0dccd', '#a2604f', '#40241d']], [['Perlmutt', '#c3c6bf', '#eff0e8', '#7e908f', '#343c3c']], 'Hat ihr Zuhause immer dabei.'),
  S('baer', 'Bär', X, 'traechtig', [1, 3], 'Junges', 'wald berge schnee', 'honig beeren fisch nuesse', 'Nackenhöcker', [.5, 210], [20, 110], 1.4, 'watschel', 7_500_000, 4000, 'uni maske',
    [['Braun', '#7a5439', '#b98f65', '#4f3322', '#20130c'], ['Schwarz', '#3b3633', '#a98d6b', '#262220', '#121010'], ['Zimt', '#a06b42', '#d6ab79', '#6e4425', '#2d1a0f']], [['Geist', '#e4d8c0', '#f8f1e0', '#b6a585', '#443829']], 'Groß, brummig und butterweich.'),
]
export const SP: Record<string, Species> = Object.fromEntries(SPECIES.map(s => [s.id, s]))
export const coatOf = (sp: Species, i: number): Coat => i >= 100 ? sp.rare[(i - 100) % sp.rare.length] : sp.coats[i % sp.coats.length]
