import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
const derive = promisify(scrypt);

export async function hashSecret(secret) {
  const salt = randomBytes(16);
  return `${salt.toString('base64url')}.${(await derive(secret, salt, 32)).toString('base64url')}`;
}
const DUMMY = `${Buffer.alloc(16).toString('base64url')}.${Buffer.alloc(32).toString('base64url')}`;
/** Always does the same work, so timing does not show whether the account exists. */
export async function checkSecret(secret, stored) {
  const [salt, key] = (stored ?? DUMMY).split('.').map(s => Buffer.from(s, 'base64url'));
  return timingSafeEqual(await derive(String(secret), salt, 32), key) && stored != null;
}
export const newToken = () => randomBytes(32).toString('base64url');
export const tokenHash = t => createHash('sha256').update(t).digest('hex');

export const PICTURES = ['star', 'sun', 'moon', 'leaf', 'fish', 'cactus', 'rocket', 'bell', 'drop', 'key', 'cloud', 'heart'];
const WORDS = `amber apple arrow aspen badge bagel banjo basil beach beaver berry bison blaze bloom brass bread brick brook brush cabin camel candy canoe cedar chalk cheer chess cider cliff cloud clover cobra comet coral crane creek crown daisy delta denim diver dolphin dune eagle earth ember fern field finch flame flute forest fossil frost garden gecko ginger glacier globe grape grove guitar harbor hazel hiker honey horse igloo island ivory jacket jelly jungle kayak kettle kitten koala ladder lagoon lemon lilac lizard llama lotus magnet mango maple marble meadow melon mesa mint monkey mosaic moth nectar noodle ocean olive onion orbit orchid otter owl paddle panda paper parrot peach pebble pecan pepper piano pine planet plum pocket pony poppy prairie puzzle quartz quilt rabbit radar raven ribbon river robin rocket saddle sail salsa sandal shell silver sketch slate spark spruce squid stone storm summit sunny sweater table tiger timber toast trail tulip tunnel turtle valley velvet violet wagon walnut water whale willow window winter yarn zebra`.split(/\s+/);
const pick = list => list[randomInt(list.length)];
export const newPassphrase = () => `${pick(WORDS)}-${pick(WORDS)}-${pick(WORDS)}`;
export const newPictures = () => Array.from({ length: 4 }, () => pick(PICTURES)).join('-');
/** Letters and digits that are not easily mixed up. */
export const newCode = (n = 6) => Array.from({ length: n }, () => pick([...'ABCDEFGHJKMNPQRSTUVWXYZ23456789'])).join('');
/** What a child may type for a passphrase: any case, spaces or dashes. */
export const tidySecret = s => String(s ?? '').trim().toLowerCase().replace(/[\s_-]+/g, '-');

/**
 * Slows down guessing. One account locks after 8 wrong tries, for longer each time.
 * The limit for an address is high, because a whole class shares one school address.
 */
export function guard({ now = Date.now, perAccount = 8, perAddress = 400 } = {}) {
  const seen = new Map(), WINDOW = 15 * 60e3;
  const get = k => { let e = seen.get(k); if (!e || (e.until < now() && now() - e.last > WINDOW * 4)) seen.set(k, e = { n: 0, locks: 0, until: 0, last: now() }); return e; };
  const sweep = setInterval(() => { for (const [k, e] of seen) if (now() - e.last > WINDOW * 4 && e.until < now()) seen.delete(k); }, WINDOW); sweep.unref();
  return {
    /** Seconds to wait, or 0. */
    wait: (account, address) => Math.ceil(Math.max(0, get('u:' + account).until - now(), get('a:' + address).until - now()) / 1000),
    fail(account, address) {
      for (const [k, max] of [['u:' + account, perAccount], ['a:' + address, perAddress]]) { const e = get(k); e.last = now(); if (++e.n >= max) { e.n = 0; e.until = now() + Math.min(60, 2 * 2 ** e.locks++) * 60e3; } }
    },
    clear: account => seen.delete('u:' + account),
  };
}
