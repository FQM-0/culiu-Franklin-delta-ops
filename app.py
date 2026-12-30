import json
import os
import random
import threading
import time
import string

from flask import Flask, jsonify, render_template, request

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
# 运行时数据目录：部署后代码目录会被整体替换，房间存档必须放在 DATA_DIR
DATA_DIR = os.environ.get("DATA_DIR") or os.path.join(BASE_DIR, "data")
os.makedirs(DATA_DIR, exist_ok=True)
ROOMS_FILE = os.path.join(DATA_DIR, "rooms.json")


def _migrate_legacy():
    """旧版把 rooms.json 放在代码目录，首次启动搬到 DATA_DIR。"""
    legacy = os.path.join(BASE_DIR, "rooms.json")
    if os.path.exists(legacy) and not os.path.exists(ROOMS_FILE):
        try:
            os.replace(legacy, ROOMS_FILE)
        except OSError:
            with open(legacy, "rb") as src, open(ROOMS_FILE, "wb") as dst:
                dst.write(src.read())


_migrate_legacy()

app = Flask(__name__)
app.json.ensure_ascii = False


@app.get("/healthz")
def healthz():
    """部署探活接口：不读存档、不校验登录。"""
    return "ok", 200


_lock = threading.RLock()
_rooms = {}

VALID_MAPS = ("harbor", "canyon", "district")
RESPAWN_SECONDS = 3.0
PLAYER_TIMEOUT = 15.0
MAX_HP = 100
MAX_EVENT_LOG = 80
TEAM_TARGET = 30          # 团队竞技：先取 30 次击倒的队伍获胜
ROUND_RESET_SECONDS = 6.0  # 回合结束后的自动重置倒计时


# ---------- storage helpers ----------

def _save_rooms():
    tmp = ROOMS_FILE + ".tmp"
    with open(tmp, "w", encoding="utf-8") as f:
        json.dump(list(_rooms.values()), f, ensure_ascii=False, indent=2)
    os.replace(tmp, ROOMS_FILE)


