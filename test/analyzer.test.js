import { test } from "node:test";
import assert from "node:assert/strict";
import { analyzeContract, formatReport } from "../src/analyzer.js";

const RISKY = `
Pasal 1 Para Pihak sepakat bekerja sama dalam penyediaan layanan teknologi informasi selama dua belas bulan sejak penandatanganan.
Pasal 2 Pihak Kedua menanggung seluruh kerugian yang timbul dan tanggung jawabnya tidak terbatas atas kegagalan layanan.
Pasal 3 Pihak Pertama berhak mengakhiri perjanjian ini secara sepihak kapan saja tanpa pemberitahuan tertulis sebelumnya.
Pasal 4 Perjanjian ini diperpanjang secara otomatis untuk jangka waktu yang sama kecuali ada pemberitahuan tertulis.
Pasal 5 Keterlambatan pembayaran dikenakan denda sebesar 2% per bulan dari nilai tagihan yang belum dibayar.
Pasal 6 Seluruh hak kekayaan intelektual yang dihasilkan menjadi milik Pihak Pertama termasuk karya yang sudah ada sebelumnya.
Pasal 7 Pihak Kedua wajib menjaga kerahasiaan seluruh informasi tanpa batas waktu setelah perjanjian berakhir.
Pasal 8 Pembayaran dilakukan paling lambat 90 hari setelah invoice diterima oleh bagian keuangan Pihak Pertama.
Pasal 9 Pihak Kedua dilarang menjalankan usaha sejenis dan bekerja untuk kompetitor selama dua tahun setelah berakhir.
Pasal 10 Pihak Kedua akan memproses data pribadi pengguna untuk keperluan operasional layanan yang disepakati.
`;

const SAFE = `
Pasal 1 Para Pihak sepakat bekerja sama selama dua belas bulan dengan ruang lingkup yang tertulis jelas dalam lampiran.
Pasal 2 Tanggung jawab masing-masing pihak dibatasi maksimal sebesar nilai kontrak dan berlaku timbal balik bagi keduanya.
Pasal 3 Pengakhiran hanya dapat dilakukan dengan pemberitahuan tertulis tiga puluh hari dan kesempatan perbaikan.
Pasal 4 Pembayaran dilakukan dalam tiga puluh hari setelah invoice dan berita acara serah terima ditandatangani bersama.
Pasal 5 Keadaan kahar membebaskan para pihak dari kewajiban selama peristiwa tersebut berlangsung dengan pemberitahuan.
Pasal 6 Penyelesaian sengketa dilakukan melalui musyawarah, mediasi, dan terakhir Pengadilan Negeri Jakarta Selatan.
`;

test("risky Indonesian contract scores high with evidence", () => {
  const r = analyzeContract(RISKY, { title: "Perjanjian Layanan" });
  assert.ok(r.riskScore >= 50, `score ${r.riskScore}`);
  assert.match(r.verdict, /DO NOT SIGN/);
  assert.ok(r.counts.high >= 3);
  assert.ok(r.findings.every((f) => f.evidence.length > 0 && f.ask.length > 0));
  assert.equal(r.followUps.length, r.findings.length);
});

test("balanced contract scores low", () => {
  const r = analyzeContract(SAFE);
  assert.ok(r.riskScore < 25, `score ${r.riskScore} findings ${JSON.stringify(r.findings)}`);
});

test("short text returns guidance, not a fake score", () => {
  const r = analyzeContract("halo");
  assert.ok(r.error);
  assert.equal(r.findings.length, 0);
});

test("report contains score, evidence, disclaimer", () => {
  const report = formatReport(analyzeContract(RISKY, { title: "Demo" }));
  assert.match(report, /Risk score:/);
  assert.match(report, /Evidence:/);
  assert.match(report, /not legal advice/);
});
