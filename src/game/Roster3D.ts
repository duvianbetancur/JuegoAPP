export interface Move3D {
  name: string;
  type: 'beam' | 'orb' | 'rush';
  ki: number;
  dmg: number;
  color: number;
  isUlt?: boolean;
  shout: string;
}

export interface Form3D {
  id: string;
  name: string;
  short: string;
  kiCost: number;
  hairColor: number;
  eyeColor: number;
  auraColor: number;
  hairMode: 'base' | 'spiky' | 'ssj2' | 'ssj3' | 'ssj4' | 'beast' | 'bald' | 'piccolo' | 'frieza';
  lightning?: boolean;
  shirtless?: boolean;
  ssj4Fur?: number;
  atkMult: number;
  spdMult: number;
  quote: string;
  moves?: { sp1: Move3D; sp2: Move3D; ult: Move3D };
}

export interface FighterDef3D {
  id: string;
  name: string;
  saga: string;
  hp: number;
  scale: number;
  bulk: number;
  skin: number;
  giPrimary: number;
  giSecondary: number;
  belt: number;
  boots: number;
  armor?: boolean;
  hasTail?: boolean;
  hairStyle: 'goku' | 'vegeta' | 'gohan' | 'frieza' | 'piccolo' | 'broly' | 'jiren' | 'trunks' | 'cell' | 'buu';
  moves: { sp1: Move3D; sp2: Move3D; ult: Move3D };
  forms: Form3D[];
}

