/** Reads the API contract and compares answers with it. */
import { readFileSync } from 'node:fs';
import { parse } from 'yaml';

export const readContract = () => parse(readFileSync(new URL('../packages/contract/openapi.yaml', import.meta.url), 'utf8'));

export const resolved = (contract, node) => (node?.$ref ? resolved(contract, node.$ref.split('/').slice(1).reduce((found, key) => found[key], contract)) : node);

const FORMATS = {
  uuid: [/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/, 'a UUID'],
  date: [/^\d{4}-\d{2}-\d{2}$/, 'a day, YYYY-MM-DD'],
  'date-time': [/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?(Z|\+00:00)$/, 'a UTC date, such as 2027-02-10T15:00:00Z'],
};

/** What differs between a value and a schema of the contract. Empty when it follows it. */
export function gaps(contract, given, value, at = 'answer') {
  const schema = resolved(contract, given), options = schema.oneOf ?? schema.anyOf;
  if (options) {
    const found = options.map((option) => gaps(contract, option, value, at));
    if (found.some((list) => !list.length)) return [];
    return value !== null && typeof value === 'object' ? found.sort((a, b) => a.length - b.length)[0] : [`${at} has none of the possible shapes`];
  }
  const types = [schema.type ?? []].flat();
  const type = value === null ? 'null' : Array.isArray(value) ? 'array' : Number.isInteger(value) && types.includes('integer') ? 'integer' : typeof value;
  if (types.length && !types.includes(type)) return [`${at} is ${value === undefined ? 'missing' : type === 'null' ? 'null' : `of type ${type}`}, expected ${types.join(' or ')}`];
  if (value === null) return [];
  if (schema.enum && !schema.enum.includes(value)) return [`${at} is "${value}", expected one of: ${schema.enum.join(', ')}`];
  if (schema.pattern && !new RegExp(schema.pattern).test(value)) return [`${at} doesn't match ${schema.pattern}`];
  const format = type === 'string' && FORMATS[schema.format];
  if (format && !format[0].test(value)) return [`${at} is "${value}", expected ${format[1]}`];
  if (type === 'array') return value.flatMap((item, index) => gaps(contract, schema.items ?? {}, item, `${at}[${index}]`));
  if (type !== 'object' || !schema.properties) return [];
  return [
    ...(schema.required ?? []).filter((key) => value[key] === undefined).map((key) => `${at}.${key} is missing`),
    ...(schema.additionalProperties ? [] : Object.keys(value)).filter((key) => !schema.properties[key]).map((key) => `${at}.${key} isn't in the contract`),
    ...Object.entries(value).flatMap(([key, item]) => (schema.properties[key] && item !== undefined ? gaps(contract, schema.properties[key], item, `${at}.${key}`) : [])),
  ];
}
