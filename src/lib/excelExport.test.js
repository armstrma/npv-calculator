import { Buffer } from 'node:buffer';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { PassThrough, Readable } from 'node:stream';
import test from 'node:test';
import ExcelJS from 'exceljs';
import { createNpvWorkbookBuffer } from './excelExport.js';

const templateBuffer = async () => {
  const file = await readFile(new URL('../../public/templates/npv-lab-export-template.xlsx', import.meta.url));
  return file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength);
};

const readBack = async (buffer) => {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  return workbook;
};

test('Excel export fills the template and reads back through exceljs', async () => {
  const cashflows = [300, 400, 500, 600, 700, 800];
  const buffer = await createNpvWorkbookBuffer({
    templateBuffer: await templateBuffer(),
    initial: 1000,
    discount: 10,
    appliedDiscountRate: 10,
    rateBasis: 'annual',
    periodMode: 'years',
    cashflows,
    sensitivityPercent: 5,
    npv: 1234.5,
    payback: 2.5,
  });

  const workbook = await readBack(buffer);
  assert.deepEqual(
    workbook.worksheets.map((sheet) => sheet.name),
    ['Assumptions', 'DCF Model', 'Decision Analysis', 'NPV Curve'],
  );

  const assumptions = workbook.getWorksheet('Assumptions');
  assert.equal(assumptions.getCell('B7').value, 1000);
  assert.equal(assumptions.getCell('B8').value, 0.1);
  cashflows.forEach((value, index) => {
    assert.equal(assumptions.getCell(`B${13 + index}`).value, value);
  });

  const dcf = workbook.getWorksheet('DCF Model');
  // Period columns start at C; 6 periods means the last period column is H.
  const npvCell = dcf.getCell('B14').value;
  assert.equal(npvCell.formula, 'NPV(Assumptions!B8,C6:H6)+B6');
  assert.equal(npvCell.result, 1234.5);
  assert.equal(dcf.getCell('B16').value.result, 2.5);
  assert.equal(dcf.getCell('H6').value.formula, 'Assumptions!B18');
});

test('exceljs streaming reader (unzipper) and writer (archiver) still work', async () => {
  const stream = new PassThrough();
  const writer = new ExcelJS.stream.xlsx.WorkbookWriter({ stream, useStyles: true });
  const sheet = writer.addWorksheet('Stream');
  sheet.addRow(['period', 'cash flow']).commit();
  sheet.addRow([1, 300]).commit();
  sheet.addRow([2, 400]).commit();
  writer.commit();

  const chunks = [];
  for await (const chunk of stream) chunks.push(chunk);
  const buffer = Buffer.concat(chunks);

  const reader = new ExcelJS.stream.xlsx.WorkbookReader(Readable.from(buffer), {});
  const rows = [];
  for await (const worksheet of reader) {
    for await (const row of worksheet) rows.push(row.values.slice(1));
  }
  assert.deepEqual(rows, [['period', 'cash flow'], [1, 300], [2, 400]]);
});
