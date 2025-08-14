from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from motor.motor_asyncio import AsyncIOMotorClient
import os
from datetime import datetime
import razorpay
from pydantic import BaseModel
from typing import List, Optional
import uuid

app = FastAPI()

# CORS middleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# MongoDB connection
MONGO_URL = os.environ.get('MONGO_URL', 'mongodb://localhost:27017/')
client = AsyncIOMotorClient(MONGO_URL)
db = client.kaamle_odisha

# Razorpay client - using test credentials
razorpay_client = razorpay.Client(auth=("rzp_test_1DP5mmOlF5G5ag", "thisissecretkey"))

# Pydantic models
class Worker(BaseModel):
    id: str
    name: str
    category: str
    location: str
    district: str
    phone: str
    experience: int
    rate_per_hour: int
    rate_per_day: int
    rating: float
    total_reviews: int
    skills: List[str]
    availability: str
    profile_image: str
    verified: bool
    description: str

class BookingRequest(BaseModel):
    worker_id: str
    customer_name: str
    customer_phone: str
    customer_address: str
    service_date: str
    service_time: str
    service_type: str  # hourly or daily
    duration: int  # hours or days
    special_requirements: Optional[str] = ""

class PaymentOrder(BaseModel):
    amount: int  # in paise
    currency: str = "INR"
    booking_id: str

# Odisha districts and major cities
ODISHA_LOCATIONS = {
    "Bhubaneswar": "Khurda",
    "Cuttack": "Cuttack", 
    "Rourkela": "Sundargarh",
    "Berhampur": "Ganjam",
    "Sambalpur": "Sambalpur",
    "Puri": "Puri",
    "Balangir": "Balangir",
    "Baripada": "Mayurbhanj",
    "Jharsuguda": "Jharsuguda",
    "Jeypore": "Koraput",
    "Angul": "Angul",
    "Barbil": "Keonjhar",
    "Kendrapara": "Kendrapara",
    "Paradip": "Jagatsinghpur",
    "Rayagada": "Rayagada"
}

WORKER_CATEGORIES = [
    "House Maids",
    "Cooks", 
    "Construction Labourers",
    "Plumbers",
    "Electricians",
    "Cleaners",
    "Painters",
    "Interior Designers",
    "Daily Helpers",
    "Tutors/Teachers",
    "Automobile Mechanics",
    "Transport Workers"
]

# Sample workers data for testing
SAMPLE_WORKERS = [
    {
        "id": str(uuid.uuid4()),
        "name": "Rajesh Kumar",
        "category": "Plumbers",
        "location": "Bhubaneswar",
        "district": "Khurda",
        "phone": "+91-9876543210",
        "experience": 5,
        "rate_per_hour": 200,
        "rate_per_day": 1500,
        "rating": 4.5,
        "total_reviews": 23,
        "skills": ["Pipe Fitting", "Leak Repair", "Bathroom Installation"],
        "availability": "Available",
        "profile_image": "https://images.unsplash.com/photo-1579580033453-2327e067baa9?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2Nzd8MHwxfHNlYXJjaHwzfHxwbHVtYmVyJTIwZWxlY3RyaWNpYW58ZW58MHx8fHwxNzU1MTMwNjUzfDA&ixlib=rb-4.1.0&q=85",
        "verified": True,
        "description": "Experienced plumber with 5 years of expertise in residential and commercial plumbing."
    },
    {
        "id": str(uuid.uuid4()),
        "name": "Sunita Devi",
        "category": "House Maids",
        "location": "Cuttack",
        "district": "Cuttack",
        "phone": "+91-9876543211",
        "experience": 3,
        "rate_per_hour": 150,
        "rate_per_day": 1000,
        "rating": 4.8,
        "total_reviews": 31,
        "skills": ["House Cleaning", "Cooking", "Laundry"],
        "availability": "Available",
        "profile_image": "https://images.unsplash.com/photo-1686178827149-6d55c72d81df?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDk1NzZ8MHwxfHNlYXJjaHwzfHxob21lJTIwc2VydmljZXN8ZW58MHx8fHwxNzU1MTMwNjYxfDA&ixlib=rb-4.1.0&q=85",
        "verified": True,
        "description": "Reliable house maid with excellent cleaning skills and cooking experience."
    },
    {
        "id": str(uuid.uuid4()),
        "name": "Prakash Sahu",
        "category": "Electricians", 
        "location": "Rourkela",
        "district": "Sundargarh",
        "phone": "+91-9876543212",
        "experience": 7,
        "rate_per_hour": 250,
        "rate_per_day": 1800,
        "rating": 4.6,
        "total_reviews": 19,
        "skills": ["Wiring", "AC Installation", "Electrical Repair"],
        "availability": "Available",
        "profile_image": "https://images.unsplash.com/photo-1579580033453-2327e067baa9?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2Nzd8MHwxfHNlYXJjaHwzfHxwbHVtYmVyJTIwZWxlY3RyaWNpYW58ZW58MHx8fHwxNzU1MTMwNjUzfDA&ixlib=rb-4.1.0&q=85",
        "verified": True,
        "description": "Certified electrician with expertise in residential and industrial electrical work."
    },
    {
        "id": str(uuid.uuid4()),
        "name": "Ramesh Behera",
        "category": "Construction Labourers",
        "location": "Berhampur",
        "district": "Ganjam", 
        "phone": "+91-9876543213",
        "experience": 4,
        "rate_per_hour": 180,
        "rate_per_day": 1200,
        "rating": 4.3,
        "total_reviews": 15,
        "skills": ["Masonry", "Concrete Work", "Building Construction"],
        "availability": "Available",
        "profile_image": "https://images.unsplash.com/photo-1617707627787-4af2ae42ef87?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NTY2Nzh8MHwxfHNlYXJjaHwzfHxkYWlseSUyMHdvcmtlcnN8ZW58MHx8fHwxNzU1MTMwNjQzfDA&ixlib=rb-4.1.0&q=85",
        "verified": True,
        "description": "Skilled construction worker with experience in residential building projects."
    },
    {
        "id": str(uuid.uuid4()),
        "name": "Anita Pradhan",
        "category": "Cooks",
        "location": "Bhubaneswar",
        "district": "Khurda",
        "phone": "+91-9876543214",
        "experience": 6,
        "rate_per_hour": 175,
        "rate_per_day": 1300,
        "rating": 4.7,
        "total_reviews": 28,
        "skills": ["Odia Cuisine", "North Indian", "South Indian"],
        "availability": "Available",
        "profile_image": "https://images.unsplash.com/photo-1505798577917-a65157d3320a?crop=entropy&cs=srgb&fm=jpg&ixid=M3w3NDk1NzZ8MHwxfHNlYXJjaHwxfHxob21lJTIwc2VydmljZXN8ZW58MHx8fHwxNzU1MTMwNjYxfDA&ixlib=rb-4.1.0&q=85",
        "verified": True,
        "description": "Professional cook specializing in traditional Odia cuisine and various Indian dishes."
    }
]

