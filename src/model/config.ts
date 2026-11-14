// The app's settings, kept in Potok's config (one value that only editors
// save): who reads the counts, who enters flyers, who keeps the streets and
// numbers, and who sees each address's history. The rules of the collections
// come from these roles, so Potok checks every read and write against them.

import type { PotokConfigData, PotokRoleKey, PotokRule } from '../potok';

/** Streets with their numbers: one value per save of a street, the newest counts. */
export const ADDRESSES = 'addresses';
/** Flyers left at an address: one value per entry, negative for a correction. */
export const DROPS = 'drops';
/**
 * Holds no values. Its rule reads only for the history roles, so Potok tells
 * through `caps` whether the viewer holds one of them (editors always do).
 */
export const HISTORY = 'history';

export type Permission = 'read' | 'enter' | 'addresses' | 'history';
export const PERMISSIONS: Permission[] = ['read', 'enter', 'addresses', 'history'];

export type Roles = Record<Permission, PotokRoleKey[]>;

export type Settings = { roles: Roles };

const DEFAULT_ROLES: Roles = {
  read: ['everyone'],
  enter: ['everyone'],
  addresses: ['admin'],
  history: ['admin'],
};

export function defaultSettings(): Settings {
  return { roles: structuredClone(DEFAULT_ROLES) };
}

function roleKeys(value: unknown, fallback: PotokRoleKey[]): PotokRoleKey[] {
  if (!Array.isArray(value)) return [...fallback];
  const keys = value.filter((key): key is string => typeof key === 'string' && key.trim() !== '');
  return keys.length > 0 ? [...new Set(keys)].slice(0, 50) : [...fallback];
}

/** What a config holds, made safe to use: anything missing or wrong takes its default. */
export function fromConfigData(data: unknown): Settings {
  const raw = (data && typeof data === 'object' ? data : {}) as Record<string, unknown>;
  const roles = (raw.roles && typeof raw.roles === 'object' ? raw.roles : {}) as Record<string, unknown>;

  return {
    roles: {
      read: roleKeys(roles.read, DEFAULT_ROLES.read),
      enter: roleKeys(roles.enter, DEFAULT_ROLES.enter),
      addresses: roleKeys(roles.addresses, DEFAULT_ROLES.addresses),
      history: roleKeys(roles.history, DEFAULT_ROLES.history),
    },
  };
}

const union = (...lists: PotokRoleKey[][]) => [...new Set(lists.flat())];

/**
 * Everyone reads the streets, the address roles write them. The flyer roles
 * write entries, and whoever reads the counts or the history reads every
 * entry: a count is made from the entries. The history marker holds nothing
 * and takes nothing.
 */
export function rulesFor(settings: Settings): Record<string, PotokRule> {
  const { read, enter, addresses, history } = settings.roles;

  return {
    [ADDRESSES]: { write: addresses, read: ['everyone'] },
    [DROPS]: { write: enter, read: union(read, history) },
    [HISTORY]: { write: ['admin'], read: history, open: false },
  };
}

export function toConfigData(settings: Settings): PotokConfigData {
  const roles: Roles = {
    read: roleKeys(settings.roles.read, DEFAULT_ROLES.read),
    enter: roleKeys(settings.roles.enter, DEFAULT_ROLES.enter),
    addresses: roleKeys(settings.roles.addresses, DEFAULT_ROLES.addresses),
    history: roleKeys(settings.roles.history, DEFAULT_ROLES.history),
  };

  return { v: 1, roles, rules: rulesFor({ roles }) };
}
