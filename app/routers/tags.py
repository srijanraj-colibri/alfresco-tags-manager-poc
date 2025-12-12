# app/routers/tags.py
from typing import Optional, Any, List
from fastapi import APIRouter, UploadFile, File, Form, Depends, HTTPException, Query, Body
from fastapi.responses import JSONResponse
import csv
import io
import httpx

from app.core.settings import Settings, get_settings

router = APIRouter()


def to_str(val: Any) -> str:
    if val is None:
        return ""
    return str(val)


def resolve_cred(form_val: Optional[str], default: Any) -> str:
    if form_val is not None:
        s = form_val.strip()
        if s:
            return s
    return to_str(default)


def build_tags_url(base: Any, endpoint: Any) -> str:
    base_s = to_str(base)
    endpoint_s = to_str(endpoint)
    return f"{base_s.rstrip('/')}/{endpoint_s.lstrip('/')}"


@router.get("", summary="List tags (paginated)")
async def list_tags(
    alfresco_base: Optional[str] = None,
    username: Optional[str] = None,
    password: Optional[str] = None,
    skip: int = Query(0, ge=0),
    limit: int = Query(100, ge=1, le=2000),
    settings: Settings = Depends(get_settings),
):
    base = resolve_cred(alfresco_base, settings.ALFRESCO_BASE_URL)
    user = resolve_cred(username, settings.ALFRESCO_USERNAME)
    pwd = resolve_cred(password, settings.ALFRESCO_PASSWORD)

    tags_url = build_tags_url(base, settings.TAGS_ENDPOINT)
    url = f"{tags_url}?skip={skip}&max={limit}"

    async with httpx.AsyncClient(auth=(user, pwd)) as client:
        r = await client.get(url, timeout=20.0)
        if not r.is_success:
            raise HTTPException(status_code=r.status_code, detail=r.text)
        return JSONResponse(r.json())


@router.post("/upload", summary="Upload CSV and create tags (single batch request)")
async def upload_csv(
    file: UploadFile = File(...),
    alfresco_base: Optional[str] = Form(None),
    username: Optional[str] = Form(None),
    password: Optional[str] = Form(None),
    settings: Settings = Depends(get_settings),
):
    if not file.filename.lower().endswith(".csv"):
        raise HTTPException(status_code=400, detail="Upload a valid CSV file (.csv).")

    text = (await file.read()).decode("utf-8-sig")
    reader = csv.DictReader(io.StringIO(text))

    if "tag" not in reader.fieldnames:
        raise HTTPException(status_code=400, detail="CSV must contain a 'tag' column.")

    tags = [row["tag"].strip() for row in reader if row.get("tag")]
    tags = [t for t in tags if t]

    if not tags:
        return {"message": "CSV contained no tags"}

    payload = [{"tag": t} for t in tags]

    base = resolve_cred(alfresco_base, settings.ALFRESCO_BASE_URL)
    user = resolve_cred(username, settings.ALFRESCO_USERNAME)
    pwd = resolve_cred(password, settings.ALFRESCO_PASSWORD)

    tags_url = build_tags_url(base, settings.TAGS_ENDPOINT)

    async with httpx.AsyncClient(auth=(user, pwd)) as client:
        r = await client.post(tags_url, json=payload, timeout=60.0)

    if r.is_success:
        try:
            return {"mode": "batch", "response": r.json()}
        except Exception:
            return {"mode": "batch", "response": r.text}

    raise HTTPException(status_code=r.status_code, detail=r.text)


@router.post("/add", summary="Add a single tag (batch with single element)")
async def add_single_tag(
    payload: dict = Body(...),  # expecting {"tag": "name"}
    alfresco_base: Optional[str] = None,
    username: Optional[str] = None,
    password: Optional[str] = None,
    settings: Settings = Depends(get_settings),
):
    tag = (payload.get("tag") or "").strip()
    if not tag:
        raise HTTPException(status_code=400, detail="Tag name required")

    base = resolve_cred(alfresco_base, settings.ALFRESCO_BASE_URL)
    user = resolve_cred(username, settings.ALFRESCO_USERNAME)
    pwd = resolve_cred(password, settings.ALFRESCO_PASSWORD)
    tags_url = build_tags_url(base, settings.TAGS_ENDPOINT)

    async with httpx.AsyncClient(auth=(user, pwd)) as client:
        r = await client.post(tags_url, json=[{"tag": tag}], timeout=20.0)

    if r.is_success:
        try:
            return {"mode": "batch", "response": r.json()}
        except Exception:
            return {"mode": "batch", "response": r.text}

    raise HTTPException(status_code=r.status_code, detail=r.text)


