"""Reproducible local-only PostgreSQL rollback; never connects to the managed database."""
from pathlib import Path
import os,subprocess
root=Path(__file__).resolve().parents[2]
def read(path):return (root/path).read_text()
fixture=read('src/test/practice-contacts-local-fixtures.sql').replace("created_by uuid DEFAULT auth.uid(),archived_at timestamptz);","created_by uuid DEFAULT auth.uid(),archived_at timestamptz,UNIQUE(id,school_id));",1)
company=read('drizzle/migrations/0106_practice_employers_phase_two.sql');a=company.index('CREATE FUNCTION public.practice_employer_company');b=company.index('CREATE FUNCTION public.practice_employer_rows_validate',a)
original=read('drizzle/migrations/0114_practice_employer_import_formula_guard.sql').replace('CREATE OR REPLACE FUNCTION','CREATE FUNCTION')
setup='BEGIN;\n'+fixture+company[a:b]+original+read('.lovable/plan/practice-contacts-schema.sql')+read('.lovable/plan/practice-contacts-create.sql')+read('.lovable/plan/practice-dual-contacts.sql')
test=read('src/test/practice-dual-contacts-transaction.sql').split('BEGIN;',1)[1]
env={**os.environ,'PGHOST':'127.0.0.1','PGPORT':'55439','PGUSER':'nobody','PGDATABASE':'postgres','PGSSLMODE':'disable'}
subprocess.run(['psql','-X','-v','ON_ERROR_STOP=1'],input=setup+'\n'+test,text=True,env=env,check=True)
