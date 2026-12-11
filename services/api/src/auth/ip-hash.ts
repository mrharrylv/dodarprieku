/** Keyed hash of an IP for rate-limit keys: the raw address is never stored. */
import { createHmac } from 'node:crypto'

export const hashIp = (ip: string, key: string): string => createHmac('sha256', key).update(`ip:${ip}`).digest('hex')
