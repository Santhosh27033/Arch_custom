// Simulated smart-home atmospheres. Nothing here talks to real devices.
const Z = { living: 0, kitchen: 0, bedroom: 0, bath: 0, garden: 0, facade: 0, pool: 0, fire: 0, curtains: 0, doors: 0, garage: 0, auto: false };
export const SCENES = {
  morning: { label: 'Morning', time: 7.6, home: { ...Z, kitchen: .35, bath: .4, doors: 1 } }, relax: { label: 'Relax', time: 17.75, home: { ...Z, living: .45, kitchen: .25, fire: 1, facade: .5, garden: .6, pool: .6, doors: 1 } }, dinner: { label: 'Dinner', time: 18.7, home: { ...Z, living: .4, kitchen: .8, fire: .8, facade: .7, garden: .8, pool: .7 } },
  evening: { label: 'Evening', time: 19.1, home: { ...Z, living: .85, kitchen: .7, bedroom: .6, bath: .4, fire: 1, facade: .85, garden: .9, pool: .9 } }, cinema: { label: 'Cinema', time: 20.5, home: { ...Z, living: .10, fire: .5, curtains: 1, garden: .4, facade: .25, pool: .3 } }, night: { label: 'Night', time: 22, home: { ...Z, living: .08, bedroom: .18, garden: .45, facade: .2, pool: .35, curtains: .6 } }, off: { label: 'All off', home: { ...Z } },
};
export const CIRCUITS = [['living', 'Living room'], ['kitchen', 'Kitchen & dining'], ['bedroom', 'Bedrooms'], ['bath', 'Bathrooms & gym'], ['facade', 'Facade'], ['garden', 'Garden path'], ['pool', 'Pool'], ['fire', 'Fireplace & firepit']];
export const MOTION = [['curtains', 'Curtains', 'Closed', 'Open'], ['doors', 'Sliding glass doors', 'Open', 'Closed'], ['garage', 'Garage door', 'Open', 'Closed']];
