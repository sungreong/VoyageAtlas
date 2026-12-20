// Small woodcut elements on a 32-unit grid. The foreground and background
// are drawn at different sizes to keep each vignette legible on mobile.
const elements = {
  peak:'M1 29L15 3 31 29ZM9 15L14 18 19 14 23 16',
  hills:'M1 27Q7 4 15 16Q24-7 31 27ZM6 12H10',
  volcano:'M1 29L11 12H21L31 29ZM15 8Q22 6 14 2M11 14L9 24',
  ice:'M2 25L8 6 15 14 23 3 30 25ZM2 30H30M15 14L20 25',
  sun:'M8 16a8 8 0 1 1 16 0a8 8 0 1 1-16 0M16 1V4M16 28V31M1 16H4M28 16H31M5 5L7 7M25 25L27 27M5 27L7 25M25 7L27 5',
  moon:'M21 3A14 14 0 1 0 29 23Q10 22 21 3Z',
  star:'M16 2L20 11 30 12 23 19 25 29 16 24 7 29 9 19 2 12 12 11Z',
  wave:'M2 22Q12 18 14 11Q23-1 30 12Q17 10 23 22M1 27Q6 23 11 27T21 27T31 27',
  reef:'M16 30V9M16 20Q4 21 4 10M16 25Q28 26 28 10M8 18L10 7M23 21L21 14M10 30H22',
  palm:'M10 30Q20 19 16 9Q8 6 2 15M16 9Q23 0 30 9M16 9Q25 8 27 19M16 9Q13 0 5 5M16 9L9 19M3 30H25',
  pine:'M16 2L7 13H11L3 24H29L21 13H25ZM16 24V30M9 30H23',
  tree:'M16 30V18M16 25L8 17M16 23L23 15M7 21Q-3 13 8 9Q16-4 24 9Q35 12 26 21Z',
  baobab:'M7 30L11 24 12 12 5 7M25 30L21 24 20 12 27 7M12 12L11 3M20 12L19 3M2 5H8M15 4H23M2 30H30',
  leaf:'M4 28Q0 7 29 3Q29 32 4 28ZM2 30L21 11M11 21V14M15 17H22',
  flower:'M16 9C7-2 0 11 9 16C-2 25 11 32 16 23C25 34 32 21 23 16C34 7 21 0 16 9ZM12 16a4 4 0 1 0 8 0a4 4 0 1 0-8 0',
  grain:'M16 31V6M6 6L16 13 26 6M6 14L16 21 26 14M6 22L16 29 26 22',
  coffee:'M3 10H24V18Q24 27 14 27T3 18ZM24 13Q35 13 25 20M9 6L11 2M16 6L18 2M4 31H27',
  fort:'M3 29V6H8V11H13V6H19V11H24V6H29V29ZM12 29V22a4 4 0 1 1 8 0V29',
  tower:'M4 29H28M9 29V13H23V29M6 13L16 2 26 13ZM16 18V21',
  light:'M8 29L12 14H20L24 29ZM9 14H23M13 13V6H19V13M16 2V4M2 7L7 9M24 9L30 7M11 21H21',
  dome:'M3 29H29M6 29V15H26V29M6 15Q4 9 16 3Q28 9 26 15M13 29V23a3 3 0 1 1 6 0V29',
  arch:'M3 29V5H29V29H22V20a6 6 0 1 0-12 0V29ZM3 10H29',
  bridge:'M1 29V17Q16 1 31 17V29M6 29a10 10 0 1 1 20 0M1 15V10M31 15V10',
  home:'M2 16L16 3 30 16ZM6 16V29H26V16M13 29V21H19V29',
  mill:'M10 29L16 14 22 29ZM16 14L5 7 9 2ZM16 14L27 7 23 2ZM16 14L4 21M16 14L28 21',
  temple:'M3 29H29M3 21H29M6 14H26M11 9L16 2 21 9M8 22V29M24 22V29M10 14V20M22 14V20',
  steps:'M1 29H31L26 24H23V17H19V10H13V17H9V24H6ZM16 15V29M11 5H21',
  boat:'M2 22H30L25 29H7ZM16 3V22M12 7V18H3ZM20 6L29 18H20Z',
  canoe:'M2 18Q16 24 30 18L24 26H8ZM22 4L12 20M23 3L27 8M3 31H29',
  anchor:'M12 6a4 4 0 1 0 8 0a4 4 0 1 0-8 0M16 10V29M8 14H24M2 19Q16 39 30 19M2 25V19H8M24 19H30V25',
  fish:'M2 16Q11 0 23 13L30 8V24L23 19Q11 32 2 16ZM10 15V16M22 13V19',
  bird:'M1 10Q11 7 16 21Q19 8 31 10M10 22Q16 21 16 27Q18 22 23 22',
  drum:'M3 9Q16 1 29 9V25Q16 32 3 25ZM3 9Q16 17 29 9M4 13L10 25 16 14 22 25 28 13',
  jewel:'M1 12L8 4H24L31 12 16 29ZM2 12H30M16 29L10 12 16 4 22 12Z',
  falls:'M2 10H11V27M30 10H21V27M8 5H24M16 5V23M3 30Q10 25 16 30Q23 26 29 30',
  tent:'M1 29L16 4 31 29ZM10 29L16 19 22 29M11 3L16 6 21 3',
  cactus:'M12 30V5a4 4 0 1 1 8 0V30M12 20Q3 21 3 13V10M20 24Q29 24 29 15V12M6 30H26',
  shell:'M12 29L2 14Q1 5 10 7Q16 0 22 7Q31 5 30 14L20 29ZM10 7L15 28M22 7L18 28',
  waterfall:'M2 3Q13 14 2 29M30 3Q19 14 30 29M12 6V24M20 6V24M7 29H25',
  dune:'M1 27Q13 5 31 21Q17 20 13 27ZM16 10a4 4 0 1 0 8 0a4 4 0 1 0-8 0',
  snow:'M16 2V30M3 9L29 23M3 23L29 9M11 4L16 9 21 4M11 28L16 23 21 28M4 14L8 12V7M28 18L24 20V25',
  world:'M2 16a14 14 0 1 0 28 0a14 14 0 1 0-28 0M16 2Q3 16 16 30Q29 16 16 2M3 16H29',
};

