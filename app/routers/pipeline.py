from fastapi import APIRouter

router = APIRouter()

@router.post("/auto-tag")
def auto_tag_trigger(data: dict):
    print("data",data)
    return "triggered auto tag pipeline"