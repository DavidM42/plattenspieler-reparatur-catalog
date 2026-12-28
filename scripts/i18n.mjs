// Erzeugt src/lib/paraglide aus messages/*.json. Vite macht das selbst, die Typprüfung braucht es vorher.
import { compile } from '@inlang/paraglide-js';
import { paraglide } from '../paraglide.config.js';

await compile(paraglide);
