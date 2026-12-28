"""Export the public catalog, never vote records."""
import json, sqlite3, pathlib
data=json.loads(pathlib.Path('public/catalog.json').read_text())
target=pathlib.Path('atlas.sqlite')
if target.exists():target.unlink()
with sqlite3.connect(target) as db:
 db.execute('PRAGMA foreign_keys=ON')
 db.execute('create table activities(name text primary key, percent real, hours real)')
 db.execute('create table tasks(id text primary key,task text,field text,ballot text,icon text,user text,test text,remaining text,approach text,source text,price text,scope text,url text,activity text references activities(name))')
 db.execute('create table metadata(key text primary key,value text)')
 for group in ['activities','tasks']:
  for row in data[group]:
   keys=','.join(row)
   db.execute(f"insert into {group} ({keys}) values ({','.join('?'*len(row))})",list(row.values()))
 db.executemany('insert into metadata values (?,?)',[(k,v) for k,v in data.items() if k not in ('tasks','activities')])
