import os
import uuid
import shutil
from typing import Tuple, Optional
from fastapi import UploadFile, HTTPException
from app.config import settings

# Attempt to configure Cloudinary if credentials are supplied
cloudinary_configured = False
if settings.CLOUDINARY_CLOUD_NAME and settings.CLOUDINARY_API_KEY and settings.CLOUDINARY_API_SECRET:
    try:
        import cloudinary
        import cloudinary.uploader
        cloudinary.config(
            cloud_name=settings.CLOUDINARY_CLOUD_NAME,
            api_key=settings.CLOUDINARY_API_KEY,
            api_secret=settings.CLOUDINARY_API_SECRET,
            secure=True
        )
        cloudinary_configured = True
    except Exception as e:
        print(f"[Cloudinary] Configuration failed: {e}")

ALLOWED_MIME_TYPES = {"image/jpeg", "image/png", "image/webp", "image/jpg"}
MAX_FILE_SIZE = 10 * 1024 * 1024  # 10 MB

async def upload_image_bytes(
    contents: bytes,
    filename: str,
    content_type: str,
    folder: str = "shopsense/products"
) -> Tuple[str, Optional[str]]:
    """
    Uploads raw image bytes either to Cloudinary (if configured)
    or to local storage (/uploads) with frontend/public/uploads mirror.
    Returns: (image_url, public_id)
    """
    if content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid image format: {content_type}. Only JPEG, PNG, and WebP are allowed."
        )

    if len(contents) > MAX_FILE_SIZE:
        raise HTTPException(
            status_code=400,
            detail="File size exceeds maximum limit of 10 MB."
        )

    if cloudinary_configured:
        try:
            import io
            import cloudinary.uploader
            result = cloudinary.uploader.upload(
                io.BytesIO(contents),
                folder=folder,
                resource_type="image",
                transformation=[
                    {'quality': 'auto:good'},
                    {'fetch_format': 'auto'}
                ]
            )
            return result.get("secure_url"), result.get("public_id")
        except Exception as e:
            print(f"[Cloudinary] Upload failed, falling back to local storage: {e}")

    os.makedirs(settings.UPLOAD_DIR, exist_ok=True)
    extension = os.path.splitext(filename or "image.jpg")[1].lower() or ".jpg"
    unique_filename = f"{uuid.uuid4().hex}{extension}"
    destination_path = os.path.join(settings.UPLOAD_DIR, unique_filename)

    with open(destination_path, "wb") as buffer:
        buffer.write(contents)

    try:
        frontend_uploads = os.path.join(
            os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__)))),
            "frontend", "public", "uploads"
        )
        if os.path.exists(frontend_uploads):
            with open(os.path.join(frontend_uploads, unique_filename), "wb") as f_buf:
                f_buf.write(contents)
    except Exception as copy_err:
        print(f"[Upload Warning] Could not mirror image to frontend public: {copy_err}")

    image_url = f"/uploads/{unique_filename}"
    public_id = f"local_{unique_filename}"
    return image_url, public_id


async def upload_image(file: UploadFile, folder: str = "shopsense/products") -> Tuple[str, Optional[str]]:
    """
    Uploads an image either to Cloudinary (if credentials are set)
    or to local storage (/uploads) as a robust, fully working fallback.
    Returns: (image_url, public_id)
    """
    if file.content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=400,
            detail=f"Invalid image format: {file.content_type}. Only JPEG, PNG, and WebP are allowed."
        )

    contents = await file.read()
    await file.seek(0)
    return await upload_image_bytes(
        contents=contents,
        filename=file.filename or "image.jpg",
        content_type=file.content_type,
        folder=folder,
    )

def delete_image(public_id: str) -> bool:
    """
    Deletes an image from Cloudinary or local storage.
    """
    if not public_id:
        return False

    if public_id.startswith("local_"):
        filename = public_id.replace("local_", "")
        file_path = os.path.join(settings.UPLOAD_DIR, filename)
        if os.path.exists(file_path):
            try:
                os.remove(file_path)
                return True
            except Exception:
                return False
        return True

    if cloudinary_configured:
        try:
            import cloudinary.uploader
            cloudinary.uploader.destroy(public_id)
            return True
        except Exception as e:
            print(f"[Cloudinary] Deletion failed: {e}")
            return False

    return True