def _load_rooms():
    if not os.path.exists(ROOMS_FILE):
        return
    try:
        with open(ROOMS_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
    except (ValueError, OSError):
        return
    if isinstance(data, list):
        for room in data:
            if isinstance(room, dict) and room.get("id"):
                _rooms[room["id"]] = room


def _now():
    return time.time()


def _clean_name(value, fallback, limit=14):
    text = (value or "").strip()
    if not text:
        text = fallback
    return text[:limit]


def _new_room_id():
    alphabet = string.ascii_uppercase + string.digits
    while True:
        rid = "".join(random.choice(alphabet) for _ in range(4))
        if rid not in _rooms:
            return rid


def _new_player_id():
    return "p" + "".join(random.choice(string.ascii_lowercase + string.digits) for _ in range(8))


def _push_event(room, event):
    room.setdefault("seq", 0)
    room["seq"] += 1
    event["seq"] = room["seq"]
    room.setdefault("events", []).append(event)
    if len(room["events"]) > MAX_EVENT_LOG:
        room["events"] = room["events"][-MAX_EVENT_LOG:]


def _sweep():
    """Drop stale players and empty rooms. Caller must hold the lock."""
    now = _now()
    changed = False
    for rid in list(_rooms.keys()):
        room = _rooms[rid]
        players = room.get("players", {})
        for pid in list(players.keys()):
            player = players[pid]
            if now - player.get("lastSeen", 0) > PLAYER_TIMEOUT:
                players.pop(pid, None)
                _push_event(room, {"type": "leave", "id": pid, "name": player.get("name", "")})
                changed = True
        if not players:
            _rooms.pop(rid, None)
            changed = True
            continue
        if room.get("hostId") not in players:
            room["hostId"] = next(iter(players.keys()))
        if _refresh_respawns(room, now):
            changed = True
    if changed:
        _save_rooms()


def _refresh_respawns(room, now):
    changed = False
    for player in room.get("players", {}).values():
        if not player.get("alive", True) and now >= player.get("respawnAt", 0):
            player["alive"] = True
            player["hp"] = MAX_HP
            player["respawnAt"] = 0
            _push_event(room, {"type": "respawn", "id": player["id"], "name": player["name"]})
            changed = True
    return changed


def _room_summary(room):
    players = room.get("players", {})
    return {
        "id": room["id"],
        "name": room["name"],
        "map": room["map"],
        "maxPlayers": room["maxPlayers"],
        "playerCount": len(players),
        "hostName": players.get(room.get("hostId"), {}).get("name", ""),
        "status": room.get("status", "waiting"),
        "teamMode": bool(room.get("teamMode", True)),
        "target": room.get("target", TEAM_TARGET),
        "createdAt": room.get("createdAt", 0),
    }


def _team_scores(room):
    blue = 0
    red = 0
    for player in room.get("players", {}).values():
        if player.get("team") == "blue":
            blue += player.get("kills", 0)
        elif player.get("team") == "red":
            red += player.get("kills", 0)
    return blue, red


def _next_team(room):
    """新加入玩家自动分到人数较少的一队，人数相同时进入蓝队。"""
    blue = 0
    red = 0
    for player in room.get("players", {}).values():
        if player.get("team") == "blue":
            blue += 1
        elif player.get("team") == "red":
            red += 1
    return "blue" if blue <= red else "red"


def _reset_round(room, now):
    for player in room.get("players", {}).values():
        player["kills"] = 0
        player["deaths"] = 0
        player["hp"] = MAX_HP
        player["alive"] = True
        player["respawnAt"] = 0
    room["winner"] = None
    room["winnerAt"] = 0
    _push_event(room, {"type": "round_start"})


def _public_player(room, player, now):
    return {
        "id": player["id"],
        "name": player["name"],
        "team": player.get("team", "ffa"),
        "x": player.get("x", 0.0),
        "y": player.get("y", 0.0),
        "z": player.get("z", 0.0),
        "yaw": player.get("yaw", 0.0),
        "pitch": player.get("pitch", 0.0),
        "firing": player.get("firing", False),
        "moving": player.get("moving", False),
        "weapon": player.get("weapon", "M4A1"),
        "hp": player.get("hp", MAX_HP),
        "alive": player.get("alive", True),
        "kills": player.get("kills", 0),
        "deaths": player.get("deaths", 0),
        "respawnIn": max(0.0, round(player.get("respawnAt", 0) - now, 1)) if not player.get("alive", True) else 0.0,
    }


# ---------- pages ----------

@app.route("/")
def index():
    return render_template("index.html")


# ---------- room API ----------

@app.route("/api/rooms", methods=["GET"])
def list_rooms():
    with _lock:
        _sweep()
        rooms = [_room_summary(r) for r in _rooms.values()]
    rooms.sort(key=lambda r: r["createdAt"], reverse=True)
    return jsonify({"rooms": rooms})


@app.route("/api/rooms", methods=["POST"])
def create_room():
    data = request.get_json(silent=True) or {}
    room_name = _clean_name(data.get("name"), "未命名房间", 18)
    map_id = data.get("map")
    if map_id not in VALID_MAPS:
        return jsonify({"error": "未知地图"}), 400
    try:
        max_players = int(data.get("maxPlayers", 8))
    except (TypeError, ValueError):
        max_players = 8
    max_players = max(2, min(12, max_players))
    player_name = _clean_name(data.get("hostName"), "指挥官", 12)
    team_mode = bool(data.get("teamMode", True))

    with _lock:
        _sweep()
        rid = _new_room_id()
        pid = _new_player_id()
        now = _now()
        room = {
            "id": rid,
            "name": room_name,
            "map": map_id,
            "maxPlayers": max_players,
            "hostId": pid,
            "status": "playing",
            "teamMode": team_mode,
            "target": TEAM_TARGET if team_mode else 0,
            "winner": None,
            "winnerAt": 0,
            "createdAt": now,
            "seq": 0,
            "events": [],
            "players": {
                pid: {
                    "id": pid, "name": player_name, "host": True,
                    "team": "blue" if team_mode else "ffa",
                    "lastSeen": now, "joinedAt": now,
                    "hp": MAX_HP, "alive": True, "respawnAt": 0,
                    "kills": 0, "deaths": 0,
                    "x": 0.0, "y": 0.0, "z": 0.0, "yaw": 0.0, "pitch": 0.0,
                    "firing": False, "moving": False, "weapon": data.get("weapon", "M4A1"),
                }
            },
        }
        _rooms[rid] = room
        _push_event(room, {"type": "join", "id": pid, "name": player_name})
        _save_rooms()
        payload = {
            "room": _room_summary(room),
            "playerId": pid,
            "seq": room.get("seq", 0),
            "players": {pid: _public_player(room, room["players"][pid], now)},
        }
    return jsonify(payload), 201


@app.route("/api/rooms/<rid>/join", methods=["POST"])
def join_room(rid):
    data = request.get_json(silent=True) or {}
    player_name = _clean_name(data.get("name"), "玩家", 12)
    with _lock:
        _sweep()
        room = _rooms.get(rid)
        if not room:
            return jsonify({"error": "房间不存在或已解散"}), 404
        if len(room["players"]) >= room["maxPlayers"]:
            return jsonify({"error": "房间已满"}), 409
        pid = _new_player_id()
        now = _now()
        team = _next_team(room) if room.get("teamMode", True) else "ffa"
        room["players"][pid] = {
            "id": pid, "name": player_name, "host": False, "team": team,
            "lastSeen": now, "joinedAt": now,
            "hp": MAX_HP, "alive": True, "respawnAt": 0,
            "kills": 0, "deaths": 0,
            "x": 0.0, "y": 0.0, "z": 0.0, "yaw": 0.0, "pitch": 0.0,
            "firing": False, "moving": False, "weapon": data.get("weapon", "M4A1"),
        }
        _push_event(room, {"type": "join", "id": pid, "name": player_name})
        _save_rooms()
        payload = {
            "room": _room_summary(room),
            "playerId": pid,
            "seq": room.get("seq", 0),
            "players": {k: _public_player(room, p, now) for k, p in room["players"].items()},
        }
    return jsonify(payload)


@app.route("/api/rooms/<rid>/sync", methods=["POST"])
def sync_room(rid):
    data = request.get_json(silent=True) or {}
    pid = data.get("playerId")
    with _lock:
        room = _rooms.get(rid)
        if not room:
            return jsonify({"error": "房间不存在或已解散"}), 404
        player = room["players"].get(pid)
        if not player:
            return jsonify({"error": "你已被移出房间"}), 404
        now = _now()
        changed = [False]
        player["lastSeen"] = now
        player["x"] = float(data.get("x", player["x"]))
        player["y"] = float(data.get("y", player["y"]))
        player["z"] = float(data.get("z", player["z"]))
        player["yaw"] = float(data.get("yaw", player["yaw"]))
        player["pitch"] = float(data.get("pitch", player["pitch"]))
        player["firing"] = bool(data.get("firing", False))
        player["moving"] = bool(data.get("moving", False))
        player["weapon"] = str(data.get("weapon", player.get("weapon", "M4A1")))[:24]

        team_mode = bool(room.get("teamMode", True))

        # 回合结束后的自动重置
        if room.get("winner") and now - room.get("winnerAt", 0) >= ROUND_RESET_SECONDS:
            _reset_round(room, now)
            changed[0] = True

        hits = data.get("hits") or []
        if not room.get("winner"):
            for hit in hits[:8]:
                if not isinstance(hit, dict):
                    continue
                target = room["players"].get(hit.get("target"))
                if not target or target["id"] == pid:
                    continue
                if not target.get("alive", True):
                    continue
                # 团队模式：友军伤害无效
                if team_mode and target.get("team") == player.get("team"):
                    continue
                try:
                    dmg = float(hit.get("dmg", 0))
                except (TypeError, ValueError):
                    continue
                dmg = max(0.0, min(200.0, dmg))
                if dmg <= 0:
                    continue
                target["hp"] = max(0.0, target.get("hp", MAX_HP) - dmg)
                if target["hp"] <= 0:
                    target["alive"] = False
                    target["respawnAt"] = now + RESPAWN_SECONDS
                    target["deaths"] = target.get("deaths", 0) + 1
                    player["kills"] = player.get("kills", 0) + 1
                    _push_event(room, {
                        "type": "kill",
                        "killer": pid,
                        "killerName": player["name"],
                        "killerTeam": player.get("team", "ffa"),
                        "victim": target["id"],
                        "victimName": target["name"],
                        "victimTeam": target.get("team", "ffa"),
                        "weapon": player.get("weapon", ""),
                        "head": bool(hit.get("head", False)),
                    })
                    changed[0] = True
                    if team_mode:
                        blue_now, red_now = _team_scores(room)
                        goal = room.get("target", TEAM_TARGET)
                        if blue_now >= goal or red_now >= goal:
                            room["winner"] = "blue" if blue_now >= red_now else "red"
                            room["winnerAt"] = now
                            _push_event(room, {
                                "type": "round_end",
                                "winner": room["winner"],
                                "blue": blue_now,
                                "red": red_now,
                            })
                            break
                else:
                    _push_event(room, {"type": "hit", "target": target["id"], "by": pid, "dmg": round(dmg, 1), "head": bool(hit.get("head", False))})
                    changed[0] = True

        _refresh_respawns(room, now)
        if changed[0]:
            _save_rooms()

        last_seq = int(data.get("lastSeq", 0) or 0)
        events = [e for e in room.get("events", []) if e.get("seq", 0) > last_seq]
        blue, red = _team_scores(room)
        winner = room.get("winner")
        payload = {
            "seq": room.get("seq", 0),
            "now": now,
            "you": _public_player(room, player, now),
            "players": {k: _public_player(room, p, now) for k, p in room["players"].items()},
            "events": events,
            "map": room["map"],
            "maxPlayers": room["maxPlayers"],
            "teamMode": team_mode,
            "teams": {
                "blue": blue,
                "red": red,
                "target": room.get("target", TEAM_TARGET),
                "winner": winner,
                "resetIn": max(0.0, round(room.get("winnerAt", 0) + ROUND_RESET_SECONDS - now, 1)) if winner else 0.0,
            },
        }
    return jsonify(payload)


@app.route("/api/rooms/<rid>/leave", methods=["POST"])
def leave_room(rid):
    data = request.get_json(silent=True) or {}
    pid = data.get("playerId")
    with _lock:
        room = _rooms.get(rid)
        if room:
            player = room["players"].pop(pid, None)
            if player:
                _push_event(room, {"type": "leave", "id": pid, "name": player.get("name", "")})
            if room["players"]:
                if room.get("hostId") not in room["players"]:
                    room["hostId"] = next(iter(room["players"].keys()))
                _save_rooms()
            else:
                _rooms.pop(rid, None)
                _save_rooms()
    return jsonify({"ok": True})


_load_rooms()

if __name__ == "__main__":
    print("本地调试请用：flask --app app run --port 5050 --host 0.0.0.0")
    print("线上启动：gunicorn app:app")
