// The bays for your suit, your hand tools and your scout drone. See parts.js for the shape of a bay.
import { register } from './parts.js';
export const SUIT = register({ k: 'suit', name: 'Suit', icon: 'suit', model: () => null, slots: [], parts: [], colors: [], changed() { } });
export const TOOL = register({ k: 'tool', name: 'Tools', icon: 'drill', model: () => null, slots: [], parts: [], colors: [], changed() { } });
export const DRONE = register({ k: 'drone', name: 'Drone', icon: 'ship', model: () => null, slots: [], parts: [], colors: [], changed() { } });
