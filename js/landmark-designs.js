// Посока на фасадата по компас. Височини и части по снимки, в метри.
const classical = { roof: 'hip', stone: '#e5d6bc', trim: '#f0e5cf', cover: '#64736d', bays: 4.1, floors: 3 };
const revival = { ...classical, arches: true, roofs: 'wings', stone: '#dfbd91', cover: '#8f5645', bands: true };
const civic = { ...classical, roof: 'flat', stone: '#c5bbaa', trim: '#e4dac7', pilasters: true, bays: 3.9 };
const hall = { form: 'hall', stone: '#c3c4b8', trim: '#deded1', cover: '#646d71', floors: 1, bays: 6.3 };

export const architecture = {
  'arhitektura:2': { ...revival, face: 188, h: 8.6, floors: 1, form: 'nine-domes', stone: '#ba9b79', trim: '#e4c9a1', cover: '#5d696d' },
  'arhitektura:6': { ...revival, face: 282, h: 11.6, floors: 2, form: 'baths', entry: [0, 0.26],
    stone: '#d9ac72', trim: '#f0dbc2', cover: '#794c3f', bays: 3.8 },
  'arhitektura:7': { ...civic, face: 94, h: 23, floors: 5, stone: '#d9d2c0', portico: 12, stairs: true, central: true, lions: true, baseCourses: true },
  'arhitektura:9': { ...classical, face: 282, h: 22, floors: 4, portico: 6, stairs: true, central: true, cupola: true, entry: [0.07, 0.25],
    roofs: 'wings', figures: true, arches: true, pavilions: true, dormers: true, baseCourses: true, cover: '#606d68' },
  'arhitektura:11': { ...classical, face: 262, h: 15, floors: 3, portico: 6, stairs: true, central: true, figures: true, stone: '#e4ded0' },
  'arhitektura:12': { ...revival, face: 188, h: 15, floors: 3, portico: 4, gable: true, stone: '#ead7af', cover: '#686e60', central: true },
  'arhitektura:13': { ...civic, face: 219, h: 24, floors: 5, stone: '#c9bfad', trim: '#dfd4bc', central: true, baseCourses: true, form: 'bank' },
  'arhitektura:15': { ...revival, face: 103, h: 9.8, floors: 2, clock: true, central: true, form: 'market', entry: [0, 0.25],
    stone: '#ded3bb', trim: '#e5c4a4', cover: '#975f49', bays: 5.2 },
  'arhitektura:16': { ...civic, face: 263, h: 24, floors: 6, portico: 9, stone: '#c8bca7', arches: true, canopy: true },
  'arhitektura:17': { ...revival, face: 344, h: 16, floors: 3, stone: '#bd7759', trim: '#e5c290', gable: true, central: true, tileTrim: true },
  'arhitektura:18': { ...classical, face: 206, h: 10.1, floors: 2, stone: '#e9e3d5', trim: '#f2eadc',
    cover: '#836259', gable: true, stairs: true, central: true, pavilions: true, flags: true },
  'arhitektura:19': { face: 8, h: 35, form: 'ndk' },
  'arhitektura:20': { ...civic, face: 283, h: 30, floors: 7, central: true, portico: 8, tower: true,
    stone: '#d2c4ac', baseCourses: true, flags: true },
  'arhitektura:21': { ...classical, face: 352, h: 19, floors: 4, stone: '#dbbda7', trim: '#e9d8c0',
    central: true, portico: 6, pediment: true, form: 'opera', baseCourses: true },
  'arhitektura:23': { ...revival, face: 248, h: 9, floors: 2, stone: '#d9be98', gable: true, central: true },
  'arhitektura:24': { ...classical, face: 256, h: 14.5, floors: 3, portico: 4, central: true, pediment: true, stone: '#dacdb7' },
  'arhitektura:27': { ...revival, face: 101, h: 12.5, floors: 2, stone: '#d9b880', trim: '#e8d3a4', cover: '#617b6b', gable: true, cupola: true, tileTrim: true },
  'arhitektura:28': { ...revival, face: 218, h: 14.6, floors: 3, stone: '#e6c796', trim: '#f0d8aa', cover: '#4d5a5d',
    form: 'mansard', central: true, porch: true, dormers: true, pavilions: true, baseCourses: true },
  'muzei:0': { ...classical, face: 132, h: 8.6, floors: 1, portico: 4, stairs: true, cupola: true, stone: '#ddc8a9', cover: '#61786c' },
  'muzei:4': { ...revival, face: 35, h: 14, floors: 2, stone: '#a96248', trim: '#d3b696', cover: '#6d7574', form: 'foundry', bays: 5.4 },
  'muzei:6': { ...revival, face: 48, h: 7.3, floors: 2, stone: '#e4b66e', trim: '#ecdfc7', roofs: 'wings', porch: true },
  'muzei:16': { ...civic, face: 181, h: 17, floors: 3, stone: '#d5c6ae', trim: '#ede1c5', central: true, stairs: true, portico: 10, bays: 5.6 },
  'muzei:17': { ...civic, face: 272, h: 13, floors: 3, stone: '#d2bd9a', arches: true, canopy: true },
  'muzei:18': { ...classical, face: 185, h: 17, stone: '#d9cdbc', central: true, gable: true, portico: 4 },
  'muzei:19': { ...revival, face: 283, h: 8.8, floors: 2, stone: '#d9c6a8', central: true, gable: true },
  'muzei:26': { ...revival, face: 253, h: 10.5, floors: 2, stone: '#a75d49', trim: '#d9b88c', form: 'foundry' },
  'galerii:8': { ...classical, face: 308, h: 10, floors: 2, stone: '#e0cfb7', central: true, gable: true, porch: true },
  'koncertni_zali:7': { ...hall, face: 51, h: 13, roof: 'vault', stone: '#c1c7c3', cover: '#7b8a8b' },
  'teatri:2': { ...classical, face: 83, h: 15, floors: 3, form: 'mansard', central: true, portico: 4, stone: '#ead5ae' },
  'teatri:7': { ...civic, face: 278, h: 13, floors: 2, stone: '#ad8d71', canopy: true, size: [41, 28] },
  'marshruti:59': { ...civic, face: 345, h: 24, floors: 5, portico: 4, stone: '#d3c4ac' },
};

