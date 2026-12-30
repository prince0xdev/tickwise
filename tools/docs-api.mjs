/**
 * pnpm docs:api: writes the list of routes shown at /docs/api-reference, from the contract.
 * A test fails when the list no longer matches the contract.
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { parse } from 'yaml';

const CONTRACT = new URL('../packages/contract/openapi.yaml', import.meta.url);
export const TARGET = fileURLToPath(new URL('../apps/web/content/api.json', import.meta.url));
const METHODS = ['get', 'post', 'put', 'patch', 'delete'];

export function routes(contract = parse(readFileSync(CONTRACT, 'utf8'))) {
  const follow = (node) => (node?.$ref ? follow(node.$ref.split('/').slice(1).reduce((at, key) => at[key], contract)) : node ?? {});
  const typeOf = (raw) => {
    const schema = follow(raw), options = schema.oneOf ?? schema.anyOf;
    if (options) return [...new Set(options.map(typeOf))].join(' or ');
    if (schema.enum) return schema.enum.map((value) => (value === null ? 'null' : String(value))).join(', ');
    const type = [schema.type ?? 'object'].flat().join(' or ');
    return schema.type === 'array' ? `list of ${typeOf(schema.items)}` : schema.format ? `${type} (${schema.format})` : type;
  };
  const field = (name, schema, required, about = follow(schema).description) => ({ name, type: typeOf(schema), required: Boolean(required), ...(about && { about }) });
  const fields = (raw) => {
    const schema = follow(raw), parts = [schema, ...(schema.allOf ?? []).map(follow)];
    return parts.flatMap((part) => Object.entries(part.properties ?? {}).map(([name, value]) => field(name, value, part.required?.includes(name))));
  };
  /** Who may call it: everyone, a signed-in person on the website, or a key with this permission. */
  const access = (route) => {
    const security = route.security ?? contract.security ?? [];
    if (!security.length || security.some((way) => !Object.keys(way).length)) return 'public';
    return route['x-required-scope'] ?? (security.every((way) => 'session' in way) ? 'session' : 'key');
  };
  const all = Object.entries(contract.paths).flatMap(([path, item]) => METHODS.filter((method) => item[method]).map((method) => {
    const route = item[method], content = follow(route.requestBody).content ?? {};
    return {
      tag: route.tags[0], method: method.toUpperCase(), path, about: route.summary, version: route['x-tickwise-version'], access: access(route),
      params: [...(item.parameters ?? []), ...(route.parameters ?? [])].map(follow).map((param) => field(param.name, param.schema, param.required, param.description)),
      body: fields(Object.values(content)[0]?.schema),
    };
  }));
  return contract.tags.map(({ name }) => ({ name, routes: all.filter((route) => route.tag === name).map(({ tag: _, ...route }) => route) })).filter((group) => group.routes.length);
}

/** One route per line, so a change stays easy to read. */
export const text = () => `[\n${routes().map((group) => ` { "name": ${JSON.stringify(group.name)}, "routes": [\n${group.routes.map((route) => `  ${JSON.stringify(route)}`).join(',\n')}\n ] }`).join(',\n')}\n]\n`;

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  writeFileSync(TARGET, text());
  console.log('apps/web/content/api.json is up to date.');
}
