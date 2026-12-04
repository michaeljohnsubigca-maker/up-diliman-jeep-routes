export type RouteId = 'ikot' | 'philcoa' | 'sm-north' | 'katipunan';

export type StopZone =
  | 'Hangouts'
  | 'Academic Oval'
  | 'Dorms'
  | 'Science & Engg'
  | 'Campus'
  | 'Gate & Terminal';

export interface Stop {
  id: string;
  name: string;
  shortName: string;
  aliases: string[];
  zone: StopZone;
  lat: number;
  lng: number;
  /** Optional curbside road point for vehicle routing when the landmark sits off-street */
  roadLat?: number;
  roadLng?: number;
}

export interface JeepRoute {
  id: RouteId;
  name: string;
  roofColorName: 'Yellow' | 'Green' | 'Red';
  colorHex: string;
  textOnColor: string;
  operatingHours: string;
  regularFare: number;
  studentFare: number;
  campusOnlyRegularFare?: number;
  campusOnlyStudentFare?: number;
  kind: 'loop' | 'entry-loop-exit' | 'two-way';
  stopIds: string[];
  summary: string;
}

export const STOPS: Stop[] = [
  // External & Gate Terminals
  {
    id: 'sm-north',
    name: 'SM North EDSA Jeep Terminal',
    shortName: 'SM North EDSA',
    aliases: ['SM North', 'Trinoma', 'EDSA', 'North Ave'],
    zone: 'Gate & Terminal',
    lat: 14.65653,
    lng: 121.03152,
  },
  {
    id: 'philcoa',
    name: 'Philcoa (Commonwealth Ave)',
    shortName: 'Philcoa',
    aliases: ['Commonwealth', 'Uncle Johns', 'TechnoHub'],
    zone: 'Gate & Terminal',
    lat: 14.65412,
    lng: 121.05285,
  },
  {
    id: 'lrt-katipunan',
    name: 'LRT-2 Katipunan / Flyover Terminal',
    shortName: 'LRT-2 Katipunan',
    aliases: ['Katipunan Station', 'Aurora Blvd', 'Katipunan Terminal', '7/11 Katipunan'],
    zone: 'Gate & Terminal',
    lat: 14.63095,
    lng: 121.07368,
  },
  {
    id: 'uptc',
    name: 'UP Town Center (UPTC)',
    shortName: 'UP Town Center',
    aliases: ['UPTC', 'Ayala Malls', 'Katipunan Ave'],
    zone: 'Gate & Terminal',
    lat: 14.65025,
    lng: 121.07448,
  },
  {
    id: 'ncpag',
    name: 'NCPAG / University Ave Gate',
    shortName: 'University Ave',
    aliases: ['UP Gate', 'University Avenue', 'ISSI', 'Solair', 'VTC'],
    zone: 'Gate & Terminal',
    lat: 14.65478,
    lng: 121.0604,
  },
  {
    id: 'gt-toyota',
    name: 'GT-Toyota Asian Center',
    shortName: 'GT-Toyota Asian Center',
    aliases: ['Asian Center', 'Magsaysay Portal', 'Tandang Sora', 'Katipunan Gate'],
    zone: 'Gate & Terminal',
    lat: 14.65756,
    lng: 121.07379,
  },

  // Popular Secondary Spots & Hangouts
  {
    id: 'dilimall',
    name: 'DiliMall',
    shortName: 'DiliMall',
    aliases: ['Diliman Mall', 'Shopping Center', 'Handyman', 'Mall', 'Kainan'],
    zone: 'Hangouts',
    lat: 14.65964,
    lng: 121.06923,
  },
  {
    id: 'area-2',
    name: 'Area 2 Food Area (J.P. Laurel)',
    shortName: 'Area 2 Food Area',
    aliases: ['Area 2', 'Kainan', 'Iskomai', 'Lutong Bahay', 'Jings', 'Food'],
    zone: 'Hangouts',
    lat: 14.6609,
    lng: 121.06776,
  },
  {
    id: 'old-sc',
    name: 'UP Shopping Center (Old SC)',
    shortName: 'UP Shopping Center',
    aliases: ['SC', 'Photocopy', 'Printing', 'Laurel Ave'],
    zone: 'Hangouts',
    lat: 14.65963,
    lng: 121.06982,
  },
  {
    id: 'sunken-garden',
    name: 'Sunken Garden',
    shortName: 'Sunken Garden',
    aliases: ['Academic Oval', 'UP Fair', 'Jogging', 'Field', 'Oval'],
    zone: 'Hangouts',
    lat: 14.65486,
    lng: 121.0725,
  },
  {
    id: 'up-lagoon',
    name: 'UP Lagoon',
    shortName: 'UP Lagoon',
    aliases: ['Lagoon', 'Fishball', 'Kiosks', 'Snacks'],
    zone: 'Hangouts',
    lat: 14.65493,
    lng: 121.0674,
  },
  {
    id: 'carillon',
    name: 'UP Carillon Tower & Plaza',
    shortName: 'Carillon Plaza',
    aliases: ['Carillon', 'Bell Tower', 'Osmena Ave'],
    zone: 'Hangouts',
    lat: 14.6566,
    lng: 121.06655,
  },
  {
    id: 'oblation-plaza',
    name: 'UP Oblation Plaza',
    shortName: 'Oblation Plaza',
    aliases: ['Oble', 'Oblation', 'Quezon Hall Front'],
    zone: 'Hangouts',
    lat: 14.65492,
    lng: 121.06488,
  },
  {
    id: 'amphitheater',
    name: 'University Amphitheater',
    shortName: 'University Amphitheater',
    aliases: ['Amphitheater', 'Graduation'],
    zone: 'Hangouts',
    lat: 14.65499,
    lng: 121.06588,
  },
  {
    id: 'football-pitch',
    name: 'UP Football Pitch & Track Oval',
    shortName: 'UP Track & Football',
    aliases: ['Track Oval', 'Football Field', 'CHK Oval', 'Jogging'],
    zone: 'Hangouts',
    lat: 14.65965,
    lng: 121.06573,
  },
  {
    id: 'up-pool',
    name: 'UP Swimming Pool',
    shortName: 'UP Swimming Pool',
    aliases: ['Swimming Pool', 'Laurel Ave'],
    zone: 'Hangouts',
    lat: 14.6592,
    lng: 121.07203,
  },
  {
    id: 'up-tennis',
    name: 'UP Tennis Club',
    shortName: 'UP Tennis Club',
    aliases: ['Tennis Courts', 'Osmena Ave'],
    zone: 'Hangouts',
    lat: 14.65644,
    lng: 121.06774,
  },
  {
    id: 'beta-way',
    name: 'Beta Way',
    shortName: 'Beta Way',
    aliases: ['Walkway', 'Main Lib', 'AS', 'Gonzales Hall'],
    zone: 'Hangouts',
    lat: 14.65611,
    lng: 121.06975,
  },

  // West Entrance, CHK & Mass Comm
  {
    id: 'surp',
    name: 'SURP (Urban & Regional Planning)',
    shortName: 'SURP',
    aliases: ['School of Urban and Regional Planning', 'Jacinto St', 'VTC', 'Solair'],
    zone: 'Campus',
    lat: 14.65696,
    lng: 121.06236,
  },
  {
    id: 'chk',
    name: 'CHK / UP Gymnasium',
    shortName: 'CHK / Gym',
    aliases: ['College of Human Kinetics', 'Ylanan', 'Baseball Field'],
    zone: 'Campus',
    lat: 14.65769,
    lng: 121.06236,
  },
  {
    id: 'cswcd-dmst',
    name: 'CSWCD / DMST',
    shortName: 'CSWCD / DMST',
    aliases: ['Social Work', 'ROTC', 'Vanguard'],
    zone: 'Campus',
    lat: 14.65758,
    lng: 121.0637,
  },
  {
    id: 'cmc',
    name: 'CMC (Plaridel Hall) / CWGS',
    shortName: 'CMC / Plaridel',
    aliases: ['Mass Comm', 'Plaridel Hall', 'College of Mass Communication', 'CWGS'],
    zone: 'Campus',
    lat: 14.65758,
    lng: 121.0648,
  },
  {
    id: 'quezon-hall',
    name: 'Quezon Hall (Oblation)',
    shortName: 'Quezon Hall',
    aliases: ['Oblation', 'Oble', 'Admin', 'Chancellor'],
    zone: 'Academic Oval',
    lat: 14.65482,
    lng: 121.06431,
  },
  {
    id: 'cmu',
    name: 'College of Music (CMu)',
    shortName: 'College of Music',
    aliases: ['CMu', 'Abelardo Hall', 'AUPWU'],
    zone: 'Academic Oval',
    lat: 14.65593,
    lng: 121.06475,
  },
  {
    id: 'university-theater',
    name: 'University Theater (Villamor Hall)',
    shortName: 'University Theater',
    aliases: ['Villamor Hall', 'Theater', 'Fonacier Hall'],
    zone: 'Academic Oval',
    lat: 14.6561,
    lng: 121.0658,
  },
  {
    id: 'bahay-ng-alumni',
    name: 'Ang Bahay ng Alumni',
    shortName: 'Bahay ng Alumni',
    aliases: ['Alumni Center', 'Fonacier'],
    zone: 'Academic Oval',
    lat: 14.65758,
    lng: 121.0666,
  },
  {
    id: 'gimenez-upfi',
    name: 'Gimenez Gallery / UPFI Film Center',
    shortName: 'Gimenez / UPFI',
    aliases: ['Gimenez Gallery', 'UP Film Institute', 'Cine Adarna', 'IBG KAL', 'EpChi'],
    zone: 'Academic Oval',
    lat: 14.65756,
    lng: 121.06795,
  },

  // Dorms & Health Service (Curbside on A. Roces & Laurel Ave)
  {
    id: 'molave-sanggumay',
    name: 'Molave / Sanggumay Residence Hall',
    shortName: 'Molave / Sanggumay',
    aliases: ['Molave RH', 'Sanggumay RH'],
    zone: 'Dorms',
    lat: 14.65755,
    lng: 121.06857,
  },
  {
    id: 'kalayaan-yakal',
    name: 'Kalayaan / Yakal Residence Hall',
    shortName: 'Kalayaan / Yakal',
    aliases: ['Kalayaan RH', 'Yakal RH', 'IBG-KAL', 'Freshie Dorm'],
    zone: 'Dorms',
    lat: 14.65942,
    lng: 121.06854,
  },
  {
    id: 'acacia-ipil',
    name: 'Acacia / Ipil Residence Hall',
    shortName: 'Acacia / Ipil',
    aliases: ['Acacia RH', 'Ipil RH'],
    zone: 'Dorms',
    lat: 14.65943,
    lng: 121.07047,
  },
  {
    id: 'uhs-phs',
    name: 'UP Health Service / Parish of the Holy Sacrifice',
    shortName: 'UHS / Church',
    aliases: ['Infirmary', 'UHS', 'PHS', 'UPRI', 'Church of the Holy Sacrifice'],
    zone: 'Dorms',
    lat: 14.65944,
    lng: 121.07161,
  },
  {
    id: 'atencio-ic',
    name: 'Atencio Libunao / International Center',
    shortName: 'International Center',
    aliases: ['Ilang-Ilang RH', 'Atencio Libunao', 'CRL', 'Magsaysay'],
    zone: 'Dorms',
    lat: 14.65755,
    lng: 121.0729,
  },

  // North & East Academic Oval (Curbside on Osmena Ave, M. Roxas Ave, Quirino Ave)
  {
    id: 'malcolm-law',
    name: 'Malcolm Hall (College of Law) / IIS',
    shortName: 'Malcolm Hall (Law)',
    aliases: ['UP Law', 'IIS', 'Gonzales Hall', 'Main Library', 'Bocobo Hall'],
    zone: 'Academic Oval',
    lat: 14.65615,
    lng: 121.07213,
  },
  {
    id: 'econ-vsb',
    name: 'School of Economics / VSB (CBA)',
    shortName: 'Econ / VSB',
    aliases: ['UPSE', 'CBA', 'Virata School of Business', 'Business Ad', 'SUB'],
    zone: 'Academic Oval',
    lat: 14.65571,
    lng: 121.07308,
  },
  {
    id: 'vinzons',
    name: 'Vinzons Hall',
    shortName: 'Vinzons Hall',
    aliases: ['Student Center', 'USC', 'Tambayan'],
    zone: 'Academic Oval',
    lat: 14.65405,
    lng: 121.07285,
  },
  {
    id: 'benitez-upis',
    name: 'Benitez Hall (EDUK) / UPIS',
    shortName: 'Benitez / UPIS',
    aliases: ['College of Education', 'EDUK', 'UP Integrated School', 'Benton', 'Lagmay', 'SLIS'],
    zone: 'Academic Oval',
    lat: 14.65391,
    lng: 121.07137,
  },
  {
    id: 'palma-hall',
    name: 'Palma Hall (AS / CSSP) / Kamia RH',
    shortName: 'Palma Hall (AS)',
    aliases: ['AS', 'CSSP', 'Palma Hall Pavilions', 'Kamia RH', 'Sampaguita RH'],
    zone: 'Academic Oval',
    lat: 14.65388,
    lng: 121.06986,
  },
  {
    id: 'nsri-stat',
    name: 'Quirino Ave (NSRI / Stat / ITDC)',
    shortName: 'NSRI / Stat / ITDC',
    aliases: ['School of Statistics', 'Stat', 'ITDC', 'DCS', 'MSI', 'KAL FC'],
    zone: 'Academic Oval',
    lat: 14.65249,
    lng: 121.06864,
  },
  {
    id: 'vargas-our',
    name: 'Vargas Museum / OUR / UP Press',
    shortName: 'Vargas / OUR',
    aliases: ['Registrar', 'OAd', 'UPDP', 'OCA', 'KAL'],
    zone: 'Academic Oval',
    lat: 14.6521,
    lng: 121.0659,
  },

  // South Campus & Science / Engineering Complex (Curbside on E. Jacinto, CP Garcia, Velasquez)
  {
    id: 'gyudfood-cfa',
    name: 'GyudFood / Fine Arts (CFA) / Archeology',
    shortName: 'GyudFood / CFA',
    aliases: ['College of Fine Arts', 'Bartlett Hall', 'Archeology', 'UP Food Hub'],
    zone: 'Campus',
    lat: 14.65185,
    lng: 121.06233,
  },
  {
    id: 'centennial-rh',
    name: 'Centennial Residence Hall',
    shortName: 'Centennial RH',
    aliases: ['Centennial Dorm', 'Krus na Ligas', 'KNL'],
    zone: 'Dorms',
    lat: 14.64761,
    lng: 121.06233,
  },
  {
    id: 'ice-compound',
    name: 'ICE Compound (Civil Engineering)',
    shortName: 'ICE Compound',
    aliases: ['Institute of Civil Engineering', 'Civil Engg', 'KNL', 'Arki', 'PAUWDC', 'NCES'],
    zone: 'Science & Engg',
    lat: 14.6473,
    lng: 121.06635,
  },
  {
    id: 'aech-eeei',
    name: 'AECH (Eng Lib 2) / EEEI / DMME / DChE',
    shortName: 'AECH / EEEI',
    aliases: ['Eng Lib 2', 'Melchor', 'Computer Science', 'DCS', 'Electrical', 'DChe', 'DMME'],
    zone: 'Science & Engg',
    lat: 14.64875,
    lng: 121.06888,
  },
  {
    id: 'cs-nigs',
    name: 'CS Lib / NIGS (National Science Complex)',
    shortName: 'CS Lib / NIGS',
    aliases: ['National Science Complex', 'CS Amphitheater', 'IMath', 'NIP', 'IC', 'Geology'],
    zone: 'Science & Engg',
    lat: 14.65041,
    lng: 121.07124,
  },
];

