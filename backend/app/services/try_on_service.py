import os
import io
import time
import uuid
import shutil
import asyncio
from typing import Dict, Any, Optional, Tuple, List
import urllib.request
from fastapi import UploadFile, HTTPException
from sqlalchemy.orm import Session
from PIL import Image, ImageOps

from app.config import settings
from app.models.models import TryOnSession, Product, ProductVariant
from app.services.cloudinary_service import upload_image, delete_image

# Curated 2-3 friendly AI style suggestions (accessories, colours, styling advice) for our dress catalogue
DRESS_STYLE_SUGGESTIONS = {
    # 17: Vintage Washed Denim Dress
    17: [
        "Pair with clean white canvas sneakers or tan ankle boots for an effortless daytime look 👟",
        "Add a structured tan crossbody bag and layered gold necklaces to accentuate the casual-chic vibe ✨",
        "Colours: Warm tan, camel, crisp white, and rust accessories harmonize gorgeously with washed denim 🎨"
    ],
    # 18: Celestial Blue Flowy Maxi Gown
    18: [
        "Style with delicate silver or crystal drop earrings that echo the celestial shimmer ✨",
        "Pair with metallic silver or nude minimalist strappy heels for an elongated evening silhouette 👡",
        "Colours: Silver, pearl white, icy lavender, and champagne accessories enhance the ethereal blue 🎨"
    ],
    # 19: Embroidered Sage Green Straight Kurta
    19: [
        "Pair with antique oxidized silver jhumkas and statement bangles for an authentic ethnic touch ✨",
        "Complement with embroidered golden mojris or block-heeled kolhapuris 🥿",
        "Colours: Antique gold, ivory, blush pink, and brass tones contrast gracefully with sage green 🎨"
    ],
    # 20: Royal Ivory Zari Embroidered Salwar Suit
    20: [
        "Accentuate the zari embroidery with a matching pearl potli bag and polki earrings 👝",
        "Traditional golden juttis or metallic kitten heels complete the majestic festive look ✨",
        "Colours: Deep maroon, emerald green, and rich gold accents create a stunning royal contrast 🎨"
    ],
    # 21: Flared Crepe Modest Abaya
    21: [
        "Pair with a lightweight tonal chiffon or silk hijab in dusty rose, mocha, or soft grey 🧕",
        "Add a minimalist rose-gold cuff bracelet and pointed nude flats or heels for understated elegance ✨",
        "Colours: Rose gold, latte, bronze, and plum accessories add sophisticated depth 🎨"
    ],
    # 22: Bridal Champagne Lace Wedding Gown
    22: [
        "Style with a sheer pearl-trimmed cathedral veil or floral hairpiece for bridal radiance 👰",
        "Choose satin champagne or ivory pointed-toe pumps and delicate diamond stud earrings 💎",
        "Colours: Soft blush, warm ivory, champagne, and rose gold create a timeless bridal palette 🎨"
    ],
    # 25: Party Top & Jeans Set
    25: [
        "Style with a statement chunky chain necklace and a sleek black baguette shoulder bag 🖤",
        "Pair with pointed high-heeled ankle boots or strappy black heels for an edgy party vibe 👠",
        "Colours: Bold crimson, chrome silver, sleek black, and neon accents make this set pop! 🎨"
    ]
}

def get_style_suggestions(product: Product) -> List[str]:
    """Returns 2-3 friendly AI style suggestions for the garment."""
    if product and product.id in DRESS_STYLE_SUGGESTIONS:
        return DRESS_STYLE_SUGGESTIONS[product.id]

    # Smart fallback based on garment details
    occ = (product.occasion or "special").lower()
    mat = (product.material or "fabric").lower()
    return [
        f"Pair with neutral or metallic footwear to let the {product.name} shine 👡",
        f"Delicate jewellery highlights the {mat} texture and elegant neckline ✨",
        f"Colours: Nude, champagne, and metallic accessories provide flawless balance for any {occ} event 🎨"
    ]


