import path from 'node:path';
import { config } from '../config.js';

// Legacy files remain readable. New uploads never write to the application filesystem.
export const privatePath = (name) => path.join(config.uploadDir, 'private', path.basename(name));
