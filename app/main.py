# main.py
from fastapi import FastAPI, Request
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

from app.core.settings import get_settings
from app.routers.tags import router as tags_router
from app.routers.pipeline import router as pipeline_router

def create_app() -> FastAPI:
    settings = get_settings()
    app = FastAPI(title="Alfresco Tag Uploader")

    # Static + templates
    app.mount("/static", StaticFiles(directory="app/static"), name="static")
    templates = Jinja2Templates(directory="app/templates")
    app.state.templates = templates
    app.state.settings = settings

    # Include single 'tags' router at prefix /api/tags
    app.include_router(tags_router, prefix="/api/tags", tags=["tags"])
    
    # Include single 'pipeline' router at prefix /api/pipeline
    app.include_router(pipeline_router, prefix="/api/trigger-pipeline", tags=["trigger-pipeline"])
    

    # Serve UI (index page)
    @app.get("/", include_in_schema=False)
    async def root(request: Request):
        return templates.TemplateResponse("index.html", {"request": request})

    return app

app = create_app()
