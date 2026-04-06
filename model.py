import pandas as pd
import os
from datetime import datetime

class RenewableModel:
    def __init__(self, city_data_path='data/irradiance_data.csv', hourly_data_path='data/hourly_weather_data.csv'):
        self.city_data_path = city_data_path
        self.hourly_data_path = hourly_data_path
        self.city_data = self._load_csv(self.city_data_path)
        self.hourly_data = self._load_csv(self.hourly_data_path)

    def _load_csv(self, path):
        if not os.path.exists(path):
            raise FileNotFoundError(f"Dataset not found at {path}")
        return pd.read_csv(path)

    def get_city_stats(self, city_name):
        row = self.city_data[self.city_data['City'].str.lower() == city_name.lower()]
        if row.empty:
            return self.city_data.mean(numeric_only=True).to_dict()
        return row.iloc[0].to_dict()

    def get_hourly_data(self, city_name, date_str):
        # Filter by city and date
        city_hourly = self.hourly_data[
            (self.hourly_data['City'].str.lower() == city_name.lower()) & 
            (self.hourly_data['Date'] == date_str)
        ]
        if city_hourly.empty:
            # Fallback to a default day if no data exists for that date
            return self.hourly_data[self.hourly_data['City'].str.lower() == city_name.lower()].head(24)
        return city_hourly.sort_values(by='Hour')

    def calculate_solar_yield_hourly(self, city_name, date_str, capacity_kw, system_eff=0.82):
        hourly_df = self.get_hourly_data(city_name, date_str)
        if hourly_df.empty:
            return [0] * 24
            
        # Yield (Wh) = Irradiance (W/m2) * Capacity (kW) * Efficiency / 1000 (to get kWh)
        # But wait, capacity is in kWp, which is usually rated at 1000 W/m2.
        # So Yield (kW) = (Irradiance / 1000) * Capacity * Efficiency
        
        yields = []
        for _, row in hourly_df.iterrows():
            irr = row['Base_Irradiance_W']
            # Simple weather multipliers logic is already baked into the Base_Irradiance_W in our CSV
            # for "Cloudy" and "Rainy" states.
            h_yield = (irr / 1000) * capacity_kw * system_eff
            yields.append(round(h_yield, 3))
            
        # Ensure we return 24 values
        if len(yields) < 24:
            yields += [0] * (24 - len(yields))
            
        return yields

    def calculate_wind_yield_hourly(self, city_name, date_str, capacity_kw, floors=1):
        hourly_df = self.get_hourly_data(city_name, date_str)
        if hourly_df.empty:
            return [0] * 24
            
        # Height correction
        h0 = 10 
        h = max(h0, floors * 3.5)
        height_mult = (h / h0) ** 0.14
        
        yields = []
        for _, row in hourly_df.iterrows():
            v0 = row['Base_Wind_Speed_ms']
            v = v0 * height_mult
            
            # Simple wind power curve: 
            # Cut-in: 3 m/s, Rated: 12 m/s, Cut-out: 25 m/s
            if v < 3 or v > 25:
                p_out = 0
            elif v >= 12:
                p_out = capacity_kw # Rated power
            else:
                # Cubic relationship between cut-in and rated
                p_out = capacity_kw * ((v - 3) / (12 - 3)) ** 3
            
            yields.append(round(p_out, 3))
            
        if len(yields) < 24:
            yields += [0] * (24 - len(yields))
            
        return yields

    def perform_full_analysis(self, city_name, date_str, solar_kw, wind_kw, floors=1, budget=0):
        s_hourly = self.calculate_solar_yield_hourly(city_name, date_str, solar_kw)
        w_hourly = self.calculate_wind_yield_hourly(city_name, date_str, wind_kw, floors)
        
        daily_solar = sum(s_hourly)
        daily_wind = sum(w_hourly)
        total_gen = daily_solar + daily_wind
        
        city_stats = self.get_city_stats(city_name)
        tariff = city_stats.get('Grid_Tariff_INR_kWh', 8.0)
        daily_savings = total_gen * tariff
        
        # Approximate annual from this daily snapshot (simplified)
        annual_savings = daily_savings * 365 
        
        return {
            'city': city_name,
            'date': date_str,
            'weather_state': self.get_hourly_data(city_name, date_str)['Weather_State'].iloc[0] if not self.get_hourly_data(city_name, date_str).empty else 'Unknown',
            'hourly_solar': s_hourly,
            'hourly_wind': w_hourly,
            'daily_total_kwh': round(total_gen, 2),
            'daily_savings_inr': round(daily_savings, 2),
            'est_annual_savings_inr': round(annual_savings, 2)
        }

if __name__ == "__main__":
    model = RenewableModel()
    
    # Test Trichy - Sunny
    print("--- Trichy Summary: Sunny (2026-04-06) ---")
    res_sunny = model.perform_full_analysis("Trichy", "2026-04-06", 10, 5, 2)
    print(f"Total Daily Generation: {res_sunny['daily_total_kwh']} kWh")
    print(f"Daily Savings: ₹{res_sunny['daily_savings_inr']}")
    
    # Test Trichy - Cloudy
    print("\n--- Trichy Summary: Cloudy (2026-04-07) ---")
    res_cloudy = model.perform_full_analysis("Trichy", "2026-04-07", 10, 5, 2)
    print(f"Total Daily Generation: {res_cloudy['daily_total_kwh']} kWh")
    print(f"Daily Savings: ₹{res_cloudy['daily_savings_inr']}")

    # Test Trichy - Rainy
    print("\n--- Trichy Summary: Rainy (2026-04-08) ---")
    res_rainy = model.perform_full_analysis("Trichy", "2026-04-08", 10, 5, 2)
    print(f"Total Daily Generation: {res_rainy['daily_total_kwh']} kWh")
    print(f"Daily Savings: ₹{res_rainy['daily_savings_inr']}")