@router.post("/delete-batch", summary="Delete multiple tags by id")
async def delete_batch(
    body: dict = Body(...),  # expecting {"ids": ["id1","id2",...]}
    alfresco_base: Optional[str] = None,
    username: Optional[str] = None,
    password: Optional[str] = None,
    settings: Settings = Depends(get_settings),
):
    ids = body.get("ids")
    if not ids or not isinstance(ids, list):
        raise HTTPException(status_code=400, detail="Provide 'ids' as a list of tag ids")

    base = resolve_cred(alfresco_base, settings.ALFRESCO_BASE_URL)
    user = resolve_cred(username, settings.ALFRESCO_USERNAME)
    pwd = resolve_cred(password, settings.ALFRESCO_PASSWORD)
    tags_url = build_tags_url(base, settings.TAGS_ENDPOINT)

    results = []
    async with httpx.AsyncClient(auth=(user, pwd)) as client:
        for tid in ids:
            url = f"{tags_url.rstrip('/')}/{tid}"
            r = await client.delete(url, timeout=15.0)
            results.append({"id": tid, "status": r.status_code, "ok": r.status_code in (200, 204), "text": r.text})

    return {"deleted": [r for r in results if r["ok"]], "failed": [r for r in results if not r["ok"]]}


@router.post("/delete-all", summary="Delete all global tags (DESCTRUCTIVE - requires confirm body)")
async def delete_all(
    body: dict = Body(...),  # expecting {"confirm": "DELETE"}
    alfresco_base: Optional[str] = None,
    username: Optional[str] = None,
    password: Optional[str] = None,
    settings: Settings = Depends(get_settings),
):
    confirm = (body.get("confirm") or "").strip()
    if confirm != "DELETE":
        raise HTTPException(status_code=400, detail="To delete all tags, provide JSON body: {\"confirm\":\"DELETE\"}")

    base = resolve_cred(alfresco_base, settings.ALFRESCO_BASE_URL)
    user = resolve_cred(username, settings.ALFRESCO_USERNAME)
    pwd = resolve_cred(password, settings.ALFRESCO_PASSWORD)
    tags_url = build_tags_url(base, settings.TAGS_ENDPOINT)

    # collect all tag ids (paginated)
    ids: List[str] = []
    skip = 0
    page = 200
    async with httpx.AsyncClient(auth=(user, pwd)) as client:
        while True:
            url = f"{tags_url}?skip={skip}&max={page}"
            r = await client.get(url, timeout=30.0)
            if not r.is_success:
                raise HTTPException(status_code=r.status_code, detail=f"Failed to list tags: {r.text}")
            data = r.json()
            entries = (data.get("list", {}).get("entries", []))
            if not entries:
                break
            for e in entries:
                tid = e.get("entry", {}).get("id")
                if tid:
                    ids.append(tid)
            if len(entries) < page:
                break
            skip += page

        # delete in loop (collect results)
        results = []
        for tid in ids:
            url = f"{tags_url.rstrip('/')}/{tid}"
            r = await client.delete(url, timeout=15.0)
            results.append({"id": tid, "status": r.status_code, "ok": r.status_code in (200, 204), "text": r.text})

    return {"requested": len(ids), "deleted": [r for r in results if r["ok"]], "failed": [r for r in results if not r["ok"]]}


@router.delete("/{tag_id}", summary="Delete global tag by id")
async def delete_tag(
    tag_id: str,
    alfresco_base: Optional[str] = None,
    username: Optional[str] = None,
    password: Optional[str] = None,
    settings: Settings = Depends(get_settings),
):
    base = resolve_cred(alfresco_base, settings.ALFRESCO_BASE_URL)
    user = resolve_cred(username, settings.ALFRESCO_USERNAME)
    pwd = resolve_cred(password, settings.ALFRESCO_PASSWORD)
    tags_url = build_tags_url(base, settings.TAGS_ENDPOINT)
    url = f"{tags_url.rstrip('/')}/{tag_id}"

    async with httpx.AsyncClient(auth=(user, pwd)) as client:
        r = await client.delete(url, timeout=20.0)

    if r.status_code in (200, 204):
        return {"deleted": tag_id}
    raise HTTPException(status_code=r.status_code, detail=r.text)


@router.put("/{tag_id}", summary="Rename global tag by id")
async def rename_tag(
    tag_id: str,
    payload: dict = Body(...),  # expecting {"tag": "new-name"}
    alfresco_base: Optional[str] = None,
    username: Optional[str] = None,
    password: Optional[str] = None,
    settings: Settings = Depends(get_settings),
):
    new_name = (payload.get("tag") or "").strip()
    if not new_name:
        raise HTTPException(status_code=400, detail="New tag name required")

    base = resolve_cred(alfresco_base, settings.ALFRESCO_BASE_URL)
    user = resolve_cred(username, settings.ALFRESCO_USERNAME)
    pwd = resolve_cred(password, settings.ALFRESCO_PASSWORD)
    tags_url = build_tags_url(base, settings.TAGS_ENDPOINT)
    url = f"{tags_url.rstrip('/')}/{tag_id}"

    async with httpx.AsyncClient(auth=(user, pwd)) as client:
        r = await client.put(url, json={"tag": new_name}, timeout=20.0)

    if r.is_success:
        try:
            return {"updated": r.json()}
        except Exception:
            return {"updated": r.text}

    raise HTTPException(status_code=r.status_code, detail=r.text)