export const JEEP_ROUTES: JeepRoute[] = [
  {
    id: 'ikot',
    name: 'UP Ikot',
    roofColorName: 'Yellow',
    colorHex: '#D49B00',
    textOnColor: '#1F1B16',
    operatingHours: '6:00 AM - 10:00 PM',
    regularFare: 13,
    studentFare: 11,
    kind: 'loop',
    summary: 'Campus loop linking Academic Oval, Science & Engineering Complex, ICE, Centennial RH, and dorms.',
    stopIds: [
      'surp',
      'gyudfood-cfa',
      'centennial-rh',
      'ice-compound',
      'aech-eeei',
      'cs-nigs',
      'nsri-stat',
      'palma-hall',
      'benitez-upis',
      'vinzons',
      'econ-vsb',
      'malcolm-law',
      'atencio-ic',
      'uhs-phs',
      'acacia-ipil',
      'kalayaan-yakal',
      'molave-sanggumay',
      'gimenez-upfi',
      'bahay-ng-alumni',
      'university-theater',
      'cmu',
      'quezon-hall',
      'cmc',
      'cswcd-dmst',
      'chk',
    ],
  },
  {
    id: 'philcoa',
    name: 'UP Philcoa',
    roofColorName: 'Green',
    colorHex: '#1E7E45',
    textOnColor: '#FFFFFF',
    operatingHours: '6:00 AM - 10:00 PM',
    regularFare: 13,
    studentFare: 11,
    kind: 'entry-loop-exit',
    summary: 'Connects Philcoa along Commonwealth Ave to University Ave, Academic Oval, and the dormitory loop.',
    stopIds: [
      'philcoa',
      'ncpag',
      'gyudfood-cfa',
      'vargas-our',
      'nsri-stat',
      'palma-hall',
      'benitez-upis',
      'vinzons',
      'econ-vsb',
      'malcolm-law',
      'atencio-ic',
      'uhs-phs',
      'acacia-ipil',
      'kalayaan-yakal',
      'molave-sanggumay',
      'gimenez-upfi',
      'bahay-ng-alumni',
      'university-theater',
      'cmu',
      'quezon-hall',
      'cmc',
      'cswcd-dmst',
      'chk',
      'surp',
      'ncpag',
      'philcoa',
    ],
  },
  {
    id: 'sm-north',
    name: 'UP SM North',
    roofColorName: 'Green',
    colorHex: '#15653A',
    textOnColor: '#FFFFFF',
    operatingHours: '6:00 AM - 10:00 PM',
    regularFare: 18,
    studentFare: 14,
    campusOnlyRegularFare: 13,
    campusOnlyStudentFare: 11,
    kind: 'entry-loop-exit',
    summary: 'Runs from SM North EDSA via Philcoa into University Ave, Academic Oval, and the dormitory loop.',
    stopIds: [
      'sm-north',
      'philcoa',
      'ncpag',
      'gyudfood-cfa',
      'vargas-our',
      'nsri-stat',
      'palma-hall',
      'benitez-upis',
      'vinzons',
      'econ-vsb',
      'malcolm-law',
      'atencio-ic',
      'uhs-phs',
      'acacia-ipil',
      'kalayaan-yakal',
      'molave-sanggumay',
      'gimenez-upfi',
      'bahay-ng-alumni',
      'university-theater',
      'cmu',
      'quezon-hall',
      'cmc',
      'cswcd-dmst',
      'chk',
      'surp',
      'ncpag',
      'philcoa',
      'sm-north',
    ],
  },
  {
    id: 'katipunan',
    name: 'UP Katipunan',
    roofColorName: 'Red',
    colorHex: '#C8322B',
    textOnColor: '#FFFFFF',
    operatingHours: '6:00 AM - 10:00 PM',
    regularFare: 13,
    studentFare: 11,
    kind: 'two-way',
    summary: 'Two-way route linking LRT-2 Katipunan Flyover and UP Town Center to GT-Toyota Asian Center.',
    stopIds: ['lrt-katipunan', 'uptc', 'gt-toyota'],
  },
];

export const STOP_BY_ID: Record<string, Stop> = Object.fromEntries(
  STOPS.map((stop) => [stop.id, stop]),
);

export const ROUTE_BY_ID: Record<RouteId, JeepRoute> = Object.fromEntries(
  JEEP_ROUTES.map((route) => [route.id, route]),
) as Record<RouteId, JeepRoute>;

export interface QuickPreset {
  label: string;
  originId: string;
  destinationId: string;
}

export const QUICK_PRESETS: QuickPreset[] = [
  { label: 'Philcoa to Sunken Garden', originId: 'philcoa', destinationId: 'sunken-garden' },
  { label: 'Area 2 Food Area to ICE Compound', originId: 'area-2', destinationId: 'ice-compound' },
  { label: 'UP Town Center to DiliMall', originId: 'uptc', destinationId: 'dilimall' },
  { label: 'SM North to UP Lagoon', originId: 'sm-north', destinationId: 'up-lagoon' },
];
