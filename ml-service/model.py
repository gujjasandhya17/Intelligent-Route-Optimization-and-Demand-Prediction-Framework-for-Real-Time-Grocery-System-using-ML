import math
from typing import Dict, List


class DemandForecastModel:
    """
    Demand forecasting model using mathematical time-series patterns.
    No external ML library required — works on any Python 3.x version.
    Models realistic grocery delivery demand: morning rise, lunch peak,
    evening peak, weekend uplift, and seasonal variation.
    """

    def __init__(self):
        self.is_loaded = True
        print("\u2713 Demand forecast model initialised (math-based, no training required)")

    # Hourly base demand curve (grocery delivery pattern)
    _HOUR_CURVE = [
        #  00   01   02   03   04   05   06   07   08   09   10   11
            5,   4,   3,   3,   4,   6,  10,  18,  28,  35,  38,  42,
        #  12   13   14   15   16   17   18   19   20   21   22   23
           48,  45,  38,  32,  35,  44,  52,  55,  48,  35,  20,  10,
    ]

    # Weekend uplift (+30 %)
    _WEEKEND_MULT = 1.30

    # Monthly seasonality index (Jan-Dec)
    _MONTH_MULT = [
        1.00, 0.95, 1.02, 1.05, 1.08, 1.12,
        1.15, 1.10, 1.05, 1.10, 1.20, 1.35,
    ]

    @staticmethod
    def _noise(hour: int, day_of_week: int, month: int) -> float:
        """Deterministic small variation so each time-point is unique."""
        seed = (hour * 31 + day_of_week * 97 + month * 53) % 100
        return (seed - 50) / 500.0   # range -0.10 .. +0.10

    def predict_single(self, hour: int, day_of_week: int, month: int, is_weekend: int = 0) -> int:
        """
        Predict demand for a single time point.

        Args:
            hour: Hour of day (0-23)
            day_of_week: Day of week (0=Monday, 6=Sunday)
            month: Month (1-12)
            is_weekend: 1 if weekend, 0 otherwise

        Returns:
            Predicted demand quantity (int >= 5)
        """
        hour        = max(0, min(23, hour))
        day_of_week = max(0, min(6,  day_of_week))
        month       = max(1, min(12, month))
        is_weekend  = 1 if day_of_week >= 5 else is_weekend

        base      = self._HOUR_CURVE[hour]
        seasonal  = self._MONTH_MULT[month - 1]
        weekend   = self._WEEKEND_MULT if is_weekend else 1.0
        noise     = self._noise(hour, day_of_week, month)

        return max(5, round(base * seasonal * weekend * (1.0 + noise)))
    
    def predict_batch(self, data_list: List[Dict]) -> List[Dict]:
        """
        Predict demand for multiple time points.
        
        Args:
            data_list: List of dicts with 'hour', 'day_of_week', 'month' keys
        
        Returns:
            List of dicts with predictions
        """
        predictions = []
        
        for data in data_list:
            hour = data.get('hour', 12)
            day_of_week = data.get('day_of_week', 0)
            month = data.get('month', 1)
            is_weekend = data.get('is_weekend', 0)
            
            predicted_quantity = self.predict_single(hour, day_of_week, month, is_weekend)
            
            predictions.append({
                'hour': hour,
                'day_of_week': day_of_week,
                'month': month,
                'predicted': predicted_quantity
            })
        
        return predictions
    
    def get_daily_forecast(self, day_of_week: int, month: int) -> List[Dict]:
        """
        Get hourly demand forecast for a specific day.
        
        Args:
            day_of_week: Day of week (0-6)
            month: Month (1-12)
        
        Returns:
            List of hourly predictions for the day
        """
        is_weekend = 1 if day_of_week >= 5 else 0
        forecast = []
        
        for hour in range(24):
            predicted = self.predict_single(hour, day_of_week, month, is_weekend)
            forecast.append({
                'hour': hour,
                'predicted': predicted,
                'actual': None
            })
        
        return forecast
    
    def get_weekly_forecast(self, month: int) -> List[Dict]:
        """
        Get daily demand forecast for a week.
        
        Args:
            month: Month (1-12)
        
        Returns:
            List of daily predictions for 7 days
        """
        forecast = []
        
        for day in range(7):
            is_weekend = 1 if day >= 5 else 0
            # Use midday (12:00) as representative hour
            predicted = self.predict_single(12, day, month, is_weekend)
            forecast.append({
                'day': day,
                'day_name': ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'][day],
                'predicted': predicted
            })
        
        return forecast


# Global model instance – no training or pkl files needed
forecast_model = DemandForecastModel()