export const ROSTER_3D: FighterDef3D[] = [
  {
    id: 'goku', name: 'GOKU (SUPER)', saga: 'DBS', hp: 1050, scale: 1.0, bulk: 1.0,
    skin: 0xf2be98, giPrimary: 0xff6a13, giSecondary: 0x14388c, belt: 0x14388c, boots: 0x14388c, hairStyle: 'goku',
    moves: {
      sp1: { name: 'Kamehameha', type: 'beam', ki: 25, dmg: 140, color: 0x29b6f6, shout: '¡KA-ME-HA-ME-HAAA!' },
      sp2: { name: 'Ráfaga Meteoro', type: 'rush', ki: 30, dmg: 150, color: 0xffca28, shout: '¡TOMA ESTO!' },
      ult: { name: 'Genkidama 3D', type: 'orb', ki: 75, dmg: 310, color: 0x40c4ff, isUlt: true, shout: '¡PRÉSTENME SU ENERGÍA!' }
    },
    forms: [
      { id: 'base', name: 'Estado Base', short: 'Base', kiCost: 0, hairColor: 0x141722, eyeColor: 0x111522, auraColor: 0x90caf9, hairMode: 'base', atkMult: 1.0, spdMult: 1.0, quote: '"¡Vamos a pelear en 3D!"' },
      { id: 'kaioken', name: 'Kaioken ×20', short: 'Kaioken', kiCost: 18, hairColor: 0x141722, eyeColor: 0xff1744, auraColor: 0xff1744, hairMode: 'base', atkMult: 1.15, spdMult: 1.12, quote: '"¡KAIOKEN ×20!"',
        moves: { sp1: { name: 'Kamehameha Kaioken', type: 'beam', ki: 25, dmg: 155, color: 0xff1744, shout: '¡KAIOKEN HAAA!' }, sp2: { name: 'Asalto Kaioken', type: 'rush', ki: 30, dmg: 165, color: 0xff5252, shout: '¡AUMENTADO ×20!' }, ult: { name: 'Súper Kamehameha ×20', type: 'beam', ki: 75, dmg: 325, color: 0xff1744, isUlt: true, shout: '¡KAIOKEN MÁXIMO!' } } },
      { id: 'ssj', name: 'Super Saiyan', short: 'SSJ', kiCost: 24, hairColor: 0xffd83b, eyeColor: 0x1ce0b8, auraColor: 0xffca28, hairMode: 'spiky', atkMult: 1.22, spdMult: 1.12, quote: '"¡El guerrero legendario!"' },
      { id: 'ssj2', name: 'Super Saiyan 2', short: 'SSJ2', kiCost: 32, hairColor: 0xffe047, eyeColor: 0x00e5ff, auraColor: 0xffd600, hairMode: 'ssj2', lightning: true, atkMult: 1.3, spdMult: 1.18, quote: '"¡Super Saiyan Fase 2!"' },
      { id: 'ssj3', name: 'Super Saiyan 3', short: 'SSJ3', kiCost: 42, hairColor: 0xffd53b, eyeColor: 0x00e5ff, auraColor: 0xffea00, hairMode: 'ssj3', lightning: true, atkMult: 1.38, spdMult: 1.22, quote: '"¡ESTO ES IR AÚN MÁS ALLÁ!"',
        moves: { sp1: { name: 'Súper Kamehameha 3', type: 'beam', ki: 26, dmg: 168, color: 0xffea00, shout: '¡KAMEHAMEHA FASE 3!' }, sp2: { name: 'Golpe Sísmico', type: 'rush', ki: 32, dmg: 178, color: 0xffab00, shout: '¡AAAAHHH!' }, ult: { name: '¡PUÑO DEL DRAGÓN!', type: 'beam', ki: 75, dmg: 350, color: 0xffab00, isUlt: true, shout: '¡PUÑO DEL DRAGÓN!' } } },
      { id: 'ssg', name: 'Super Saiyan God', short: 'SSG', kiCost: 48, hairColor: 0xe6194b, eyeColor: 0xff2442, auraColor: 0xff3b1f, hairMode: 'base', atkMult: 1.44, spdMult: 1.26, quote: '"¡El Ki de los dioses!"' },
      { id: 'ssb', name: 'Super Saiyan Blue', short: 'SSB', kiCost: 56, hairColor: 0x00d4ff, eyeColor: 0x00e5ff, auraColor: 0x00b8ff, hairMode: 'spiky', lightning: true, atkMult: 1.52, spdMult: 1.3, quote: '"¡Super Saiyan Blue!"',
        moves: { sp1: { name: 'Kamehameha Dios', type: 'beam', ki: 26, dmg: 174, color: 0x00d4ff, shout: '¡KAMEHAMEHA BLUE!' }, sp2: { name: 'Golpe Divino', type: 'rush', ki: 32, dmg: 184, color: 0x00e5ff, shout: '¡SIN PIEDAD!' }, ult: { name: 'Súper Kamehameha Blue', type: 'beam', ki: 75, dmg: 365, color: 0x00d4ff, isUlt: true, shout: '¡SUPER SAIYAN BLUE!' } } },
      { id: 'mui', name: 'Ultra Instinto Dominado', short: 'MUI', kiCost: 80, hairColor: 0xe8f4ff, eyeColor: 0xffffff, auraColor: 0xb9e2ff, hairMode: 'spiky', lightning: true, shirtless: true, atkMult: 1.68, spdMult: 1.42, quote: '"¡Ultra Instinto completo!"',
        moves: { sp1: { name: 'Golpe Aéreo Divino', type: 'beam', ki: 24, dmg: 185, color: 0xe3f2fd, shout: '...' }, sp2: { name: 'Asalto Plateado UI', type: 'rush', ki: 32, dmg: 202, color: 0xffffff, shout: '¡SE ACABÓ!' }, ult: { name: '¡KAMEHAMEHA SUPREMO UI!', type: 'beam', ki: 75, dmg: 395, color: 0xb9e2ff, isUlt: true, shout: '¡ULTRA INSTINTO!' } } }
    ]
  },
  {
    id: 'vegeta', name: 'VEGETA (SUPER)', saga: 'DBS', hp: 1040, scale: 0.97, bulk: 1.03,
    skin: 0xf0bc96, giPrimary: 0x153a9e, giSecondary: 0xeef2f8, belt: 0xf0b83a, boots: 0xeef2f8, armor: true, hairStyle: 'vegeta',
    moves: {
      sp1: { name: 'Galick Gun', type: 'beam', ki: 25, dmg: 144, color: 0xb347ff, shout: '¡GALICK GUUUN!' },
      sp2: { name: 'Big Bang Attack', type: 'orb', ki: 32, dmg: 155, color: 0x00d0ff, shout: '¡BIG BANG ATTACK!' },
      ult: { name: 'Final Flash 3D', type: 'beam', ki: 75, dmg: 325, color: 0xffd600, isUlt: true, shout: '¡DESTELLO FINAAAL!' }
    },
    forms: [
      { id: 'base', name: 'Estado Base', short: 'Base', kiCost: 0, hairColor: 0x131620, eyeColor: 0x111522, auraColor: 0x89b7ff, hairMode: 'base', atkMult: 1.0, spdMult: 1.0, quote: '"¡Insecto, te pulverizaré!"' },
      { id: 'ssj', name: 'Super Saiyan', short: 'SSJ', kiCost: 24, hairColor: 0xffd83b, eyeColor: 0x1ce0b8, auraColor: 0xffca28, hairMode: 'spiky', atkMult: 1.22, spdMult: 1.12, quote: '"¡Orgullo Saiyan!"' },
      { id: 'ssj2', name: 'Majin / SSJ2', short: 'SSJ2', kiCost: 34, hairColor: 0xffe047, eyeColor: 0x00e5ff, auraColor: 0xffd600, hairMode: 'ssj2', lightning: true, atkMult: 1.34, spdMult: 1.2, quote: '"¡Mi orgullo nunca cae!"' },
      { id: 'ssg', name: 'Super Saiyan God', short: 'SSG', kiCost: 44, hairColor: 0xe01644, eyeColor: 0xff2442, auraColor: 0xff3b1f, hairMode: 'spiky', atkMult: 1.44, spdMult: 1.24, quote: '"¡Poder divino!"' },
      { id: 'ssb', name: 'Super Saiyan Blue', short: 'SSB', kiCost: 54, hairColor: 0x00c8ff, eyeColor: 0x00e5ff, auraColor: 0x00a8ff, hairMode: 'spiky', lightning: true, atkMult: 1.54, spdMult: 1.3, quote: '"¡Siente mi Blue!"' },
      { id: 'ultra_ego', name: 'Ultra Ego', short: 'Ultra Ego', kiCost: 80, hairColor: 0x8e24ff, eyeColor: 0xc06bff, auraColor: 0x9c27ff, hairMode: 'ssj2', lightning: true, atkMult: 1.68, spdMult: 1.38, quote: '"¡DESTRUCCIÓN PURA! ¡HAKAI!"',
        moves: { sp1: { name: 'Esfera Hakai', type: 'orb', ki: 26, dmg: 180, color: 0x9c27ff, shout: '¡HAKAI!' }, sp2: { name: 'Furia Destructora', type: 'rush', ki: 32, dmg: 194, color: 0xb347ff, shout: '¡DAME MÁS!' }, ult: { name: '¡DESTRUCCIÓN ULTRA EGO!', type: 'orb', ki: 75, dmg: 390, color: 0xaa00ff, isUlt: true, shout: '¡DESAPARECE!' } } }
    ]
  },
  {
    id: 'gohan', name: 'GOHAN (BEAST)', saga: 'SUPER HERO', hp: 1030, scale: 0.99, bulk: 0.98,
    skin: 0xf3c29c, giPrimary: 0x4b2a85, giSecondary: 0xc62828, belt: 0xc62828, boots: 0x5d4037, hairStyle: 'gohan',
    moves: {
      sp1: { name: 'Masenko', type: 'beam', ki: 24, dmg: 140, color: 0xffca28, shout: '¡MA-SEN-KOOO!' },
      sp2: { name: 'Patada Relámpago', type: 'rush', ki: 32, dmg: 155, color: 0xe040fb, shout: '¡NO ESCAPARÁS!' },
      ult: { name: 'Makankosappo Bestia', type: 'beam', ki: 75, dmg: 345, color: 0xff2ea6, isUlt: true, shout: '¡MA-KAN-KO-SAP-POOO!' }
    },
    forms: [
      { id: 'base', name: 'Estado Base', short: 'Base', kiCost: 0, hairColor: 0x141824, eyeColor: 0x111522, auraColor: 0xd8e8ff, hairMode: 'base', atkMult: 1.0, spdMult: 1.04, quote: '"¡Es hora de ponerse serio!"' },
      { id: 'ssj', name: 'Super Saiyan', short: 'SSJ', kiCost: 24, hairColor: 0xffda3e, eyeColor: 0x18e0b8, auraColor: 0xffca28, hairMode: 'spiky', atkMult: 1.24, spdMult: 1.14, quote: '"¡La rabia despierta!"' },
      { id: 'beast', name: 'Gohan Bestia', short: 'BEAST', kiCost: 70, hairColor: 0xedf4ff, eyeColor: 0xff1744, auraColor: 0xff2ea6, hairMode: 'beast', lightning: true, atkMult: 1.66, spdMult: 1.38, quote: '"¡AHORA ES MI TURNO! ¡BESTIA!"' }
    ]
  },
  {
    id: 'broly', name: 'BROLY (SUPER)', saga: 'PELÍCULA', hp: 1180, scale: 1.14, bulk: 1.24,
    skin: 0xe8b38b, giPrimary: 0x2d1c4d, giSecondary: 0x35c94f, belt: 0x35c94f, boots: 0x1c243b, hairStyle: 'broly',
    moves: {
      sp1: { name: 'Eraser Cannon', type: 'orb', ki: 26, dmg: 152, color: 0x00e676, shout: '¡GRAAAH!' },
      sp2: { name: 'Asalto Gigantesco', type: 'rush', ki: 32, dmg: 165, color: 0x76ff03, shout: '¡TE APLASTARÉ!' },
      ult: { name: 'Rugido Gigantesco', type: 'beam', ki: 75, dmg: 350, color: 0x00e676, isUlt: true, shout: '¡RUGIDO GIGANTESCO!' }
    },
    forms: [
      { id: 'base', name: 'Base', short: 'Base', kiCost: 0, hairColor: 0x141720, eyeColor: 0x181a24, auraColor: 0x39e66b, hairMode: 'spiky', shirtless: true, atkMult: 1.06, spdMult: 0.96, quote: '"..."' },
      { id: 'ssj', name: 'Super Saiyan', short: 'SSJ', kiCost: 38, hairColor: 0xf2e84b, eyeColor: 0xffffff, auraColor: 0xb2ff59, hairMode: 'spiky', shirtless: true, lightning: true, atkMult: 1.38, spdMult: 1.16, quote: '"¡AAAAAHHH!"' },
      { id: 'lssj', name: 'SSJ Full Power', short: 'FULL POWER', kiCost: 70, hairColor: 0x3aff72, eyeColor: 0xffffff, auraColor: 0x00e676, hairMode: 'beast', shirtless: true, lightning: true, atkMult: 1.64, spdMult: 1.24, quote: '"¡DESTRUCCIÓN TOTAL!"' }
    ]
  },
  {
    id: 'frieza', name: 'FREEZER', saga: 'DBZ / DBS', hp: 1000, scale: 0.92, bulk: 0.88,
    skin: 0xeef1f8, giPrimary: 0xeef1f8, giSecondary: 0x7b2cbf, belt: 0x7b2cbf, boots: 0xeef1f8, hasTail: true, hairStyle: 'frieza',
    moves: {
      sp1: { name: 'Death Beam', type: 'beam', ki: 20, dmg: 136, color: 0xff2a85, shout: '¡MUERE!' },
      sp2: { name: 'Discos Destructores', type: 'orb', ki: 28, dmg: 150, color: 0xff4081, shout: '¡CORTARÉ TU DESTINO!' },
      ult: { name: 'Supernova 3D', type: 'orb', ki: 72, dmg: 335, color: 0xff6d00, isUlt: true, shout: '¡DESAPARECE!' }
    },
    forms: [
      { id: 'final', name: 'Forma Final', short: 'Final', kiCost: 0, hairColor: 0x7b2cbf, eyeColor: 0xd50000, auraColor: 0xc77dff, hairMode: 'frieza', atkMult: 1.04, spdMult: 1.1, quote: '"¡Arrodíllate!"' },
      { id: 'golden', name: 'Golden Freezer', short: 'Golden', kiCost: 40, hairColor: 0x7b2cbf, eyeColor: 0xff1744, auraColor: 0xffca28, hairMode: 'frieza', lightning: true, atkMult: 1.42, spdMult: 1.28, quote: '"¡Golden Freezer!"' },
      { id: 'black', name: 'Black Freezer', short: 'BLACK', kiCost: 74, hairColor: 0x222634, eyeColor: 0xff1744, auraColor: 0x311b92, hairMode: 'frieza', lightning: true, atkMult: 1.68, spdMult: 1.42, quote: '"¡BLACK FREEZER!"' }
    ]
  },
  {
    id: 'piccolo', name: 'PICCOLO (ORANGE)', saga: 'DBZ / SH', hp: 1120, scale: 1.06, bulk: 1.06,
    skin: 0x4eb848, giPrimary: 0x492780, giSecondary: 0xd32f2f, belt: 0xd32f2f, boots: 0x6d4c41, hairStyle: 'piccolo',
    moves: {
      sp1: { name: 'Granada Infernal', type: 'orb', ki: 25, dmg: 142, color: 0xffab00, shout: '¡GRANADA INFERNAL!' },
      sp2: { name: 'Golpe Gigante', type: 'rush', ki: 32, dmg: 158, color: 0xff6d00, shout: '¡AQUÍ VOY!' },
      ult: { name: 'Makankosappo Naranja', type: 'beam', ki: 75, dmg: 340, color: 0xff6d00, isUlt: true, shout: '¡CAÑÓN DE HAZ ESPECIAL!' }
    },
    forms: [
      { id: 'base', name: 'Guerrero Namek', short: 'Base', kiCost: 0, hairColor: 0x4eb848, eyeColor: 0x111522, auraColor: 0x76ff03, hairMode: 'piccolo', atkMult: 1.04, spdMult: 1.02, quote: '"Analizaré tus movimientos."' },
      { id: 'orange', name: 'Orange Piccolo', short: 'ORANGE', kiCost: 64, hairColor: 0xff8a1f, eyeColor: 0xff1744, auraColor: 0xff6d00, hairMode: 'piccolo', lightning: true, atkMult: 1.58, spdMult: 1.24, quote: '"¡SOY ORANGE PICCOLO!"' }
    ]
  },
  {
    id: 'gogeta_ssj4', name: 'GOGETA SSJ4', saga: 'DB GT', hp: 1160, scale: 1.04, bulk: 1.08,
    skin: 0xf0bc96, giPrimary: 0xeef2f8, giSecondary: 0x141720, belt: 0x00b0ff, boots: 0x141720, hasTail: true, hairStyle: 'goku',
    moves: {
      sp1: { name: 'Big Bang Kamehameha', type: 'beam', ki: 26, dmg: 166, color: 0x00e5ff, shout: '¡BIG BANG KAMEHAMEHA!' },
      sp2: { name: 'Ultra Big Bang Rush', type: 'rush', ki: 32, dmg: 178, color: 0xff5252, shout: '¡DEMASIADO LENTO!' },
      ult: { name: 'Big Bang Kamehameha ×100', type: 'beam', ki: 75, dmg: 385, color: 0x00e5ff, isUlt: true, shout: '¡BIG BANG KAMEHAMEHA ×100!' }
    },
    forms: [
      { id: 'ssj4', name: 'Super Saiyan 4', short: 'SSJ4', kiCost: 0, hairColor: 0xc62828, eyeColor: 0x00e5ff, auraColor: 0xff5252, hairMode: 'ssj4', ssj4Fur: 0x8e2438, lightning: true, atkMult: 1.28, spdMult: 1.2, quote: '"¡Con un dedo bastará!"' },
      { id: 'ssj4_max', name: 'SSJ4 Límites Rotos', short: 'MAX SSJ4', kiCost: 60, hairColor: 0xd50000, eyeColor: 0x00e5ff, auraColor: 0xffea00, hairMode: 'ssj4', ssj4Fur: 0xb71c1c, lightning: true, atkMult: 1.7, spdMult: 1.44, quote: '"¡ACABARÉ CONTIGO YA!"' }
    ]
  },
  {
    id: 'vegito', name: 'VEGETTO BLUE', saga: 'DBZ / DBS', hp: 1120, scale: 1.02, bulk: 1.04,
    skin: 0xf1bd97, giPrimary: 0x14388c, giSecondary: 0xff6a13, belt: 0x14388c, boots: 0xeef2f8, hairStyle: 'vegeta',
    moves: {
      sp1: { name: 'Espada Espiritual', type: 'beam', ki: 26, dmg: 158, color: 0xffd600, shout: '¡ESPADA ESPIRITUAL!' },
      sp2: { name: 'Patada Salvaje', type: 'rush', ki: 32, dmg: 168, color: 0x00e5ff, shout: '¡YOSHAAA!' },
      ult: { name: 'Final Kamehameha', type: 'beam', ki: 75, dmg: 375, color: 0x00d4ff, isUlt: true, shout: '¡FINAL KAMEHAMEHAAA!' }
    },
    forms: [
      { id: 'base', name: 'Vegetto Base', short: 'Base', kiCost: 0, hairColor: 0x131622, eyeColor: 0x111522, auraColor: 0x7dc8ff, hairMode: 'spiky', atkMult: 1.12, spdMult: 1.12, quote: '"¡Yosha!"' },
      { id: 'ssj', name: 'Super Vegetto', short: 'S. Vegetto', kiCost: 34, hairColor: 0xffd83b, eyeColor: 0x1ce0b8, auraColor: 0xffca28, hairMode: 'spiky', lightning: true, atkMult: 1.42, spdMult: 1.26, quote: '"¡SUPER VEGETTO!"' },
      { id: 'ssb', name: 'Vegetto Blue', short: 'BLUE', kiCost: 66, hairColor: 0x00d4ff, eyeColor: 0x00e5ff, auraColor: 0x00b8ff, hairMode: 'spiky', lightning: true, atkMult: 1.68, spdMult: 1.42, quote: '"¡VEGETTO BLUE!"' }
    ]
  },
  {
    id: 'jiren', name: 'JIREN (FULL POWER)', saga: 'DBS', hp: 1160, scale: 1.08, bulk: 1.18,
    skin: 0xc7cbd6, giPrimary: 0xd5002b, giSecondary: 0x141720, belt: 0xeef2f8, boots: 0xeef2f8, hairStyle: 'jiren',
    moves: {
      sp1: { name: 'Impacto de Poder', type: 'orb', ki: 26, dmg: 154, color: 0xff3d00, shout: '¡TERMINÓ!' },
      sp2: { name: 'Mirada de Choque', type: 'rush', ki: 32, dmg: 168, color: 0xff1744, shout: '¡INÚTIL!' },
      ult: { name: 'Overheat Magnetron', type: 'beam', ki: 75, dmg: 365, color: 0xff1744, isUlt: true, shout: '¡ARDE EN CENIZAS!' }
    },
    forms: [
      { id: 'base', name: 'Calma Absoluta', short: 'Base', kiCost: 0, hairColor: 0xc7cbd6, eyeColor: 0x0b0c12, auraColor: 0xff3d3d, hairMode: 'bald', atkMult: 1.1, spdMult: 1.08, quote: '"La fuerza es absoluta."' },
      { id: 'fullpower', name: 'Límites Rotos', short: 'FULL POWER', kiCost: 68, hairColor: 0xd6dae6, eyeColor: 0xff1744, auraColor: 0xff1744, hairMode: 'bald', shirtless: true, lightning: true, atkMult: 1.66, spdMult: 1.38, quote: '"¡ESTE ES MI PODER ABSOLUTO!"' }
    ]
  },
  {
    id: 'trunks', name: 'TRUNKS FUTURO', saga: 'DBZ / DBS', hp: 1020, scale: 0.98, bulk: 0.98,
    skin: 0xf2c19c, giPrimary: 0x2d5ab8, giSecondary: 0x141720, belt: 0xd5002b, boots: 0xe6b800, hairStyle: 'trunks',
    moves: {
      sp1: { name: 'Burning Attack', type: 'orb', ki: 25, dmg: 146, color: 0xffab00, shout: '¡BURNING ATTACK!' },
      sp2: { name: 'Tajo Brillante', type: 'rush', ki: 32, dmg: 160, color: 0x00e5ff, shout: '¡CORTARÉ TU MALDAD!' },
      ult: { name: 'Espada de la Esperanza', type: 'beam', ki: 75, dmg: 350, color: 0x00e5ff, isUlt: true, shout: '¡LA ESPERANZA DE TODOS!' }
    },
    forms: [
      { id: 'base', name: 'Base', short: 'Base', kiCost: 0, hairColor: 0x8d7ae6, eyeColor: 0x3b82f6, auraColor: 0xc5e2ff, hairMode: 'base', atkMult: 1.04, spdMult: 1.08, quote: '"¡Protegeré mi futuro!"' },
      { id: 'ssj', name: 'Super Saiyan', short: 'SSJ', kiCost: 26, hairColor: 0xffd83b, eyeColor: 0x1ce0b8, auraColor: 0xffca28, hairMode: 'spiky', atkMult: 1.3, spdMult: 1.2, quote: '"¡Siente mi poder!"' },
      { id: 'rage', name: 'SSJ Rage', short: 'RAGE', kiCost: 60, hairColor: 0xffe047, eyeColor: 0x00e5ff, auraColor: 0x00b8ff, hairMode: 'ssj2', lightning: true, atkMult: 1.58, spdMult: 1.34, quote: '"¡NO ME IMPORTA!"' }
    ]
  },
  {
    id: 'goku_black', name: 'GOKU BLACK', saga: 'DBS', hp: 1050, scale: 1.0, bulk: 0.98,
    skin: 0xf0be9a, giPrimary: 0x262936, giSecondary: 0x12141c, belt: 0xc62828, boots: 0xeef2f8, hairStyle: 'goku',
    moves: {
      sp1: { name: 'Kamehameha Oscuro', type: 'beam', ki: 25, dmg: 148, color: 0xff2ea6, shout: '¡KAMEHAMEHA ROSÉ!' },
      sp2: { name: 'Lazo Divino', type: 'rush', ki: 30, dmg: 162, color: 0xff4081, shout: '¡JUICIO DIVINO!' },
      ult: { name: 'Guadaña de Dolor', type: 'beam', ki: 75, dmg: 355, color: 0xff1744, isUlt: true, shout: '¡CONTEMPLA EL COLOR DIVINO!' }
    },
    forms: [
      { id: 'base', name: 'Goku Black', short: 'Base', kiCost: 0, hairColor: 0x141722, eyeColor: 0x202430, auraColor: 0x8e24aa, hairMode: 'base', atkMult: 1.08, spdMult: 1.1, quote: '"Este cuerpo es perfecto."' },
      { id: 'rose', name: 'Super Saiyan Rosé', short: 'ROSÉ', kiCost: 48, hairColor: 0xff66b2, eyeColor: 0x90a4ae, auraColor: 0xff2ea6, hairMode: 'spiky', lightning: true, atkMult: 1.56, spdMult: 1.32, quote: '"¡Siente la belleza del Rosé!"' }
    ]
  },
  {
    id: 'gogeta_blue', name: 'GOGETA (DBS)', saga: 'PELÍCULA', hp: 1140, scale: 1.02, bulk: 1.04,
    skin: 0xf1bd97, giPrimary: 0xeef2f8, giSecondary: 0x141824, belt: 0x00b0ff, boots: 0x141824, hairStyle: 'vegeta',
    moves: {
      sp1: { name: 'Punisher Shield', type: 'orb', ki: 24, dmg: 150, color: 0x00e5ff, shout: '¡AQUÍ VOY!' },
      sp2: { name: 'Stardust Fall', type: 'rush', ki: 32, dmg: 168, color: 0x40c4ff, shout: '¡POLVO ESTELAR!' },
      ult: { name: 'Kamehameha Full Force', type: 'beam', ki: 75, dmg: 385, color: 0x00d4ff, isUlt: true, shout: '¡ESTO SE ACABÓ!' }
    },
    forms: [
      { id: 'base', name: 'Gogeta Base', short: 'Base', kiCost: 0, hairColor: 0x131622, eyeColor: 0x111522, auraColor: 0x80d8ff, hairMode: 'spiky', atkMult: 1.14, spdMult: 1.14, quote: '"¡Soy Gogeta!"' },
      { id: 'ssj', name: 'Super Gogeta', short: 'SSJ', kiCost: 34, hairColor: 0xffd83b, eyeColor: 0x1ce0b8, auraColor: 0xffca28, hairMode: 'spiky', lightning: true, atkMult: 1.44, spdMult: 1.28, quote: '"¡Vamos con todo!"' },
      { id: 'ssb', name: 'Gogeta Blue', short: 'BLUE', kiCost: 66, hairColor: 0x00d4ff, eyeColor: 0x00e5ff, auraColor: 0x00b8ff, hairMode: 'spiky', lightning: true, atkMult: 1.7, spdMult: 1.44, quote: '"¡ESTE ES EL FIN!"' }
    ]
  },
  {
    id: 'cell', name: 'CELL PERFECTO', saga: 'DBZ', hp: 1120, scale: 1.06, bulk: 1.04,
    skin: 0x62c44d, giPrimary: 0x1a1e26, giSecondary: 0x3b8c36, belt: 0x1a1e26, boots: 0x262b36, hasTail: true, hairStyle: 'piccolo',
    moves: {
      sp1: { name: 'Kamehameha Perfecto', type: 'beam', ki: 25, dmg: 148, color: 0x00e5ff, shout: '¡KAMEHAMEHA!' },
      sp2: { name: 'Barrera Perfecta', type: 'rush', ki: 30, dmg: 158, color: 0x76ff03, shout: '¡INÚTIL!' },
      ult: { name: 'Kamehameha Solar', type: 'beam', ki: 75, dmg: 360, color: 0xffea00, isUlt: true, shout: '¡DESTRUIRÉ EL SISTEMA SOLAR!' }
    },
    forms: [
      { id: 'perfect', name: 'Forma Perfecta', short: 'Perfecto', kiCost: 0, hairColor: 0x222630, eyeColor: 0xff1744, auraColor: 0xffea00, hairMode: 'bald', atkMult: 1.12, spdMult: 1.12, quote: '"Soy la perfección absoluta."' },
      { id: 'super_perfect', name: 'Súper Perfecto', short: 'S. Perfecto', kiCost: 48, hairColor: 0x222630, eyeColor: 0xff1744, auraColor: 0xffd600, hairMode: 'bald', lightning: true, atkMult: 1.54, spdMult: 1.3, quote: '"¡Siente mi poder renovado!"' }
    ]
  },
  {
    id: 'kid_buu', name: 'KID BUU', saga: 'DBZ', hp: 1020, scale: 0.86, bulk: 0.9,
    skin: 0xff7eb6, giPrimary: 0xeef2f8, giSecondary: 0x141720, belt: 0xffca28, boots: 0x141720, hairStyle: 'jiren',
    moves: {
      sp1: { name: 'Kamehameha Rosa', type: 'beam', ki: 24, dmg: 145, color: 0xff4081, shout: '¡GYYYAAAH!' },
      sp2: { name: 'Bola Mística', type: 'rush', ki: 28, dmg: 156, color: 0xff80ab, shout: '¡JAJAJAJA!' },
      ult: { name: 'Explosión Planetaria', type: 'orb', ki: 72, dmg: 355, color: 0xff1744, isUlt: true, shout: '¡BOOOOM!' }
    },
    forms: [
      { id: 'base', name: 'Kid Buu', short: 'Kid Buu', kiCost: 0, hairColor: 0xff7eb6, eyeColor: 0xff1744, auraColor: 0xff4081, hairMode: 'bald', shirtless: true, atkMult: 1.16, spdMult: 1.24, quote: '"¡Gyaaaahaha!"' },
      { id: 'rage', name: 'Pura Maldad', short: 'MÁXIMO', kiCost: 46, hairColor: 0xff5c9e, eyeColor: 0xffea00, auraColor: 0xff1744, hairMode: 'bald', shirtless: true, lightning: true, atkMult: 1.54, spdMult: 1.38, quote: '"¡DESTRUCCIÓN!"' }
    ]
  },
  {
    id: 'bardock', name: 'BARDOCK', saga: 'DBZ', hp: 1040, scale: 1.0, bulk: 1.04,
    skin: 0xe8b28a, giPrimary: 0x1d4d32, giSecondary: 0x141720, belt: 0xc62828, boots: 0x1d4d32, armor: true, hasTail: true, hairStyle: 'goku',
    moves: {
      sp1: { name: 'Cañón Espiritual', type: 'orb', ki: 24, dmg: 146, color: 0x00e5ff, shout: '¡CAMBIARÉ EL FUTURO!' },
      sp2: { name: 'Lanza Rebelde', type: 'rush', ki: 28, dmg: 158, color: 0x40c4ff, shout: '¡NO TE PERDONARÉ!' },
      ult: { name: 'Vengador Saiyan', type: 'beam', ki: 74, dmg: 345, color: 0xffd600, isUlt: true, shout: '¡FREEZEEER!' }
    },
    forms: [
      { id: 'base', name: 'Guerrero Clase Baja', short: 'Base', kiCost: 0, hairColor: 0x141722, eyeColor: 0x111522, auraColor: 0x80d8ff, hairMode: 'base', atkMult: 1.06, spdMult: 1.12, quote: '"¡Todo termina aquí!"' },
      { id: 'ssj', name: 'Super Saiyan', short: 'SSJ', kiCost: 38, hairColor: 0xffd83b, eyeColor: 0x1ce0b8, auraColor: 0xffca28, hairMode: 'spiky', lightning: true, atkMult: 1.46, spdMult: 1.28, quote: '"¡Siente la ira Saiyan!"' }
    ]
  },
  {
    id: 'beerus', name: 'BEERUS (DIOS)', saga: 'DBS', hp: 1080, scale: 1.02, bulk: 0.88,
    skin: 0x9b72c4, giPrimary: 0x1c2541, giSecondary: 0x00bcd4, belt: 0xffca28, boots: 0x2a2d3a, hasTail: true, hairStyle: 'piccolo',
    moves: {
      sp1: { name: 'Esferas de Destrucción', type: 'orb', ki: 25, dmg: 152, color: 0xaa00ff, shout: '¡DESAPARECE!' },
      sp2: { name: 'Juicio del Dios', type: 'rush', ki: 30, dmg: 164, color: 0xd500f9, shout: '¡QUÉ ABURRIDO!' },
      ult: { name: '¡HAKAI SUPREMO!', type: 'orb', ki: 75, dmg: 380, color: 0xff6d00, isUlt: true, shout: '¡ANTES DE LA CREACIÓN VIENE LA DESTRUCCIÓN!' }
    },
    forms: [
      { id: 'base', name: 'Dios Destructor', short: 'Dios', kiCost: 0, hairColor: 0x9b72c4, eyeColor: 0xffea00, auraColor: 0xaa00ff, hairMode: 'piccolo', atkMult: 1.22, spdMult: 1.2, quote: '"¿Me harás usar el 10%?"' },
      { id: 'hakai', name: 'Poder Hakai', short: 'HAKAI', kiCost: 58, hairColor: 0x9b72c4, eyeColor: 0xffea00, auraColor: 0xd500f9, hairMode: 'piccolo', lightning: true, atkMult: 1.66, spdMult: 1.38, quote: '"¡HAKAI!"' }
    ]
  },
  {
    id: 'hit', name: 'HIT (ASESINO)', saga: 'DBS', hp: 1050, scale: 1.05, bulk: 0.96,
    skin: 0x8e6fa8, giPrimary: 0x2b244d, giSecondary: 0x141724, belt: 0x00bcd4, boots: 0x141724, hairStyle: 'jiren',
    moves: {
      sp1: { name: 'Salto Temporal', type: 'rush', ki: 24, dmg: 154, color: 0x00e5ff, shout: '¡TIEMPO DETENIDO!' },
      sp2: { name: 'Onda Invisible', type: 'beam', ki: 28, dmg: 150, color: 0xb388ff, shout: '¡ES MI TRABAJO!' },
      ult: { name: '¡PRISIÓN DEL TIEMPO!', type: 'rush', ki: 75, dmg: 365, color: 0x7c4dff, isUlt: true, shout: '¡SIGO MEJORANDO!' }
    },
    forms: [
      { id: 'base', name: 'Salto Temporal', short: 'Base', kiCost: 0, hairColor: 0x8e6fa8, eyeColor: 0xff1744, auraColor: 0x7c4dff, hairMode: 'bald', atkMult: 1.18, spdMult: 1.28, quote: '"El tiempo no espera."' },
      { id: 'pure', name: 'Progreso Puro', short: 'MÁXIMO', kiCost: 52, hairColor: 0x8e6fa8, eyeColor: 0xff1744, auraColor: 0x00e5ff, hairMode: 'bald', lightning: true, atkMult: 1.58, spdMult: 1.44, quote: '"¡Salto Temporal a 0.5s!"' }
    ]
  },
  {
    id: 'kefla', name: 'KEFLA', saga: 'DBS', hp: 1040, scale: 0.94, bulk: 0.9,
    skin: 0xf3c3a0, giPrimary: 0xd81b60, giSecondary: 0x262936, belt: 0xffca28, boots: 0x262936, hairStyle: 'broly',
    moves: {
      sp1: { name: 'Gigantic Ray', type: 'beam', ki: 25, dmg: 148, color: 0x00e676, shout: '¡TOMA ESTO!' },
      sp2: { name: 'Aceleración Salvaje', type: 'rush', ki: 30, dmg: 162, color: 0xff4081, shout: '¡SOY INVENCIBLE!' },
      ult: { name: 'Gigantic Burst', type: 'beam', ki: 75, dmg: 365, color: 0x76ff03, isUlt: true, shout: '¡TE HARÉ CENIZAS!' }
    },
    forms: [
      { id: 'base', name: 'Kefla Base', short: 'Base', kiCost: 0, hairColor: 0x141722, eyeColor: 0x111522, auraColor: 0x69f0ae, hairMode: 'spiky', atkMult: 1.1, spdMult: 1.18, quote: '"¡Siento un poder infinito!"' },
      { id: 'ssj', name: 'Super Saiyan', short: 'SSJ', kiCost: 34, hairColor: 0x76ff03, eyeColor: 0x00e676, auraColor: 0x00e676, hairMode: 'spiky', lightning: true, atkMult: 1.42, spdMult: 1.3, quote: '"¡Esto es genial!"' },
      { id: 'ssj2', name: 'Super Saiyan 2', short: 'SSJ2', kiCost: 58, hairColor: 0x3aff72, eyeColor: 0x00e676, auraColor: 0xff1744, hairMode: 'ssj2', lightning: true, atkMult: 1.62, spdMult: 1.4, quote: '"¡NADIE ME DETIENE!"' }
    ]
  },
  {
    id: 'android17', name: 'ANDROIDE 17', saga: 'DBS', hp: 1030, scale: 0.96, bulk: 0.92,
    skin: 0xf4c8a6, giPrimary: 0x2e7d32, giSecondary: 0x141720, belt: 0xff6d00, boots: 0x141720, hairStyle: 'trunks',
    moves: {
      sp1: { name: 'Barrera Fotónica', type: 'orb', ki: 24, dmg: 142, color: 0x00e676, shout: '¡BARRERA!' },
      sp2: { name: 'Aceleración Infinita', type: 'rush', ki: 28, dmg: 158, color: 0x00e5ff, shout: '¡NO BAJES LA GUARDIA!' },
      ult: { name: 'Súper Voltio Eléctrico', type: 'beam', ki: 72, dmg: 350, color: 0x00e676, isUlt: true, shout: '¡ENERGÍA INFINITA!' }
    },
    forms: [
      { id: 'base', name: 'Guardabosques', short: 'Base', kiCost: 0, hairColor: 0x141722, eyeColor: 0x00b0ff, auraColor: 0x00e676, hairMode: 'base', atkMult: 1.12, spdMult: 1.2, quote: '"Energía ilimitada."' },
      { id: 'mvp', name: 'MVP del Torneo', short: 'MVP', kiCost: 48, hairColor: 0x141722, eyeColor: 0x00e5ff, auraColor: 0x00e5ff, hairMode: 'base', lightning: true, atkMult: 1.52, spdMult: 1.34, quote: '"¡Ganaré por el Universo 7!"' }
    ]
  },
  {
    id: 'goku_daima', name: 'GOKU (DAIMA)', saga: 'DAIMA', hp: 990, scale: 0.78, bulk: 0.92,
    skin: 0xf4c49f, giPrimary: 0xff6a13, giSecondary: 0x14388c, belt: 0x14388c, boots: 0x14388c, hairStyle: 'goku',
    moves: {
      sp1: { name: 'Kamehameha Mini', type: 'beam', ki: 24, dmg: 144, color: 0x29b6f6, shout: '¡KAMEHAMEHAAA!' },
      sp2: { name: 'Báculo Sagrado', type: 'rush', ki: 28, dmg: 156, color: 0xffca28, shout: '¡CRECE BÁCULO!' },
      ult: { name: '¡SÚPER KAMEHAMEHA DAIMA!', type: 'beam', ki: 74, dmg: 355, color: 0xffea00, isUlt: true, shout: '¡A TODO PODER!' }
    },
    forms: [
      { id: 'base', name: 'Mini Base', short: 'Base', kiCost: 0, hairColor: 0x141722, eyeColor: 0x111522, auraColor: 0x90caf9, hairMode: 'base', atkMult: 1.04, spdMult: 1.18, quote: '"¡Aunque sea pequeño, peleo igual!"' },
      { id: 'ssj', name: 'Mini SSJ', short: 'SSJ', kiCost: 28, hairColor: 0xffd83b, eyeColor: 0x1ce0b8, auraColor: 0xffca28, hairMode: 'spiky', atkMult: 1.32, spdMult: 1.28, quote: '"¡Super Saiyan Mini!"' },
      { id: 'ssj3', name: 'Mini SSJ3', short: 'SSJ3', kiCost: 48, hairColor: 0xffd53b, eyeColor: 0x00e5ff, auraColor: 0xffea00, hairMode: 'ssj3', lightning: true, atkMult: 1.54, spdMult: 1.36, quote: '"¡Fase 3 en el Reino Demoníaco!"' },
      { id: 'ssj4', name: 'SSJ4 DAIMA', short: 'SSJ4', kiCost: 68, hairColor: 0xd50000, eyeColor: 0xff1744, auraColor: 0xff3d00, hairMode: 'ssj4', ssj4Fur: 0xb71c1c, lightning: true, atkMult: 1.68, spdMult: 1.42, quote: '"¡ESTE ES EL PODER DE DAIMA!"' }
    ]
  }
];

export function getFighterDef3D(id: string): FighterDef3D {
  return ROSTER_3D.find(f => f.id === id) || ROSTER_3D[0];
}
