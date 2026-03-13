from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel
from typing import List, Optional
from model import forecast_model
import logging

# Configure logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

# Initialize FastAPI app
app = FastAPI(
    title="Grocery Demand Forecasting ML Service",
    description="ML microservice for predicting product demand using machine learning",
    version="1.0.0"
)

# Enable CORS for communication with Node.js backend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ==================== Pydantic Models ====================

class PredictionRequest(BaseModel):
    """Request model for single prediction"""
    hour: int
    day_of_week: int
    month: int
    is_weekend: Optional[int] = 0


class BatchPredictionRequest(BaseModel):
    """Request model for batch predictions"""
    data: List[PredictionRequest]


class DailyForecastRequest(BaseModel):
    """Request model for daily forecast"""
    day_of_week: int
    month: int


class WeeklyForecastRequest(BaseModel):
    """Request model for weekly forecast"""
    month: int


class PredictionResponse(BaseModel):
    """Response model for predictions"""
    hour: int
    day_of_week: int
    month: int
    predicted_demand: int


class DailyForecastResponse(BaseModel):
    """Response model for daily forecast"""
    day_of_week: int
    month: int
    forecast: List[dict]
    total_daily_demand: int


class WeeklyForecastResponse(BaseModel):
    """Response model for weekly forecast"""
    month: int
    forecast: List[dict]
    average_daily_demand: float


class HealthResponse(BaseModel):
    """Health check response"""
    status: str
    model_loaded: bool
    message: str


# ==================== Endpoints ====================

@app.get("/health", response_model=HealthResponse)
async def health_check():
    """
    Health check endpoint to verify service is running.
    
    Returns:
        Health status and model loading status
    """
    return {
        "status": "healthy",
        "model_loaded": forecast_model.is_loaded,
        "message": "ML Service is running" if forecast_model.is_loaded else "Model not loaded - run train_model.py"
    }


@app.post("/predict", response_model=PredictionResponse)
async def predict_demand(request: PredictionRequest):
    """
    Single demand prediction endpoint.
    
    Args:
        request: PredictionRequest with hour, day_of_week, month, is_weekend
    
    Returns:
        Predicted demand quantity
    """
    if not forecast_model.is_loaded:
        raise HTTPException(status_code=503, detail="Model not loaded. Run train_model.py first.")
    
    try:
        predicted = forecast_model.predict_single(
            hour=request.hour,
            day_of_week=request.day_of_week,
            month=request.month,
            is_weekend=request.is_weekend
        )
        
        logger.info(f"Prediction made: hour={request.hour}, day={request.day_of_week}, month={request.month} -> {predicted}")
        
        return {
            "hour": request.hour,
            "day_of_week": request.day_of_week,
            "month": request.month,
            "predicted_demand": predicted
        }
    except Exception as e:
        logger.error(f"Prediction error: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/predict-batch", response_model=List[PredictionResponse])
async def predict_batch(request: BatchPredictionRequest):
    """
    Batch demand prediction endpoint.
    
    Args:
        request: BatchPredictionRequest with list of prediction data
    
    Returns:
        List of predictions
    """
    if not forecast_model.is_loaded:
        raise HTTPException(status_code=503, detail="Model not loaded. Run train_model.py first.")
    
    try:
        results = []
        for item in request.data:
            predicted = forecast_model.predict_single(
                hour=item.hour,
                day_of_week=item.day_of_week,
                month=item.month,
                is_weekend=item.is_weekend
            )
            results.append({
                "hour": item.hour,
                "day_of_week": item.day_of_week,
                "month": item.month,
                "predicted_demand": predicted
            })
        
        logger.info(f"Batch prediction completed: {len(results)} predictions")
        return results
    except Exception as e:
        logger.error(f"Batch prediction error: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/forecast-daily", response_model=DailyForecastResponse)
async def forecast_daily(request: DailyForecastRequest):
    """
    Daily hourly forecast endpoint.
    
    Args:
        request: DailyForecastRequest with day_of_week and month
    
    Returns:
        24-hour forecast for the day
    """
    if not forecast_model.is_loaded:
        raise HTTPException(status_code=503, detail="Model not loaded. Run train_model.py first.")
    
    try:
        forecast = forecast_model.get_daily_forecast(
            day_of_week=request.day_of_week,
            month=request.month
        )
        
        total_demand = sum(item['predicted'] for item in forecast)
        
        logger.info(f"Daily forecast: day={request.day_of_week}, month={request.month}, total={total_demand}")
        
        return {
            "day_of_week": request.day_of_week,
            "month": request.month,
            "forecast": forecast,
            "total_daily_demand": total_demand
        }
    except Exception as e:
        logger.error(f"Daily forecast error: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/forecast-weekly", response_model=WeeklyForecastResponse)
async def forecast_weekly(request: WeeklyForecastRequest):
    """
    Weekly forecast endpoint.
    
    Args:
        request: WeeklyForecastRequest with month
    
    Returns:
        7-day forecast for the week
    """
    if not forecast_model.is_loaded:
        raise HTTPException(status_code=503, detail="Model not loaded. Run train_model.py first.")
    
    try:
        forecast = forecast_model.get_weekly_forecast(month=request.month)
        
        total_demand = sum(item['predicted'] for item in forecast)
        average_demand = total_demand / 7
        
        logger.info(f"Weekly forecast: month={request.month}, average={average_demand:.2f}")
        
        return {
            "month": request.month,
            "forecast": forecast,
            "average_daily_demand": average_demand
        }
    except Exception as e:
        logger.error(f"Weekly forecast error: {str(e)}")
        raise HTTPException(status_code=400, detail=str(e))


@app.get("/status")
async def service_status():
    """
    Get detailed service status.
    
    Returns:
        Service and model status information
    """
    return {
        "service": "Grocery Demand Forecasting ML Service",
        "version": "1.0.0",
        "status": "running",
        "model_loaded": forecast_model.is_loaded,
        "available_endpoints": [
            "GET /health",
            "POST /predict",
            "POST /predict-batch",
            "POST /forecast-daily",
            "POST /forecast-weekly",
            "GET /status",
            "GET /docs (Swagger UI)",
            "GET /redoc (ReDoc UI)"
        ]
    }


# ==================== Root Endpoint ====================

@app.get("/")
async def root():
    """
    Root endpoint with welcome message.
    """
    return {
        "message": "Welcome to Grocery Demand Forecasting ML Service",
        "docs": "Visit http://localhost:8001/docs for API documentation",
        "status": "healthy" if forecast_model.is_loaded else "model_not_loaded"
    }


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=8001)
