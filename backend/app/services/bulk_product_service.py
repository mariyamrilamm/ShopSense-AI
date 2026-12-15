import base64
import csv
import io
import json
import os
import re
import time
import zipfile
import xml.etree.ElementTree as ET
from concurrent.futures import ThreadPoolExecutor
from typing import Any, Dict, List, Optional, Tuple
from fastapi import HTTPException
from PIL import Image
from sqlalchemy.orm import Session
from app.models.models import (
    Product, ProductImage, ProductVariant, Inventory, Category, AdminAction
)
from app.services.cloudinary_service import upload_image_bytes

EXT_TO_MIME = {
    ".jpg": "image/jpeg",
    ".jpeg": "image/jpeg",
    ".png": "image/png",
    ".webp": "image/webp",
}


def _normalize_header(h: str) -> str:
    clean = re.sub(r"[^a-z0-9]+", "_", (h or "").strip().lower()).strip("_")
    aliases = {
        "colors": "colours",
        "color": "colours",
        "colour": "colours",
        "size": "sizes",
        "qty": "stock",
        "quantity": "stock",
        "photo": "photo_file_name",
        "image": "photo_file_name",
        "image_file_name": "photo_file_name",
        "photo_filename": "photo_file_name",
    }
    return aliases.get(clean, clean)


def _col_letters_to_index(cell_ref: str) -> int:
    letters = "".join(ch for ch in cell_ref if ch.isalpha()).upper()
    idx = 0
    for ch in letters:
        idx = idx * 26 + (ord(ch) - ord("A") + 1)
    return max(0, idx - 1)


def _parse_csv_bytes(raw_bytes: bytes) -> List[List[str]]:
    text: Optional[str] = None
    for enc in ("utf-8-sig", "utf-8", "latin-1"):
        try:
            text = raw_bytes.decode(enc)
            break
        except UnicodeDecodeError:
            continue
    if text is None:
        raise HTTPException(status_code=400, detail="Could not decode CSV file. Please save as UTF-8 CSV.")
    reader = csv.reader(io.StringIO(text))
    return [[str(c or "").strip() for c in row] for row in reader]


def _parse_xlsx_bytes(raw_bytes: bytes) -> List[List[str]]:
    try:
        zf = zipfile.ZipFile(io.BytesIO(raw_bytes))
    except zipfile.BadZipFile:
        raise HTTPException(status_code=400, detail="Invalid .xlsx file.")

    with zf:
        names = set(zf.namelist())
        shared_strings: List[str] = []
        if "xl/sharedStrings.xml" in names:
            ss_root = ET.fromstring(zf.read("xl/sharedStrings.xml"))
            for si in ss_root.iter():
                if si.tag.endswith("}si") or si.tag == "si":
                    parts = [
                        t.text or ""
                        for t in si.iter()
                        if t.tag.endswith("}t") or t.tag == "t"
                    ]
                    shared_strings.append("".join(parts))

        sheet_path = "xl/worksheets/sheet1.xml"
        if sheet_path not in names:
            sheet_candidates = sorted(
                n for n in names if n.startswith("xl/worksheets/sheet") and n.endswith(".xml")
            )
            if not sheet_candidates:
                raise HTTPException(status_code=400, detail="No worksheet found inside .xlsx file.")
            sheet_path = sheet_candidates[0]

        sheet_root = ET.fromstring(zf.read(sheet_path))
        rows_out: List[List[str]] = []

        for row_el in sheet_root.iter():
            if not (row_el.tag.endswith("}row") or row_el.tag == "row"):
                continue
            row_cells: Dict[int, str] = {}
            max_col = -1
            next_col = 0
            for cell in row_el:
                if not (cell.tag.endswith("}c") or cell.tag == "c"):
                    continue
                ref = cell.attrib.get("r", "")
                col_idx = _col_letters_to_index(ref) if ref else next_col
                next_col = col_idx + 1
                max_col = max(max_col, col_idx)

                cell_type = cell.attrib.get("t", "")
                val = ""
                if cell_type == "inlineStr":
                    val = "".join(
                        t.text or ""
                        for t in cell.iter()
                        if t.tag.endswith("}t") or t.tag == "t"
                    )
                else:
                    v_el = next(
                        (child for child in cell if child.tag.endswith("}v") or child.tag == "v"),
                        None,
                    )
                    raw_val = (v_el.text or "") if v_el is not None else ""
                    if cell_type == "s" and raw_val.isdigit():
                        s_idx = int(raw_val)
                        val = shared_strings[s_idx] if 0 <= s_idx < len(shared_strings) else ""
                    elif cell_type == "b":
                        val = "TRUE" if raw_val == "1" else "FALSE"
                    else:
                        val = raw_val
                row_cells[col_idx] = val.strip()

            if max_col >= 0:
                rows_out.append([row_cells.get(i, "") for i in range(max_col + 1)])

        return rows_out