const bronze = '#575047';
const granite = '#b3aaa0';
export const monuments = {
  'pametnici:1': { face: 265, form: 'seated', width: 6.2, base: 1.8, height: 2.8, figures: 2, figure: bronze },
  'pametnici:2': { face: 46, form: 'obelisk', width: 7.1, base: 2.8, height: 7.6, stone: '#cbc1af' },
  'pametnici:3': { face: 213, form: 'bench', width: 3.6, base: 0.25, height: 1.25, figures: 2, figure: bronze },
  'pametnici:4': { face: 0, form: 'doctor', width: 6.5, base: 1.0, height: 5.2, stone: '#c9bdab' },
  'pametnici:5': { face: 311, form: 'cleric', width: 2.7, base: 1.8, height: 2.5, figure: bronze, stone: granite },
  'pametnici:6': { face: 225, form: 'book', width: 3.2, base: 1.7, height: 2.6, figure: bronze },
  'pametnici:7': { face: 259, form: 'book', width: 6, base: 1.2, height: 3.1, figures: 2, figure: '#655f53' },
  'pametnici:8': { face: 274, form: 'flight', width: 4, base: 1.2, height: 7.5, figure: '#838b88' },
  'pametnici:9': { face: 202, form: 'figure', width: 3.0, base: 2.65, height: 3.0, figure: bronze },
  'pametnici:10': { face: 4, form: 'rider', width: 7.3, base: 8.1, height: 4.8, figure: bronze, stone: '#b5a796' },
  'pametnici:11': { face: 260, form: 'tomb', width: 8.2, base: 1.05, height: 1.6, figure: bronze, stone: '#ded2bc' },
  'pametnici:12': { face: 203, form: 'obelisk', width: 6.1, base: 3.0, height: 9.6, stone: '#cfb897', medallion: true },
  'pametnici:13': { face: 268, form: 'plinth', width: 15.6, base: 9.1, height: 0, stone: '#9a9490' },
  'pametnici:14': { face: 89, form: 'sofia', width: 5.7, base: 15.8, height: 7.7, figure: '#534536', stone: '#8d7964' },
  'pametnici:15': { face: 221, form: 'bust', width: 2.4, base: 1.75, height: 1.2, figure: bronze },
  'pametnici:16': { face: 236, form: 'figure', width: 2.5, base: 1.15, height: 2.5, figure: '#525b57' },
  'pametnici:17': { face: 47, form: 'figure', width: 3.2, base: 2.1, height: 2.8, figure: bronze },
};
