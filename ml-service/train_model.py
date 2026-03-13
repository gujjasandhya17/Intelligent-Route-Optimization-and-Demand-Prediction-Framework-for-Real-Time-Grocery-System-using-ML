import pandas as pd
import numpy as np
from sklearn.ensemble import RandomForestRegressor
from sklearn.preprocessing import StandardScaler
import joblib
import os

# Generate synthetic historical data
np.random.seed(42)

# Create 365 days of order data
hours = np.arange(0, 24)
days_of_week = np.tile(np.arange(0, 7), 52)  # 52 weeks
months = np.tile(np.repeat(np.arange(1, 13), 30), 1)[:len(days_of_week)]

data = {
    'hour': np.tile(hours, len(days_of_week) // 24 + 1)[:len(days_of_week)],
    'day_of_week': days_of_week,
    'month': months,
    'is_weekend': (days_of_week >= 5).astype(int),
}

# Create realistic demand patterns
base_demand = 20
seasonal_effect = np.sin(2 * np.pi * data['month'] / 12) * 5  # Seasonal variation
weekend_effect = data['is_weekend'] * 10  # Higher demand on weekends
hourly_pattern = np.sin(2 * np.pi * data['hour'] / 24) * 8  # Peak hours

# Add noise and create demand
demand = (
    base_demand 
    + seasonal_effect 
    + weekend_effect 
    + hourly_pattern 
    + np.random.normal(0, 3, len(data['hour']))  # Random noise
)
demand = np.maximum(demand, 5)  # Minimum demand of 5

data['quantity'] = demand.astype(int)

df = pd.DataFrame(data)

print("Dataset shape:", df.shape)
print("\nFirst few rows:")
print(df.head(10))
print("\nDemand statistics:")
print(df['quantity'].describe())

# Prepare features and target
X = df[['hour', 'day_of_week', 'month', 'is_weekend']]
y = df['quantity']

# Scale features
scaler = StandardScaler()
X_scaled = scaler.fit_transform(X)

# Train Random Forest model
print("\nTraining Random Forest model...")
model = RandomForestRegressor(
    n_estimators=100,
    max_depth=10,
    random_state=42,
    n_jobs=-1
)
model.fit(X_scaled, y)

# Calculate training score
score = model.score(X_scaled, y)
print(f"Model R² Score: {score:.4f}")

# Save model and scaler
model_dir = os.path.dirname(os.path.abspath(__file__))
joblib.dump(model, os.path.join(model_dir, 'demand_model.pkl'))
joblib.dump(scaler, os.path.join(model_dir, 'scaler.pkl'))

print("\nModel and scaler saved successfully!")
print("Files:")
print(f"  - {os.path.join(model_dir, 'demand_model.pkl')}")
print(f"  - {os.path.join(model_dir, 'scaler.pkl')}")

# Test prediction
print("\nTest predictions:")
test_data = X_scaled[:5]
predictions = model.predict(test_data)
print("Sample predictions:", predictions)