def parse_spreadsheet_rows(filename: str, raw_bytes: bytes) -> List[Dict[str, Any]]:
    """Parse CSV or XLSX bytes into normalized row dicts with 1-based row_number."""
    ext = os.path.splitext(filename or "")[1].lower()
    if ext == ".csv":
        matrix = _parse_csv_bytes(raw_bytes)
    elif ext == ".xlsx":
        matrix = _parse_xlsx_bytes(raw_bytes)
    elif ext == ".xls":
        raise HTTPException(
            status_code=400,
            detail="Legacy .xls format is not supported. Please save your file as .xlsx or .csv.",
        )
    else:
        raise HTTPException(
            status_code=400,
            detail="Unsupported file format. Please upload a .csv or .xlsx file.",
        )

    if not matrix:
        raise HTTPException(status_code=400, detail="The uploaded file is empty.")

    headers = [_normalize_header(h) for h in matrix[0]]
    if "name" not in headers or "price" not in headers:
        raise HTTPException(
            status_code=400,
            detail="Missing required header columns. Expected: name, category, price, sizes, colours, stock, description, material, photo_file_name",
        )

    parsed: List[Dict[str, Any]] = []
    for idx, raw_row in enumerate(matrix[1:], start=2):
        if not any((c or "").strip() for c in raw_row):
            continue
        item: Dict[str, Any] = {"row_number": idx}
        for col_i, header in enumerate(headers):
            if not header:
                continue
            item[header] = raw_row[col_i].strip() if col_i < len(raw_row) else ""
        parsed.append(item)

    return parsed


def index_zip_photos(zip_bytes: Optional[bytes]) -> Optional[Dict[str, Tuple[bytes, str, str]]]:
    """Index image files inside an optional ZIP by lowercase basename."""
    if not zip_bytes:
        return None
    try:
        zf = zipfile.ZipFile(io.BytesIO(zip_bytes))
    except zipfile.BadZipFile:
        raise HTTPException(status_code=400, detail="Invalid photos ZIP file.")

    photos: Dict[str, Tuple[bytes, str, str]] = {}
    with zf:
        for info in zf.infolist():
            if info.is_dir():
                continue
            member_name = info.filename
            if "__MACOSX" in member_name:
                continue
            base = os.path.basename(member_name)
            if not base or base.startswith("."):
                continue
            ext = os.path.splitext(base)[1].lower()
            mime = EXT_TO_MIME.get(ext)
            if not mime:
                continue
            photos[base.lower()] = (zf.read(member_name), base, mime)
    return photos


