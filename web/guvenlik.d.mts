export const API_ORIGIN: string
export const PERMISSIONS: string
export function csp(extraConnect?: string[]): string
export function headers(extraConnect?: string[]): Record<string, string>
export function htaccess(): string
