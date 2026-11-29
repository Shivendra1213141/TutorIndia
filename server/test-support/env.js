import fs from 'node:fs';
import dotenv from 'dotenv';

// Tests use tracked example values, never private local or deployment credentials.
export const environmentFixture = dotenv.parse(fs.readFileSync(new URL('../.env.example', import.meta.url)));
Object.assign(process.env, environmentFixture, { NODE_ENV: 'test' });
