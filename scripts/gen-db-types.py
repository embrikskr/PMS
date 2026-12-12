#!/usr/bin/env python3
"""Genererer src/types/database.ts (Supabase-format) fra en lokal Postgres der migrasjonene er kjørt.

Bruk:  DB=fj_test supabase/tests/run.sh && python3 scripts/gen-db-types.py fj_test
Når et ekte Supabase-prosjekt finnes, bruk heller:  npx supabase gen types typescript --project-id <id>
"""
import json, subprocess, sys

db = sys.argv[1] if len(sys.argv) > 1 else "fj_test"

def q(sql):
    out = subprocess.check_output(["sudo", "-u", "postgres", "psql", "-At", "-d", db, "-c", sql], text=True).strip()
    return json.loads(out) if out else []

enums = q("""select coalesce(json_object_agg(t.typname, (select json_agg(e.enumlabel order by e.enumsortorder) from pg_enum e where e.enumtypid = t.oid)), '{}')
  from pg_type t join pg_namespace n on n.oid = t.typnamespace where n.nspname = 'public' and t.typtype = 'e'""")

cols = q("""select coalesce(json_agg(json_build_object(
    'rel', c.relname, 'kind', c.relkind, 'name', a.attname, 'type', t.typname, 'cat', t.typcategory,
    'elem', et.typname, 'elemcat', et.typcategory, 'notnull', a.attnotnull,
    'hasdef', a.atthasdef or a.attidentity <> '', 'generated', a.attgenerated <> '' or a.attidentity = 'a'
  ) order by c.relname, a.attnum), '[]')
  from pg_attribute a
  join pg_class c on c.oid = a.attrelid join pg_namespace n on n.oid = c.relnamespace
  join pg_type t on t.oid = a.atttypid left join pg_type et on et.oid = t.typelem and t.typcategory = 'A'
  where n.nspname = 'public' and c.relkind in ('r','v') and a.attnum > 0 and not a.attisdropped""")

fks = q("""select coalesce(json_agg(json_build_object(
    'name', con.conname, 'rel', c.relname, 'cols', (select json_agg(a.attname) from unnest(con.conkey) k join pg_attribute a on a.attrelid = con.conrelid and a.attnum = k),
    'ref', rc.relname, 'refcols', (select json_agg(a.attname) from unnest(con.confkey) k join pg_attribute a on a.attrelid = con.confrelid and a.attnum = k),
    'refschema', rn.nspname,
    'one', exists (select 1 from pg_constraint u where u.conrelid = con.conrelid and u.contype in ('p','u') and u.conkey = con.conkey)
  ) order by c.relname, con.conname), '[]')
  from pg_constraint con join pg_class c on c.oid = con.conrelid join pg_namespace n on n.oid = c.relnamespace
  join pg_class rc on rc.oid = con.confrelid join pg_namespace rn on rn.oid = rc.relnamespace
  where con.contype = 'f' and n.nspname = 'public'""")

funcs = q("""select coalesce(json_agg(json_build_object('name', p.proname, 'args', p.proargnames, 'argtypes',
      (select json_agg(t.typname order by o) from unnest(p.proargtypes) with ordinality as x(oid, o) join pg_type t on t.oid = x.oid),
      'ret', rt.typname, 'retset', p.proretset, 'nargs', p.pronargs, 'ndefaults', p.pronargdefaults) order by p.proname), '[]')
  from pg_proc p join pg_namespace n on n.oid = p.pronamespace join pg_type rt on rt.oid = p.prorettype
  where n.nspname = 'public' and p.prokind = 'f' and rt.typname <> 'trigger'
    and p.proname not in ('set_updated_at') and not exists (select 1 from pg_depend d where d.objid = p.oid and d.deptype = 'e')""")

NUM = {"int2", "int4", "int8", "float4", "float8", "numeric", "oid"}
def ts(typ, cat, elem=None, elemcat=None):
    if cat == "A":
        inner = ts(elem, elemcat)
        return f"({inner})[]" if "|" in inner else f"{inner}[]"
    if typ in enums: return f'Database["public"]["Enums"]["{typ}"]'
    if typ in NUM: return "number"
    if typ == "bool": return "boolean"
    if typ in ("json", "jsonb"): return "Json"
    if typ == "void": return "undefined"
    return "string"

