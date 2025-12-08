import time
import random
import threading
import requests
from flask import Flask, jsonify
from flask_cors import CORS
import firebase_admin
from firebase_admin import credentials, firestore

# --- Firebase Admin SDK Setup ---
# Yeh backend ko Firebase se securely connect karta hai.
# 'serviceAccountKey.json' file ko download karna na bhoolein.
cred = credentials.Certificate("serviceAccountKey.json")
firebase_admin.initialize_app(cred)
db = firestore.client()

# --- Flask App Setup ---
# Yeh hamara Python server hai.
app = Flask(__name__, static_url_path='', static_folder='.')
CORS(app)  # Yeh frontend aur backend ko aapas mein communicate karne deta hai.

# --- Mock AI Data Simulation ---
# Yeh function ek real AI model ki tarah kaam karega.
# Yeh har kuch seconds mein naya traffic data generate karke Firebase mein update karega.
# --- API Configuration ---
WEATHER_API_KEY = "9f6652e1de8c2e68a2a6431a30b26f9e"
GROQ_API_KEY = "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"

# Global State
CITY = "Delhi"
city_lock = threading.Lock()
force_update_flag = False

# City Specific Data Definitions
CITY_DATA = {
    "Delhi": [
        {'name': 'Connaught Place', 'lat': 28.6315, 'lng': 77.2167},
        {'name': 'India Gate', 'lat': 28.6129, 'lng': 77.2295},
        {'name': 'Hauz Khas', 'lat': 28.5272, 'lng': 77.2120},
        {'name': 'Red Fort', 'lat': 28.6562, 'lng': 77.2410},
        {'name': 'IGI Airport', 'lat': 28.5562, 'lng': 77.0999}
    ],
    "Mumbai": [
        {'name': 'Gateway of India', 'lat': 18.9220, 'lng': 72.8347},
        {'name': 'Marine Drive', 'lat': 18.9440, 'lng': 72.8238},
        {'name': 'Bandra Worli', 'lat': 19.0365, 'lng': 72.8172},
        {'name': 'Juhu Beach', 'lat': 19.0988, 'lng': 72.8264},
        {'name': 'Andheri East', 'lat': 19.1136, 'lng': 72.8697}
    ],
    "Bangalore": [
        {'name': 'MG Road', 'lat': 12.9716, 'lng': 77.5946},
        {'name': 'Indiranagar', 'lat': 12.9719, 'lng': 77.6412},
        {'name': 'Koramangala', 'lat': 12.9279, 'lng': 77.6271},
        {'name': 'Whitefield', 'lat': 12.9698, 'lng': 77.7500},
        {'name': 'Hebbal', 'lat': 13.0354, 'lng': 77.5988}
    ],
    "New York": [
        {'name': 'Times Square', 'lat': 40.7580, 'lng': -73.9855},
        {'name': 'Central Park', 'lat': 40.7829, 'lng': -73.9654},
        {'name': 'Brooklyn Bridge', 'lat': 40.7061, 'lng': -73.9969},
        {'name': 'Empire State', 'lat': 40.7484, 'lng': -73.9857},
        {'name': 'Wall Street', 'lat': 40.7074, 'lng': -74.0113}
    ],
    "London": [
        {'name': 'Big Ben', 'lat': 51.5007, 'lng': -0.1246},
        {'name': 'London Eye', 'lat': 51.5033, 'lng': -0.1195},
        {'name': 'Tower Bridge', 'lat': 51.5055, 'lng': -0.0754},
        {'name': 'Hyde Park', 'lat': 51.5073, 'lng': -0.1657},
        {'name': 'King\'s Cross', 'lat': 51.5312, 'lng': -0.1260}
    ],
    "Tokyo": [
        {'name': 'Shibuya Crossing', 'lat': 35.6595, 'lng': 139.7004},
        {'name': 'Tokyo Tower', 'lat': 35.6586, 'lng': 139.7454},
        {'name': 'Shinjuku', 'lat': 35.6895, 'lng': 139.6917},
        {'name': 'Akihabara', 'lat': 35.6984, 'lng': 139.7730},
        {'name': 'Ginza', 'lat': 35.671, 'lng': 139.764}
    ]
}

def get_weather():
    global CITY
    try:
        current_city = CITY 
        url = f"http://api.weatherstack.com/current?access_key={WEATHER_API_KEY}&query={current_city}"
        response = requests.get(url, timeout=5)
        data = response.json()
        if 'current' in data:
            return {
                'temp': data['current']['temperature'],
                'desc': data['current']['weather_descriptions'][0],
                'is_rain': 'rain' in data['current']['weather_descriptions'][0].lower()
            }
    except Exception as e:
        print(f"Weather API Error: {e}")
    return {'temp': 30, 'desc': 'Sunny', 'is_rain': False} # Default

