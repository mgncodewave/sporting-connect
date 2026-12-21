import { SetMetadata } from '@nestjs/common';
import { IS_PUBLIC } from './tokens.js';

/** Opt a route out of the global JWT guard (deny by default). */
export const Public = () => SetMetadata(IS_PUBLIC, true);
