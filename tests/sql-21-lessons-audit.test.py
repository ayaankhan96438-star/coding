import json
import re
import sqlite3
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
course = json.loads((ROOT / 'public' / 'sql-course.json').read_text())
database_source = (ROOT / 'public' / 'database.js').read_text()
seed_match = re.search(r'const SAMPLE_DATABASE_SQL = `([\s\S]*?)`;', database_source)
assert seed_match, 'SAMPLE_DATABASE_SQL fixture must exist'
seed_sql = seed_match.group(1)
expected = [
    'SELECT Statement',
    'WHERE Clause',
    'AND, OR, NOT Operators',
    'BETWEEN & IN',
    'Text Comparisons (=, !=, <>)',
    'LIKE Operator',
    'ORDER BY',
    'DISTINCT & LIMIT',
    'COUNT(), SUM(), AVG()',
    'MIN(), MAX()',
    'GROUP BY',
    'HAVING Clause',
    'UPDATE Statement',
    'DELETE Statement',
    'ALTER TABLE Statement',
    'INNER JOIN',
    'LEFT JOIN',
    'RIGHT JOIN',
    'FULL JOIN',
    'Subqueries',
    'Window Functions',
    'Common Table Expressions (CTE)',
]
assert [lesson['title'] for lesson in course] == expected
assert len(course) == 22
assert all(len(lesson['questions']) == 10 for lesson in course)
ids = [q['id'] for lesson in course for q in lesson['questions']]
assert len(ids) == 220 and len(set(ids)) == 220

checked = 0
for lesson in course:
    assert sum(bool(q['free']) for q in lesson['questions']) == 5, lesson['title']
    assert sum(not bool(q['free']) for q in lesson['questions']) == 5, lesson['title']
    for question in lesson['questions']:
        db = sqlite3.connect(':memory:')
        try:
            db.executescript(seed_sql)
            if question.get('type') == 'state':
                db.executescript(question['solution'])
                # Existing state questions may verify the entire database with multiple SELECTs.
                db.executescript(question['verify'])
                display = db.execute(question['displayVerify']).fetchall()
                assert display, f"{question['id']} display verification returned no result row"
            else:
                assert question['type'] == 'query', question['id']
                assert question['solution'].strip().endswith(';'), question['id']
                db.execute(question['solution']).fetchall()
            checked += 1
        finally:
            db.close()

assert checked == 220
print(f'22-lesson SQL audit passed: {checked} reference answers executed; 22 lessons; 10 questions each; five free and five Premium per lesson.')