def get_ai_insight(weather_info, avg_queue):
    global CITY
    try:
        current_city = CITY
        headers = {
            "Authorization": f"Bearer {GROQ_API_KEY}",
            "Content-Type": "application/json"
        }
        prompt = f"Current weather in {current_city} is {weather_info['desc']} with {weather_info['temp']}C. Average traffic queue is {avg_queue} vehicles. Generate a short, professional, 1-sentence traffic advisory or system status update for a smart city dashboard."
        
        payload = {
            "messages": [{"role": "user", "content": prompt}],
            "model": "llama3-8b-8192",
            "temperature": 0.7
        }
        
        response = requests.post("https://api.groq.com/openai/v1/chat/completions", json=payload, headers=headers, timeout=5)
        if response.status_code == 200:
            return response.json()['choices'][0]['message']['content']
    except Exception as e:
        print(f"Groq API Error: {e}")
    return "System operating within normal parameters. AI monitoring active."

def update_traffic_data():
    global force_update_flag
    
    weather_info = {'temp': 28, 'desc': 'Clear', 'is_rain': False}
    last_weather_update = 0
    last_ai_update = 0
    
    while True:
        print("Updating traffic data in Firebase...")
        try:
            intersections_ref = db.collection('intersections')
            
            # Check if forced update is requested (e.g. city change)
            if force_update_flag:
                print("Force update triggered. Clearing old city data...")
                # Delete existing documents to trigger re-seeding
                docs = list(intersections_ref.stream())
                for doc in docs:
                    doc.reference.delete()
                
                last_weather_update = 0 # Force weather fetch
                last_ai_update = 0      # Force AI fetch
                force_update_flag = False
                print(f"Cleared old data. Switching to {CITY}.")
                # Short sleep to allow deletion to propagate if needed
                time.sleep(1)

            # 1. Update Weather every 15 mins (simulated as 10 cycles here for demo)
            if time.time() - last_weather_update > 600 or last_weather_update == 0:
                weather_info = get_weather()
                last_weather_update = time.time()
                print(f"Updated Weather: {weather_info}")

            # Fetch Intersections
            docs = list(intersections_ref.stream())

            # Seeding Logic - Now uses CITY_DATA
            if not docs:
                print(f"No intersections found for {CITY}. Seeding initial data...")
                # Get seeded data from our map, default to Delhi if not found
                seeds = CITY_DATA.get(CITY, CITY_DATA["Delhi"])
                
                for seed in seeds:
                    # Add queue/wait fields
                    data = seed.copy()
                    data['queue'] = random.randint(5, 20)
                    data['wait'] = 2.0
                    intersections_ref.add(data)
                
                docs = list(intersections_ref.stream())
                print(f"Seeded {len(docs)} intersections for {CITY}.")

            total_queue = 0
            
            # Logic Multiplier based on Weather
            queue_multiplier = 1.3 if weather_info['is_rain'] else 1.0

            for doc in docs:
                # Randomize with influence
                base_queue = random.randint(5, 60)
                new_queue = int(base_queue * queue_multiplier)
                new_wait = round(random.uniform(0.5, 5.0) * queue_multiplier, 1)
                
                total_queue += new_queue
                
                intersections_ref.document(doc.id).update({
                    'queue': new_queue,
                    'wait': new_wait
                })
            
            # 2. Update System Stats (Weather & AI)
            # Update AI text every ~30 seconds (6 cycles)
            if time.time() - last_ai_update > 30 or last_ai_update == 0:
                avg_q = total_queue // len(docs) if docs else 0
                ai_text = get_ai_insight(weather_info, avg_q)
                last_ai_update = time.time()
                
                # Write to a 'system_stats' collection
                db.collection('system_stats').document('live').set({
                    'city': CITY,
                    'weather_temp': weather_info['temp'],
                    'weather_desc': weather_info['desc'],
                    'ai_insight': ai_text,
                    'last_updated': firestore.SERVER_TIMESTAMP
                })
                print(f"Updated System Stats: {ai_text}")

            print(f"Successfully updated data for {len(docs)} intersections.")

        except Exception as e:
            print(f"An error occurred: {e}")
        
        time.sleep(5)

# --- API Endpoints ---
@app.route('/api/update-city', methods=['POST'])
def update_city():
    global CITY, force_update_flag
    # Handle both JSON body and form data if needed, but standard is JSON for APIs
    from flask import request
    content = request.json
    
    if content and 'city' in content:
        CITY = content['city']
        force_update_flag = True # Trigger immediate update loop
        return jsonify({"status": "success", "city": CITY, "message": "City updated. Model re-calibrating."}), 200
    return jsonify({"status": "error", "message": "No city provided"}), 400

@app.route('/')
def index():
    return app.send_static_file('index.html')

# Yahan hum future mein event schedule karne ke liye endpoint bana sakte hain.
# Abhi ke liye, backend ka main kaam data ko simulate karna hai.


# --- Start Background Thread ---
# Hum data simulation ko ek alag thread mein chalayenge taaki server block na ho.
if __name__ == '__main__':
    # Background thread for data simulation
    simulation_thread = threading.Thread(target=update_traffic_data, daemon=True)
    simulation_thread.start()
    
    # Start the Flask server
    # host='0.0.0.0' use karne se network par koi bhi device isko access kar sakta hai
    app.run(host='0.0.0.0', port=5000)