def validate_bulk_rows(
    rows: List[Dict[str, Any]],
    db: Session,
    zip_photos: Optional[Dict[str, Tuple[bytes, str, str]]] = None,
) -> Dict[str, Any]:
    """Validate rows without writing to DB; return preview payload."""
    existing_names = {
        p.name.strip().lower()
        for p in db.query(Product.name).all()
        if p.name and p.name.strip()
    }
    seen_in_file = set()
    validated: List[Dict[str, Any]] = []

    for row in rows:
        errors: List[str] = []
        name = (row.get("name") or "").strip()
        category = (row.get("category") or "").strip()
        price_raw = (row.get("price") or "").strip()
        sizes_raw = (row.get("sizes") or "").strip()
        colours_raw = (row.get("colours") or "").strip()
        stock_raw = (row.get("stock") or "").strip()
        description = (row.get("description") or "").strip()
        material = (row.get("material") or "").strip()
        photo_file_name = (row.get("photo_file_name") or "").strip()

        if not name:
            errors.append("Missing name")
        else:
            key = name.lower()
            if key in existing_names:
                errors.append("Duplicate name (already exists)")
            elif key in seen_in_file:
                errors.append("Duplicate name (repeated in file)")
            seen_in_file.add(key)

        parsed_price: Optional[float] = None
        if not price_raw:
            errors.append("Missing price")
        else:
            clean_price = price_raw.replace(",", "").replace("₹", "").strip()
            try:
                parsed_price = float(clean_price)
                if parsed_price <= 0:
                    errors.append("Bad price (must be > 0)")
            except ValueError:
                errors.append("Bad number in price")

        parsed_stock = 10
        if stock_raw:
            clean_stock = stock_raw.replace(",", "").strip()
            try:
                float_stock = float(clean_stock)
                if not float_stock.is_integer() or float_stock < 0:
                    errors.append("Bad number in stock")
                else:
                    parsed_stock = int(float_stock)
            except ValueError:
                errors.append("Bad number in stock")

        photo_matched: Optional[bool] = None
        if photo_file_name and zip_photos is not None:
            photo_key = os.path.basename(photo_file_name).lower()
            photo_matched = photo_key in zip_photos

        validated.append({
            "row_number": row["row_number"],
            "name": name,
            "category": category or "Dresses",
            "price": parsed_price,
            "price_raw": price_raw,
            "sizes": sizes_raw or "XS,S,M,L,XL",
            "colours": colours_raw or "Standard",
            "stock": parsed_stock,
            "stock_raw": stock_raw or "10",
            "description": description,
            "material": material,
            "photo_file_name": photo_file_name,
            "photo_matched": photo_matched,
            "valid": len(errors) == 0,
            "errors": errors,
        })

    valid_count = sum(1 for r in validated if r["valid"])
    return {
        "total_rows": len(validated),
        "valid_count": valid_count,
        "error_count": len(validated) - valid_count,
        "rows": validated,
    }


def _resolve_or_create_category(db: Session, category_name: str) -> Category:
    clean_name = (category_name or "").strip()
    if clean_name:
        existing = (
            db.query(Category)
            .filter(Category.name.ilike(clean_name))
            .first()
        )
        if existing:
            return existing
        slug_base = re.sub(r"[^a-z0-9]+", "-", clean_name.lower()).strip("-") or "category"
        slug = slug_base
        c = 1
        while db.query(Category).filter(Category.slug == slug).first():
            slug = f"{slug_base}-{c}"
            c += 1
        new_cat = Category(name=clean_name, slug=slug)
        db.add(new_cat)
        db.flush()
        return new_cat

    fallback = db.query(Category).order_by(Category.id.asc()).first()
    if fallback:
        return fallback
    new_cat = Category(name="Dresses", slug="dresses")
    db.add(new_cat)
    db.flush()
    return new_cat


