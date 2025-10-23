import time
import random
import threading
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
app = Flask(__name__)
CORS(app)  # Yeh frontend aur backend ko aapas mein communicate karne deta hai.

# --- Mock AI Data Simulation ---
# Yeh function ek real AI model ki tarah kaam karega.
# Yeh har kuch seconds mein naya traffic data generate karke Firebase mein update karega.
def update_traffic_data():
    while True:
        print("Updating traffic data in Firebase...")
        try:
            # Firebase se saare 'intersections' documents fetch karo
            intersections_ref = db.collection('intersections')
            docs = intersections_ref.stream()

            for doc in docs:
                # Har intersection ke liye random 'queue' aur 'wait' time generate karo
                new_queue = random.randint(5, 60)
                new_wait = round(random.uniform(0.5, 5.0), 1)
                
                # Naye data se document ko update karo
                intersections_ref.document(doc.id).update({
                    'queue': new_queue,
                    'wait': new_wait
                })
            print(f"Successfully updated data for intersections.")

        except Exception as e:
            print(f"An error occurred: {e}")
        
        # 5 second ke liye ruko, fir dobara update karo
        time.sleep(5)

# --- API Endpoints ---
# Yeh ek simple endpoint hai check karne ke liye ki server chal raha hai ya nahi.
@app.route('/')
def index():
    return jsonify({"status": "Backend server is running!"})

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
