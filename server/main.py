"""华夏营造 · 中国古建筑三维鉴赏图谱 数据服务

启动：
    python -m uvicorn main:app --reload --port 8000
或在项目根目录：
    python server/main.py
"""
from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Dict, List, Optional

from fastapi import FastAPI, HTTPException, Query
from fastapi.middleware.cors import CORSMiddleware

DATA_FILE = Path(__file__).parent / "data" / "architectures.json"
ATLAS: Dict[str, Any] = json.loads(DATA_FILE.read_text(encoding="utf-8"))

app = FastAPI(
    title="华夏营造 API",
    description="中国古建筑分类、地域、解说词与结构热点数据服务",
    version=ATLAS["meta"]["version"],
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.get("/api/health")
def health() -> Dict[str, Any]:
    return {"status": "ok", "count": len(ATLAS["architectures"])}


@app.get("/api/atlas")
def get_atlas() -> Dict[str, Any]:
    """返回完整图谱数据（前端首选接口）"""
    return ATLAS


@app.get("/api/meta")
def get_meta() -> Dict[str, Any]:
    return ATLAS["meta"]


@app.get("/api/architectures")
def list_architectures(
    category: Optional[str] = None,
    region: Optional[str] = None,
    system: Optional[str] = None,
    roof: Optional[str] = None,
    year_min: Optional[int] = None,
    year_max: Optional[int] = None,
    q: Optional[str] = None,
) -> List[Dict[str, Any]]:
    """多条件筛选建筑。所有条件为 AND，字符串为精确匹配。"""
    items = ATLAS["architectures"]
    if category:
        items = [a for a in items if a["category"] == category]
    if region:
        items = [a for a in items if a["region"] == region]
    if system:
        items = [a for a in items if a["system"] == system]
    if roof:
        items = [a for a in items if a["roof"] == roof]
    if year_min is not None:
        items = [a for a in items if a["year"] >= year_min]
    if year_max is not None:
        items = [a for a in items if a["year"] <= year_max]
    if q:
        kw = q.lower()
        items = [
            a for a in items
            if kw in " ".join(
                [a["name"], a["alias"], a["english"], a["location"], a["era"], a["summary"], *a["tags"]]
            ).lower()
        ]
    return items


@app.get("/api/architectures/{architecture_id}")
def get_architecture(architecture_id: str) -> Dict[str, Any]:
    for a in ATLAS["architectures"]:
        if a["id"] == architecture_id:
            return a
    raise HTTPException(status_code=404, detail="建筑不存在")


@app.get("/api/narration/{architecture_id}")
def get_narration(architecture_id: str) -> Dict[str, Any]:
    a = get_architecture(architecture_id)
    return {"id": a["id"], "name": a["name"], "lead": a["lead"], "chapters": a["narration"]}


@app.get("/api/hotspots/{architecture_id}")
def get_hotspots(architecture_id: str) -> Dict[str, Any]:
    a = get_architecture(architecture_id)
    return {"id": a["id"], "name": a["name"], "hotspots": a["hotspots"]}


@app.get("/api/categories")
def get_categories() -> List[Dict[str, Any]]:
    return ATLAS["meta"]["categories"]


@app.get("/api/regions")
def get_regions() -> List[Dict[str, Any]]:
    return ATLAS["meta"]["regions"]


@app.get("/api/roof-types")
def get_roof_types() -> List[Dict[str, Any]]:
    return ATLAS["meta"]["roofTypes"]


@app.get("/api/search")
def search(keyword: str = Query(..., min_length=1)) -> List[Dict[str, Any]]:
    return list_architectures(q=keyword)


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=False)
