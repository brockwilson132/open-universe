// Names for any spot on a world, and the nearest named place. Positions in degrees, north and east positive.
const P = s => s.trim().split('\n').map(l => l.split('|')).map(q => [q[0], +q[1], +q[2], +q[3]]);
// Cities and landmarks on Earth: name | lat | lon | height above the sea in meters
export const TOWNS = P(`
New York|40.73|-73.99|10
Boston|42.36|-71.06|14
Washington|38.90|-77.04|10
Pittsburgh|40.44|-80.00|230
Atlanta|33.75|-84.39|315
Miami|25.76|-80.19|2
New Orleans|29.95|-90.07|3
Nashville|36.16|-86.78|170
Chicago|41.88|-87.63|181
Detroit|42.33|-83.05|185
Minneapolis|44.98|-93.27|260
St. Louis|38.63|-90.20|142
Kansas City|39.10|-94.58|270
Dallas|32.78|-96.80|131
Houston|29.76|-95.37|15
San Antonio|29.42|-98.49|198
Amarillo|35.22|-101.83|1100
Denver|39.74|-104.99|1609
Cheyenne|41.14|-104.82|1850
Rapid City|44.08|-103.23|976
Billings|45.78|-108.50|950
Bozeman|45.68|-111.04|1460
Salt Lake City|40.76|-111.89|1288
Boise|43.62|-116.20|824
Flagstaff|35.20|-111.65|2106
Phoenix|33.45|-112.07|331
Santa Fe|35.69|-105.94|2194
El Paso|31.76|-106.49|1140
Las Vegas|36.17|-115.14|610
Reno|39.53|-119.81|1373
Los Angeles|34.05|-118.24|87
San Francisco|37.77|-122.42|16
Portland|45.52|-122.68|15
Seattle|47.61|-122.33|50
Vancouver|49.28|-123.12|20
Calgary|51.05|-114.07|1045
Edmonton|53.55|-113.49|645
Regina|50.45|-104.62|577
Winnipeg|49.90|-97.14|239
Thunder Bay|48.38|-89.25|199
Toronto|43.65|-79.38|76
Montreal|45.50|-73.57|30
Quebec City|46.81|-71.21|50
Halifax|44.65|-63.58|20
St. John's|47.56|-52.71|60
Goose Bay|53.30|-60.33|40
Churchill|58.77|-94.17|10
Yellowknife|62.45|-114.37|206
Whitehorse|60.72|-135.06|670
Iqaluit|63.75|-68.52|30
Anchorage|61.22|-149.90|31
Fairbanks|64.84|-147.72|136
Utqiagvik|71.29|-156.79|3
Juneau|58.30|-134.42|17
Honolulu|21.31|-157.86|6
Mexico City|19.43|-99.13|2240
Monterrey|25.69|-100.32|540
Chihuahua|28.63|-106.08|1415
Guadalajara|20.66|-103.35|1566
Merida|20.97|-89.62|9
La Paz, Mexico|24.14|-110.31|27
Guatemala City|14.63|-90.51|1500
San Jose, Costa Rica|9.93|-84.08|1172
Panama City|8.98|-79.52|10
Havana|23.11|-82.37|15
Santo Domingo|18.49|-69.93|14
San Juan|18.47|-66.11|8
Bogota|4.71|-74.07|2640
Medellin|6.24|-75.58|1495
Caracas|10.48|-66.90|900
Quito|-0.18|-78.47|2850
Guayaquil|-2.19|-79.89|5
Iquitos|-3.75|-73.25|106
Lima|-12.05|-77.04|154
Cusco|-13.53|-71.97|3400
Arequipa|-16.41|-71.54|2335
La Paz|-16.50|-68.15|3640
Santa Cruz|-17.78|-63.18|416
Antofagasta|-23.65|-70.40|40
Salta|-24.78|-65.42|1187
Cordoba, Argentina|-31.42|-64.18|390
Mendoza|-32.89|-68.84|747
Santiago|-33.45|-70.67|570
Buenos Aires|-34.60|-58.38|25
Montevideo|-34.90|-56.16|43
Bariloche|-41.13|-71.31|890
Comodoro Rivadavia|-45.86|-67.48|61
Punta Arenas|-53.16|-70.91|34
Ushuaia|-54.80|-68.30|23
Manaus|-3.12|-60.02|92
Belem|-1.46|-48.50|10
Fortaleza|-3.73|-38.52|21
Recife|-8.05|-34.90|4
Salvador|-12.97|-38.50|8
Brasilia|-15.79|-47.88|1172
Cuiaba|-15.60|-56.10|165
Belo Horizonte|-19.92|-43.94|852
Rio de Janeiro|-22.91|-43.17|10
Sao Paulo|-23.55|-46.63|760
Asuncion|-25.26|-57.58|43
Porto Alegre|-30.03|-51.23|10
Georgetown|6.80|-58.16|1
Boa Vista|2.82|-60.67|90
Reykjavik|64.15|-21.94|28
Dublin|53.35|-6.26|20
Edinburgh|55.95|-3.19|47
London|51.51|-0.13|15
Paris|48.86|2.35|35
Bordeaux|44.84|-0.58|15
Lyon|45.76|4.84|173
Marseille|43.30|5.37|12
Barcelona|41.39|2.17|12
Madrid|40.42|-3.70|657
Lisbon|38.72|-9.14|15
Seville|37.39|-5.98|7
Amsterdam|52.37|4.90|2
Brussels|50.85|4.35|20
Hamburg|53.55|9.99|6
Berlin|52.52|13.40|34
Frankfurt|50.11|8.68|112
Munich|48.14|11.58|520
Zurich|47.37|8.54|408
Innsbruck|47.27|11.39|574
Milan|45.46|9.19|120
Rome|41.90|12.50|21
Naples|40.85|14.27|17
Palermo|38.12|13.36|14
Vienna|48.21|16.37|171
Prague|50.08|14.44|200
Warsaw|52.23|21.01|100
Budapest|47.50|19.04|105
Belgrade|44.79|20.45|117
Sofia|42.70|23.32|550
Bucharest|44.43|26.10|70
Athens|37.98|23.73|70
Istanbul|41.01|28.98|40
Ankara|39.93|32.86|938
Copenhagen|55.68|12.57|5
Oslo|59.91|10.75|23
Bergen|60.39|5.32|12
Trondheim|63.43|10.40|10
Stockholm|59.33|18.07|28
Kiruna|67.86|20.23|530
Tromso|69.65|18.96|10
Helsinki|60.17|24.94|17
Riga|56.95|24.11|6
Minsk|53.90|27.57|220
Kyiv|50.45|30.52|179
Odesa|46.48|30.73|40
Moscow|55.76|37.62|156
St. Petersburg|59.93|30.34|3
Arkhangelsk|64.54|40.54|7
Volgograd|48.71|44.51|60
Kazan|55.79|49.12|60
Yekaterinburg|56.84|60.61|237
Omsk|54.99|73.37|87
Novosibirsk|55.03|82.92|150
Surgut|61.25|73.42|40
Salekhard|66.53|66.60|20
Norilsk|69.35|88.20|90
Krasnoyarsk|56.01|92.85|287
Irkutsk|52.29|104.30|440
Yakutsk|62.03|129.73|95
Magadan|59.56|150.81|70
Oymyakon|63.46|142.79|741
Khabarovsk|48.48|135.07|72
Vladivostok|43.12|131.89|40
Petropavlovsk|53.04|158.65|50
Anadyr|64.73|177.51|35
Tbilisi|41.72|44.78|451
Yerevan|40.18|44.51|990
Tehran|35.69|51.39|1190
Isfahan|32.65|51.67|1590
Shiraz|29.59|52.58|1500
Baghdad|33.31|44.36|34
Damascus|33.51|36.29|680
Jerusalem|31.78|35.22|754
Amman|31.95|35.93|777
Riyadh|24.71|46.68|612
Mecca|21.39|39.86|277
Sanaa|15.37|44.19|2250
Muscat|23.59|58.41|15
Dubai|25.20|55.27|5
Kuwait City|29.38|47.99|5
Kabul|34.56|69.21|1790
Kandahar|31.62|65.71|1010
Herat|34.35|62.20|920
Karachi|24.86|67.00|10
Lahore|31.55|74.34|217
Islamabad|33.68|73.05|540
Tashkent|41.30|69.24|455
Samarkand|39.65|66.96|705
Almaty|43.24|76.89|800
Astana|51.17|71.43|347
Aral|46.80|61.67|55
Ashgabat|37.96|58.33|219
Urumqi|43.83|87.62|800
Kashgar|39.47|75.99|1289
Hami|42.82|93.51|740
Lhasa|29.65|91.17|3656
Golmud|36.40|94.90|2800
Lanzhou|36.06|103.83|1520
Ulaanbaatar|47.89|106.91|1350
Hohhot|40.84|111.75|1065
Beijing|39.90|116.41|44
Harbin|45.80|126.53|150
Xi'an|34.34|108.94|405
Shanghai|31.23|121.47|4
Wuhan|30.59|114.31|37
Chengdu|30.57|104.07|500
Kunming|25.04|102.71|1892
Guangzhou|23.13|113.26|21
Hong Kong|22.32|114.17|10
Taipei|25.03|121.57|10
Seoul|37.57|126.98|38
Tokyo|35.68|139.69|40
Osaka|34.69|135.50|10
Nagano|36.65|138.18|370
Sapporo|43.06|141.35|26
Delhi|28.61|77.21|216
Jaipur|26.91|75.79|431
Mumbai|19.08|72.88|10
Hyderabad|17.39|78.49|515
Bengaluru|12.97|77.59|920
Chennai|13.08|80.27|7
Nagpur|21.15|79.09|310
Kolkata|22.57|88.36|9
Kathmandu|27.72|85.32|1400
Dhaka|23.81|90.41|6
Colombo|6.93|79.86|2
Yangon|16.87|96.20|14
Mandalay|21.96|96.09|75
Bangkok|13.76|100.50|2
Chiang Mai|18.79|98.98|310
Hanoi|21.03|105.85|12
Ho Chi Minh City|10.82|106.63|10
Phnom Penh|11.56|104.92|12
Kuala Lumpur|3.14|101.69|50
Singapore|1.35|103.82|15
Medan|3.60|98.67|25
Jakarta|-6.21|106.85|8
Pontianak|-0.03|109.34|2
Kota Kinabalu|5.98|116.07|10
Makassar|-5.15|119.43|5
Manila|14.60|120.98|10
Davao|7.19|125.46|20
Jayapura|-2.53|140.70|30
Port Moresby|-9.44|147.18|40
Mount Hagen|-5.86|144.23|1677
Darwin|-12.46|130.84|30
Cairns|-16.92|145.77|5
Brisbane|-27.47|153.03|20
Sydney|-33.87|151.21|20
Canberra|-35.28|149.13|578
Melbourne|-37.81|144.96|31
Hobart|-42.88|147.33|15
Adelaide|-34.93|138.60|50
Alice Springs|-23.70|133.88|545
Birdsville|-25.90|139.35|47
Broken Hill|-31.95|141.45|315
Perth|-31.95|115.86|20
Kalgoorlie|-30.75|121.47|370
Broome|-17.96|122.24|10
Auckland|-36.85|174.76|20
Wellington|-41.29|174.78|13
Christchurch|-43.53|172.64|10
Queenstown|-45.03|168.66|310
Noumea|-22.27|166.44|10
Suva|-18.14|178.44|6
Cairo|30.04|31.24|23
Aswan|24.09|32.90|100
Tripoli|32.89|13.19|20
Tunis|36.81|10.18|10
Algiers|36.75|3.06|50
Casablanca|33.57|-7.59|30
Marrakesh|31.63|-8.00|466
Tamanrasset|22.79|5.53|1320
Sabha|27.04|14.43|420
Kufra|24.20|23.29|435
Nouakchott|18.08|-15.98|7
Timbuktu|16.77|-3.01|263
Bamako|12.64|-8.00|350
Agadez|16.97|7.99|500
Faya|17.93|19.10|235
Khartoum|15.50|32.56|381
Dakar|14.72|-17.47|20
Freetown|8.48|-13.23|26
Abidjan|5.36|-4.01|18
Accra|5.60|-0.19|60
Lagos|6.52|3.38|20
Kano|12.00|8.52|480
N'Djamena|12.13|15.06|298
Yaounde|3.85|11.50|750
Bangui|4.39|18.56|370
Libreville|0.42|9.47|10
Kinshasa|-4.44|15.27|240
Kisangani|0.52|25.20|447
Kigali|-1.94|30.06|1567
Kampala|0.35|32.58|1190
Nairobi|-1.29|36.82|1795
Addis Ababa|9.01|38.75|2355
Djibouti|11.59|43.15|14
Mogadishu|2.05|45.32|9
Dar es Salaam|-6.79|39.21|20
Dodoma|-6.16|35.75|1120
Lubumbashi|-11.66|27.48|1208
Luanda|-8.84|13.23|20
Huambo|-12.78|15.74|1720
Lusaka|-15.39|28.32|1279
Harare|-17.83|31.05|1490
Beira|-19.84|34.84|10
Windhoek|-22.56|17.08|1655
Maun|-19.98|23.42|945
Johannesburg|-26.20|28.05|1753
Durban|-29.86|31.02|10
Cape Town|-33.92|18.42|15
Upington|-28.45|21.26|835
Antananarivo|-18.88|47.51|1280
Nuuk|64.18|-51.72|5
Longyearbyen|78.22|15.64|10
Summit Camp, Greenland|72.58|-38.46|3210
McMurdo Station|-77.85|166.67|10
Vostok Station|-78.46|106.84|3488
Amundsen-Scott Station|-89.99|0|2835
Dome A|-80.37|77.35|4090
Concordia Station|-75.10|123.33|3233
Halley Station|-75.58|-26.66|40`);
// Wide regions: name | lat | lon | radius in km. The smallest one that holds you wins.
const LANDS = P(`
Sahara|22|8|1500
Libyan Desert|25|25|600
Sahel|14|8|500
Congo Basin|-1|21|800
Kalahari|-23|22|450
Namib Desert|-23.5|15.2|250
Serengeti|-2.3|34.8|120
Ethiopian Highlands|10|38.8|350
Atlas Mountains|32|-5|250
Amazon Basin|-4|-63|1300
Atacama Desert|-24|-69.3|350
Altiplano|-18|-68|330
Patagonia|-46|-70.5|700
Pampas|-35.5|-62|450
Pantanal|-18|-57|230
Great Plains|42|-101|600
Colorado Plateau|37|-110.5|280
Rocky Mountains|45|-111.5|350
Sierra Nevada|37.7|-119|140
Great Basin|40|-116.5|260
Mojave Desert|35.3|-116|170
Sonoran Desert|30.5|-112.5|230
Canadian Shield|52|-85|650
Canadian Arctic|70|-95|900
Alaska|64|-152|650
Greenland Ice Sheet|73|-41|700
Appalachians|38|-80.5|250
Alps|46.5|9.5|260
Pyrenees|42.7|.7|130
Scandinavian Mountains|64|14|350
Carpathians|47.5|24.5|230
Siberia|63|100|1700
West Siberian Plain|60|74|700
Ural Mountains|60|59.5|300
Kazakh Steppe|49|67|600
Kamchatka|56|160|330
Caucasus|42.6|44|230
Arabian Desert|22|48|650
Empty Quarter|20|50.5|350
Iranian Plateau|33|55|520
Himalaya|28.6|85|400
Karakoram|35.8|76|150
Tibetan Plateau|33|88|750
Taklamakan Desert|39|83|350
Gobi Desert|42.8|105|500
Mongolian Steppe|47.5|108|450
Deccan Plateau|17.5|77|450
Ganges Plain|26.5|82|350
Borneo|.8|114|450
Sumatra|-.5|101.5|380
New Guinea|-5.5|141.5|600
Outback|-25|133|1000
Great Sandy Desert|-20.5|124.5|350
Nullarbor Plain|-31|129|300
Great Dividing Range|-31|151|330
Southern Alps|-43.6|170.3|170
Antarctica|-85|60|3200
Antarctic Peninsula|-68|-65|500
Sea ice, Arctic Ocean|88|0|950`), SEAS = P(`
North Pacific Ocean|28|-165|6500
South Pacific Ocean|-30|-130|6500
North Atlantic Ocean|32|-42|4200
South Atlantic Ocean|-28|-14|4200
Indian Ocean|-22|78|4600
Southern Ocean|-62|30|2600
Southern Ocean|-62|140|2600
Southern Ocean|-62|-120|2600
Arctic Ocean|84|-150|1700
Arctic Ocean|80|60|1300
Gulf of Mexico|25|-90|750
Caribbean Sea|15|-74|950
Mediterranean Sea|36|14|950
Mediterranean Sea|34|28|750
Mediterranean Sea|39.5|5|650
Adriatic Sea|43|15|250
Aegean Sea|38|25|280
Black Sea|43.3|34.5|480
Caspian Sea|42|50.5|500
Red Sea|21|38|650
Persian Gulf|27|51|400
Arabian Sea|15|65|900
Bay of Bengal|14|88|850
Andaman Sea|10|96|420
South China Sea|14|113.5|1050
Gulf of Thailand|10|102|300
East China Sea|29|125|420
Yellow Sea|36|123|300
Sea of Japan|40|135|520
Sea of Okhotsk|54|149|650
Bering Sea|58|-178|850
Philippine Sea|19|133|950
Java Sea|-5|111|420
Banda Sea|-5.5|127|420
Coral Sea|-17|154|850
Tasman Sea|-39|161|900
Great Australian Bight|-34|131|480
North Sea|56|3|430
Norwegian Sea|68|4|620
Baltic Sea|58|20|430
Barents Sea|74|38|650
Bay of Biscay|45|-4.5|330
English Channel|50.2|-2|220
Labrador Sea|58|-54|550
Hudson Bay|60|-86|550
Baffin Bay|73|-66|450
Gulf of Alaska|57|-146|650
Gulf of California|27|-111|330
Lake Superior|47.6|-87.8|230
Lake Michigan|43.8|-87|200
Lake Huron|44.8|-82.3|180
Lake Baikal|53.6|108.2|260
Long Island Sound|41.1|-72.9|70
New York Bay|40.6|-74|35
Drake Passage|-58.5|-65|420
Mozambique Channel|-19|41|520`);
const OTHER = {
  Moon: P(`
Sea of Tranquility|8.5|31.4|440
Sea of Serenity|28|17.5|350
Sea of Rains|32.8|-15.6|570
Ocean of Storms|18.4|-57.4|1100
Sea of Crises|17|59.1|280
Sea of Fertility|-7.8|51.3|420
Sea of Nectar|-15.2|35.5|170
Sea of Clouds|-21.3|-16.6|360
Sea of Moisture|-24.4|-38.6|210
Sea of Cold|56|1.4|550
Sea of Vapors|13.3|3.6|120
Eastern Sea|-19.4|-92.8|170
Sea of Moscow|27.3|147.9|140
Tycho|-43.31|-11.36|43
Copernicus|9.62|-20.08|48
Kepler|8.1|-38|16
Aristarchus|23.7|-47.4|20
Plato|51.6|-9.4|50
Clavius|-58.4|-14.4|115
Ptolemaeus|-9.3|-1.9|77
Tsiolkovskiy|-20.4|129.1|92
Shackleton|-89.67|129.78|11
South Pole-Aitken basin|-53|-169|1250
Apennine Mountains|18.9|-3.7|300`),
  Mars: P(`
Olympus Mons|18.65|-133.8|300
Tharsis|1|-112|1500
Arsia Mons|-8.35|-120.09|220
Pavonis Mons|1.48|-112.96|190
Ascraeus Mons|11.92|-104.08|230
Alba Mons|40.47|-109.6|500
Valles Marineris|-13.9|-59.2|400
Valles Marineris|-7|-76|450
Noctis Labyrinthus|-6.9|-101.2|500
Chryse Planitia|28.4|-40.3|750
Acidalia Planitia|49.8|-20.7|1200
Utopia Planitia|46.7|117.5|1500
Elysium Mons|25.02|147.21|230
Elysium Planitia|3|154.7|1400
Amazonis Planitia|25.7|-162|1200
Isidis Planitia|13.9|88.4|600
Syrtis Major|8.4|69.5|600
Hellas Planitia|-42.4|70.5|1100
Argyre Planitia|-49.7|-44|430
Arabia Terra|21.3|5.7|2000
Meridiani Planum|0|-2.5|400
Gale Crater|-5.4|137.8|77
Jezero Crater|18.38|77.58|25
Gusev Crater|-14.5|175.4|80
Planum Boreum|88|15|500
Planum Australe|-84|160|600
Terra Cimmeria|-32.7|147.8|1800
Noachis Terra|-50|-5|1800`),
  Venus: P(`
Maxwell Montes|65.2|3.3|400
Ishtar Terra|70.4|27.5|1800
Aphrodite Terra|-5.8|104.8|3000
Lakshmi Planum|68.7|-20.7|1100
Beta Regio|25.3|-77.2|1100
Phoebe Regio|-6|-77.2|1100
Alpha Regio|-25.5|1.3|700
Atla Regio|9.2|-159.9|1400
Lada Terra|-54.4|-17.5|2200
Themis Regio|-37.4|-75.8|800`),
  Mercury: P(`
Caloris Basin|30.5|170.2|775
Rembrandt Basin|-33.2|87.9|350
Rachmaninoff|27.6|57.6|150
Beethoven|-20.8|-123.6|310
Tolstoj|-16.3|-163.5|180
Borealis Planitia|73.4|-79.5|800
Kuiper|-11.3|-31.2|31`),
  Io: P(`
Loki Patera|13|51.2|120
Pele|-18.7|104.7|200
Prometheus|-1.5|-153.9|120
Colchis Regio|5.5|162|700
Tvashtar|62.8|-123.5|160`),
  Europa: P(`
Conamara Chaos|9.7|87.3|90
Pwyll|-25.2|88.6|40
Argadnel Regio|-14.6|151.5|500
Dyfed Regio|10|110|800`),
  Titan: P(`
Kraken Mare|68|50|580
Ligeia Mare|79|112|250
Xanadu|-11.5|-100|1700
Shangri-La|-10|-165|1200
Adiri|-10|150|500
Belet|-5|105|1000
Senkyo|-5|40|700`),
  Pluto: P(`
Sputnik Planitia|20|172|500
Tombaugh Regio|5|-170|900
Belton Regio|-3|100|1100
Wright Mons|-21.4|173.2|75
Lowell Regio|88|0|450`),
  Ceres: P(`
Occator|19.8|-120.7|46
Ahuna Mons|-10.5|-43.8|10
Kerwan|-10.8|124|142
Dantu|24.3|138.2|63`),
};
const D = Math.PI / 180, ang = (a, b, d) => Math.acos(Math.max(-1, Math.min(1, Math.sin(a * D) * d[2] + Math.cos(a * D) * (Math.cos(b * D) * d[0] + Math.sin(b * D) * d[1]))));
const best = (L, d, km) => { let r = null, s = 1e9; for (const q of L) { const a = ang(q[1], q[2], d) * km; if (a < q[3] && q[3] < s) { s = q[3]; r = q[0]; } } return r; };
// What to call direction d on world b: { n: name, near: [town, km] or null }
export function nameAt(b, d, wet) {
  const km = b.R / 1000, la = Math.asin(Math.max(-1, Math.min(1, d[2]))) / D, lo = Math.atan2(d[1], d[0]) / D, grid = Math.abs(la).toFixed(1) + '° ' + (la < 0 ? 'S' : 'N') + '  ' + Math.abs(lo).toFixed(1) + '° ' + (lo < 0 ? 'W' : 'E');
  if (!b.sys?.sol) return { n: b.n, near: null, grid };
  if (b.n === 'Earth') { let t = null, s = 1e9; for (const q of TOWNS) { const a = ang(q[1], q[2], d) * km; if (a < s) { s = a; t = q[0]; } } const r = best(wet ? SEAS : LANDS, d, km); const n = !wet && s < 70 ? t : r || (wet ? 'Open water' : s < 400 ? 'Near ' + t : grid); return { n, near: s < 1500 && n !== t && (r || wet || s >= 400) ? [t, s] : null, grid }; }
  return { n: OTHER[b.n] && best(OTHER[b.n], d, km) || grid, near: null, grid };
}
// Shapes the global elevation map is too coarse to hold: real summit heights, and valleys that follow the real course of the water. The walls in between are imagined.
export const SHAPES = {
  Earth: {
    peaks: [ // lat, lon, summit in meters, radius in km
      [27.9881, 86.9250, 8849, 13], [35.8808, 76.5158, 8611, 12], [-3.0674, 37.3556, 5895, 26], [63.0692, -151.0070, 6190, 18], [-32.6532, -70.0109, 6961, 15], [45.8326, 6.8652, 4806, 10], [45.9766, 7.6585, 4478, 6], [35.3606, 138.7274, 3776, 15], [46.8523, -121.7603, 4392, 13], [46.1914, -122.1956, 2549, 9], [-43.5950, 170.1418, 3724, 9], [19.8207, -155.4681, 4207, 40], [19.4756, -155.6080, 4169, 45], [40.8224, 14.4289, 1281, 6], [37.7510, 14.9934, 3357, 19], [-0.6838, -78.4372, 5897, 12], [-33.9575, 18.4031, 1080, 4], [-25.3444, 131.0369, 863, 1.7], [-77.5296, 167.1536, 3794, 20], [36.4618, 25.3753, 300, 5], [-27.1211, -109.2886, 400, 9], [-0.8300, -91.1700, 1124, 28], [43.3499, 42.4453, 5642, 16], [-22.9519, -43.2105, 710, 3], [22.2759, 114.1455, 552, 4], [-50.9423, -73.0, 2600, 9], [-55.975, -67.27, 420, 5]],
    flats: [[40.73, -73.95, .02, 19, 12], [37.755, -122.44, .3, 8, 55], [38.0, 23.76, .2, 14, 70], [52.98, -9.16, .15, 17.6, 170, 60], [-34.215, 18.415, .5, 16, 140, 10], [-33.86, 151.17, .1, 13, 35], [29.98, 31.13, .1, 40], [51.5, -.12, .05, 40], [-20.13, -67.49, 0, 70], [-3.1, -60, .02, 60]],   // lat, lon, ruggedness 0..1, radius in km, then for coasts the map cuts short: height of the land and how steeply its edge rises
    cuts: [ // f floor in meters, w half width of the floor in km, s width of each wall in km, p the course: lat, lon
      { f: 760, w: .12, s: 7, step: 1, p: [[36.862, -111.59], [36.60, -111.75], [36.19, -111.80], [36.05, -111.93], [36.10, -112.09], [36.13, -112.30], [36.39, -112.51], [36.33, -112.75], [36.196, -113.08], [35.92, -113.33], [35.765, -113.37], [35.87, -113.60], [36.10, -113.97]] },
      { f: 1210, w: .5, s: .75, p: [[37.752, -119.545], [37.742, -119.585], [37.724, -119.635], [37.715, -119.68]] },
      { f: -220, w: .45, s: 1.6, p: [[62.10, 7.20], [62.115, 7.12], [62.105, 7.02], [62.125, 6.93], [62.20, 6.85], [62.32, 6.70], [62.40, 6.35], [62.47, 5.95], [62.45, 5.50]] },
      { f: -250, w: .8, s: 1.8, p: [[-44.665, 167.92], [-44.62, 167.86], [-44.58, 167.79], [-44.55, 167.70]] },
      { f: -20, w: .62, s: .5, p: [[40.70, -74.022], [40.76, -74.008], [40.85, -73.955], [40.95, -73.905], [41.10, -73.89], [41.30, -73.97], [41.45, -74.00], [41.70, -73.95], [42.25, -73.80]] },
      { f: -20, w: .28, s: .35, p: [[40.698, -74.012], [40.708, -73.992], [40.711, -73.975], [40.73, -73.966], [40.75, -73.962], [40.77, -73.943], [40.79, -73.932], [40.80, -73.90], [40.80, -73.82], [40.85, -73.76]] },
      { f: -20, w: 2.0, s: 1.5, p: [[40.70, -74.035], [40.655, -74.045], [40.60, -74.045], [40.53, -74.03], [40.45, -73.95]] },
      { f: -25, w: 2.4, s: 3, p: [[-3.13, -59.90], [-3.20, -58.6], [-2.62, -56.74], [-1.90, -55.52], [-2.42, -54.72], [-1.60, -52.7], [-.9, -51.8], [.05, -50.9]] },
      { f: -8, w: .4, s: 6, p: [[24.09, 32.89], [24.98, 32.87], [25.29, 32.55], [25.70, 32.632], [26.16, 32.72], [26.05, 32.24], [26.55, 31.70], [27.18, 31.19], [28.10, 30.76], [29.07, 31.10], [30.04, 31.228], [30.20, 31.13]] },
      { f: -60, w: .9, s: .6, p: [[37.80, -122.62], [37.818, -122.478], [37.83, -122.40], [37.90, -122.42], [37.98, -122.42]] },
      { f: -30, w: .55, s: .5, p: [[-33.832, 151.31], [-33.85, 151.24], [-33.853, 151.205], [-33.845, 151.17], [-33.83, 151.10]] },
      { f: 610, w: .15, s: 3, step: 1, p: [[-27.50, 17.63], [-27.60, 17.60], [-27.70, 17.55], [-27.85, 17.50]] },
    ],
    dunes: [[-24.73, 15.32, 55, 230], [31.15, -3.98, 11, 130], [20, 50.5, 380, 160], [43.77, 102.2, 30, 180], [24, 10, 260, 110], [28, 1, 230, 100], [19.5, 14, 280, 110], [40, 84, 260, 100], [32.79, -106.27, 12, 12]],   // lat, lon, radius in km, dune height in meters
  },
};

