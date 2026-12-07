import { SetMetadata } from '@nestjs/common';

export const IS_PUBLIC_KEY = 'isPublic';
/** Marks a route as reachable without a staff JWT (customer QR app, health, payments webhook). */
export const Public = () => SetMetadata(IS_PUBLIC_KEY, true);
