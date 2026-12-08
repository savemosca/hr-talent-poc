#!/usr/bin/env python3
"""Convert a TalentFlow .xlsx Data sheet to a locally importable UTF-8 CSV."""

import argparse
import csv
import math
import posixpath
import re
import sys
import unicodedata
import zipfile
from datetime import date, timedelta
from pathlib import Path
from xml.etree import ElementTree as ET

MAIN = '{http://schemas.openxmlformats.org/spreadsheetml/2006/main}'
REL = '{http://schemas.openxmlformats.org/officeDocument/2006/relationships}'
PKG = '{http://schemas.openxmlformats.org/package/2006/relationships}'
REQUIRED = ('id', 'name', 'role', 'department', 'tenure_years', 'job_description',
            'career_path', 'next_role', 'type', 'skill', 'initial', 'current',
            'weight', 'development_action')
ALIASES = {'nome': 'name', 'ruolo': 'role', 'reparto': 'department',
           'anzianita_anni': 'tenure_years', 'percorso': 'career_path',
           'prossimo_ruolo': 'next_role', 'tipo': 'type', 'iniziale': 'initial',
           'attuale': 'current', 'peso': 'weight', 'azione_sviluppo': 'development_action'}
PERSON_FIELDS = ('name', 'role', 'department', 'tenure_years', 'job_description',
                 'career_path', 'next_role', 'aspiration', 'availability', 'age', 'level', 'cost_center')
SCORE_MIN, SCORE_MAX = 1, 4
# Employee format: one row per person. Titles must match js/framework.js (checked by the tests).
EMPLOYEE_COLUMNS = ('Nome', 'Età', 'Ruolo', 'Livello', 'Centro di costo', 'Reparto', 'Job description')
SKILLS = {
    'Soft': ('Leadership & People Management', 'Effective Communication', 'Teamwork & Collaboration',
             'Problem Solving', 'Decision Making', 'Adaptability & Change Management', 'Results Orientation',
             'Conflict Management', 'Emotional Intelligence', 'Organizational Awareness'),
    'Hard': ('Mechanical and electromechanical assembly', 'Technical drawing interpretation',
             'Use of hand, power, and pneumatic tools', 'Quality control and measurement techniques',
             'Functional product testing', 'ERP/MES systems operation', 'Lean Manufacturing and 5S',
             'Health and safety compliance', 'Troubleshooting and defect resolution',
             'Production documentation and reporting'),
}
SCORE_COLUMNS = tuple(f'{kind} {phase} - {skill}' for kind, skills in SKILLS.items()
                      for phase in ('iniziale', 'attuale') for skill in skills)
OPTIONAL_COLUMNS = ('Matricola', 'Percorso di carriera', 'Prossimo ruolo', 'Aspirazione', 'Disponibilità',
                    'Data valutazione iniziale', 'Data valutazione attuale', 'Valutatore')
EMPLOYEE_DATES = ('Data valutazione iniziale', 'Data valutazione attuale')
DATE_FIELDS = ('initial_date', 'current_date', 'development_due')


class ConversionError(Exception):
    """A readable error caused by the source workbook or its contents."""


def column_index(reference):
    match = re.fullmatch(r'([A-Za-z]+)[1-9][0-9]*', reference or '')
    if not match:
        raise ConversionError(f'Invalid cell reference: {reference!r}')
    value = 0
    for char in match.group(1).upper():
        value = value * 26 + ord(char) - ord('A') + 1
    return value - 1


