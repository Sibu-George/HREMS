from flask import Flask, request, jsonify
from flask_cors import CORS
from model import RenewableModel
from datetime import datetime

app = Flask(__name__)
CORS(app)

model = RenewableModel()

@app.route('/calculate', methods=['POST'])
def calculate():
    """
    Main calculation endpoint. 
    Accepts: { city, date, solar_kw, wind_kw, floors, budget }
    """
    try:
        data = request.get_json()
        city = data.get('city', 'Trichy')
        date_str = data.get('date', datetime.now().strftime('%Y-%m-%d'))
        solar_kw = float(data.get('solar_kw', 10))
        wind_kw = float(data.get('wind_kw', 2))
        floors = int(data.get('floors', 1))
        budget = float(data.get('budget', 0))

        analysis = model.perform_full_analysis(city, date_str, solar_kw, wind_kw, floors, budget)
        
        # Add basic city stats to response
        city_stats = model.get_city_stats(city)
        analysis['city_stats'] = city_stats
        
        return jsonify(analysis)
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/forecast', methods=['GET'])
def forecast():
    """
    Detailed 24-hour forecast endpoint.
    Params: ?city=Trichy&date=2024-04-06&solar_kw=10&wind_kw=2&floors=1
    """
    try:
        city = request.args.get('city', 'Trichy')
        date_str = request.args.get('date', datetime.now().strftime('%Y-%m-%d'))
        solar_kw = float(request.args.get('solar_kw', 10))
        wind_kw = float(request.args.get('wind_kw', 2))
        floors = int(request.args.get('floors', 1))

        solar_h = model.calculate_solar_yield_hourly(city, date_str, solar_kw)
        wind_h = model.calculate_wind_yield_hourly(city, date_str, wind_kw, floors)
        
        # Get weather state for the day
        hourly_data = model.get_hourly_data(city, date_str)
        weather = hourly_data['Weather_State'].iloc[0] if not hourly_data.empty else 'Sunny'

        return jsonify({
            'city': city,
            'date': date_str,
            'weather_state': weather,
            'solar_hourly': solar_h,
            'wind_hourly': wind_h,
            'total_daily_solar': round(sum(solar_h), 2),
            'total_daily_wind': round(sum(wind_h), 2)
        })
    except Exception as e:
        return jsonify({'error': str(e)}), 400

@app.route('/cities', methods=['GET'])
def get_cities():
    """Returns a list of all cities in the dataset."""
    cities = model.city_data['City'].unique().tolist()
    return jsonify({'cities': cities})

if __name__ == "__main__":
    print("✨ Hybrid Renewable Energy Microgrid System API started on http://localhost:5000")
    app.run(debug=True, port=5000)
