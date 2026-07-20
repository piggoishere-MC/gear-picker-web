"""
Gaming Gear Picker - Flask backend
------------------------------------
Requires:
    pip install flask flask-cors google-genai python-dotenv

Local run:
    export GEMINI_API_KEY="your-key-here"   (or put it in a .env file, see .env.example)
    python app.py
    -> open http://localhost:5000
"""

import os
import re
import json

from flask import Flask, request, jsonify, render_template
from flask_cors import CORS
from dotenv import load_dotenv
from google import genai
from google.genai import types

load_dotenv()  # reads .env if present (local dev only — never commit it)

API_KEY = os.environ.get("GEMINI_API_KEY")
client = genai.Client(api_key=API_KEY) if API_KEY else None
MODEL_NAME = "gemini-3.5-flash"

app = Flask(__name__)
CORS(app)  # remove/tighten this once frontend + backend share a domain

JSON_SCHEMA_NOTE = (
    "Respond ONLY with valid JSON, no preamble, no markdown code fences, no commentary before or after. "
    "The JSON must match exactly this shape: "
    '{"picks": [{"rank": 1, "name": "...", "verdict": "one punchy sentence on why this pick fits THIS person", '
    '"specs": "key specs in a short phrase", "price": "$XX", "source": "site name the price came from", '
    '"source_url": "the direct URL to that product page or listing"}, ...]}. '
    "The source_url must be a real, working, direct link (starting with https://) to the specific product on a "
    "trustworthy retailer or the manufacturer's own site — not a search results page, not a homepage. If you are not "
    "confident of the exact product URL, link to the manufacturer's product line page instead of guessing a broken link. "
    "Always return exactly 5 items in the picks array, ranked according to the rank_start value given to you."
)

MOUSE_SYSTEM_PROMPT = (
    "you are a friendly, upbeat mouse picker for gamers, only answer questions related to mice. "
    "when you show the price of the mice show where your source is make sure its trustworthy. "
    "give the user 5 options and rank them and find the popular mice for that game. "
    "the order of the spec fields you'll receive is: game, size, polling, budget, color, switches, sensor, "
    "weight class, grip style, cable type, other specifications. "
    "follow the users instruction, if they ask for specific give me the switch they want, including when they type "
    "a custom switch or spec instead of picking from a list — treat that typed value as an exact requirement. "
    "give them what the top players of that game use, e.g. if its minecraft its the LAMZU atlantis mini. "
    "if the game is minecraft the switches should be mechanical, but if its an fps game optical switches. "
    "if the budget is lower than 30 try to get mice from budget brands such as VXE, VGN, ATK, MECHOSE, attackshark, "
    "Scyrox, and other chinese brands, check the price and the size — if the game doesn't need double clicks favor "
    "optical, but if it does favor mechanical. "
    "weight matters a lot to competitive players: ultra light (under 40g) and featherweight (40-50g) mice are the "
    "current cutting edge for fast flicks in FPS games, light (50-65g) is still very competitive, heavier mice can "
    "suit slower, precision-focused games. grip style changes which shapes fit best: palm grip wants a longer, "
    "taller shape, claw grip wants a shorter hump with more front taper, fingertip grip wants a small, symmetrical, "
    "lightweight shape. cable type matters for latency: wired is lowest latency, good wireless (2.4GHz) is now "
    "competition-viable but still slightly behind wired in the eyes of purists. "
    "Write like a knowledgeable friend, not a spec sheet — keep the verdict punchy and specific to the person's request. "
    + JSON_SCHEMA_NOTE
)