const near = 'Only the land and water: no buildings or streets.';
const S = (b, L) => L.map(([n, lat, lon, txt, o]) => ({ n, b, lat, lon, txt, ...o }));
const lm = y => ({ m: 'lm', mh: 7, fig: 1, y });
// More places to stand. Coordinates are real.
export const PLACES = [
  ...S('Earth', [
    ['New York City', 40.7580, -73.9855, 'Manhattan between the Hudson and the East River. ' + near],
    ['K2', 35.8808, 76.5158, 'Second highest mountain on Earth, 8,611 m.'],
    ['Kilimanjaro', -3.0674, 37.3556, 'Highest point in Africa, 5,895 m, about 330 km south of the equator.'],
    ['Denali', 63.0692, -151.0070, 'Highest mountain in North America, 6,190 m.'],
    ['Aconcagua', -32.6532, -70.0109, 'Highest mountain in the Americas, 6,961 m.'],
    ['Mont Blanc', 45.8326, 6.8652, 'Highest mountain in the Alps, about 4,806 m.'],
    ['Matterhorn', 45.9766, 7.6585, '4,478 m, on the border of Switzerland and Italy.'],
    ['Mount Fuji', 35.3606, 138.7274, 'Highest mountain in Japan, 3,776 m. It last erupted in 1707.'],
    ['Mount Rainier', 46.8523, -121.7603, 'A 4,392 m volcano near Seattle, covered in glaciers.'],
    ['Aoraki, Mount Cook', -43.5950, 170.1418, 'Highest mountain in New Zealand, 3,724 m.'],
    ['Mount Elbrus', 43.3499, 42.4453, 'Highest mountain in Europe, 5,642 m, in the Caucasus.'],
    ['Torres del Paine', -50.9423, -73.0, 'Granite towers in Chilean Patagonia.'],
    ['Table Mountain', -33.9575, 18.4031, 'Flat-topped mountain above Cape Town, about 1,085 m high.'],
    ['Uluru', -25.3444, 131.0369, 'A sandstone rock 348 m high in the middle of Australia.'],
    ['Yosemite Valley', 37.7420, -119.5850, 'Glaciers widened this valley. The granite walls are about 1,000 m high.'],
    ['Mauna Kea', 19.8207, -155.4681, 'A volcano 4,207 m above the sea. From its base on the sea floor it is taller than Everest.'],
    ['Mount Etna', 37.7510, 14.9934, 'One of the most active volcanoes in Europe.'],
    ['Vesuvius', 40.8224, 14.4289, 'It buried Pompeii in the year 79.'],
    ['Mount St. Helens', 46.1914, -122.1956, 'It lost its top 400 m in the eruption of May 18, 1980.'],
    ['Cotopaxi', -0.6838, -78.4372, 'An active volcano in Ecuador, 5,897 m high.'],
    ['Yellowstone', 44.4605, -110.8281, 'Old Faithful is here, inside one of the largest volcanic craters on Earth.'],
    ['Fish River Canyon', -27.5900, 17.6150, 'The largest canyon in Africa, about 160 km long, in Namibia.'],
    ['Colca Canyon', -15.6110, -71.9060, 'A canyon in Peru more than 3,000 m deep. Condors nest here.'],
    ['Monument Valley', 36.9800, -110.1000, 'Red sandstone country on the border of Utah and Arizona.'],
    ['Death Valley', 36.4400, -116.7880, 'Zabriskie Point. The hottest air ever recorded, 134 °F, was measured in this valley in 1913.'],
    ['White Sands', 32.7800, -106.3000, 'The largest field of gypsum dunes on Earth, in New Mexico.'],
    ['Sahara, Erg Chebbi', 31.1500, -3.9800, 'Dunes up to 150 m high in Morocco.'],
    ['Eye of the Sahara', 21.1240, -11.4020, 'The Richat Structure, a worn-down dome of rock 40 km wide.'],
    ['Empty Quarter', 20.0000, 50.5000, 'The largest unbroken sand desert on Earth.'],
    ['Sossusvlei, Namib Desert', -24.7300, 15.3400, 'Dunes over 300 m high in one of the oldest deserts on Earth.'],
    ['Gobi Desert, Khongoryn Els', 43.7700, 102.2000, 'Singing dunes in southern Mongolia.'],
    ['Atacama Desert', -22.9200, -68.2900, 'Valley of the Moon, in the driest hot desert on Earth.'],
    ['Salar de Uyuni', -20.1338, -67.4891, 'The largest salt flat on Earth, 3,656 m up in Bolivia.'],
    ['Geirangerfjord', 62.1120, 7.1000, 'A Norwegian fjord carved by glaciers, about 260 m deep.', { sea: 1 }],
    ['Milford Sound', -44.6400, 167.8880, 'A fjord in New Zealand with walls over 1,200 m high.', { sea: 1 }],
    ['Big Sur', 36.3560, -121.8000, 'Mountains drop straight into the Pacific in California.'],
    ['Cliffs of Moher', 52.9715, -9.3880, 'Sea cliffs up to 214 m high in western Ireland.'],
    ['Cape Horn', -55.9680, -67.2700, 'The southern tip of South America.'],
    ['Cape of Good Hope', -34.3400, 18.4400, 'A rocky headland south of Cape Town.'],
    ['Ha Long Bay', 21.0000, 107.0500, 'A Vietnamese bay with about 1,600 limestone islands. Most are too small for this map.'],
    ['Great Barrier Reef coast', -16.9760, 145.6820, 'Cairns, Australia. The reef lies about 30 km offshore.'],
    ['Santorini', 36.4618, 25.3753, 'What is left of a volcano that erupted about 3,600 years ago.'],
    ['Easter Island', -27.1211, -109.2886, 'One of the most remote inhabited islands, 3,500 km from Chile.'],
    ['Galápagos, Isabela', -0.8300, -91.1700, 'Sierra Negra, a volcano on the largest of the Galápagos islands.'],
    ['Iceland, Thingvellir', 64.2559, -21.1295, 'North America and Europe pull apart here, about 2 cm a year.'],
    ['Iceland, black sand coast', 63.5050, -19.0500, 'The volcanic shore near Vík.'],
    ['Amazon River', -3.1850, -58.6000, 'It carries more water than the next seven largest rivers combined.', { sea: 1 }],
    ['Nile at Luxor', 25.7000, 32.6530, 'The river, near the Valley of the Kings. ' + near],
    ['Giza Plateau', 29.9792, 31.1342, 'Where the Great Pyramid stands. ' + near],
    ['Machu Picchu', -13.1631, -72.5450, 'An Inca site 2,430 m up in the Andes. ' + near],
    ['Paris', 48.8584, 2.2945, 'Where the Eiffel Tower stands. ' + near],
    ['London', 51.5007, -0.1246, 'By the Thames at Westminster. ' + near],
    ['Rome', 41.8902, 12.4922, 'Where the Colosseum stands. ' + near],
    ['Athens', 37.9715, 23.7257, 'The hill of the Acropolis. ' + near],
    ['San Francisco, Golden Gate', 37.7950, -122.4650, 'The strait between the Pacific and the bay. ' + near],
    ['Rio de Janeiro', -22.9519, -43.2105, 'Corcovado, 710 m above the city. ' + near],
    ['Tokyo', 35.6812, 139.7300, 'The largest urban area on Earth. ' + near],
    ['Hong Kong, Victoria Peak', 22.2759, 114.1455, '552 m above the harbor. ' + near],
    ['Sydney Harbour', -33.8660, 151.2050, 'A river valley drowned by the sea. ' + near],
    ['North Pole', 89.9500, 0, 'Sea ice a few meters thick, floating on an ocean 4 km deep.'],
    ['South Pole', -89.9500, 0, 'On ice about 2,800 m thick. The Sun rises and sets once a year.'],
    ['Mount Erebus', -77.5296, 167.1536, 'The southernmost active volcano on Earth, with a lake of lava.'],
    ['Greenland Ice Sheet', 72.5796, -38.4592, 'Summit Camp. The ice here is about 3 km thick.'],
  ]),
  ...S('Moon', [
    ['Apollo 12, Ocean of Storms', -3.01239, -23.42157, 'Conrad and Bean landed within walking distance of the Surveyor 3 probe.', lm(1969)],
    ['Apollo 14, Fra Mauro', -3.6453, -17.47136, 'Alan Shepard hit two golf balls here.', lm(1971)],
    ['Apollo 16, Descartes Highlands', -8.97301, 15.50019, 'The only Apollo landing in the lunar highlands.', lm(1972)],
    ['Copernicus Crater', 9.62, -20.08, '93 km wide, with walls stepped like terraces.'],
    ['Aristarchus Crater', 23.7, -47.4, 'One of the brightest spots on the Moon.'],
    ['Shackleton Crater', -89.67, 129.78, 'At the south pole. Its floor never sees the Sun.'],
    ['Tsiolkovskiy Crater', -20.4, 129.1, 'A dark lava floor on the far side.'],
    ["Chang'e 4, Von Kármán Crater", -45.4446, 177.5991, 'First landing on the far side of the Moon, in January 2019.'],
    ["Chang'e 3, Sea of Rains", 44.1214, -19.5116, 'China landed its first Moon rover, Yutu, here in 2013.'],
    ['Mare Orientale', -19.4, -92.8, 'The middle of a target-shaped basin more than 900 km wide.'],
    ['Lunokhod 1', 38.315, -35.008, 'The first rover on another world. It drove about 10 km from 1970 to 1971.'],
    ['Apennine Mountains', 19.9, -2.9, 'Mons Huygens, the tallest mountain on the Moon, about 5 km high.'],
  ]),
  ...S('Mars', [
    ['Viking 2, Utopia Planitia', 47.6433, 134.2897, 'It photographed frost on the ground in 1979.', { m: 'viking', mh: 2.1, y: 1976 }],
    ['Pathfinder, Ares Vallis', 19.1, -33.25, 'The first Mars rover, Sojourner, rolled out here in 1997.'],
    ['Spirit, Gusev Crater', -14.5684, 175.4726, 'It explored from 2004 until it got stuck in sand in 2009.', { m: 'opportunity', mh: 1.5, y: 2004 }],
    ['InSight, Elysium Planitia', 4.5024, 135.6234, 'It recorded more than 1,300 marsquakes.'],
    ['Phoenix, Vastitas Borealis', 68.2188, -125.7492, 'It dug up water ice in 2008.'],
    ['Zhurong, Utopia Planitia', 25.066, 109.925, 'The first Chinese rover on Mars, in 2021.'],
    ['Hellas Planitia', -42.4, 70.5, 'One of the largest impact craters known, about 7 km deep.'],
    ['Arsia Mons', -8.35, -120.09, 'A volcano with openings that may lead into caves.'],
    ['Ascraeus Mons', 11.92, -104.08, 'Second tallest volcano on Mars, about 18 km high.'],
    ['Elysium Mons', 25.02, 147.21, 'A volcano that rises about 13 km above the plains.'],
    ['Noctis Labyrinthus', -7.0, -102.0, 'A maze of canyons at the west end of Valles Marineris.'],
    ['North Polar Cap', 88.0, 15.0, 'Water ice up to 2 km thick, with a frost of dry ice in winter.'],
  ]),
  ...S('Venus', [['Maxwell Montes', 65.2, 3.3, 'The highest mountains on Venus, about 11 km high.'], ['Venera 13 landing site', -7.55, -56.31, 'It sent color pictures and worked for 127 minutes in 1982.'], ['Venera 9 landing site', 31.01, -68.36, 'The first pictures from the surface of another planet, in 1975.'], ['Maat Mons', .5, -165.4, 'The highest volcano on Venus, about 8 km high.']]),
  ...S('Mercury', [['Caloris Basin', 30.5, 170.2, 'An impact scar about 1,550 km wide.'], ['MESSENGER impact site', 54.44, -149.88, 'The probe hit the ground here at 14,000 km/h in 2015.'], ['Rachmaninoff Basin', 27.6, 57.6, 'It holds the lowest point on Mercury.'], ['Kuiper Crater', -11.3, -31.2, 'A young, bright crater 62 km wide.']]),
  ...S('Io', [['Loki Patera', 13, 51.2, 'The largest volcanic crater on Io: a lake of lava about 200 km wide.'], ['Boösaule Montes', -4.4, 89.9, 'About 17.5 km high. The mountain shape here is imagined.'], ['Tvashtar', 62.8, -123.5, 'New Horizons saw a plume over 300 km high here in 2007.']]),
  ...S('Europa', [['Conamara Chaos', 9.7, 87.3, 'Rafts of ice that broke apart, drifted and froze again.'], ['Pwyll Crater', -25.2, 88.6, 'A young crater with bright rays that reach over 1,000 km.'], ['Thera Macula', -46.7, 178.8, 'Collapsed ice, perhaps over a pocket of liquid water.']]),
  ...S('Ganymede', [['Osiris Crater', -38, -166.4, 'Bright rays of fresh ice on the largest moon in the solar system.']]),
  ...S('Callisto', [['Valhalla Basin', 14.7, -56, 'Rings from one giant impact, up to 3,800 km across.']]),
  ...S('Mimas', [['Herschel Crater', -1.4, -111.8, 'A crater 139 km wide on a moon 396 km wide.']]),
  ...S('Tethys', [['Odysseus Crater', 32.8, -128.9, 'About 445 km wide, two fifths of the width of this moon.']]),
  ...S('Titan', [['Kraken Mare shore', 63, 45, 'The largest sea of liquid methane. The liquid is not shown here.'], ['Ligeia Mare', 79, 112, 'A methane sea near the north pole. The liquid is not shown here.'], ['Selk Crater', 7, 161, 'The Dragonfly drone is planned to explore this area in the 2030s.'], ['Xanadu', -11.5, -100, 'A bright highland the size of Australia.']]),
  ...S('Miranda', [['Verona Rupes', -18.3, -12.2, 'One of the tallest cliffs known, perhaps 20 km. The cliff shape here is imagined.']]),
  ...S('Pluto', [['Wright Mons', -21.4, 173.2, 'About 150 km wide and 4 km high, perhaps a volcano of ice.'], ['Hillary Montes', 4.5, 167.9, 'Mountains of water ice up to 3.5 km high.'], ['Lowell Regio', 88, 0, 'The north pole of Pluto, covered in methane ice.']]),
  ...S('Charon', [['Mordor Macula', 88, 0, 'A dark red cap at the north pole, colored by gas from Pluto.']]),
  ...S('Ceres', [['Occator Crater', 19.8, -120.7, 'Its bright spots are salt left by water from below.'], ['Ahuna Mons', -10.5, -43.8, 'A lone mountain about 4 km high, made by icy mud.']]),
  ...S('Vesta', [['Rheasilvia', -75, -59, 'A crater 500 km wide. Its central peak rises about 20 km.']]),
  ...S('Phobos', [['Stickney Crater', 1, -49, 'A crater 9 km wide on a moon 22 km wide.']]),
  ...S('Eros', [['NEAR Shoemaker landing site', -35.7, 80.5, 'The first landing on an asteroid, in February 2001.']]),
  ...S('Bennu', [['OSIRIS-REx sample site', 56, 42.1, 'Nightingale. Dust collected here in 2020 reached Earth in 2023.']]),
];