async def import_valid_bulk_rows(
    preview: Dict[str, Any],
    db: Session,
    admin_id: int,
    zip_photos: Optional[Dict[str, Tuple[bytes, str, str]]] = None,
) -> Dict[str, Any]:
    """Import only valid rows from validated preview; return added/skipped counts."""
    added = 0
    skipped = 0

    for row in preview["rows"]:
        if not row["valid"]:
            skipped += 1
            continue

        cat = _resolve_or_create_category(db, row["category"])
        name = row["name"]
        price = float(row["price"])
        orig_price = round(price * 1.3, 0)
        discount_pct = round(max(0.0, (orig_price - price) / orig_price * 100), 1)

        slug_base = re.sub(r"[^a-zA-Z0-9]+", "-", name.lower()).strip("-") or "product"
        slug = slug_base
        c_slug = 1
        while db.query(Product).filter(Product.slug == slug).first():
            slug = f"{slug_base}-{c_slug}"
            c_slug += 1

        sku_clean = re.sub(r"[^A-Z0-9]+", "", name.upper())[:6] or "PROD"
        sku_base = f"DRS-{sku_clean}-{int(time.time()) % 10000:04d}"
        sku = sku_base
        c_sku = 1
        while db.query(Product).filter(Product.sku == sku).first():
            sku = f"{sku_base}-{c_sku}"
            c_sku += 1

        desc = row["description"] or f"{name} in {row['colours']}."
        new_prod = Product(
            name=name,
            slug=slug,
            description=desc,
            category_id=cat.id,
            price=price,
            original_price=orig_price,
            discount_percent=discount_pct,
            sku=sku,
            occasion="Casual",
            style_type="Modern",
            material=(row.get("material") or "").strip() or None,
            length="Midi (44 inches)",
            sleeves="Full sleeves",
            includes="Dress only",
            is_active=True,
            is_trending=False,
            rating=4.8,
            total_reviews=1,
        )
        db.add(new_prod)
        db.flush()

        size_tokens = [s.strip().upper() for s in row["sizes"].split(",") if s.strip()] or ["FREE SIZE"]
        color_tokens = [c.strip() for c in row["colours"].split(",") if c.strip()] or ["Standard"]
        stock_qty = max(0, int(row["stock"]))

        for col_idx, col_name in enumerate(color_tokens):
            col_tag = re.sub(r"[^A-Z0-9]+", "", col_name.upper())[:4] or f"C{col_idx + 1}"
            for sz in size_tokens:
                sku_var = f"{new_prod.sku}-{sz}" if len(color_tokens) == 1 else f"{new_prod.sku}-{col_tag}-{sz}"
                var = ProductVariant(
                    product_id=new_prod.id,
                    size=sz,
                    color=col_name,
                    sku_variant=sku_var,
                    additional_price=0.0,
                )
                db.add(var)
                db.flush()
                db.add(Inventory(
                    variant_id=var.id,
                    total_stock=stock_qty,
                    available_stock=stock_qty,
                    reserved_stock=0,
                    incoming_stock=0,
                    reorder_point=3,
                ))

        photo_name = row["photo_file_name"]
        if photo_name and zip_photos is not None:
            photo_entry = zip_photos.get(os.path.basename(photo_name).lower())
            if photo_entry:
                img_bytes, orig_filename, mime_type = photo_entry
                try:
                    img_url, pub_id = await upload_image_bytes(
                        contents=img_bytes,
                        filename=orig_filename,
                        content_type=mime_type,
                        folder=f"shopsense/products/{new_prod.id}",
                    )
                    db.add(ProductImage(
                        product_id=new_prod.id,
                        image_url=img_url,
                        public_id=pub_id,
                        is_primary=True,
                        display_order=0,
                    ))
                except Exception as img_err:
                    print(f"[Bulk Upload Image Warning] {orig_filename}: {img_err}")

        db.add(AdminAction(
            admin_id=admin_id,
            action_type="PRODUCT_CREATED",
            target_entity="product",
            target_id=new_prod.id,
            details={"name": new_prod.name, "sku": new_prod.sku, "price": new_prod.price, "bulk": True},
        ))
        added += 1

    db.commit()

    try:
        from app.agents.orchestrator import _CACHE
        _CACHE.clear()
    except Exception:
        pass

    return {
        "added": added,
        "skipped": skipped,
        "message": f"{added} added, {skipped} skipped",
    }


def _prepare_image_for_gemini(img_bytes: bytes) -> Tuple[bytes, str]:
    """Resize photo for Gemini vision (max 768px) and generate a 128px JPEG thumbnail data URL."""
    with Image.open(io.BytesIO(img_bytes)) as img:
        rgb = img.convert("RGB")
        gemini_img = rgb.copy()
        gemini_img.thumbnail((768, 768), Image.Resampling.LANCZOS)
        g_buf = io.BytesIO()
        gemini_img.save(g_buf, format="JPEG", quality=82)

        thumb_img = rgb.copy()
        thumb_img.thumbnail((128, 128), Image.Resampling.LANCZOS)
        t_buf = io.BytesIO()
        thumb_img.save(t_buf, format="JPEG", quality=75)
        thumb_b64 = base64.b64encode(t_buf.getvalue()).decode("utf-8")
        return g_buf.getvalue(), f"data:image/jpeg;base64,{thumb_b64}"


