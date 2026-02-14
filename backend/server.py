from fastapi import FastAPI, APIRouter, UploadFile, File, HTTPException
from fastapi.responses import JSONResponse
from dotenv import load_dotenv
from starlette.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
import logging
from pathlib import Path
from pydantic import BaseModel, Field, ConfigDict
from typing import List, Optional
import uuid
from datetime import datetime, timezone
import base64
import io
from emergentintegrations.llm.chat import LlmChat, UserMessage, ImageContent
import math

ROOT_DIR = Path(__file__).parent
load_dotenv(ROOT_DIR / '.env')

# MongoDB connection
mongo_url = os.environ.get('MONGO_URL', 'mongodb://localhost:27017')
client = AsyncIOMotorClient(mongo_url)
db = client[os.environ.get('DB_NAME', 'test_database')]

# Create the main app without a prefix
app = FastAPI()

# Create a router with the /api prefix
api_router = APIRouter(prefix="/api")

# Models
class Bin(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    dept: str
    lat: float
    lng: float
    capacity: int
    qr_code: Optional[str] = None
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))

class BinCreate(BaseModel):
    dept: str
    lat: float
    lng: float
    capacity: int
    qr_code: Optional[str] = None

class BinReading(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    bin_id: str
    fill_percent: float
    lat: float
    lng: float
    timestamp: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    image_url: Optional[str] = None

class Task(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    bin_id: str
    dept: str
    priority: str
    assigned_to: Optional[str] = None
    status: str = "pending"
    created_at: datetime = Field(default_factory=lambda: datetime.now(timezone.utc))
    completed_at: Optional[datetime] = None
    completion_evidence: Optional[str] = None

class TaskComplete(BaseModel):
    lat: float
    lng: float
    timestamp: datetime

class User(BaseModel):
    model_config = ConfigDict(extra="ignore")
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    name: str
    role: str
    phone: Optional[str] = None

# Helper functions
def calculate_distance(lat1: float, lon1: float, lat2: float, lon2: float) -> float:
    """Calculate distance between two coordinates in meters using Haversine formula"""
    R = 6371000  # Earth's radius in meters
    phi1 = math.radians(lat1)
    phi2 = math.radians(lat2)
    delta_phi = math.radians(lat2 - lat1)
    delta_lambda = math.radians(lon2 - lon1)
    
    a = math.sin(delta_phi / 2) ** 2 + math.cos(phi1) * math.cos(phi2) * math.sin(delta_lambda / 2) ** 2
    c = 2 * math.atan2(math.sqrt(a), math.sqrt(1 - a))
    
    return R * c

async def analyze_bin_image(image_base64: str) -> float:
    """Use AI to analyze bin fill level from image"""
    try:
        api_key = os.environ.get('EMERGENT_LLM_KEY', '')
        if not api_key:
            raise ValueError("EMERGENT_LLM_KEY not found")
        
        chat = LlmChat(
            api_key=api_key,
            session_id=str(uuid.uuid4()),
            system_message="You are an expert at analyzing waste bin images. Respond ONLY with a number between 0-100 representing the fill percentage."
        ).with_model("openai", "gpt-5.2")
        
        image_content = ImageContent(image_base64=image_base64)
        user_message = UserMessage(
            text="Analyze this waste bin image and estimate the fill level as a percentage (0-100). Consider the visible waste relative to bin capacity. Respond with ONLY the number, no other text.",
            file_contents=[image_content]
        )
        
        response = await chat.send_message(user_message)
        fill_percent = float(response.strip())
        return max(0, min(100, fill_percent))
    except Exception as e:
        logging.error(f"Error analyzing image: {e}")
        return 50.0  # Default fallback

async def create_task_if_needed(bin_id: str, dept: str, fill_percent: float):
    """Auto-create task if fill level exceeds 75%"""
    if fill_percent > 75:
        # Check if there's already an open task for this bin
        existing_task = await db.tasks.find_one({
            "bin_id": bin_id,
            "status": {"$in": ["pending", "assigned", "in_progress"]}
        }, {"_id": 0})
        
        if not existing_task:
            priority = "critical" if fill_percent > 90 else "high"
            task = Task(
                bin_id=bin_id,
                dept=dept,
                priority=priority,
                status="pending"
            )
            doc = task.model_dump()
            doc['created_at'] = doc['created_at'].isoformat()
            await db.tasks.insert_one(doc)
            logging.info(f"Created task for bin {bin_id} with {fill_percent}% fill")

# API Routes
@api_router.get("/")
async def root():
    return {"message": "Campus Waste Management API"}

# Bins
@api_router.post("/bins", response_model=Bin)
async def create_bin(bin_data: BinCreate):
    bin_obj = Bin(**bin_data.model_dump())
    doc = bin_obj.model_dump()
    doc['created_at'] = doc['created_at'].isoformat()
    await db.bins.insert_one(doc)
    return bin_obj

@api_router.get("/bins", response_model=List[Bin])
async def get_bins(dept: Optional[str] = None):
    query = {"dept": dept} if dept else {}
    bins = await db.bins.find(query, {"_id": 0}).to_list(1000)
    for bin_item in bins:
        if isinstance(bin_item.get('created_at'), str):
            bin_item['created_at'] = datetime.fromisoformat(bin_item['created_at'])
    return bins

@api_router.get("/bins/{bin_id}", response_model=Bin)
async def get_bin(bin_id: str):
    bin_data = await db.bins.find_one({"id": bin_id}, {"_id": 0})
    if not bin_data:
        raise HTTPException(status_code=404, detail="Bin not found")
    if isinstance(bin_data.get('created_at'), str):
        bin_data['created_at'] = datetime.fromisoformat(bin_data['created_at'])
    return bin_data

# Photo upload and analysis
@api_router.post("/photos/upload")
async def upload_photo(file: UploadFile = File(...)):
    try:
        contents = await file.read()
        image_base64 = base64.b64encode(contents).decode('utf-8')
        
        # Store image (in production, use cloud storage)
        image_id = str(uuid.uuid4())
        
        return JSONResponse({"image_id": image_id, "image_base64": image_base64})
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@api_router.post("/photos/analyze")
async def analyze_photo(data: dict):
    try:
        image_base64 = data.get('image_base64')
        bin_id = data.get('bin_id')
        lat = data.get('lat')
        lng = data.get('lng')
        
        if not all([image_base64, bin_id, lat, lng]):
            raise HTTPException(status_code=400, detail="Missing required fields")
        
        # Get bin details
        bin_data = await db.bins.find_one({"id": bin_id}, {"_id": 0})
        if not bin_data:
            raise HTTPException(status_code=404, detail="Bin not found")
        
        # Validate GPS proximity
        distance = calculate_distance(lat, lng, bin_data['lat'], bin_data['lng'])
        if distance > 15:  # 15 meters threshold
            raise HTTPException(status_code=400, detail=f"Location too far from bin ({distance:.1f}m)")
        
        # Analyze image
        fill_percent = await analyze_bin_image(image_base64)
        
        # Store reading
        reading = BinReading(
            bin_id=bin_id,
            fill_percent=fill_percent,
            lat=lat,
            lng=lng,
            image_url=f"data:image/jpeg;base64,{image_base64[:100]}..."
        )
        doc = reading.model_dump()
        doc['timestamp'] = doc['timestamp'].isoformat()
        await db.bin_readings.insert_one(doc)
        
        # Auto-create task if needed
        await create_task_if_needed(bin_id, bin_data['dept'], fill_percent)
        
        return {"fill_percent": fill_percent, "reading_id": reading.id}
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Error analyzing photo: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Tasks
@api_router.get("/tasks", response_model=List[Task])
async def get_tasks(status: Optional[str] = None, dept: Optional[str] = None):
    query = {}
    if status:
        query['status'] = status
    if dept:
        query['dept'] = dept
    
    tasks = await db.tasks.find(query, {"_id": 0}).sort("created_at", -1).to_list(1000)
    for task in tasks:
        if isinstance(task.get('created_at'), str):
            task['created_at'] = datetime.fromisoformat(task['created_at'])
        if task.get('completed_at') and isinstance(task['completed_at'], str):
            task['completed_at'] = datetime.fromisoformat(task['completed_at'])
    return tasks

@api_router.get("/tasks/{task_id}", response_model=Task)
async def get_task(task_id: str):
    task_data = await db.tasks.find_one({"id": task_id}, {"_id": 0})
    if not task_data:
        raise HTTPException(status_code=404, detail="Task not found")
    if isinstance(task_data.get('created_at'), str):
        task_data['created_at'] = datetime.fromisoformat(task_data['created_at'])
    if task_data.get('completed_at') and isinstance(task_data['completed_at'], str):
        task_data['completed_at'] = datetime.fromisoformat(task_data['completed_at'])
    return task_data

@api_router.patch("/tasks/{task_id}/complete")
async def complete_task(task_id: str, data: dict):
    try:
        lat = data.get('lat')
        lng = data.get('lng')
        image_base64 = data.get('image_base64')
        
        if not all([lat, lng]):
            raise HTTPException(status_code=400, detail="Missing GPS coordinates")
        
        # Get task
        task_data = await db.tasks.find_one({"id": task_id}, {"_id": 0})
        if not task_data:
            raise HTTPException(status_code=404, detail="Task not found")
        
        if task_data['status'] == 'completed':
            raise HTTPException(status_code=400, detail="Task already completed")
        
        # Get bin
        bin_data = await db.bins.find_one({"id": task_data['bin_id']}, {"_id": 0})
        if not bin_data:
            raise HTTPException(status_code=404, detail="Bin not found")
        
        # Validate GPS proximity
        distance = calculate_distance(lat, lng, bin_data['lat'], bin_data['lng'])
        if distance > 15:
            raise HTTPException(status_code=400, detail=f"Location too far from bin ({distance:.1f}m). Must be within 15m.")
        
        # Update task
        await db.tasks.update_one(
            {"id": task_id},
            {
                "$set": {
                    "status": "completed",
                    "completed_at": datetime.now(timezone.utc).isoformat(),
                    "completion_evidence": f"data:image/jpeg;base64,{image_base64[:100] if image_base64 else ''}..."
                }
            }
        )
        
        return {"message": "Task completed successfully"}
    except HTTPException:
        raise
    except Exception as e:
        logging.error(f"Error completing task: {e}")
        raise HTTPException(status_code=500, detail=str(e))

# Analytics
@api_router.get("/analytics/overview")
async def get_analytics_overview():
    # Get department-wise bin counts
    pipeline = [
        {"$group": {"_id": "$dept", "count": {"$sum": 1}}},
        {"$project": {"dept": "$_id", "count": 1, "_id": 0}}
    ]
    dept_bins = await db.bins.aggregate(pipeline).to_list(100)
    
    # Get department-wise task counts
    task_pipeline = [
        {"$group": {"_id": "$dept", "total": {"$sum": 1}, 
         "completed": {"$sum": {"$cond": [{"$eq": ["$status", "completed"]}, 1, 0]}}}},
        {"$project": {"dept": "$_id", "total": 1, "completed": 1, "_id": 0}}
    ]
    dept_tasks = await db.tasks.aggregate(task_pipeline).to_list(100)
    
    # Get latest readings
    latest_readings = await db.bin_readings.find({}, {"_id": 0}).sort("timestamp", -1).limit(100).to_list(100)
    
    # Calculate average response time per department
    response_times = []
    completed_tasks = await db.tasks.find({"status": "completed"}, {"_id": 0}).to_list(1000)
    dept_response = {}
    
    for task in completed_tasks:
        if task.get('completed_at') and task.get('created_at'):
            created = datetime.fromisoformat(task['created_at']) if isinstance(task['created_at'], str) else task['created_at']
            completed = datetime.fromisoformat(task['completed_at']) if isinstance(task['completed_at'], str) else task['completed_at']
            diff = (completed - created).total_seconds() / 3600  # hours
            dept = task['dept']
            if dept not in dept_response:
                dept_response[dept] = []
            dept_response[dept].append(diff)
    
    avg_response = [{"dept": k, "avg_hours": sum(v)/len(v)} for k, v in dept_response.items() if v]
    
    return {
        "dept_bins": dept_bins,
        "dept_tasks": dept_tasks,
        "latest_readings": latest_readings[:20],
        "dept_response_times": avg_response
    }

@api_router.get("/analytics/bin/{bin_id}")
async def get_bin_analytics(bin_id: str):
    readings = await db.bin_readings.find({"bin_id": bin_id}, {"_id": 0}).sort("timestamp", -1).to_list(100)
    tasks = await db.tasks.find({"bin_id": bin_id}, {"_id": 0}).sort("created_at", -1).to_list(100)
    
    return {
        "readings": readings,
        "tasks": tasks
    }

# Include the router in the main app
app.include_router(api_router)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_origins=os.environ.get('CORS_ORIGINS', '*').split(','),
    allow_methods=["*"],
    allow_headers=["*"],
)

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

@app.on_event("shutdown")
async def shutdown_db_client():
    client.close()