def read_workbook(path, sheet_name):
    try:
        with zipfile.ZipFile(path) as archive:
            workbook = ET.fromstring(archive.read('xl/workbook.xml'))
            properties = workbook.find(MAIN + 'workbookPr')
            date_1904 = properties is not None and properties.get('date1904', '').lower() in ('1', 'true')
            sheet = next((s for s in workbook.findall(f'.//{MAIN}sheet') if s.get('name') == sheet_name), None)
            sheets = workbook.findall(f'.//{MAIN}sheet')
            # HR exports usually have a single sheet with an arbitrary name.
            if sheet is None and sheet_name == 'Data' and len(sheets) == 1:
                sheet = sheets[0]
            if sheet is None:
                raise ConversionError(f'Sheet {sheet_name!r} not found. Use --sheet to select another sheet.')
            relationship_id = sheet.get(REL + 'id')
            relations = ET.fromstring(archive.read('xl/_rels/workbook.xml.rels'))
            relation = next((r for r in relations.findall(PKG + 'Relationship') if r.get('Id') == relationship_id), None)
            if relation is None or relation.get('TargetMode') == 'External':
                raise ConversionError('The worksheet reference is missing or external.')
            target = relation.get('Target', '')
            sheet_path = posixpath.normpath(target.lstrip('/') if target.startswith('/') else posixpath.join('xl', target))
            if not sheet_path.startswith('xl/'):
                raise ConversionError('The worksheet reference is invalid.')
            root = ET.fromstring(archive.read(sheet_path))
            shared = []
            if 'xl/sharedStrings.xml' in archive.namelist():
                strings = ET.fromstring(archive.read('xl/sharedStrings.xml'))
                shared = [''.join(part.text or '' for part in item.iter(MAIN + 't'))
                          for item in strings.findall(MAIN + 'si')]
            rows = []
            for row in root.findall(f'.//{MAIN}sheetData/{MAIN}row'):
                cells = {}
                for cell in row.findall(MAIN + 'c'):
                    index = column_index(cell.get('r'))
                    cell_type = cell.get('t', 'n')
                    raw = cell.find(MAIN + 'v')
                    formula = cell.find(MAIN + 'f')
                    if formula is not None and (raw is None or raw.text is None):
                        raise ConversionError(f"Formula {cell.get('r')} has no cached value. Open the workbook in Excel, recalculate and save it.")
                    if cell_type == 'e':
                        raise ConversionError(f"Excel error in cell {cell.get('r')}: {raw.text if raw is not None else 'unknown'}")
                    if cell_type == 'inlineStr':
                        value = ''.join(part.text or '' for part in cell.iter(MAIN + 't'))
                    elif raw is None or raw.text is None:
                        value = ''
                    elif cell_type == 's':
                        try:
                            value = shared[int(raw.text)]
                        except (ValueError, IndexError):
                            raise ConversionError(f"Invalid shared text in cell {cell.get('r')}.") from None
                    elif cell_type == 'b':
                        value = 'TRUE' if raw.text == '1' else 'FALSE'
                    else:
                        value = raw.text
                    cells[index] = value
                if cells and any(str(value).strip() for value in cells.values()):
                    rows.append([cells.get(i, '') for i in range(max(cells) + 1)])
            return rows, date_1904
    except (zipfile.BadZipFile, KeyError, ET.ParseError) as error:
        raise ConversionError(f'Could not read the .xlsx workbook: {error}') from error


def number(value, row, label):
    try:
        result = float(value.replace(',', '.'))
    except ValueError:
        raise ConversionError(f'Row {row}: {label} must be a number.') from None
    if not math.isfinite(result):
        raise ConversionError(f'Row {row}: {label} must be a finite number.')
    return result


def date_value(value, date_1904, row, label):
    if not value:
        return ''
    try:
        if re.fullmatch(r'\d+(?:\.\d+)?', value):
            serial = float(value)
            if not serial.is_integer() or serial < 0 or (not date_1904 and serial == 60):
                raise ValueError('unsupported Excel date')
            if date_1904:
                converted = date(1904, 1, 1) + timedelta(days=int(serial))
            else:
                base = date(1899, 12, 31) if serial < 60 else date(1899, 12, 30)
                converted = base + timedelta(days=int(serial))
            return converted.isoformat()
        italian = re.fullmatch(r'(\d{1,2})[/.-](\d{1,2})[/.-](\d{4})', value)
        if italian:
            return date(int(italian[3]), int(italian[2]), int(italian[1])).isoformat()
        if not re.fullmatch(r'\d{4}-\d{2}-\d{2}', value):
            raise ValueError('expected ISO date')
        return date.fromisoformat(value).isoformat()
    except (ValueError, OverflowError):
        raise ConversionError(f'Row {row}: {label} must be a valid date (YYYY-MM-DD or an Excel date).') from None