def _analyze_single_photo_with_gemini(
    entry: Tuple[bytes, str, str],
    category_names: List[str],
) -> Dict[str, Any]:
    """Resize one photo and call Gemini vision with existing timeout and fallback."""
    from app.agents.orchestrator import call_gemini_vision_with_fallback

    raw_bytes, orig_filename, _mime = entry
    try:
        resized_bytes, thumb_url = _prepare_image_for_gemini(raw_bytes)
    except Exception:
        return {
            "photo_file_name": orig_filename,
            "thumbnail_url": "",
            "name": "",
            "category": "",
            "colours": "",
            "description": "",
            "price": "",
            "sizes": "",
            "stock": "",
            "ai_failed": True,
        }

    cats_str = ", ".join(category_names) if category_names else "Anarkali, Kurti, Maxi Dress, Saree, Lehenga, Party Gown, Co-ord Set"
    system_instruction = (
        "You are a fashion catalogue assistant for an Indian women's boutique. "
        "Analyze the dress photo and return ONLY valid JSON with keys: "
        '"name", "category", "colour", "description". '
        "Keep name concise (3-6 words). Pick category from the shop categories if it fits, else a standard dress category. "
        "Give the main colour (1-3 words) and a short 1-2 sentence description. "
        "NEVER invent or include price, stock, or sizes."
    )
    user_prompt = f"Shop categories: {cats_str}\nAnalyze this dress photo and return JSON."

    raw_text, _model = call_gemini_vision_with_fallback(
        system_instruction=system_instruction,
        user_prompt=user_prompt,
        image_bytes=resized_bytes,
        mime_type="image/jpeg",
    )

    name = ""
    category = ""
    colour = ""
    description = ""
    ai_failed = True

    if raw_text:
        try:
            cleaned = raw_text.strip()
            if cleaned.startswith("```"):
                cleaned = re.sub(r"^```(?:json)?\s*|\s*```$", "", cleaned, flags=re.DOTALL).strip()
            parsed = json.loads(cleaned)
            if isinstance(parsed, dict):
                name = str(parsed.get("name") or "").strip()
                category = str(parsed.get("category") or "").strip()
                colour = str(parsed.get("colour") or parsed.get("color") or "").strip()
                description = str(parsed.get("description") or "").strip()
                ai_failed = not bool(name or category or colour or description)
        except Exception:
            ai_failed = True

    return {
        "photo_file_name": orig_filename,
        "thumbnail_url": thumb_url,
        "name": name,
        "category": category,
        "colours": colour,
        "description": description,
        "price": "",
        "sizes": "",
        "stock": "",
        "ai_failed": ai_failed,
    }


def ai_autofill_from_zip(zip_bytes: bytes, db: Session) -> Dict[str, Any]:
    """Extract jpg/png/webp photos from ZIP, resize, and batch-analyze with Gemini."""
    zip_photos = index_zip_photos(zip_bytes)
    if not zip_photos:
        raise HTTPException(status_code=400, detail="No JPG or PNG photos found in the uploaded ZIP.")

    entries = sorted(zip_photos.values(), key=lambda x: x[1].lower())
    category_names = [c.name for c in db.query(Category).order_by(Category.name.asc()).all() if c.name]

    rows: List[Dict[str, Any]] = []
    batch_size = 4
    for i in range(0, len(entries), batch_size):
        batch = entries[i : i + batch_size]
        with ThreadPoolExecutor(max_workers=len(batch)) as executor:
            futures = [
                executor.submit(_analyze_single_photo_with_gemini, entry, category_names)
                for entry in batch
            ]
            for fut in futures:
                rows.append(fut.result())

    for idx, r in enumerate(rows, start=1):
        r["row_number"] = idx

    ai_failed_count = sum(1 for r in rows if r["ai_failed"])
    ai_filled_count = len(rows) - ai_failed_count
    warning = None
    if ai_failed_count > 0:
        warning = (
            f"Gemini AI could not auto-fill {ai_failed_count} photo(s) "
            "(limit reached, timeout, or unavailable). Their fields were left empty for you to fill in."
        )

    return {
        "total_photos": len(rows),
        "ai_filled_count": ai_filled_count,
        "ai_failed_count": ai_failed_count,
        "warning": warning,
        "rows": rows,
    }


async def import_ai_edited_rows(
    rows: List[Dict[str, Any]],
    db: Session,
    admin_id: int,
    zip_photos: Optional[Dict[str, Tuple[bytes, str, str]]] = None,
) -> Dict[str, Any]:
    """Validate owner-edited AI rows (price required) and import valid ones."""
    normalized_input: List[Dict[str, Any]] = []
    for idx, r in enumerate(rows, start=1):
        normalized_input.append({
            "row_number": int(r.get("row_number") or idx),
            "name": str(r.get("name") or "").strip(),
            "category": str(r.get("category") or "").strip(),
            "price": str(r.get("price") or "").strip(),
            "sizes": str(r.get("sizes") or "").strip(),
            "colours": str(r.get("colours") or "").strip(),
            "stock": str(r.get("stock") or "").strip(),
            "description": str(r.get("description") or "").strip(),
            "photo_file_name": str(r.get("photo_file_name") or "").strip(),
        })
    preview = validate_bulk_rows(normalized_input, db, zip_photos)
    return await import_valid_bulk_rows(preview, db, admin_id, zip_photos)