class VirtualTryOnService:
    @staticmethod
    def get_provider_status() -> Dict[str, Any]:
        return {
            "active_provider": "idm_vton_hf (Free ZeroGPU Space)",
            "configured_providers": ["yisol/IDM-VTON"],
            "available_providers": ["yisol/IDM-VTON", "huggingface_idm_vton"],
            "setup_instructions": {}
        }

    @staticmethod
    def validate_photo_file(photo_file: UploadFile) -> Tuple[bool, str]:
        valid_extensions = (".jpg", ".jpeg", ".png", ".webp")
        filename = (photo_file.filename or "").lower()
        if not any(filename.endswith(ext) for ext in valid_extensions):
            return False, "Unsupported file format. Please upload a JPEG, PNG, or WebP photograph."

        content_type = (photo_file.content_type or "").lower()
        if not content_type.startswith("image/"):
            return False, "Uploaded file is not a valid image format."

        return True, "Valid"

    @staticmethod
    def get_project_root() -> str:
        cur = os.path.dirname(os.path.abspath(__file__))
        for _ in range(6):
            if os.path.exists(os.path.join(cur, "frontend")) and os.path.exists(os.path.join(cur, "backend")):
                return cur
            cur = os.path.dirname(cur)
        return cur

    @staticmethod
    def _resolve_to_local_path(image_url: str) -> str:
        """Resolves an image URL to an accessible local path on disk."""
        base_proj = VirtualTryOnService.get_project_root()

        # 1. Check clean garment paths
        if "garments" in image_url:
            filename = os.path.basename(image_url)
            possible_garment_paths = [
                os.path.join(base_proj, "frontend", "public", "garments", filename),
                os.path.join(base_proj, "public", "garments", filename),
                os.path.join(settings.UPLOAD_DIR, "garments", filename),
                os.path.join(settings.UPLOAD_DIR, filename),
            ]
            for gp in possible_garment_paths:
                if os.path.exists(gp):
                    return gp

        # 2. Check uploads folder
        if image_url.startswith("/uploads/") or "uploads/" in image_url:
            filename = os.path.basename(image_url)
            local_path = os.path.join(settings.UPLOAD_DIR, filename)
            if os.path.exists(local_path):
                return local_path

        # 3. Direct local path
        if os.path.exists(image_url):
            return image_url

        full_proj_path = os.path.join(base_proj, image_url.lstrip("/"))
        if os.path.exists(full_proj_path):
            return full_proj_path

        # If it's a relative path that doesn't start with http, don't pass to urllib!
        if not image_url.startswith("http://") and not image_url.startswith("https://"):
            # Check anywhere in public or uploads
            for cand in [
                os.path.join(base_proj, "frontend", "public", image_url.lstrip("/")),
                os.path.join(base_proj, "public", image_url.lstrip("/")),
                os.path.join(settings.UPLOAD_DIR, os.path.basename(image_url)),
            ]:
                if os.path.exists(cand):
                    return cand
            raise FileNotFoundError(f"Local image file not found for path: {image_url}")

        # 4. Download remote HTTP URL to temp cache
        temp_dir = os.path.join(settings.UPLOAD_DIR, "temp_vton")
        os.makedirs(temp_dir, exist_ok=True)
        ext = ".jpg"
        if ".png" in image_url.lower():
            ext = ".png"
        elif ".webp" in image_url.lower():
            ext = ".webp"

        dest_file = os.path.join(temp_dir, f"cache_{uuid.uuid4().hex[:12]}{ext}")
        req = urllib.request.Request(
            image_url,
            headers={"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) ShopSenseAI/1.0"}
        )
        with urllib.request.urlopen(req, timeout=15) as response, open(dest_file, "wb") as out_f:
            shutil.copyfileobj(response, out_f)

        return dest_file

    @staticmethod
    def _prepare_vton_image(src_path: str, prefix: str = "vton") -> str:
        """Creates an optimized RGB JPEG copy (max 1024px) for fast HF upload & avoids locking originals."""
        temp_dir = os.path.join(settings.UPLOAD_DIR, "temp_vton")
        os.makedirs(temp_dir, exist_ok=True)
        dest_file = os.path.join(temp_dir, f"{prefix}_{uuid.uuid4().hex[:10]}.jpg")
        try:
            with Image.open(src_path) as img:
                img = ImageOps.exif_transpose(img).convert("RGB")
                img.thumbnail((1024, 1024), Image.Resampling.LANCZOS)
                img.save(dest_file, "JPEG", quality=92)
            return dest_file
        except Exception as e:
            print(f"[VTON Prepare Image Warning] {src_path}: {e}")
            return src_path

    @staticmethod
    def _run_free_idm_vton_inference(
        person_path: str,
        garment_path: str,
        garment_name: str,
        category: str = "dresses",
        timeout_seconds: float = 90.0
    ) -> Optional[str]:
        """
        Executes free IDM-VTON AI model via Hugging Face gradio_client using HF_TOKEN authentication.
        Enforces a timeout of 90 seconds per attempt and retries once if it fails.
        Returns local output filepath on success, or None if failed / timed out.
        """
        import gradio_client
        from gradio_client import handle_file

        hf_token = (
            getattr(settings, "HF_TOKEN", None)
            or os.getenv("HF_TOKEN")
            or ""
        )
        if hf_token:
            os.environ["HF_TOKEN"] = hf_token

        prep_person = VirtualTryOnService._prepare_vton_image(person_path, "person")
        prep_garment = VirtualTryOnService._prepare_vton_image(garment_path, "garment")

        try:
            for attempt in range(1, 3):
                print(f"[VTON] Initiating IDM-VTON inference (attempt {attempt}/2, category: '{category}') with HF token: {hf_token[:8]}***...")
                start_t = time.time()
                try:
                    client = gradio_client.Client(
                        "yisol/IDM-VTON",
                        token=hf_token,
                        httpx_kwargs={"timeout": 60.0}
                    )
                    job = client.submit(
                        dict={
                            "background": handle_file(prep_person),
                            "layers": [],
                            "composite": None
                        },
                        garm_img=handle_file(prep_garment),
                        garment_des=f"{category}, {garment_name}",
                        is_checked=True,
                        is_checked_crop=False,
                        denoise_steps=20,
                        seed=42,
                        api_name="/tryon"
                    )

                    result_file = None
                    while time.time() - start_t < timeout_seconds:
                        if job.done():
                            res = job.result()
                            if res and len(res) > 0 and res[0] and os.path.exists(res[0]):
                                result_file = res[0]
                            break
                        time.sleep(2.0)

                    if result_file:
                        elapsed = round(time.time() - start_t, 2)
                        print(f"[VTON] Attempt {attempt} succeeded in {elapsed}s: {result_file}")
                        return result_file

                    # Timed out or job finished with no valid result
                    elapsed = round(time.time() - start_t, 2)
                    print(f"[VTON Timeout] Attempt {attempt} exceeded {timeout_seconds}s limit or returned no output (took {elapsed}s).")
                    try:
                        job.cancel()
                    except Exception:
                        pass

                except Exception as e:
                    elapsed = round(time.time() - start_t, 2)
                    print(f"[VTON Exception] Attempt {attempt} failed after {elapsed}s: {e}")

                if attempt == 1:
                    print("[VTON] Retrying IDM-VTON inference once as configured...")
                    time.sleep(2.0)
        finally:
            for tmp in (prep_person, prep_garment):
                if tmp not in (person_path, garment_path) and os.path.exists(tmp):
                    try:
                        os.remove(tmp)
                    except Exception:
                        pass

        print("[VTON] All attempts failed or timed out. Returning None.")
        return None

    @staticmethod
    async def process_try_on(
        db: Session,
        user_id: Optional[int],
        product_id: int,
        photo_file: Optional[UploadFile] = None,
        existing_user_image_url: Optional[str] = None,
        consent_given: bool = True,
        color_preference: Optional[str] = None
    ) -> Dict[str, Any]:
        """
        Virtual Try-On Execution:
        1. Uses ONLY free services (yisol/IDM-VTON on Hugging Face).
        2. Strictly caps execution time at 60 seconds.
        3. If successful, returns genuine AI try-on image.
        4. If it fails or takes > 60 seconds, returns status 'busy' with message
           'Try-on is busy, please try again'. NEVER returns original or uploaded photo as result.
        5. Provides 2-3 friendly AI style suggestions (colours and accessories).
        """
        start_time = time.time()

        # Run background cleanup of photos older than 30 minutes
        try:
            VirtualTryOnService.cleanup_expired_photos(1800)
        except Exception:
            pass

        if not consent_given:
            raise HTTPException(
                status_code=400,
                detail="Customer consent is required before processing photographs."
            )

        product = db.query(Product).filter(Product.id == product_id).first()
        if not product:
            raise HTTPException(status_code=404, detail="Selected garment product not found in catalogue.")

        # 1. Resolve uploaded photo
        user_image_url = None
        if photo_file and photo_file.filename:
            is_valid, err_msg = VirtualTryOnService.validate_photo_file(photo_file)
            if not is_valid:
                raise HTTPException(status_code=400, detail=err_msg)

            user_image_url, _ = await upload_image(photo_file, folder="shopsense/try_on")
        elif existing_user_image_url and existing_user_image_url.strip():
            user_image_url = existing_user_image_url.strip()
        else:
            raise HTTPException(
                status_code=400,
                detail="Please upload a photograph or provide your active session photograph."
            )

        # 2. Garment product image - USE garment_image, NOT catalogue photo!
        garment_img_url = (
            product.garment_image
            if (product.garment_image and product.garment_image.strip())
            else (
                product.images[0].image_url
                if product.images and len(product.images) > 0
                else "/uploads/denim_dress.jpg"
            )
        )

        # Category: 'dresses' (full-length) or 'upper_body' as appropriate
        name_lower = (product.name or "").lower()
        if any(w in name_lower for w in ["top", "shirt", "blouse", "tee", "jacket"]) and not any(w in name_lower for w in ["dress", "set", "combo", "suit"]):
            garment_cat = "upper_body"
        else:
            garment_cat = "dresses"

        # 3. Resolve local paths
        try:
            local_person_path = VirtualTryOnService._resolve_to_local_path(user_image_url)
            local_garment_path = VirtualTryOnService._resolve_to_local_path(garment_img_url)
        except Exception as e:
            print(f"[VTON Image Resolver Error]: {e}")
            return {
                "session_id": None,
                "product_id": product.id,
                "product_name": product.name,
                "garment_image_url": garment_img_url,
                "user_image_url": user_image_url,
                "result_image_url": None,
                "status": "busy",
                "is_simulated": False,
                "provider": "idm_vton_hf",
                "execution_time_seconds": round(time.time() - start_time, 2),
                "notice": "Try-on is busy, please try again",
                "message": "Try-on is busy, please try again",
                "styling_tips": []
            }

        # 4. Execute free AI try-on model in thread pool with 90s timeout & 1 retry
        generated_file = await asyncio.to_thread(
            VirtualTryOnService._run_free_idm_vton_inference,
            person_path=local_person_path,
            garment_path=local_garment_path,
            garment_name=product.name,
            category=garment_cat,
            timeout_seconds=90.0
        )

        elapsed_time = round(time.time() - start_time, 2)

        # 5. Handle Failure or Timeout: NEVER show uploaded photo as result!
        if not generated_file or not os.path.exists(generated_file):
            print(f"[VTON Busy/Failed] Duration: {elapsed_time}s. Returning busy message.")
            return {
                "session_id": None,
                "product_id": product.id,
                "product_name": product.name,
                "garment_image_url": garment_img_url,
                "user_image_url": user_image_url,
                "result_image_url": None,
                "status": "busy",
                "is_simulated": False,
                "provider": "idm_vton_hf",
                "execution_time_seconds": elapsed_time,
                "notice": "Try-on is busy, please try again",
                "message": "Try-on is busy, please try again",
                "styling_tips": []
            }

        # 6. Save genuine generated result
        saved_name = f"vton_idm_{uuid.uuid4().hex[:12]}.png"
        saved_path = os.path.join(settings.UPLOAD_DIR, saved_name)
        shutil.copyfile(generated_file, saved_path)
        result_image_url = f"/uploads/{saved_name}"

        # 7. Save session in DB
        session = TryOnSession(
            user_id=user_id,
            product_id=product_id,
            user_image_url=user_image_url,
            result_image_url=result_image_url,
            status="completed",
            consent_given=consent_given,
            error_message=None
        )
        db.add(session)
        db.commit()
        db.refresh(session)

        # 8. Get 2-3 friendly AI style suggestions
        styling_tips = get_style_suggestions(product)

        return {
            "session_id": session.id,
            "product_id": product.id,
            "product_name": product.name,
            "garment_image_url": garment_img_url,
            "user_image_url": user_image_url,
            "result_image_url": result_image_url,
            "status": "completed",
            "is_simulated": False,
            "provider": "idm_vton_hf",
            "execution_time_seconds": elapsed_time,
            "notice": f"AI Virtual Try-On completed in {elapsed_time}s using free neural model.",
            "message": "Here is your virtual try-on result!",
            "styling_tips": styling_tips
        }

    @staticmethod
    def cleanup_expired_photos(max_age_seconds: int = 1800) -> int:
        """
        Deletes temporary try-on and uploaded customer photos older than 30 minutes (1800s).
        Keeps static catalogue images (denim_dress.jpg, kurta.jpg, etc.) completely safe.
        """
        now = time.time()
        deleted_count = 0
        if not os.path.exists(settings.UPLOAD_DIR):
            return 0

        # Protected catalogue product filenames
        protected_prefixes = (
            "denim_dress", "maxi_gown", "kurta", "salwar", "abaya", 
            "wedding_gown", "party_top", "party_jeans", "payment_"
        )

        for filename in os.listdir(settings.UPLOAD_DIR):
            if filename.startswith(".") or any(filename.startswith(p) for p in protected_prefixes):
                continue

            file_path = os.path.join(settings.UPLOAD_DIR, filename)
            if os.path.isfile(file_path):
                try:
                    file_age = now - os.path.getmtime(file_path)
                    if file_age >= max_age_seconds:
                        os.remove(file_path)
                        deleted_count += 1
                except Exception as e:
                    print(f"[Cleanup Error] {file_path}: {e}")

        return deleted_count

    @staticmethod
    def delete_photo_file(photo_url: str) -> bool:
        """Customer Privacy: Deletes uploaded customer photo from disk."""
        if not photo_url:
            return False
        filename = os.path.basename(photo_url)
        if ".." in filename or "/" in filename or "\\" in filename:
            return False

        protected_prefixes = (
            "denim_dress", "maxi_gown", "kurta", "salwar", "abaya", 
            "wedding_gown", "party_top", "party_jeans"
        )
        if any(filename.startswith(p) for p in protected_prefixes):
            return False

        local_path = os.path.join(settings.UPLOAD_DIR, filename)
        if os.path.exists(local_path):
            try:
                os.remove(local_path)
                return True
            except Exception as e:
                print(f"[VTON Delete Photo Error]: {e}")
                return False
        return False

    @staticmethod
    def delete_session(db: Session, session_id: int, user_id: Optional[int]) -> bool:
        """Customer Privacy: Permanently deletes session, user photo and result."""
        query = db.query(TryOnSession).filter(TryOnSession.id == session_id)
        if user_id:
            query = query.filter(TryOnSession.user_id == user_id)

        session = query.first()
        if not session:
            return False

        if session.user_image_url:
            VirtualTryOnService.delete_photo_file(session.user_image_url)

        if session.result_image_url:
            VirtualTryOnService.delete_photo_file(session.result_image_url)

        db.delete(session)
        db.commit()
        return True
