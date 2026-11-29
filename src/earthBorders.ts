import data from './earth-borders.json';
// Natural Earth 1:110m administrative boundaries, generalized for world-scale display.
export const borders = data.map(line=>line.map(([longitude,latitude])=>({longitude,latitude})));