@app.get("/")
async def root():
    return {"message": "Kaamle Odisha - Daily Wage Worker Platform API"}

@app.get("/api/locations")
async def get_locations():
    return {
        "locations": ODISHA_LOCATIONS,
        "categories": WORKER_CATEGORIES
    }

@app.get("/api/workers")
async def get_workers(location: str = None, category: str = None, limit: int = 20):
    workers = SAMPLE_WORKERS.copy()
    
    if location:
        workers = [w for w in workers if w["location"].lower() == location.lower()]
    
    if category:
        workers = [w for w in workers if w["category"].lower() == category.lower()]
    
    return {"workers": workers[:limit]}

@app.get("/api/workers/{worker_id}")
async def get_worker(worker_id: str):
    worker = next((w for w in SAMPLE_WORKERS if w["id"] == worker_id), None)
    if not worker:
        raise HTTPException(status_code=404, detail="Worker not found")
    return worker

@app.post("/api/bookings")
async def create_booking(booking: BookingRequest):
    # Generate booking ID
    booking_id = str(uuid.uuid4())
    
    # Find worker
    worker = next((w for w in SAMPLE_WORKERS if w["id"] == booking.worker_id), None)
    if not worker:
        raise HTTPException(status_code=404, detail="Worker not found")
    
    # Calculate amount
    if booking.service_type == "hourly":
        amount = worker["rate_per_hour"] * booking.duration
    else:
        amount = worker["rate_per_day"] * booking.duration
    
    # Create booking record
    booking_data = {
        "id": booking_id,
        "worker_id": booking.worker_id,
        "worker_name": worker["name"],
        "customer_name": booking.customer_name,
        "customer_phone": booking.customer_phone,
        "customer_address": booking.customer_address,
        "service_date": booking.service_date,
        "service_time": booking.service_time,
        "service_type": booking.service_type,
        "duration": booking.duration,
        "amount": amount,
        "status": "pending",
        "created_at": datetime.now().isoformat(),
        "special_requirements": booking.special_requirements
    }
    
    # Store in database
    await db.bookings.insert_one(booking_data)
    
    return {
        "booking_id": booking_id,
        "amount": amount,
        "worker_name": worker["name"],
        "message": "Booking created successfully"
    }

@app.post("/api/create-payment-order")
async def create_payment_order(order: PaymentOrder):
    try:
        # Create Razorpay order
        razorpay_order = razorpay_client.order.create({
            "amount": order.amount,
            "currency": order.currency,
            "payment_capture": 1
        })
        
        # Store order details
        order_data = {
            "razorpay_order_id": razorpay_order["id"],
            "booking_id": order.booking_id,
            "amount": order.amount,
            "currency": order.currency,
            "status": "created",
            "created_at": datetime.now().isoformat()
        }
        
        await db.payment_orders.insert_one(order_data)
        
        return {
            "order_id": razorpay_order["id"],
            "amount": razorpay_order["amount"],
            "currency": razorpay_order["currency"],
            "key": "rzp_test_1DP5mmOlF5G5ag"  # Return key for frontend
        }
        
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Payment order creation failed: {str(e)}")

@app.post("/api/verify-payment")
async def verify_payment(payment_data: dict):
    try:
        # Verify payment signature
        razorpay_client.utility.verify_payment_signature(payment_data)
        
        # Update booking status
        booking_id = payment_data.get("booking_id")
        if booking_id:
            await db.bookings.update_one(
                {"id": booking_id},
                {"$set": {"status": "confirmed", "payment_id": payment_data.get("razorpay_payment_id")}}
            )
        
        return {"status": "success", "message": "Payment verified successfully"}
        
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Payment verification failed: {str(e)}")

@app.get("/api/bookings/{booking_id}")
async def get_booking(booking_id: str):
    booking = await db.bookings.find_one({"id": booking_id})
    if not booking:
        raise HTTPException(status_code=404, detail="Booking not found")
    
    # Convert ObjectId to string if present
    if "_id" in booking:
        del booking["_id"]
    
    return booking

if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)