export type RouteId = 'ikot' | 'philcoa' | 'sm-north' | 'katipunan';

export type StopZone = 'Campus' | 'Academic Oval' | 'Dorms' | 'Science & Engg' | 'Gate & Terminal';

export interface Stop {
  id: string;
  name: string;
  shortName: string;
  aliases: string[];
  zone: StopZone;
  lat: number;
  lng: number;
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
    lat: 14.65709,
    lng: 121.03132,
  },
  {
    id: 'philcoa',
    name: 'Philcoa (Commonwealth Ave)',
    shortName: 'Philcoa',
    aliases: ['Commonwealth', 'Uncle Johns', 'TechnoHub'],
    zone: 'Gate & Terminal',
    lat: 14.65409,
    lng: 121.0529,
  },
  {
    id: 'lrt-katipunan',
    name: 'LRT-2 Katipunan / Flyover Terminal',
    shortName: 'LRT-2 Katipunan',
    aliases: ['Katipunan Station', 'Aurora Blvd', 'Katipunan Terminal', '7/11 Katipunan'],
    zone: 'Gate & Terminal',
    lat: 14.63075,
    lng: 121.07267,
  },
  {
    id: 'uptc',
    name: 'UP Town Center (UPTC)',
    shortName: 'UP Town Center',
    aliases: ['UPTC', 'Ayala Malls', 'Katipunan Ave'],
    zone: 'Gate & Terminal',
    lat: 14.65009,
    lng: 121.07582,
  },
  {
    id: 'ncpag',
    name: 'NCPAG / University Ave Gate',
    shortName: 'University Ave / NCPAG',
    aliases: ['UP Gate', 'University Avenue', 'ISSI', 'Solair', 'VTC'],
    zone: 'Gate & Terminal',
    lat: 14.65498,
    lng: 121.0604,
  },
  {
    id: 'gt-toyota',
    name: 'GT-Toyota Asian Center',
    shortName: 'GT-Toyota Asian Center',
    aliases: ['Asian Center', 'Magsaysay Portal', 'Tandang Sora', 'Katipunan Gate'],
    zone: 'Gate & Terminal',
    lat: 14.65717,
    lng: 121.07368,
  },

  // South / West Entrance & Arts / Sports
  {
    id: 'surp',
    name: 'SURP (Urban & Regional Planning)',
    shortName: 'SURP',
    aliases: ['School of Urban and Regional Planning', 'Jacinto St', 'VTC', 'Solair'],
    zone: 'Campus',
    lat: 14.65696,
    lng: 121.0628,
  },
  {
    id: 'chk',
    name: 'CHK / UP Gymnasium',
    shortName: 'CHK / Gym',
    aliases: ['College of Human Kinetics', 'Ylanan', 'Track Oval', 'Baseball Field'],
    zone: 'Campus',
    lat: 14.65903,
    lng: 121.06322,
  },
  {
    id: 'cswcd-dmst',
    name: 'CSWCD / DMST',
    shortName: 'CSWCD / DMST',
    aliases: ['Social Work', 'ROTC', 'Vanguard'],
    zone: 'Campus',
    lat: 14.6560,
    lng: 121.0635,
  },
  {
    id: 'cmc',
    name: 'CMC (Plaridel Hall) / CWGS',
    shortName: 'CMC / Plaridel',
    aliases: ['Mass Comm', 'Plaridel Hall', 'College of Mass Communication', 'CWGS'],
    zone: 'Campus',
    lat: 14.65669,
    lng: 121.06447,
  },
  {
    id: 'quezon-hall',
    name: 'Quezon Hall (Oblation)',
    shortName: 'Quezon Hall',
    aliases: ['Oblation', 'Oble', 'Admin', 'Chancellor'],
    zone: 'Academic Oval',
    lat: 14.6538,
    lng: 121.06534,
  },
  {
    id: 'cmu',
    name: 'College of Music (CMu)',
    shortName: 'College of Music',
    aliases: ['CMu', 'Abelardo Hall', 'AUPWU'],
    zone: 'Academic Oval',
    lat: 14.6563,
    lng: 121.06518,
  },
  {
    id: 'university-theater',
    name: 'University Theater (Villamor Hall)',
    shortName: 'University Theater',
    aliases: ['Villamor Hall', 'Theater', 'Fonacier Hall'],
    zone: 'Academic Oval',
    lat: 14.65614,
    lng: 121.06587,
  },
  {
    id: 'bahay-ng-alumni',
    name: 'Ang Bahay ng Alumni',
    shortName: 'Bahay ng Alumni',
    aliases: ['Alumni Center', 'Fonacier'],
    zone: 'Academic Oval',
    lat: 14.65798,
    lng: 121.06661,
  },
  {
    id: 'gimenez-upfi',
    name: 'Gimenez Gallery / UPFI Film Center',
    shortName: 'Gimenez / UPFI',
    aliases: ['Gimenez Gallery', 'UP Film Institute', 'Cine Adarna', 'IBG KAL', 'EpChi'],
    zone: 'Academic Oval',
    lat: 14.6572,
    lng: 121.06796,
  },

  // Dorms & Health Service
  {
    id: 'molave-sanggumay',
    name: 'Molave / Sanggumay Residence Hall',
    shortName: 'Molave / Sanggumay',
    aliases: ['Molave RH', 'Sanggumay RH'],
    zone: 'Dorms',
    lat: 14.65771,
    lng: 121.06853,
  },
  {
    id: 'kalayaan-yakal',
    name: 'Kalayaan / Yakal Residence Hall',
    shortName: 'Kalayaan / Yakal',
    aliases: ['Kalayaan RH', 'Yakal RH', 'IBG-KAL', 'Freshie Dorm'],
    zone: 'Dorms',
    lat: 14.65886,
    lng: 121.06849,
  },
  {
    id: 'acacia-ipil',
    name: 'Acacia / Ipil Residence Hall',
    shortName: 'Acacia / Ipil',
    aliases: ['Acacia RH', 'Ipil RH', 'Area 2'],
    zone: 'Dorms',
    lat: 14.65862,
    lng: 121.0703,
  },
  {
    id: 'uhs-phs',
    name: 'UP Health Service / Parish of the Holy Sacrifice',
    shortName: 'UHS / Church',
    aliases: ['Infirmary', 'UHS', 'PHS', 'UPRI', 'Church of the Holy Sacrifice', 'Shopping Center'],
    zone: 'Dorms',
    lat: 14.6594,
    lng: 121.0710,
  },
  {
    id: 'atencio-ic',
    name: 'Atencio Libunao / International Center',
    shortName: 'International Center',
    aliases: ['Ilang-Ilang RH', 'Atencio Libunao', 'CRL', 'Magsaysay'],
    zone: 'Dorms',
    lat: 14.65828,
    lng: 121.0733,
  },

  // North & East Academic Oval
  {
    id: 'malcolm-law',
    name: 'Malcolm Hall (College of Law) / IIS',
    shortName: 'Malcolm Hall (Law)',
    aliases: ['UP Law', 'IIS', 'Gonzales Hall', 'Main Library'],
    zone: 'Academic Oval',
    lat: 14.65659,
    lng: 121.07213,
  },
  {
    id: 'econ-vsb',
    name: 'School of Economics / VSB (CBA)',
    shortName: 'Econ / VSB',
    aliases: ['UPSE', 'CBA', 'Virata School of Business', 'Business Ad', 'SUB'],
    zone: 'Academic Oval',
    lat: 14.65545,
    lng: 121.07332,
  },
  {
    id: 'vinzons',
    name: 'Vinzons Hall',
    shortName: 'Vinzons Hall',
    aliases: ['Student Center', 'USC', 'Tambayan'],
    zone: 'Academic Oval',
    lat: 14.6544,
    lng: 121.0731,
  },
  {
    id: 'benitez-upis',
    name: 'Benitez Hall (EDUK) / UPIS',
    shortName: 'Benitez / UPIS',
    aliases: ['College of Education', 'EDUK', 'UP Integrated School', 'Benton', 'Lagmay', 'SLIS'],
    zone: 'Academic Oval',
    lat: 14.65386,
    lng: 121.07137,
  },
  {
    id: 'palma-hall',
    name: 'Palma Hall (AS / CSSP) / Kamia RH',
    shortName: 'Palma Hall (AS)',
    aliases: ['AS', 'CSSP', 'Palma Hall Pavilions', 'Kamia RH', 'Sampaguita RH'],
    zone: 'Academic Oval',
    lat: 14.65287,
    lng: 121.06986,
  },
  {
    id: 'nsri-stat',
    name: 'Quirino Ave (NSRI / Stat / ITDC)',
    shortName: 'NSRI / Stat / ITDC',
    aliases: ['School of Statistics', 'Stat', 'ITDC', 'DCS', 'MSI', 'KAL FC'],
    zone: 'Academic Oval',
    lat: 14.65175,
    lng: 121.0681,
  },
  {
    id: 'vargas-our',
    name: 'Vargas Museum / OUR / UP Press',
    shortName: 'Vargas / OUR',
    aliases: ['Registrar', 'OAd', 'UPDP', 'OCA', 'KAL'],
    zone: 'Academic Oval',
    lat: 14.6526,
    lng: 121.0659,
  },

  // South Campus & Science / Engineering Complex
  {
    id: 'gyudfood-cfa',
    name: 'GyudFood / Fine Arts (CFA) / Archeology',
    shortName: 'GyudFood / CFA',
    aliases: ['College of Fine Arts', 'Bartlett Hall', 'Archeology', 'UP Food Hub'],
    zone: 'Campus',
    lat: 14.65185,
    lng: 121.06245,
  },
  {
    id: 'centennial-rh',
    name: 'Centennial Residence Hall',
    shortName: 'Centennial RH',
    aliases: ['Centennial Dorm', 'Krus na Ligas', 'KNL'],
    zone: 'Dorms',
    lat: 14.64767,
    lng: 121.06265,
  },
  {
    id: 'ice-compound',
    name: 'ICE Compound (Civil Engineering)',
    shortName: 'ICE Compound',
    aliases: ['Institute of Civil Engineering', 'Civil Engg', 'KNL', 'Arki', 'PAUWDC', 'NCES'],
    zone: 'Science & Engg',
    lat: 14.64862,
    lng: 121.06635,
  },
  {
    id: 'aech-eeei',
    name: 'AECH (Eng Lib 2) / EEEI / DMME / DChE',
    shortName: 'AECH / EEEI',
    aliases: ['Eng Lib 2', 'Melchor', 'Computer Science', 'DCS', 'Electrical', 'DChe', 'DMME'],
    zone: 'Science & Engg',
    lat: 14.64905,
    lng: 121.06846,
  },
  {
    id: 'cs-nigs',
    name: 'CS Lib / NIGS (National Science Complex)',
    shortName: 'CS Lib / NIGS',
    aliases: ['National Science Complex', 'CS Amphitheater', 'IMath', 'NIP', 'IC', 'Geology'],
    zone: 'Science & Engg',
    lat: 14.6491,
    lng: 121.0706,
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
  { label: 'Philcoa to Palma Hall', originId: 'philcoa', destinationId: 'palma-hall' },
  { label: 'UPTC to ICE Compound', originId: 'uptc', destinationId: 'ice-compound' },
  { label: 'Quezon Hall to Centennial RH', originId: 'quezon-hall', destinationId: 'centennial-rh' },
  { label: 'SM North to Econ / VSB', originId: 'sm-north', destinationId: 'econ-vsb' },
];
