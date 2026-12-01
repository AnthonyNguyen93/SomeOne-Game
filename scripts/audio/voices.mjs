import ESpeakNG from 'espeak-ng';
import { mkdir, writeFile } from 'node:fs/promises';

const work = new URL('./.work/', import.meta.url);
await mkdir(work, { recursive: true });

const lines = [
  ['viensang', 'vi+m3', '165', 'Bác đi chợ sớm thế? Hôm nay trời dịu rồi đấy.'],
  ['vienpho', 'vi+f3', '173', 'Vâng, cháu gửi xe ở đây rồi ghé qua hàng cô Lan.'],
  ['vienquan', 'vi+f2', '166', 'Chị ơi, cho em hai bát phở, một bát ít hành nhé.'],
  ['vienbep', 'vi+m2', '157', 'Vâng, cứ ngồi đi, có ngay đây.'],
  ['viencho', 'vi+f4', '165', 'Rau mới hái sáng nay đấy, cô lấy thêm một mớ không?'],
  ['vienhang', 'vi+f1', '172', 'Thế chị để cho em một mớ nữa nhé.'],
  ['vienngo', 'vi+m2', '155', 'Ơ, tối nay bác có qua nhà chú Hòa không?'],
  ['viennha', 'vi+f2', '164', 'Có, để tôi nấu xong nồi cơm đã.'],
];

for (const [name, voice, speed, phrase] of lines) {
  const espeak = await ESpeakNG({arguments: ['-w', 'line.wav', '-v', voice, '-s', speed, phrase]});
  await writeFile(new URL(name + '.wav', work), espeak.FS.readFile('line.wav'));
}