def normalize_rows(rows, date_1904):
    if len(rows) < 2:
        raise ConversionError('The selected sheet has no data rows.')
    names = [ALIASES.get(str(v).strip().lower(), str(v).strip().lower()) for v in rows[0]]
    while names and not names[-1]:
        names.pop()
    if not all(names):
        raise ConversionError('Every column inside the data table must have a header.')
    if len(names) != len(set(names)):
        raise ConversionError('Duplicate column names are not supported.')
    missing = [name for name in REQUIRED if name not in names]
    if missing:
        raise ConversionError('Missing required columns: ' + ', '.join(missing))
    output, people = [], {}
    for row_number, values in enumerate(rows[1:], start=2):
        values = [str(v).strip() for v in values]
        if len(values) > len(names) and any(values[len(names):]):
            raise ConversionError(f'Row {row_number}: data exists beyond the last header.')
        item = {name: values[i] if i < len(values) else '' for i, name in enumerate(names)}
        if not item['id'] or not item['name'] or not item['department'] or not item['skill']:
            raise ConversionError(f'Row {row_number}: ID, name, department and skill are required.')
        item['type'] = item['type'].lower()
        if item['type'] not in ('soft', 'hard'):
            raise ConversionError(f'Row {row_number}: type must be soft or hard.')
        for field in ('initial', 'current'):
            if item[field] and not SCORE_MIN <= number(item[field], row_number, field) <= SCORE_MAX:
                raise ConversionError(f'Row {row_number}: {field} must be between 1 and 4.')
        if number(item['weight'], row_number, 'weight') <= 0:
            raise ConversionError(f'Row {row_number}: weight must be greater than zero.')
        if item.get('target') and not SCORE_MIN <= number(item['target'], row_number, 'target') <= SCORE_MAX:
            raise ConversionError(f'Row {row_number}: target must be between 1 and 4.')
        for field in DATE_FIELDS:
            if field in item:
                item[field] = date_value(item[field], date_1904, row_number, field)
        if item.get('history'):
            previous = ''
            for entry in item['history'].split('|'):
                parts = entry.strip().split(':')
                if len(parts) != 2 or not re.fullmatch(r'\d{4}-\d{2}-\d{2}', parts[0]):
                    raise ConversionError(f'Row {row_number}: history must use YYYY-MM-DD:score entries separated by |.')
                day = date_value(parts[0], date_1904, row_number, 'history')
                if day <= previous or not SCORE_MIN <= number(parts[1], row_number, 'history score') <= SCORE_MAX:
                    raise ConversionError(f'Row {row_number}: history dates must increase and scores must be between 1 and 4.')
                previous = day
        identity = tuple(item.get(field, '') for field in PERSON_FIELDS)
        person = people.setdefault(item['id'], {'identity': identity, 'skills': set(), 'types': set()})
        if person['identity'] != identity:
            raise ConversionError(f"Row {row_number}: inconsistent person details for ID {item['id']}.")
        skill_key = (item['type'], item['skill'])
        if skill_key in person['skills']:
            raise ConversionError(f"Row {row_number}: duplicate skill for ID {item['id']}.")
        person['skills'].add(skill_key)
        person['types'].add(item['type'])
        output.append([item[name] for name in names])
    for person_id, person in people.items():
        if person['types'] != {'soft', 'hard'}:
            raise ConversionError(f'ID {person_id}: at least one soft skill and one hard skill are required.')
    return names, output, len(people)


def header_key(title):
    """Compare headers without case, accents, spaces or punctuation, like the dashboard."""
    plain = ''.join(c for c in unicodedata.normalize('NFD', str(title)) if not unicodedata.combining(c))
    return re.sub(r'[^a-z0-9]+', '_', plain.lower()).strip('_')


def is_employee_format(header):
    return not {'skill', 'type', 'tipo'} & {header_key(title) for title in header}


