"""Tests for the local Excel-to-CSV conversion workflow."""
import csv
import importlib.util
import tempfile
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
spec = importlib.util.spec_from_file_location('excel_to_csv', ROOT / 'scripts' / 'excel_to_csv.py')
converter = importlib.util.module_from_spec(spec)
spec.loader.exec_module(converter)


class ExcelToCsvTests(unittest.TestCase):
    def test_sample_workbook_converts_without_changing_source(self):
        workbook = ROOT / 'outputs' / 'sample-data' / 'TalentFlow-sample-data.xlsx'
        original = workbook.read_bytes()
        with tempfile.TemporaryDirectory() as directory:
            output = Path(directory) / 'sample.csv'
            self.assertEqual(converter.main([str(workbook), '--output', str(output)]), 0)
            with output.open(encoding='utf-8-sig', newline='') as handle:
                rows = list(csv.DictReader(handle, delimiter=';'))
            self.assertEqual(len(rows), 50)
            self.assertEqual(len({row['Matricola'] for row in rows}), 50)
            self.assertEqual(rows[0]['Data valutazione attuale'], '2026-01-15')
            self.assertEqual(len(rows[0]), 55)
            with self.assertRaises(converter.ConversionError):
                converter.main([str(workbook), '--output', str(output)])
        self.assertEqual(workbook.read_bytes(), original)

    def test_real_excel_dates_and_1904_epoch(self):
        self.assertEqual(converter.date_value('45292', False, 2, 'current_date'), '2024-01-01')
        self.assertEqual(converter.date_value('0', True, 2, 'current_date'), '1904-01-01')
        for invalid in ('60', '2024-02-30', '45292.5'):
            with self.subTest(invalid=invalid), self.assertRaises(converter.ConversionError):
                converter.date_value(invalid, False, 2, 'current_date')

    def test_validation_rejects_invalid_score_or_missing_skill_type(self):
        header = list(converter.REQUIRED)
        row = ['P1', 'Example', 'Operator', 'Assembly', '3', '', '', '', 'soft',
               'Teamwork', '2', '5', '1', '']
        with self.assertRaisesRegex(converter.ConversionError, 'between 1 and 4'):
            converter.normalize_rows([header, row], False)
        row[11] = '3'
        with self.assertRaisesRegex(converter.ConversionError, 'one soft skill and one hard skill'):
            converter.normalize_rows([header, row], False)

    def test_employee_format_matches_dashboard_framework(self):
        source = (ROOT / 'js' / 'framework.js').read_text(encoding='utf-8')
        for title in converter.EMPLOYEE_COLUMNS + converter.SKILLS['Soft'] + converter.SKILLS['Hard'] + converter.EMPLOYEE_DATES:
            self.assertIn(f'"{title}"', source)
        self.assertEqual(len(converter.SCORE_COLUMNS), 40)

    def test_employee_format_validation(self):
        header = list(converter.EMPLOYEE_COLUMNS + converter.SCORE_COLUMNS)
        row = ['Example', '30', 'Operator', 'C1', 'CC-1', 'Assembly', ''] + ['3'] * 40
        self.assertTrue(converter.is_employee_format(header))
        self.assertEqual(converter.normalize_employees([header, row], False)[2], 1)
        with self.assertRaisesRegex(converter.ConversionError, 'Row 3: duplicate employee'):
            converter.normalize_employees([header, row, row], False)
        for value in ('5', '0', 'x'):
            with self.subTest(value=value), self.assertRaisesRegex(converter.ConversionError, 'Row 2: Hard attuale'):
                converter.normalize_employees([header, row[:-1] + [value]], False)
        self.assertEqual(converter.normalize_employees([header, row[:-1] + ['']], False)[1][0][-1], '')
        titles, data, _ = converter.normalize_employees(
            [header + ['Cognome', 'Codice fiscale', 'Data valutazione attuale'], row + ['Rossi', 'SECRET', '15/01/2026']], False)
        self.assertNotIn('Codice fiscale', titles)
        self.assertNotIn('SECRET', data[0])
        self.assertEqual(data[0][-2:], ['Rossi', '2026-01-15'])
        with self.assertRaisesRegex(converter.ConversionError, 'Missing required columns: Hard attuale'):
            converter.normalize_employees([header[:-1], row[:-1]], False)

    def test_formulas_are_neutralised(self):
        for value in ('=1+1', "+cmd|' /C calc'!A0", '-x', '@SUM(A1)'):
            self.assertEqual(converter.safe_cell(value), "'" + value)
        for value in ('', 'Rossi', '-1', '+2,5', '2026-01-15'):
            self.assertEqual(converter.safe_cell(value), value)

    def test_missing_sheet_reports_clear_error(self):
        workbook = ROOT / 'outputs' / 'sample-data' / 'TalentFlow-sample-data.xlsx'
        with self.assertRaisesRegex(converter.ConversionError, 'not found'):
            converter.read_workbook(workbook, 'Missing')


if __name__ == '__main__':
    unittest.main()
