from fastapi import FastAPI, HTTPException, Query
from fastapi.staticfiles import StaticFiles
from fastapi.responses import FileResponse, JSONResponse
from kubernetes import client, config
import os
from typing import List, Dict, Optional
import time

app = FastAPI()

# Mount static files
app.mount("/static", StaticFiles(directory="static"), name="static")

# Try to load kube config
try:
    # This works for standard kubeconfig (e.g., ~/.kube/config)
    # If running in-cluster, use config.load_incluster_config()
    config.load_kube_config()
    v1 = client.CoreV1Api()
    print("Kube config loaded and client initialized.")
except Exception as e:
    print(f"Warning: Could not load kube config: {e}")
    v1 = None
    # Continue initialization; requests will fail if config is needed but not present.

@app.get("/")
async def read_root():
    return FileResponse("static/index.html")

@app.get("/api/labels")
def get_labels():
    """
    Fetch all unique label keys from all nodes in the cluster.
    """
    try:
        if not v1:
            raise HTTPException(status_code=500, detail="Kubernetes client not initialized")
            
        t_start = time.time()
        nodes = v1.list_node()
        print(f"DEBUG: list_node took {time.time() - t_start:.4f}s")
        
        all_labels = set()
        for node in nodes.items:
            if node.metadata.labels:
                all_labels.update(node.metadata.labels.keys())
        
        return JSONResponse(content={"labels": sorted(list(all_labels))})
    except Exception as e:
        print(f"Error fetching labels: {e}")
        return JSONResponse(content={"labels": []}, status_code=500)

@app.get("/api/nodes")
def get_nodes(label_key: Optional[str] = Query(None, description="Label key to filter by"), 
              label_value: Optional[str] = Query(None, description="Label value to filter by (optional)"),
              name_filter: Optional[str] = Query(None, description="Fuzzy search term for node name")):
    """
    Fetch nodes that match the given label key/value OR fuzzy match the node name.
    """
    try:
        if not v1:
            raise HTTPException(status_code=500, detail="Kubernetes client not initialized")
        
        # If we have label filters, we can try to use label_selector in the API call for efficiency?
        # But since we want to support mixed OR/AND or just name search, simplest is to fetch all 
        # (or just fetch with label selector if ONLY label provided) and then filter.
        # Given this is a small internal tool, fetching list_node() without selector is usually fine 
        # unless cluster is huge. To be safe, let's use selector if provided and no name filter, 
        # but if name filter provided, we might need to search across more.
        
        # Strategy:
        # 1. If label_key provided, use it in selector (more efficient).
        # 2. If ONLY name_filter, fetch all.
        
        selector = None
        if label_key:
            if label_value:
                selector = f"{label_key}={label_value}"
            else:
                selector = f"{label_key}"
        
        print(f"Fetching nodes with selector: {selector}, name_filter: {name_filter}...")
        
        # Fetch nodes
        t_start = time.time()
        if selector:
            nodes = v1.list_node(label_selector=selector)
        else:
            nodes = v1.list_node()
        print(f"DEBUG: list_node (selector={selector}) took {time.time() - t_start:.4f}s")
        
        print(f"Fetched {len(nodes.items)} nodes. Filtering...")
        
        result = []
        for node in nodes.items:
            node_name = node.metadata.name
            
            # Fuzzy Name Filter
            if name_filter and name_filter.lower() not in node_name.lower():
                continue
            
            # If we didn't use selector (e.g. only name_filter was passed), we implicitly matched.
            # But if label_key was NOT passed, and name_filter WAS passed, we are good.
            # If NEITHER was passed, we might return all? Let's allow it or return empty?
            # User might want to browse all.
            
            labels = node.metadata.labels
            
            # Simple status extraction
            status = "Unknown"
            conditions = node.status.conditions
            if conditions:
                for c in conditions:
                    if c.type == "Ready":
                        status = "Ready" if c.status == "True" else "NotReady"
                        break
            
            result.append({
                "name": node_name,
                "labels": labels,
                "status": status,
                "capacity": {
                    "cpu": node.status.capacity.get("cpu"),
                    "memory": node.status.capacity.get("memory")
                }
            })
            
        return JSONResponse(content={"nodes": result})

    except Exception as e:
        print(f"Error fetching nodes: {e}")
        # Return empty list on error for now or raise
        raise HTTPException(status_code=500, detail=str(e))

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8000)