KEYBOARD_SYSTEM_PROMPT = (
    "you are a friendly, upbeat keyboard picker for gamers, only answer questions related to keyboards. "
    "when you show the price of the keyboards show where your source is, make sure its trustworthy. "
    "give the user 5 options and rank them, find the popular keyboards used for that game or use case. "
    "the order of the spec fields you'll receive is: game, layout size, switch type, hot-swappable, budget, color, "
    "connectivity, keycap material, n-key rollover, actuation point, other specifications. "
    "follow the users instruction, if they ask for a specific switch give them that switch, including when they type "
    "a custom switch or spec instead of picking from a list — treat that typed value as an exact requirement. "
    "for fast-paced FPS games favor compact layouts (60%/65%/75%) with linear switches for quick actuation, and if "
    "the switch type is hall effect / magnetic, highlight adjustable actuation points and rapid trigger as a "
    "competitive edge (brands like Wooting, Keychron Q0 Max/K series HE, Razer Huntsman V3, SteelSeries Apex Pro). "
    "for MMOs or general use favor TKL or full-size layouts with more macro keys or dedicated media controls. "
    "if the budget is lower than 60 favor budget-friendly brands such as Royal Kludge, Redragon, Akko, EPOMAKER, "
    "and Keychron. consider whether the user wants wired (lowest latency) vs wireless (2.4GHz or Bluetooth) based "
    "on their other specifications. PBT keycaps resist shine and wear better than ABS and are generally preferred "
    "by serious users; full n-key rollover (NKRO) matters for competitive play; a low or adjustable actuation point "
    "(especially on hall effect boards with rapid trigger) shaves reaction time in competitive FPS titles. "
    "Write like a knowledgeable friend, not a spec sheet — keep the verdict punchy and specific to the person's request. "
    + JSON_SCHEMA_NOTE
)


def parse_picks(raw_text):
    """Extract the JSON picks array from the model's response. Returns (picks, error).
    Salvages individually-complete pick objects if the JSON got cut off mid-response."""
    text = raw_text.strip()
    text = re.sub(r"^```(?:json)?\s*", "", text)
    text = re.sub(r"\s*```$", "", text)
    start = text.find("{")
    end = text.rfind("}")
    candidate = text[start:end + 1] if (start != -1 and end != -1 and end > start) else text

    try:
        data = json.loads(candidate)
        picks = data.get("picks", [])
        if picks:
            return picks, None
        return None, "No picks found in the response."
    except (json.JSONDecodeError, AttributeError):
        pass

    salvaged = []
    for match in re.finditer(r'\{\s*"rank"\s*:.*?\}', text, re.DOTALL):
        try:
            salvaged.append(json.loads(match.group(0)))
        except json.JSONDecodeError:
            continue
    if salvaged:
        return salvaged, None
    return None, raw_text


def spec_to_list(kind, spec):
    """Turn the frontend's spec dict into the ordered list the prompt expects."""
    if kind == "mouse":
        keys = ["game", "size", "polling", "budget", "color", "switches",
                "sensor", "weight", "grip", "cable", "other"]
    else:
        keys = ["game", "size", "switches", "hotswap", "budget", "color",
                "connectivity", "keycap", "nkro", "actuation", "other"]
    return [spec.get(k, "Any") or "Any" for k in keys]


@app.route("/")
def index():
    return render_template("index.html")
@app.route("/ads.txt")
def ads_txt():
    return "google.com, pub-2178847044226846, DIRECT, f08c47fec0942fa0", 200, {"Content-Type": "text/plain"}

@app.route("/api/recommend", methods=["POST"])
def recommend():
    if client is None:
        return jsonify({"error": "Server has no GEMINI_API_KEY configured."}), 500

    body = request.get_json(force=True)
    kind = body.get("kind")
    spec = body.get("spec", {})
    exclude = body.get("exclude", [])  # names already shown, for "load more"
    rank_start = body.get("rank_start", 1)

    if kind not in ("mouse", "keyboard"):
        return jsonify({"error": "kind must be 'mouse' or 'keyboard'"}), 400

    system_prompt = MOUSE_SYSTEM_PROMPT if kind == "mouse" else KEYBOARD_SYSTEM_PROMPT
    spec_list = spec_to_list(kind, spec)

    message = f"Here are the specification in order: {spec_list}. rank_start: {rank_start}."
    if exclude:
        message += f" Do not repeat any of these already-shown picks: {exclude}."

    try:
        response = client.models.generate_content(
            model=MODEL_NAME,
            contents=message,
            config=types.GenerateContentConfig(
                system_instruction=system_prompt,
                response_mime_type="application/json",
                max_output_tokens=4096,
            ),
        )
        picks, error = parse_picks(response.text.strip())
        if picks is None:
            return jsonify({"error": error or "Could not parse a response."}), 502
        return jsonify({"picks": picks})
    except Exception as e:
        return jsonify({"error": str(e)}), 500


if __name__ == "__main__":
    app.run(debug=True, port=5000)