rels = {}
for c in cols:
    rels.setdefault((c["rel"], c["kind"]), []).append(c)

def rel_block(name, kind, columns):
    rel_fks = [f for f in fks if f["rel"] == name]
    out = [f"      {name}: {{", "        Row: {"]
    for c in columns:
        t = ts(c["type"], c["cat"], c["elem"], c["elemcat"])
        nullable = kind == "v" or not c["notnull"]
        out.append(f"          {c['name']}: {t}{' | null' if nullable else ''}")
    out.append("        }")
    if kind == "r":
        for section in ("Insert", "Update"):
            out.append(f"        {section}: {{")
            for c in columns:
                t = ts(c["type"], c["cat"], c["elem"], c["elemcat"])
                if c["generated"]:
                    out.append(f"          {c['name']}?: never")
                    continue
                optional = section == "Update" or c["hasdef"] or not c["notnull"]
                out.append(f"          {c['name']}{'?' if optional else ''}: {t}{'' if c['notnull'] else ' | null'}")
            out.append("        }")
    out.append("        Relationships: [")
    for f in rel_fks:
        if f["refschema"] != "public": continue
        out.append("          {")
        out.append(f'            foreignKeyName: "{f["name"]}"')
        out.append(f'            columns: {json.dumps(f["cols"])}')
        out.append(f'            isOneToOne: {"true" if f["one"] else "false"}')
        out.append(f'            referencedRelation: "{f["ref"]}"')
        out.append(f'            referencedColumns: {json.dumps(f["refcols"])}')
        out.append("          },")
    out.append("        ]")
    out.append("      }")
    return out

lines = [
    "// AUTOGENERERT av scripts/gen-db-types.py fra supabase/migrations. Ikke rediger for hånd.",
    "",
    "export type Json = string | number | boolean | null | { [key: string]: Json | undefined } | Json[]",
    "",
    "export type Database = {",
    "  public: {",
    "    Tables: {",
]
for (name, kind), columns in sorted(rels.items()):
    if kind == "r": lines += rel_block(name, kind, columns)
lines += ["    }", "    Views: {"]
for (name, kind), columns in sorted(rels.items()):
    if kind == "v": lines += rel_block(name, kind, columns)
lines += ["    }", "    Functions: {"]
seen = set()
for f in funcs:
    if f["name"] in seen: continue
    seen.add(f["name"])
    names = f["args"] or []
    types = f["argtypes"] or []
    args = []
    for i, t in enumerate(types):
        optional = i >= f["nargs"] - f["ndefaults"]
        nm = names[i] if i < len(names) and names[i] else f"arg{i}"
        args.append(f"{nm}{'?' if optional else ''}: {ts(t.lstrip('_'), 'A' if t.startswith('_') else ('E' if t in enums else ''), t.lstrip('_'), 'E')}")
    ret = ts(f["ret"], "")
    if f["ret"] in rels.get((f["ret"], "r"), []) or (f["ret"], "r") in rels:
        ret = f'Database["public"]["Tables"]["{f["ret"]}"]["Row"]'
    if f["retset"]: ret += "[]"
    lines.append(f"      {f['name']}: {{ Args: {{ {'; '.join(args)} }}{' ' if not args else ''}; Returns: {ret} }}".replace("{  }", "Record<PropertyKey, never>").replace("{ Args: Record<PropertyKey, never> ;", "{ Args: Record<PropertyKey, never>;"))
lines += ["    }", "    Enums: {"]
for name, vals in sorted(enums.items()):
    lines.append(f"      {name}: {' | '.join(json.dumps(v) for v in vals)}")
lines += ["    }", "    CompositeTypes: {", "      [_ in never]: never", "    }", "  }", "}", ""]
lines += [
    'type PublicSchema = Database["public"]',
    'export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"]',
    'export type TablesInsert<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Insert"]',
    'export type TablesUpdate<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Update"]',
    'export type Views<T extends keyof PublicSchema["Views"]> = PublicSchema["Views"][T]["Row"]',
    'export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T]',
    "",
]
import os
os.makedirs("src/types", exist_ok=True)
open("src/types/database.ts", "w").write("\n".join(lines))
print("skrev src/types/database.ts:", len(rels), "relasjoner,", len(enums), "enums,", len(seen), "funksjoner")