def normalize_employees(rows, date_1904):
    """Validate the one-row-per-employee format, keeping its columns."""
    if len(rows) < 2:
        raise ConversionError('The selected sheet has no data rows.')
    # Other accepted titles, as in the dashboard.
    aliases = {'name': 'nome', 'nominativo': 'nome', 'cognome_e_nome': 'nome', 'surname': 'cognome', 'age': 'eta',
               'role': 'ruolo', 'level': 'livello', 'cost_center': 'centro_di_costo', 'centro_costo': 'centro_di_costo',
               'department': 'reparto', 'id': 'matricola', 'id_dipendente': 'matricola',
               'codice_dipendente': 'matricola', 'percorso': 'percorso_di_carriera',
               'career_path': 'percorso_di_carriera', 'next_role': 'prossimo_ruolo', 'aspiration': 'aspirazione',
               'availability': 'disponibilita', 'initial_date': 'data_valutazione_iniziale',
               'current_date': 'data_valutazione_attuale', 'assessor': 'valutatore',
               'tenure_years': 'anzianita_anni'}
    known = {header_key(title) for title in EMPLOYEE_COLUMNS + SCORE_COLUMNS + OPTIONAL_COLUMNS}
    known |= {'cognome', 'anzianita_anni'}
    all_keys = [aliases.get(header_key(title), header_key(title)) for title in rows[0]]
    # Columns the dashboard does not use are dropped, so other personal data is not copied to the CSV.
    kept = [i for i, key in enumerate(all_keys) if key in known]
    keys = [all_keys[i] for i in kept]
    titles = [str(rows[0][i]).strip() for i in kept]
    if len(keys) != len(set(keys)):
        raise ConversionError('Duplicate column names are not supported.')
    missing = [title for title in EMPLOYEE_COLUMNS + SCORE_COLUMNS if header_key(title) not in keys]
    if missing:
        raise ConversionError('Missing required columns: ' + ', '.join(missing))
    has_id = 'matricola' in keys
    output, seen = [], set()
    for row_number, values in enumerate(rows[1:], start=2):
        item = {key: str(values[i]).strip() if i < len(values) else '' for key, i in zip(keys, kept)}
        full_name = ' '.join(filter(None, (item['nome'], item.get('cognome'))))
        person_id = item['matricola'] if has_id else full_name
        if not person_id or not full_name or not item['reparto']:
            raise ConversionError(f"Row {row_number}: {'Matricola, ' if has_id else ''}Nome and Reparto are required.")
        if person_id in seen:
            hint = '' if has_id else ' Add a Matricola column to distinguish people with the same name.'
            raise ConversionError(f'Row {row_number}: duplicate employee {person_id}.{hint}')
        seen.add(person_id)
        if item['eta'] and not (re.fullmatch(r'[0-9]+', item['eta']) and 14 <= int(item['eta']) <= 100):
            raise ConversionError(f'Row {row_number}: Età must be a whole number between 14 and 100.')
        for title in SCORE_COLUMNS:
            score = item[header_key(title)]  # blank means not assessed yet
            if score and not SCORE_MIN <= number(score, row_number, title) <= SCORE_MAX:
                raise ConversionError(f'Row {row_number}: {title} must be between 1 and 4.')
        for title in EMPLOYEE_DATES:
            key = header_key(title)
            if key in item:
                item[key] = date_value(item[key], date_1904, row_number, title)
        output.append([item[key] for key in keys])
    return titles, output, len(output)


def safe_cell(value):
    """Neutralise text that a spreadsheet program would run as a formula; the dashboard removes the quote."""
    if value[:1] in ('=', '+', '-', '@', '\t', '\r') and not re.fullmatch(r'[+-]?\d+(?:[.,]\d+)?', value):
        return "'" + value
    return value


def available_output(input_path):
    base = input_path.with_name(input_path.stem + '.dashboard.csv')
    candidate, suffix = base, 2
    while candidate.exists():
        candidate = input_path.with_name(f'{input_path.stem}.dashboard-{suffix}.csv')
        suffix += 1
    return candidate


def main(argv=None):
    parser = argparse.ArgumentParser(description='Convert the TalentFlow Excel workbook into a local dashboard CSV.')
    parser.add_argument('workbook', nargs='?', help='Path to the .xlsx file. If omitted, you will be prompted.')
    parser.add_argument('--sheet', default='Data', help='Worksheet name (default: Data).')
    parser.add_argument('--output', help='Output CSV path. Existing files are never overwritten.')
    args = parser.parse_args(argv)
    workbook_name = args.workbook
    if not workbook_name:
        try:
            workbook_name = input('Enter the path to the saved Excel workbook (.xlsx): ').strip().strip('"')
        except EOFError:
            parser.error('A workbook path is required.')
    input_path = Path(workbook_name).expanduser()
    if input_path.suffix.lower() != '.xlsx' or not input_path.is_file():
        raise ConversionError('Select an existing .xlsx file (not .xls or .xlsm).')
    rows, date_1904 = read_workbook(input_path, args.sheet)
    normalize = normalize_employees if rows and is_employee_format(rows[0]) else normalize_rows
    headers, data, people_count = normalize(rows, date_1904)
    output_path = Path(args.output).expanduser() if args.output else available_output(input_path)
    if output_path.resolve() == input_path.resolve():
        raise ConversionError('The output path must not be the Excel workbook.')
    if output_path.suffix.lower() != '.csv':
        raise ConversionError('The output filename must end in .csv.')
    try:
        with output_path.open('x', encoding='utf-8-sig', newline='') as handle:
            writer = csv.writer(handle, delimiter=';', lineterminator='\r\n')
            writer.writerow(headers)
            writer.writerows([safe_cell(value) for value in row] for row in data)
    except FileExistsError:
        raise ConversionError(f'Output already exists: {output_path}. Choose a different path.') from None
    print(f'Created: {output_path.resolve()}')
    print(f'Validated: {people_count} people, {len(data)} rows. Import this CSV in TalentFlow.')
    return 0


if __name__ == '__main__':
    try:
        sys.exit(main())
    except (ConversionError, OSError) as error:
        print(f'Error: {error}', file=sys.stderr)
        sys.exit(1)
