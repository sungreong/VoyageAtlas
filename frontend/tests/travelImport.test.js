import test from 'node:test';
import assert from 'node:assert/strict';
import { buildImportPrompt, pastedFile } from '../src/utils/importPrompt.js';
import { createManagementAdapters } from '../src/api/managementAdapters.js';

test('clipboard input supports Excel cells, CSV and fenced agent output', async () => {
  for (const [text,ext] of [['날짜\t출발지\t도착지','tsv'], ['날짜,출발지,도착지','csv'], ['  {"trips":[]}', 'json'], ['```json\n{}\n```','json']]) {
    const file = pastedFile(text);
    assert.ok(file.name.endsWith('.'+ext));
    assert.equal(await file.text(),text);
  }
});

test('the prompt contains the itinerary and an importable example', () => {
  const prompt = buildImportPrompt('7월 첫째 주 여행');
  assert.ok(prompt.endsWith('7월 첫째 주 여행'));
  assert.equal(JSON.parse(prompt.split('\n').find(line => line.startsWith('{'))).trips[0].routes[0].transport,'train');
  assert.ok(prompt.includes('확인 질문'));
});

test('review and confirmation explicitly select the correct transfer behavior', async () => {
  const calls = [];
  const {transfer} = createManagementAdapters({post:async (path,body,config) => {
    calls.push([path,body.get('file').name,config.params]);
    return {data:{errors:[]}};
  }});
  const file = new File(['demo'],'trip.xlsx');
  await transfer.routes(file);
  await transfer.routes(file,true,true);
  assert.deepEqual(calls,[
    ['/data/routes','trip.xlsx',{save:false,include_duplicates:false}],
    ['/data/routes','trip.xlsx',{save:true,include_duplicates:true}]
  ]);
});
