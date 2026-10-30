"""Index the supplied advertisement PDF locally; never label it building bylaws."""
import argparse
import hashlib
import json
from pathlib import Path
import shutil
import pypdfium2 as pdfium

parser = argparse.ArgumentParser()
parser.add_argument("input_pdf", type=Path)
args = parser.parse_args()
root = Path(__file__).resolve().parent.parent
pdf = pdfium.PdfDocument(str(args.input_pdf))
pages = [page.get_textpage().get_text_range().replace("\r", "") for page in pdf]
if "advertisement rules, 2021" not in " ".join(" ".join(pages[:2]).lower().split()):
    raise ValueError("This index is restricted to the supplied BBMP Advertisement Rules, 2021")
chunks = []
for page_no, text in enumerate(pages, start=1):
    text = " ".join(text.split())
    for start in range(0, len(text), 1400):
        chunks.append({"id": f"bbmp-advertisement-2021-p{page_no}-{start}", "page": page_no, "text": text[start:start + 1600]})
document = {
    "id": "bbmp-advertisement-2021",
    "title": "BBMP Advertisement Rules, 2021",
    "topic": "advertisement-signage",
    "authorityStatedInDocument": "Government of Karnataka",
    "notificationDateStatedInDocument": "2021-07-26",
    "jurisdictionStatedInDocument": "BBMP jurisdiction",
    "verificationStatus": "USER_SUPPLIED_CURRENT_STATUS_UNVERIFIED",
    "sha256": hashlib.sha256(args.input_pdf.read_bytes()).hexdigest(),
    "pageCount": len(pages),
    "scope": "Advertisements and signage only; not general building FAR, setbacks or title approval.",
    "chunks": chunks,
}
destination = root / "knowledge" / "sources" / "bbmp-advertisement-2021.pdf"
destination.parent.mkdir(parents=True, exist_ok=True)
if args.input_pdf.resolve() != destination.resolve():
    shutil.copyfile(args.input_pdf, destination)
(root / "src/data/bbmp-advertisement-2021.json").write_text(json.dumps(document, ensure_ascii=False, indent=2), encoding="utf-8")
print(f"Indexed {len(pages)} pages / {len(chunks)} passages; topic=advertisement-signage; current status unverified")
