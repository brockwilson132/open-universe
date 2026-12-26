// The rover's bay: its slots, its parts and what they do. See parts.js for the shape of a bay.
import { register } from './parts.js';
export const BAY = register({ k: 'rover', name: 'Rover', icon: 'rover', model: () => null, slots: [], parts: [], colors: [], changed() { } });
