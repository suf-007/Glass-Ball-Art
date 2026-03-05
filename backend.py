from flask import Flask, request, jsonify
from flask_cors import CORS
import requests

app = Flask(__name__)
CORS(app)

API_KEY = "92d5ae49de854f6eb9891503261302"

@app.route("/weather")
def get_weather():
    location = request.args.get("city")

    if not location:
        return jsonify({"error": "City required"}), 400

    url = f"http://api.weatherapi.com/v1/current.json?key={API_KEY}&q={location}"
    response = requests.get(url)

    data = response.json()

    temp = data["current"]["temp_c"]

    return jsonify({
        "temperature": temp
    })

if __name__ == "__main__":
    app.run(port=5000)
    