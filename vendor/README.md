# Vendored libraries

Served from violationswatch.org so the triage toolkit can read text and QR codes in images without contacting any third party. Nothing here is uploaded anywhere; it runs in the visitor's browser.

| Path | What | Version | Licence |
|---|---|---|---|
| `tesseract/` | tesseract.js (OCR) and tesseract.js-core (LSTM builds only, WebAssembly inlined) | 5.1.1 | Apache-2.0 |
| `tessdata/` | Tesseract language data, `4.0.0_best_int` (eng, ara, fas, heb, rus, ukr, mya, chi_sim, fra), from `@tesseract.js-data/*` | 4.0.0 | Apache-2.0 |
| `pdfjs/` | pdf.js (reads text and metadata in PDFs; renders scanned pages for OCR), with CMaps for CJK and other CID-font PDFs | 4.10.38 | Apache-2.0 |
| `jsqr/` | jsQR (QR code decoding) | 1.4.0 | Apache-2.0 |

The page's Content-Security-Policy includes `'wasm-unsafe-eval'` so the OCR engine can compile its WebAssembly.