const scenes = {
  AC:'volcano bird', AD:'peak tower', AF:'arch peak', AG:'boat sun', AI:'fish wave', AL:'fort peak', AO:'baobab moon', AQ:'ice snow', AS:'palm volcano', AW:'cactus wave', AX:'boat pine',
  BA:'bridge tower', BB:'palm moon', BF:'drum tree', BG:'flower hills', BH:'shell boat', BI:'drum hills', BJ:'palm drum', BL:'boat fort', BM:'light flower', BN:'dome moon', BO:'peak moon', BQ:'reef cactus', BS:'shell wave', BT:'temple peak', BV:'ice volcano', BW:'baobab jewel', BY:'fort pine', BZ:'steps reef',
  CC:'palm reef', CD:'falls tree', CF:'tree drum', CG:'canoe tree', CI:'coffee leaf', CK:'canoe star', CM:'volcano tree', CP:'reef bird', CQ:'boat shell', CR:'leaf volcano', CV:'volcano boat', CW:'home cactus', CX:'pine wave', CY:'arch leaf',
  DG:'reef anchor', DJ:'dune wave', DM:'falls palm', DO:'palm home', DZ:'arch dune', EA:'fort sun', EC:'volcano sun', EE:'tower pine', EH:'dune moon', ER:'dome wave', EU:'world star',
  FJ:'canoe palm', FK:'bird hills', FM:'reef star', FO:'hills bird', FX:'tower flower',
  GA:'tree wave', GD:'leaf boat', GF:'tree star', GG:'fort boat', GH:'star drum', GI:'peak fort', GL:'ice sun', GM:'canoe sun', GN:'falls drum', GP:'volcano palm', GQ:'tree volcano', GS:'ice bird', GT:'steps volcano', GU:'shell palm', GW:'canoe bird', GY:'falls leaf',
  HM:'volcano ice', HN:'steps bird', HT:'fort palm', IC:'volcano wave', IM:'mill hills', IO:'palm anchor', IQ:'steps moon', JE:'light fort', JM:'drum palm',
  KG:'tent peak', KI:'bird sun', KM:'moon volcano', KN:'fort volcano', KP:'tower star', KW:'tower boat', KY:'fish reef',
  LC:'peak palm', LI:'fort hills', LR:'star tree', LS:'tent hills', LT:'tower tree', LU:'bridge fort', LV:'tower wave', LY:'arch moon',
  MC:'boat tower', MD:'leaf hills', ME:'peak boat', MF:'boat flower', MG:'baobab sun', MH:'star wave', MK:'sun hills', ML:'dome dune', MP:'reef volcano', MQ:'flower volcano', MR:'moon dune', MS:'volcano leaf', MT:'fort wave', MU:'peak reef', MW:'fish sun', MZ:'boat tree',
  NA:'dune star', NC:'pine reef', NE:'dune tree', NF:'pine boat', NG:'arch tree', NI:'volcano moon', NR:'star reef', NU:'shell star',
  PF:'flower wave', PG:'bird leaf', PM:'boat snow', PN:'anchor hills', PR:'fort shell', PW:'hills reef', PY:'canoe flower',
  RE:'volcano falls', RS:'fort bridge', RW:'hills tree',
  SB:'canoe reef', SC:'palm shell', SD:'steps dune', SH:'peak anchor', SI:'peak home', SJ:'ice moon', SK:'tower peak', SL:'jewel palm', SM:'tower hills', SN:'baobab star', SO:'star boat', SR:'tree canoe', SS:'bird tree', ST:'peak coffee', SV:'volcano star', SX:'mill palm', SY:'arch tower', SZ:'drum peak',
  TA:'volcano anchor', TC:'shell reef', TD:'dune peak', TF:'ice anchor', TG:'drum wave', TJ:'peak star', TK:'canoe wave', TL:'peak sun', TM:'arch star', TO:'boat moon', TT:'drum sun', TV:'palm star',
  UG:'bird falls', UM:'bird reef', UN:'world leaf', UY:'sun wave',
  VC:'jewel wave', VE:'falls peak', VG:'anchor sun', VI:'boat bird', VU:'canoe volcano', WF:'shell canoe', WS:'home palm', XK:'bridge peak', YE:'home moon', YT:'moon reef', ZM:'waterfall sun', ZW:'falls bird'
};

const labels = {
  peak:'산봉우리', hills:'언덕', volcano:'화산', ice:'빙산', sun:'태양', moon:'달', star:'별', wave:'파도',
  reef:'산호', palm:'야자수', pine:'침엽수', tree:'나무', baobab:'바오바브', leaf:'잎', flower:'꽃',
  grain:'이삭', coffee:'커피', fort:'성벽', tower:'탑', light:'등대', dome:'돔', arch:'아치',
  bridge:'다리', home:'집', mill:'풍차', temple:'사원', steps:'계단', boat:'돛단배', canoe:'카누',
  anchor:'닻', fish:'물고기', bird:'새', drum:'북', jewel:'보석', falls:'폭포', tent:'천막',
  cactus:'선인장', shell:'조개', waterfall:'물줄기', dune:'사구', snow:'눈꽃', world:'지구'
};
export const sceneNames = Object.fromEntries(Object.entries(scenes).map(([code, pair]) =>
  [code, pair.split(' ').map(key => labels[key]).join(' · ')]));

export const scenePaths = Object.fromEntries(Object.entries(scenes).map(([code, pair]) =>
  [code, pair.split(' ').map(key => elements[key])]));
